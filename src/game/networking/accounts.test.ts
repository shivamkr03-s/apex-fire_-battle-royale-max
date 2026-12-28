import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import {createRequire} from 'node:module';
import type {AddressInfo} from 'node:net';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createAccountService} from './accounts';
import {installRooms} from './rooms';
import {accountApiBase,accountRequest} from './accountClient';
import {OnlineAccountPanel} from '../../components/OnlineAccountPanel';

const WS=createRequire(import.meta.url)('ws') as any;
const until=async(check:()=>unknown)=>{for(let i=0;i<200;i++){if(check())return;await new Promise(r=>setTimeout(r,20));}throw Error('account integration timed out');};
const listen=async(server:http.Server)=>{await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));return 'http://127.0.0.1:'+(server.address() as AddressInfo).port;};
const testPassword='unique-test-password-123'; // Synthetic test credential only; never used on an external system.
test('account API refuses static/cross-origin/insecure remote endpoint; unavailable screen has no password input',()=>{
  assert.equal(accountApiBase({protocol:'https:',host:'apex.example'},'wss://apex.example/arena'),'https://apex.example/api/auth');
  assert.equal(accountApiBase({protocol:'http:',host:'127.0.0.1:3000'},'ws://127.0.0.1:3000/arena'),'http://127.0.0.1:3000/api/auth');
  assert.equal(accountApiBase({protocol:'https:',host:'apex.example'},'wss://arena.example/arena'),null);
  assert.equal(accountApiBase({protocol:'https:',host:'apex.example'},'wss://apex.example/arena',true),null);
  assert.equal(accountApiBase({protocol:'http:',host:'apex.example'},'ws://apex.example/arena'),null);
  assert.equal(accountApiBase({protocol:'file:',host:''},null),null);
  const react=React.createElement(OnlineAccountPanel,{state:{phase:'disabled',account:null},message:'',busy:false,mutate:async()=>{},signInGoogle:async()=>{}});
  const markup=renderToStaticMarkup(react);
  assert.match(markup,/same-origin account server/);assert.doesNotMatch(markup,/type="password"/);
});
test('account client uses a real JSON response, no caching/redirects and same-origin credentials',async()=>{
 const calls:Array<{input:string;init?:RequestInit}>=[];
 const fake=async(input:RequestInfo|URL,init?:RequestInit)=>{
   calls.push({input:String(input),init});
   return new Response(JSON.stringify({available:true,account:null}),{headers:{'Content-Type':'application/json'}});
 };
 await accountRequest('https://apex.example/api/auth','session',undefined,undefined,fake as typeof fetch);
 await accountRequest('https://apex.example/api/auth','login',{handle:'Test',password:testPassword},undefined,fake as typeof fetch);
 assert.equal(calls[0].init?.credentials,'same-origin');assert.equal(calls[0].init?.cache,'no-store');assert.equal(calls[0].init?.redirect,'error');
 assert.equal(calls[1].init?.method,'POST');assert.deepEqual(JSON.parse(String(calls[1].init?.body)),{handle:'Test',password:testPassword});
 const invalid=async()=>new Response('<html>local fallback</html>',{headers:{'Content-Type':'text/html'}});
 await assert.rejects(()=>accountRequest('https://apex.example/api/auth','session',undefined,undefined,invalid as typeof fetch),/unavailable/);
});
test('actual same-origin account register, duplicate validation, login, secure storage, online identity, revocation and guest separation', {timeout:30000},async()=>{
 const folder=mkdtempSync(path.join(tmpdir(),'apex-accounts-test-')),accountDb=path.join(folder,'accounts.sqlite'),arenaDb=path.join(folder,'arena.sqlite');
 let clock=Date.now();const app=express(),server=http.createServer(app),accounts=createAccountService(accountDb,{now:()=>clock});
 accounts.install(app);const health=installRooms(server,arenaDb,{accounts:accounts.authority});
 const origin=await listen(server);const peers:any[]=[];
 const api=(route:string,body?:unknown,cookie?:string,extra:Record<string,string>={})=>fetch(origin+'/api/auth/'+route,{cache:'no-store',method:body===undefined?'GET':'POST',headers:{...(body!==undefined?{'Content-Type':'application/json',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{}),...extra},body:body===undefined?undefined:JSON.stringify(body)});
 const cookie=(r:Response)=>r.headers.get('set-cookie')!.split(';')[0];
 function connect(account:boolean,cookieValue?:string,token?:string){
   const socket=new WS(origin.replace('http:','ws:')+'/arena',{origin,headers:cookieValue?{Cookie:cookieValue}:{}});
   peers.push(socket);
   const received:any[]=[];
   socket.on('error',()=>{});
   socket.on('open',()=>socket.send(JSON.stringify({type:'hello',account,name:'SpoofedName',token})));
   socket.on('message',(bytes:Buffer)=>received.push(JSON.parse(bytes.toString())));
   return {socket,received,send:(type:string,extra={})=>socket.send(JSON.stringify({type,...extra}))};
 }
 try{
  assert.deepEqual(await (await api('session')).json(),{available:true,account:null});
  assert.equal((await api('register',{handle:'DemoPilot',password:testPassword},undefined,{Origin:'https://attacker.example'})).status,403);
  assert.equal((await api('register',{handle:'ab',password:testPassword})).status,400);
  assert.equal((await api('register',{handle:'DemoPilot',password:'short'})).status,400);
  assert.equal((await api('register',{handle:'DemoPilot',password:'x'.repeat(129)})).status,400);
  const first=await api('register',{handle:'DemoPilot',password:testPassword});
  assert.equal(first.status,200);assert.equal(first.headers.get('cache-control'),'no-store');
  assert.match(first.headers.get('set-cookie')!,/Path=\/; HttpOnly; SameSite=Strict; Max-Age=604800/);
  const signedCookie=cookie(first),profile=(await first.json()).account;
  assert.deepEqual(Object.keys(profile).sort(),['handle','id']);assert.equal(profile.handle,'DemoPilot');
  assert.deepEqual((await (await api('session',undefined,signedCookie)).json()).account,profile);
  assert.equal((await api('register',{handle:'DEMOpilot',password:testPassword})).status,409);
  const other=await api('register',{handle:'OtherPilot',password:testPassword});assert.equal(other.status,200);
  assert.equal((await api('login',{handle:'demopilot',password:'different-password-111'})).status,401);
  assert.equal((await api('login',{handle:'missingPilot',password:testPassword})).status,401);
  const login=await api('login',{handle:'demopilot',password:testPassword},signedCookie);
  assert.equal(login.status,200);
  const activeCookie=cookie(login);assert.notEqual(activeCookie,signedCookie);
  assert.deepEqual((await login.json()).account,profile);
  assert.equal((await (await api('session',undefined,signedCookie)).json()).account,null);
  const db=new DatabaseSync(accountDb,{readOnly:true});
  try{
    const rows=db.prepare('SELECT salt,verifier FROM accounts ORDER BY handle').all();
    assert.equal(rows.length,2);assert.notEqual(rows[0].salt,rows[1].salt);assert.notEqual(rows[0].verifier,rows[1].verifier);
    assert.ok(rows.every(r=>String(r.verifier)!==testPassword&&Buffer.from(String(r.verifier),'base64url').length===64));
    const digests=db.prepare('SELECT digest FROM account_sessions').all().map(r=>String(r.digest));
    assert.ok(digests.every(v=>/^[a-f0-9]{64}$/.test(v)&&!activeCookie.includes(v)));assert.ok(digests.length>=1);
  }finally{db.close();}
  if(process.platform!=='win32')assert.equal(statSync(accountDb).mode&0o777,0o600);
  const bad=connect(true);await until(()=>bad.received.some(m=>m.type==='authError'));assert.ok(!bad.received.some(m=>m.type==='welcome'));
  const owner=connect(true,activeCookie);await until(()=>owner.received.some(m=>m.type==='welcome'));
  const ownerWelcome=owner.received.find(m=>m.type==='welcome');assert.equal(ownerWelcome.id,'account:'+profile.id);assert.equal(ownerWelcome.authenticated,true);assert.ok(!('token' in ownerWelcome));
  owner.send('create');await until(()=>owner.received.some(m=>m.type==='state'));
  const room=owner.received.find(m=>m.type==='state');
  assert.equal(room.players[0].name,'DemoPilot');assert.equal(room.players[0].id,ownerWelcome.id);
  const guest=connect(false,activeCookie,ownerWelcome.id);await until(()=>guest.received.some(m=>m.type==='welcome'));
  const guestWelcome=guest.received.find(m=>m.type==='welcome');assert.notEqual(guestWelcome.id,ownerWelcome.id);assert.equal(typeof guestWelcome.token,'string');
  guest.send('join',{code:room.code});await until(()=>guest.received.some(m=>m.type==='state'&&m.players.length===2));
  assert.equal(health().playersOnline,2);
  const logout=await api('logout',{},activeCookie);assert.equal(logout.status,200);assert.match(logout.headers.get('set-cookie')!,/Max-Age=0/);
  assert.equal((await logout.json()).account,null);
  await until(()=>owner.socket.readyState===3);assert.equal(health().playersOnline,1);
  const replay=connect(true,activeCookie);await until(()=>replay.received.some(m=>m.type==='authError'));
  const retryLogin=await api('login',{handle:'DemoPilot',password:testPassword});assert.deepEqual((await retryLogin.json()).account,profile);
  const nextCookie=cookie(retryLogin);
  const reconnect=connect(true,nextCookie);await until(()=>reconnect.received.some(m=>m.type==='welcome'));
  assert.equal(reconnect.received.find(m=>m.type==='welcome').id,ownerWelcome.id);
  clock+=7*86400000+1;
  assert.equal((await (await api('session',undefined,nextCookie)).json()).account,null);
  const expired=connect(true,nextCookie);await until(()=>expired.received.some(m=>m.type==='authError'));
  await until(()=>reconnect.socket.readyState===3);
  // Bounded credential attempts: wrong password/new unknown account does the same KDF;
  // the 11th request for a canonical username from this IP gets no additional KDF.
  for(let i=0;i<10;i++)assert.equal((await api('login',{handle:'NeverExisted',password:testPassword})).status,401);
  assert.equal((await api('login',{handle:'neverexisted',password:testPassword})).status,429);
 }finally{
  for(const peer of peers)peer.terminate();
  await new Promise<void>(resolve=>server.close(()=>resolve()));accounts.close();rmSync(folder,{recursive:true,force:true});
 }
});
test('public origin is exact HTTPS and production cookie is Secure/host-only',async()=>{
 assert.throws(()=>createAccountService(':memory:',{publicOrigin:'http://example.test'}),/HTTPS/);
 const app=express(),server=http.createServer(app),service=createAccountService(':memory:',{publicOrigin:'https://example.test'});
 service.install(app);const url=await listen(server);
 try{
  const post=(headerOrigin:string,host:string)=>new Promise<{status:number;cookie:string}>((resolve,reject)=>{
   const req=http.request(url+'/api/auth/register',{method:'POST',headers:{Host:host,Origin:headerOrigin,'Content-Type':'application/json'}},res=>{
    res.resume();res.once('end',()=>resolve({status:res.statusCode!,cookie:res.headers['set-cookie']?.[0]??''}));
   });req.on('error',reject);req.end(JSON.stringify({handle:'SecurePilot',password:testPassword}));
  });
  assert.equal((await post('https://example.test.evil','example.test')).status,403);
  assert.equal((await post('https://example.test','wrong.test')).status,503);
  const success=await post('https://example.test','example.test');
  assert.equal(success.status,200);assert.match(success.cookie,/^__Host-apex_session=/);assert.match(success.cookie,/; Secure$/);assert.doesNotMatch(success.cookie,/Domain=/i);
 }finally{await new Promise<void>(r=>server.close(()=>r()));service.close();}
});
