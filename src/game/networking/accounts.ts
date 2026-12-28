/** Server-only account and session storage. This module is never imported by the client. */
import type {IncomingMessage} from 'node:http';
import type {Express,Request,Response,NextFunction} from 'express';
import express from 'express';
import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {openSync,closeSync,chmodSync} from 'node:fs';
import {createGoogleOAuth,googleConfig,GOOGLE_FLOW_COOKIE,type GoogleExchange} from './googleOAuth';

export type PublicAccount={id:string;handle:string};
export type AccountSession=PublicAccount & {digest:string};
export interface AccountAuthority {
  /** Browser accounts are admitted only through a same-origin authenticated handshake. */
  authenticate(req:IncomingMessage):AccountSession|null;
  active(digest:string):boolean;
  onRevoke(listener:(digest:string)=>void):()=>void;
}
type AccountRow=PublicAccount & {canonical:string;salt:string;verifier:string};
const DAY=86400000,LIFETIME=7*DAY,WINDOW=10*60000;
const SESSION_LIMIT=5,MAX_KDF=4,MAX_LIMIT_KEYS=8192,MAX_ACCOUNTS=20000;
const handlePattern=/^[A-Za-z0-9_]{3,20}$/;
const validHandle=(v:unknown):v is string=>typeof v==='string'&&handlePattern.test(v);
const validPassword=(v:unknown):v is string=>typeof v==='string'&&v.length>=10&&Buffer.byteLength(v,'utf8')<=128;
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
const random=(bytes:number)=>randomBytes(bytes).toString('base64url');
const derive=(password:string,salt:string)=>new Promise<Buffer>((resolve,reject)=>{
  scrypt(password,Buffer.from(salt,'base64url'),64,{N:32768,r:8,p:1,maxmem:64*1024*1024},(error,key)=>error?reject(error):resolve(key));
});
function configuredOrigin(input?:string):string|null{
  if(!input)return null;
  const u=new URL(input);
  if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||input.replace(/\/$/,'')!==u.origin)
    throw Error('APEX_ACCOUNT_ORIGIN must be an exact HTTPS origin, without credentials, path or query.');
  return u.origin;
}
function isLoopbackHost(host:string|undefined):boolean{
  return !!host&&/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host);
}
function cookieValue(header:string|undefined,name:string){
  if(typeof header!=='string'||header.length>8192)return '';
  const found=header.split(';').map(v=>v.trim()).filter(v=>v.startsWith(name+'='));
  if(found.length!==1)return '';
  const token=found[0].slice(name.length+1);
  return /^[A-Za-z0-9_-]{43}$/.test(token)?token:'';
}
/** A bounded fixed-window map. The reverse proxy must provide per-client
 * request limits too; do not trust arbitrary forwarded IP headers here. */
