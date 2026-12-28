import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ArenaClientSession,createGuestTokenStore,type ClientMessage,type ArenaClientStatus,ARENA_SILENCE_MS} from './networking/clientSession';
import {installRooms} from './networking/rooms';
import {ConnectionOverlay} from '../components/NetworkPanel';
const identity={name:'Test',hero:'phantom',outfit:'field_operator'};
function fakeClock(){
 let time=0,id=0;const list=new Map<number,{at:number;fn:()=>void;interval?:number}>();
 const add=(fn:()=>void,ms:number,interval?:number)=>{list.set(++id,{at:time+ms,fn,interval});return id;};
 const cancel=(key:unknown)=>{list.delete(Number(key));};
 return {after:(fn:()=>void,ms:number)=>add(fn,ms),cancel,repeat:(fn:()=>void,ms:number)=>add(fn,ms,ms),stopRepeat:cancel,now:()=>time,
 advance(ms:number){const end=time+ms;while(true){const entry=[...list].sort((a,b)=>a[1].at-b[1].at)[0];if(!entry||entry[1].at>end)break;const [key,item]=entry;time=item.at;
 if(item.interval)list.set(key,{...item,at:time+item.interval});else list.delete(key);item.fn();}time=end;},get count(){return list.size;}};
}
class FakeSocket{
 readyState:0|1|2|3=0;sent:any[]=[];onopen:any=null;onmessage:any=null;onerror:any=null;onclose:any=null;
 open(){this.readyState=1;this.onopen?.(new Event('open'));}
 message(value:unknown){this.onmessage?.({data:JSON.stringify(value)});}
 send(msg:string){this.sent.push(JSON.parse(msg));}
 close(){this.readyState=3;this.onclose?.(new Event('close'));}
}
const blocked=()=>{throw Error('private storage unavailable');};
test('welcome and fresh room state are required; blocked storage preserves in-memory rejoin token; stale callbacks ignored',()=>{
 const clock=fakeClock(),sockets:FakeSocket[]=[],statuses:ArenaClientStatus[]=[];
 const token=createGuestTokenStore('guest',[blocked,blocked]);
 const client=new ArenaClientSession({endpoint:'ws://local/arena',identity,token,clock,onStatus:s=>statuses.push(s),onMessage:()=>{},socket:()=>{const s=new FakeSocket();sockets.push(s);return s;}});
 client.start();const a=sockets[0];a.open();assert.equal(a.sent[0].type,'hello');assert.equal(client.send('create'),false);
 a.message({type:'welcome',id:'one',token:'test-session',rejoined:false});assert.equal(client.state,'connected');assert.equal(client.send('create'),true);
 const stale=a.onmessage;a.close();assert.equal(client.state,'reconnecting');assert.equal(client.send('leave'),false);clock.advance(800);
 const b=sockets[1];b.open();assert.equal(b.sent[0].token,'test-session');b.message({type:'welcome',id:'one',token:'test-session',rejoined:true});
 assert.equal(client.state,'syncing');assert.equal(client.send('start'),false);
 stale({data:JSON.stringify({type:'state',code:'OLD',phase:'waiting',players:[{id:'one'}]})});assert.equal(client.state,'syncing');
 b.message({type:'state',code:'ROOM',phase:'waiting',players:[{id:'other'}]});assert.equal(client.state,'syncing');
 b.message({type:'state',code:'ROOM',phase:'waiting',players:[{id:'one'}]});assert.equal(client.state,'connected');assert.equal(client.send('start'),true);
 client.stop();assert.equal(b.sent.at(-1).type,'leave');assert.equal(clock.count,0);assert.ok(statuses.includes('syncing'));
});
test('silent sessions reconnect, repeated unsynchronized welcome is bounded, manual retry restarts and stop cancels timers',()=>{
 const clock=fakeClock(),sockets:FakeSocket[]=[];
 const client=new ArenaClientSession({endpoint:'ws://local/arena',identity,token:createGuestTokenStore('guest',[]),clock,onStatus:()=>{},onMessage:()=>{},
  socket:()=>{const s=new FakeSocket();sockets.push(s);return s;}});
 client.start();sockets[0].open();sockets[0].message({type:'welcome',id:'one',token:'t',rejoined:false});
 clock.advance(ARENA_SILENCE_MS+1800);assert.equal(sockets[0].readyState,3);assert.ok(sockets.length>=2);
 // A welcome that never restores the room must not replenish the retry budget.
 for(let i=1;i<=2;i++){sockets[i].open();sockets[i].message({type:'welcome',id:'one',token:'t',rejoined:true});clock.advance(5600);}
 assert.equal(client.state,'unavailable');assert.equal(sockets.length,3);
 client.start();assert.equal(sockets.length,4);assert.equal(client.state,'connecting');client.stop(false);assert.equal(clock.count,0);
});
test('manual retry also handles synchronous socket constructor failure without crashing, overlay gives honest local escape',()=>{
 const clock=fakeClock();let attempts=0;
 const client=new ArenaClientSession({endpoint:'ws://local/arena',identity,token:createGuestTokenStore('guest',[]),clock,onStatus:()=>{},onMessage:()=>{},socket:()=>{attempts++;throw Error('not reachable');}});
 client.start();clock.advance(2400);assert.equal(attempts,3);assert.equal(client.state,'unavailable');client.stop();assert.equal(clock.count,0);
 const markup=renderToStaticMarkup(React.createElement(ConnectionOverlay,{status:'syncing',onLobby:()=>{}}));
 assert.match(markup,/Restoring room state/);assert.match(markup,/Controls are suspended/);assert.match(markup,/Return to local lobby/);assert.match(markup,/cannot confirm immediate room departure/);
});
test('actual arena client session rejoins the same room against existing local WebSocket server with unavailable storage',{timeout:15000},async()=>{
 const server=http.createServer();installRooms(server,':memory:');
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='ws://127.0.0.1:'+(server.address() as AddressInfo).port+'/arena';
 const sockets:WebSocket[]=[],messages:ClientMessage[]=[],statuses:ArenaClientStatus[]=[];
 const token=createGuestTokenStore('private-test',[blocked,blocked]);
 const client=new ArenaClientSession({endpoint:url,identity,token,onStatus:s=>statuses.push(s),onMessage:m=>messages.push(m),socket:u=>{const s=new WebSocket(u);sockets.push(s);return s;}});
 const until=async(check:()=>unknown)=>{for(let i=0;i<200;i++){if(check())return;await new Promise(r=>setTimeout(r,25));}throw Error('timed out waiting for session');};
 try{
  client.start();await until(()=>client.state==='connected');const welcome=messages.find(m=>m.type==='welcome');assert.ok(welcome);
  assert.equal(client.send('create'),true);await until(()=>messages.some(m=>m.type==='state'));const first=messages.find(m=>m.type==='state');assert.ok(first);
  sockets[0].close();await until(()=>client.state==='reconnecting');assert.equal(client.send('start'),false);
  await until(()=>statuses.includes('syncing')&&client.state==='connected'&&messages.filter(m=>m.type==='welcome').length===2);
  const rejoin=messages.filter(m=>m.type==='welcome').at(-1);assert.equal(rejoin?.id,welcome.id);assert.equal(rejoin?.rejoined,true);assert.equal(token.read(),welcome.token);
  const restored=messages.filter(m=>m.type==='state').at(-1);assert.equal(restored?.code,first.code);
 }finally{client.stop();for(const s of sockets)s.close();await new Promise<void>(r=>server.close(()=>r()));}
});
test('account arena handshake never reads or writes guest credentials and rejects silent guest downgrade',()=>{
 const clock=fakeClock(),sockets:FakeSocket[]=[],messages:ClientMessage[]=[];
 const token=createGuestTokenStore('guest',[]);
 token.write('existing-guest');
 const client=new ArenaClientSession({endpoint:'wss://local/arena',identity,token,account:true,clock,onStatus:()=>{},onMessage:m=>messages.push(m),
  socket:()=>{const s=new FakeSocket();sockets.push(s);return s;}});
 client.start();sockets[0].open();
 assert.equal(sockets[0].sent[0].account,true);assert.ok(!('token' in sockets[0].sent[0]));
 sockets[0].message({type:'welcome',id:'wrong-guest',token:'new-guest'});
 assert.equal(client.send('create'),false);assert.equal(messages.length,0);
 sockets[0].message({type:'welcome',id:'account:verified',authenticated:true});
 assert.equal(client.state,'connected');assert.equal(client.send('create'),true);assert.equal(token.read(),'existing-guest');
 client.stop();client.start();sockets[1].open();sockets[1].message({type:'authError',message:'expired'});
 assert.equal(client.state,'unavailable');assert.equal(client.send('create'),false);clock.advance(20000);
 assert.equal(sockets.length,2);assert.equal(token.read(),'existing-guest');client.stop();
});
