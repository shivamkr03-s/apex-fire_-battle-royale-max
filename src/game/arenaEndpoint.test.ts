import test from 'node:test';import assert from 'node:assert/strict';
import {resolveArenaEndpoint,arenaGuestKey,parseAllowedOrigins,allowArenaOrigin,boundedPeerLimit} from './networking/endpoint';
test('static site remains offline unless explicitly configured with a secure trusted release endpoint',()=>{
 const loc={protocol:'https:',host:'apex.example'};
 assert.equal(resolveArenaEndpoint(loc,true),null);assert.equal(resolveArenaEndpoint(loc), 'wss://apex.example/arena');
 assert.equal(resolveArenaEndpoint(loc,true,'wss://arena.example/arena'),'wss://arena.example/arena');
 for(const bad of ['ws://arena.example/arena','wss://user:pass@arena.example/arena','wss://arena.example/arena?token=x','wss://arena.example/other','javascript:alert(1)'])assert.equal(resolveArenaEndpoint(loc,true,bad),null);
 assert.equal(resolveArenaEndpoint({protocol:'file:',host:''},false,'wss://arena.example/arena'),null);
 assert.equal(arenaGuestKey('wss://apex.example/arena','apex.example'),'af_guest');assert.equal(arenaGuestKey('wss://arena.example/arena','apex.example'),'af_guest:arena.example');
});
test('origin allowlist uses exact HTTPS origins and connection limits cannot be unbounded',()=>{
 const allowed=parseAllowedOrigins('https://apex.example,https://other.example/path,http://bad.example,*');
 assert.deepEqual([...allowed],['https://apex.example']);assert.equal(allowArenaOrigin('https://apex.example','arena.example',allowed),true);
 assert.equal(allowArenaOrigin('https://apex.example.evil.test','arena.example',allowed),false);assert.equal(allowArenaOrigin('null','arena.example',allowed),false);assert.equal(allowArenaOrigin('http://127.0.0.1:3000','127.0.0.1:3000',allowed),true);assert.equal(boundedPeerLimit(1e9),256);assert.equal(boundedPeerLimit(0),8);assert.equal(boundedPeerLimit(NaN),128);
});

import http from 'node:http';import {createRequire} from 'node:module';import type {AddressInfo} from 'node:net';import {installRooms} from './networking/rooms';
const Ws=createRequire(import.meta.url)('ws') as any;
test('actual WebSocket upgrade rejects unapproved browser origins and respects the capacity gate',async()=>{
 const server=http.createServer();installRooms(server,':memory:',{allowedOrigins:'https://apex.example',maxConnections:8});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='ws://127.0.0.1:'+(server.address() as AddressInfo).port+'/arena';const peers:any[]=[];
 const connect=(origin:string)=>new Promise<boolean>(resolve=>{const peer=new Ws(url,{origin});peers.push(peer);peer.once('open',()=>resolve(true));peer.once('error',()=>resolve(false));});
 try{
   assert.equal(await connect('https://attacker.example'),false);
   for(let i=0;i<8;i++)assert.equal(await connect('https://apex.example'),true);
   assert.equal(await connect('https://apex.example'),false);
 }finally{for(const p of peers)p.terminate();await new Promise<void>(r=>server.close(()=>r()));}
});