function rateLimiter(now:()=>number){
  const entries=new Map<string,{until:number;count:number}>();
  let nextSweep=0;
  return (key:string,max:number)=>{
    const time=now();
    if(time>=nextSweep){for(const [k,v] of entries)if(v.until<=time)entries.delete(k);nextSweep=time+60000;}
    let slot=entries.get(key);
    if(!slot||slot.until<=time){
      if(entries.size>=MAX_LIMIT_KEYS&&!entries.has(key))return false;
      slot={until:time+WINDOW,count:0};entries.set(key,slot);
    }
    if(slot.count>=max)return false;
    slot.count++;return true;
  };
}
export function createAccountService(dbPath:string,opts:{publicOrigin?:string;now?:()=>number;google?:{clientId?:string;clientSecret?:string;redirectUri?:string};googleExchange?:GoogleExchange}={}){
  const publicOrigin=configuredOrigin(opts.publicOrigin),secure=publicOrigin!==null,now=opts.now??Date.now;
  const config=googleConfig(publicOrigin,opts.google);
  const google=config?createGoogleOAuth(config,now,opts.googleExchange):null;
  const name=secure?'__Host-apex_session':'apex_session_local';
  const allowedOrigin=(req:IncomingMessage)=>{
    const host=req.headers.host;
    if(publicOrigin)return host===new URL(publicOrigin).host?publicOrigin:null;
    return isLoopbackHost(host)?'http://'+host:null;
  };
  const sameOrigin=(req:IncomingMessage)=>{const origin=allowedOrigin(req);return !!origin&&req.headers.origin===origin;};
  // Restrict the new account database to its service account on POSIX. The
  // surrounding persistent directory must also be protected by the host.
  if(dbPath!==':memory:'){closeSync(openSync(dbPath,'a',0o600));if(process.platform!=='win32')chmodSync(dbPath,0o600);}
  const db=new DatabaseSync(dbPath);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;
    CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, handle TEXT NOT NULL, canonical TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS account_sessions(digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS account_session_owner ON account_sessions(account_id,created_at);
    CREATE INDEX IF NOT EXISTS account_session_expiry ON account_sessions(expires_at);
    CREATE TABLE IF NOT EXISTS account_providers(provider TEXT NOT NULL, subject_digest TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, PRIMARY KEY(provider,subject_digest));`);
  const find=db.prepare('SELECT id,handle,canonical,salt,verifier FROM accounts WHERE canonical=?');
  const getGoogleAccount=db.prepare("SELECT a.id,a.handle FROM account_providers p JOIN accounts a ON a.id=p.account_id WHERE p.provider='google' AND p.subject_digest=?");
  const putGoogleAccount=db.prepare("INSERT INTO account_providers(provider,subject_digest,account_id) VALUES('google',?,?)");
  const countAccounts=db.prepare('SELECT COUNT(*) AS count FROM accounts');
  const insertAccount=db.prepare('INSERT INTO accounts(id,handle,canonical,salt,verifier,created_at) VALUES(?,?,?,?,?,?)');
  const insertSession=db.prepare('INSERT INTO account_sessions(digest,account_id,expires_at,created_at) VALUES(?,?,?,?)');
  const readSession=db.prepare('SELECT a.id,a.handle,s.digest FROM account_sessions s JOIN accounts a ON a.id=s.account_id WHERE s.digest=? AND s.expires_at>?');
  const activeSession=db.prepare('SELECT 1 FROM account_sessions WHERE digest=? AND expires_at>?');
  const removeSession=db.prepare('DELETE FROM account_sessions WHERE digest=?');
  const sessionsFor=db.prepare('SELECT digest FROM account_sessions WHERE account_id=? ORDER BY created_at DESC,rowid DESC');
  const cleanupExpired=db.prepare('DELETE FROM account_sessions WHERE expires_at<=?');
  const rate=rateLimiter(now),listeners=new Set<(value:string)=>void>();
  const dummySalt=random(16);
  let pending=0,closed=false;
  const publicAccount=(row:PublicAccount):PublicAccount=>({id:row.id,handle:row.handle});
  function revoke(value:string){
    if(closed)return;
    if(removeSession.run(value).changes>0)for(const cb of listeners)cb(value);
  }
  function retireCookie(req:IncomingMessage){
    const previous=cookieValue(req.headers.cookie,name);if(previous)revoke(digest(previous));
  }
  function setCookie(res:Response,token:string,maxAge:number){
    res.append('Set-Cookie',name+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+(secure?'; Secure':''));
  }
  const capability=google?{googleAvailable:true}:{};
  const reply=(account:PublicAccount|null)=>({available:true,account:account?publicAccount(account):null,...capability});
  function issueSession(account:PublicAccount,req:Request,res:Response){
    retireCookie(req);
    cleanupExpired.run(now());
    const token=random(32),hashed=digest(token);
    insertSession.run(hashed,account.id,now()+LIFETIME,now());
    const obsolete=sessionsFor.all(account.id).slice(SESSION_LIMIT);
    for(const row of obsolete)revoke(String(row.digest));
    setCookie(res,token,Math.floor(LIFETIME/1000));
  }
  function createSession(account:PublicAccount,req:Request,res:Response){issueSession(account,req,res);return res.json(reply(account));}
  function resolveGoogleAccount(sub:string):PublicAccount|null{
    const subject=digest('google:'+sub); // Never persist email or raw provider subject.
    const existing=getGoogleAccount.get(subject) as PublicAccount|undefined;if(existing)return existing;
    if(Number(countAccounts.get()!.count)>=MAX_ACCOUNTS)return null;
    let handle='';for(let i=0;i<4;i++){const h='Pilot_'+randomBytes(5).toString('hex');if(!find.get(h.toLowerCase())){handle=h;break;}}
    if(!handle)return null;
    const id=random(16);
    db.exec('BEGIN IMMEDIATE');
    try{
      // An explicit absent password verifier makes a Google-only account
      // impossible to authenticate through the local-password endpoint.
      insertAccount.run(id,handle,handle.toLowerCase(),'','',now());
      putGoogleAccount.run(subject,id);db.exec('COMMIT');return {id,handle};
    }catch{db.exec('ROLLBACK');return null;}
  }
  function readCookie(req:IncomingMessage):AccountSession|null{
    if(closed||!allowedOrigin(req))return null;
    const value=cookieValue(req.headers.cookie,name);
    if(!value)return null;
    const row=readSession.get(digest(value),now()) as AccountSession|undefined;
    return row??null;
  }
  const authority:AccountAuthority={
    authenticate(req){return sameOrigin(req)?readCookie(req):null;},
    active(hashed){return !closed&&!!activeSession.get(hashed,now());},
    onRevoke(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
  };
  const error=(res:Response,status:number,message:string)=>res.status(status).json({error:message});
  const limiter=(req:Request,operation:string,handle:string)=>{
    const address=req.socket.remoteAddress??'unknown';
    return rate(operation+':address:'+address,operation==='register'?6:24)
      &&rate(operation+':identity:'+address+':'+handle.toLowerCase(),operation==='register'?6:10);
  };
  const credentials=async(req:Request,res:Response,register:boolean)=>{
    const {handle,password}=req.body??{};
    if(!validHandle(handle)||!validPassword(password))
      return error(res,400,'Use a 3–20 character handle (letters, digits, underscore) and a password of at least 10 characters / at most 128 UTF-8 bytes.');
    if(!limiter(req,register?'register':'login',handle))return error(res,429,'Too many attempts. Try again in ten minutes.');
    if(pending>=MAX_KDF)return error(res,429,'Account server busy. Try again shortly.');
    pending++;
    try{
      const canonical=handle.toLowerCase();
      if(register){
        const salt=random(16),verifier=(await derive(password,salt)).toString('base64url');
        if(closed)return error(res,503,'Account service is closing.');
        if(Number(countAccounts.get()!.count)>=MAX_ACCOUNTS||find.get(canonical))return error(res,409,'This handle is unavailable.');
        const id=random(16);
        try{insertAccount.run(id,handle,canonical,salt,verifier,now());}catch{return error(res,409,'This handle is unavailable.');}
        return createSession({id,handle},req,res);
      }
      const row=find.get(canonical) as AccountRow|undefined;
      // Apply the same memory-hard work to nonexistent names.
      const key=await derive(password,row?.verifier?row.salt:dummySalt);
      if(closed)return error(res,503,'Account service is closing.');
      const expected=row?.verifier?Buffer.from(row.verifier,'base64url'):Buffer.alloc(64);
      if(key.length!==expected.length||!timingSafeEqual(key,expected)||!row?.verifier)return error(res,401,'Invalid handle or password.');
      return createSession(row,req,res);
    }catch{return error(res,503,'Account service unavailable. Try again later.');}
    finally{pending--;}
  };
  function install(app:Express){
    app.use('/api/auth',(req,res,next)=>{
      res.set('Cache-Control','no-store');
      res.set('Vary','Cookie');
      res.set('X-Content-Type-Options','nosniff');
      res.set('Referrer-Policy','no-referrer');
      if(!allowedOrigin(req))return error(res,503,'Accounts require a same-origin HTTPS game server or loopback development.');
      const supplied=req.headers.origin;
      // Google returns a top-level GET from its own origin. Its one-time
      // state and browser-binding cookie replace the normal POST Origin check.
      const oidcCallback=req.method==='GET'&&req.path==='/google/callback'&&!!google;
      if(!oidcCallback&&((supplied!==undefined&&supplied!==allowedOrigin(req))||req.headers['sec-fetch-site']==='cross-site'))return error(res,403,'Cross-origin account requests are not allowed.');
      if(req.method==='POST'){
        if(!sameOrigin(req))return error(res,403,'Same-origin request required.');
        if(!req.is('application/json'))return error(res,415,'JSON required.');
      }
      next();
    });
    const parser=express.json({limit:2048,strict:true});
    app.get('/api/auth/session',(req,res)=>{const row=readCookie(req);return res.json(reply(row));});
    app.post('/api/auth/register',parser,(req,res)=>{void credentials(req,res,true);});
    app.post('/api/auth/login',parser,(req,res)=>{void credentials(req,res,false);});
    app.post('/api/auth/logout',parser,(req,res)=>{retireCookie(req);setCookie(res,'',0);return res.json(reply(null));});
    app.post('/api/auth/google/start',parser,(req,res)=>{
      if(!google)return error(res,503,'Google sign-in is not configured.');
      if(readCookie(req))return error(res,409,'Sign out before changing account.');
      if(!rate('google:address:'+(req.socket.remoteAddress??'unknown'),12))return error(res,429,'Too many sign-in attempts. Try again in ten minutes.');
      const f=google.start(cookieValue(req.headers.cookie,GOOGLE_FLOW_COOKIE));if(!f)return error(res,429,'Google sign-in is temporarily busy.');
      res.append('Set-Cookie',GOOGLE_FLOW_COOKIE+'='+f.cookie+'; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=600');
      return res.json({url:f.url});
    });
    app.get('/api/auth/google/callback',async(req,res)=>{
      if(!google)return error(res,503,'Google sign-in is not configured.');
      const failure=()=>res.redirect(303,'/?autostart=1#account-google-failed');
      const flow=google.consume(req.query.state,cookieValue(req.headers.cookie,GOOGLE_FLOW_COOKIE));
      if(!flow)return failure();
      res.append('Set-Cookie',GOOGLE_FLOW_COOKIE+'=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0');
      if(req.query.error!==undefined)return failure();
      const subject=await google.complete(flow,req.query.code);
      if(!subject||closed)return failure();
      try{
        const account=resolveGoogleAccount(subject);if(!account)return failure();
        issueSession(account,req,res);
        return res.redirect(303,'/?autostart=1#account-google');
      }catch{return failure();}
    });
    app.use('/api/auth',(err:unknown,_req:Request,res:Response,_next:NextFunction)=>{void err;return error(res,400,'Invalid or oversized JSON request.');});
    app.use('/api/auth',(_req,res)=>error(res,404,'Unknown account route.'));
  }
  return {install,authority,close(){if(closed)return;closed=true;google?.clear();listeners.clear();db.close();}};
}
