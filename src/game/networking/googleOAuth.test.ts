import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import express from 'express';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import type {TokenPayload,OAuth2Client} from 'google-auth-library';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createGoogleOAuth,exchangeGoogleCode,googleConfig,verifiedGoogleSubject} from './googleOAuth';
import {createAccountService} from './accounts';
import {beginGoogleSignIn} from './accountClient';
import {OnlineAccountPanel} from '../../components/OnlineAccountPanel';

// All config, tokens and identities in this test are synthetic; no real Google request is sent.
const origin='https://game.example';
const raw={clientId:'1234-testing.apps.googleusercontent.com',clientSecret:'test-only-synthetic-secret',redirectUri:origin+'/api/auth/google/callback'};
const config=googleConfig(origin,raw)!;
function claims(nonce:string,time:number,sub='synthetic_google_subject'):TokenPayload{
 return {iss:'https://accounts.google.com',aud:config.clientId,sub,iat:Math.floor(time/1000),exp:Math.floor(time/1000)+3600,nonce};
}
test('Google account config requires exact HTTPS callback; verified claims reject nonce/audience/issuer/expiry/subject errors',()=>{
 assert.ok(config);assert.equal(googleConfig(null,raw),null);assert.equal(googleConfig('http://game.example',raw),null);
 assert.equal(googleConfig(origin,{...raw,redirectUri:'https://other.example/api/auth/google/callback'}),null);
 assert.equal(googleConfig(origin,{...raw,clientSecret:undefined}),null);
 assert.equal(googleConfig(origin,{...raw,redirectUri:raw.redirectUri+'?x=1'}),null);
 const time=Date.now(),nonce='current-flow-nonce',valid=claims(nonce,time);
 assert.equal(verifiedGoogleSubject(config,valid,nonce,time),valid.sub);
 for(const payload of [{...valid,nonce:'other'}, {...valid,aud:'other'}, {...valid,iss:'https://attacker.example'}, {...valid,azp:'other'}, {...valid,exp:Math.floor(time/1000)-1}, {...valid,iat:Math.floor(time/1000)+3600}, {...valid,sub:''}]){
  assert.equal(verifiedGoogleSubject(config,payload,nonce,time),null);
 }
});
test('Google flow requests only OpenID identity, generates PKCE/nonce/state, requires browser binding, expires and consumes once',async()=>{
 let time=Date.now(),nonce='',challenge='',calls=0;
 const oauth=createGoogleOAuth(config,()=>time,async(_cfg,code,verifier)=>{
  calls++;assert.equal(code,'synthetic-code');assert.equal(createHash('sha256').update(verifier).digest('base64url'),challenge);
  return claims(nonce,time);
 });
 let launch=oauth.start()!;const url=new URL(launch.url);
 assert.equal(url.origin,'https://accounts.google.com');assert.equal(url.searchParams.get('scope'),'openid');
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');assert.equal(url.searchParams.get('response_type'),'code');assert.equal(url.searchParams.get('access_type'),'online');
 nonce=url.searchParams.get('nonce')!;challenge=url.searchParams.get('code_challenge')!;
 const state=url.searchParams.get('state')!;
 assert.equal(nonce.length,43);assert.equal(challenge.length,43);assert.equal(state.length,43);assert.equal(launch.cookie.length,43);
 assert.equal(oauth.consume(state,'x'.repeat(43)),null);
 const flow=oauth.consume(state,launch.cookie)!;assert.ok(flow);
 assert.equal(oauth.consume(state,launch.cookie),null);
 assert.equal(await oauth.complete(flow,'synthetic-code'),'synthetic_google_subject');assert.equal(await oauth.complete(flow,'synthetic-code'),null);assert.equal(calls,1);
 launch=oauth.start()!;time+=10*60000+1;
 assert.equal(oauth.consume(new URL(launch.url).searchParams.get('state'),launch.cookie),null);assert.equal(calls,1);
});
test('token exchange uses fixed official endpoint, code verifier and exact redirect, then calls Google ID-token verifier',async()=>{
 let verified=false;
 const request=async(input:RequestInfo|URL,init?:RequestInit)=>{
  assert.equal(input,'https://oauth2.googleapis.com/token');assert.equal(init?.method,'POST');assert.equal(init?.redirect,'error');
  const form=new URLSearchParams(String(init?.body));
  assert.equal(form.get('code'),'synthetic-code');assert.equal(form.get('code_verifier'),'test-verifier');assert.equal(form.get('client_secret'),raw.clientSecret);assert.equal(form.get('redirect_uri'),raw.redirectUri);
  return new Response(JSON.stringify({access_token:'unused-synthetic',id_token:'synthetic-assertion'}));
 };
 const verifier={verifyIdToken:async(options:{idToken:string;audience:string})=>{
   verified=true;assert.deepEqual(options,{idToken:'synthetic-assertion',audience:raw.clientId});
   return {getPayload:()=>claims('nonce',Date.now())};
 }} as unknown as Pick<OAuth2Client,'verifyIdToken'>;
 assert.equal((await exchangeGoogleCode(config,'synthetic-code','test-verifier',request as typeof fetch,verifier))?.sub,'synthetic_google_subject');assert.equal(verified,true);
});
test('actual account API: Google start, callback with one-time state and PKCE, secure game session, subject-based reuse, rejection and logout', {timeout:15000},async()=>{
 let time=Date.now(),nonce='',challenge='',calls=0;
 const app=express(),server=http.createServer(app),service=createAccountService(':memory:',{publicOrigin:origin,google:raw,now:()=>time,googleExchange:async(_cfg,code,verifier)=>{
  calls++;
  assert.equal(code,'synthetic-code');assert.equal(createHash('sha256').update(verifier).digest('base64url'),challenge);
  return {...claims(nonce,time),email:'not-used-by-game@example.test'};
 }});
 service.install(app);
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+(server.address() as AddressInfo).port;
 function request(route:string,body?:unknown,cookie?:string,explicitOrigin=origin){
  return new Promise<{status:number;cookies:string[];location?:string;body:string}>((resolve,reject)=>{
   const req=http.request(url+'/api/auth/'+route,{method:body===undefined?'GET':'POST',headers:{Host:'game.example',...(body!==undefined?{'Content-Type':'application/json',Origin:explicitOrigin}:{}),...(route.startsWith('google/callback')?{'Sec-Fetch-Site':'cross-site'}:{}),...(cookie?{Cookie:cookie}:{})}},res=>{
    let bodyText='';res.setEncoding('utf8');res.on('data',x=>bodyText+=x);res.on('end',()=>resolve({status:res.statusCode!,cookies:res.headers['set-cookie']??[],location:res.headers.location,body:bodyText}));
   });req.on('error',reject);req.end(body===undefined?undefined:JSON.stringify(body));
  });
 }
 async function start(){
  const result=await request('google/start',{});
  assert.equal(result.status,200);const authUrl=new URL(JSON.parse(result.body).url);
  nonce=authUrl.searchParams.get('nonce')!;challenge=authUrl.searchParams.get('code_challenge')!;
  assert.match(result.cookies[0],/^__Host-apex_google_flow=/);assert.match(result.cookies[0],/; HttpOnly; SameSite=Lax; Secure; Max-Age=600/);
  return {state:authUrl.searchParams.get('state')!,cookie:result.cookies[0].split(';')[0]};
 }
 const callback=(state:string,cookie?:string)=>request('google/callback?state='+state+'&code=synthetic-code',undefined,cookie);
 try{
  assert.equal(JSON.parse((await request('session')).body).googleAvailable,true);
  assert.equal((await request('google/start',{},undefined,'https://attacker.example')).status,403);
  const f=await start();
  const invalid=await callback(f.state,'__Host-apex_google_flow='+'x'.repeat(43));
  assert.equal(invalid.location,'/?autostart=1#account-google-failed');assert.equal(calls,0);assert.equal(invalid.cookies.length,0);
  const success=await callback(f.state,f.cookie);
  assert.equal(success.location,'/?autostart=1#account-google');assert.equal(calls,1);
  assert.equal(success.cookies.length,2);assert.match(success.cookies[0],/Max-Age=0/);assert.match(success.cookies[1],/^__Host-apex_session=.*; SameSite=Strict; Max-Age=604800; Secure$/);
  const auth=success.cookies[1].split(';')[0];
  const account=JSON.parse((await request('session',undefined,auth)).body).account;
  assert.deepEqual(Object.keys(account).sort(),['handle','id']);assert.match(account.handle,/^Pilot_[a-f0-9]{10}$/);
  assert.equal((await request('google/start',{},auth)).status,409);
  assert.equal((await request('login',{handle:account.handle,password:'synthetic-password-123'})).status,401);
  assert.equal((await callback(f.state,f.cookie)).location,'/?autostart=1#account-google-failed');assert.equal(calls,1);
  assert.equal(JSON.parse((await request('logout',{},auth)).body).account,null);
  const f2=await start(),success2=await callback(f2.state,f2.cookie);
  const auth2=success2.cookies[1].split(';')[0];
  assert.deepEqual(JSON.parse((await request('session',undefined,auth2)).body).account,account);assert.equal(calls,2);
  const f3=await start();nonce='wrong-nonce';
  const wrongNonce=await callback(f3.state,f3.cookie);
  assert.equal(wrongNonce.location,'/?autostart=1#account-google-failed');assert.equal(wrongNonce.cookies.length,1);
  const f4=await start();time+=10*60000+1;assert.equal((await callback(f4.state,f4.cookie)).location,'/?autostart=1#account-google-failed');assert.equal(calls,3);
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));service.close();}
});
test('Google button only appears after real server capability, client refuses non-Google or overbroad authorization URL',async()=>{
 const markup=(enabled:boolean)=>renderToStaticMarkup(React.createElement(OnlineAccountPanel,{state:{phase:'available',account:null,googleAvailable:enabled},message:'',busy:false,mutate:async()=>{},signInGoogle:async()=>{}}));
 assert.doesNotMatch(markup(false),/Continue with Google/);
 assert.match(markup(false),/Google sign-in is unavailable/);
 assert.match(markup(true),/Continue with Google/);
 const respond=(url:string)=>(async()=>new Response(JSON.stringify({url}),{headers:{'Content-Type':'application/json'}})) as typeof fetch;
 const good=new URL('https://accounts.google.com/o/oauth2/v2/auth');good.search=new URLSearchParams({scope:'openid',response_type:'code',redirect_uri:origin+'/api/auth/google/callback',code_challenge_method:'S256',state:'a'.repeat(43),nonce:'b'.repeat(43),code_challenge:'c'.repeat(43)}).toString();
 assert.equal(await beginGoogleSignIn(origin+'/api/auth',undefined,respond(good.href)),good.href);
 await assert.rejects(()=>beginGoogleSignIn(origin+'/api/auth',undefined,respond('https://attacker.example/login')),/invalid Google/);
 await assert.rejects(()=>beginGoogleSignIn(origin+'/api/auth',undefined,respond('https://accounts.google.com/o/oauth2/v2/auth?scope=openid%20email&response_type=code')),/invalid Google/);
});
