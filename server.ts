import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {installRooms} from './src/game/networking/rooms';
import {createAccountService} from './src/game/networking/accounts';

const app=express();
const server=http.createServer(app);
const data=process.env.APEX_DATA || path.resolve(import.meta.dirname,'.data');
fs.mkdirSync(data,{recursive:true,mode:0o700});
const production=process.env.NODE_ENV==='production'||process.argv.includes('--production');
const accounts=createAccountService(path.join(data,'accounts.sqlite'),{publicOrigin:process.env.APEX_ACCOUNT_ORIGIN,google:{clientId:process.env.APEX_GOOGLE_CLIENT_ID,clientSecret:process.env.APEX_GOOGLE_CLIENT_SECRET,redirectUri:process.env.APEX_GOOGLE_REDIRECT_URI}});
accounts.install(app);
server.on('close',()=>accounts.close());
const health=installRooms(server,path.join(data,'arena.sqlite'),{accounts:accounts.authority,allowedOrigins:process.env.APEX_ALLOWED_ORIGINS,maxConnections:process.env.APEX_MAX_CONNECTIONS?Number(process.env.APEX_MAX_CONNECTIONS):undefined});
app.get('/api/health',(_req,res)=>res.json(health()));
app.get('/api/profile',(req,res)=>{
  // Import the previous local installation on loopback only. Never publish player files.
  if(!production&&process.env.APEX_IMPORT_LEGACY_PROFILE==='1'&&['127.0.0.1','::ffff:127.0.0.1','::1'].includes(req.socket.remoteAddress??'')){
    try {
      const p=JSON.parse(fs.readFileSync(path.join('/tmp','apex_fire_profile.json'),'utf8'));
      if(p.uid) {res.json({profile:p});return;}
    }catch{}
  }
  res.json({profile:null});
});
app.use('/api',(_req,res)=>res.status(404).json({error:'Unknown route'}));
if(production){
  const dist=path.resolve(import.meta.dirname,'dist');
  app.use(express.static(dist));
  app.get('*',(_req,res)=>res.sendFile(path.join(dist,'index.html')));
}else{
  const {createServer}=await import('vite');
  const vite=await createServer({server:{middlewareMode:true,ws:{server},fs:{deny:['.env','.env.*','**/.git/**','**/.data/**','**/.qa/**','**/*.sqlite*']}},appType:'spa'});
  app.use(vite.middlewares);
}
const port=Number(process.env.PORT||3000);
const host=process.env.HOST||'127.0.0.1';
server.listen(port,host,()=>console.log('Apex Fire running on http://'+host+':'+port));