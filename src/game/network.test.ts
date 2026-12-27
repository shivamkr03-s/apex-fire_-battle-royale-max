import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {installRooms} from './networking/rooms';
import {Arena, idleInput, validateInput, type Snapshot} from './networking/arena';
import type {RankSummary} from './networking/ranking';

test('room validates appearance and keeps it on round start',()=>{
  const a=new Arena('ABCDEF','one',[]);
  a.join('one','Ranger','phantom','coast_ranger');
  a.join('two','Guest','missing','missing');
  a.start('one');
  assert.equal(a.state.players[0].outfit,'coast_ranger');
  assert.equal(a.state.players[1].outfit,undefined);
});

test('authoritative simulation caps movement, rejects stale frames, applies cover and scores two rounds',()=>{
  const cover={id:'test',minX:-15,maxX:15,minZ:-.2,maxZ:.2,maxY:4};
  const a=new Arena('ABCDEF','one',[cover]);
  a.join('one','Alex');a.join('two','Lee');
  assert.equal(a.start('two'),false);a.start('one');
  const cmd={...idleInput(Math.PI),seq:1,fire:true,aim:true};
  assert.equal(validateInput({...cmd,pitch:NaN}),undefined);
  assert.equal(validateInput({...cmd,forward:100})?.forward,1);
  assert.equal(a.submit('one',cmd),true);assert.equal(a.submit('one',cmd),false);
  for(let k=0;k<85;k++)a.step();
  assert.equal(a.state.players[1].hp,200);
  assert.ok(a.state.players[0].shots>0);
  cover.maxY=.1;
  for(let seq=2;seq<550;seq++){
    a.submit('one',{...cmd,seq});a.step();
  }
  assert.equal(a.state.winner,'Amber');
  assert.equal(a.state.players[0].kills,2);
  assert.equal(a.state.phase,'finished');
});

test('separate WebSocket guests reconnect, finish casual rooms and match a persistent rated quick duel', {timeout:50000},async()=>{
  const server=http.createServer();
  const status=installRooms(server,':memory:');
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='ws://127.0.0.1:'+(server.address() as AddressInfo).port+'/arena';
  const clients:WebSocket[]=[];
  const connect=async(name:string,token?:string)=>{
    const socket=new WebSocket(url);clients.push(socket);
    const send=(type:string,extra={})=>socket.send(JSON.stringify({type,...extra}));
    let state:Snapshot|undefined,rank:RankSummary|undefined,lastError:string|undefined;
    const welcome=await new Promise<{id:string;token:string;rejoined:boolean}>((resolve,reject)=>{
      socket.onopen=()=>send('hello',{name,token});
      socket.onerror=()=>reject(Error('socket error'));
      socket.onmessage=e=>{
        const msg=JSON.parse(e.data.toString());
        if(msg.type==='welcome')resolve(msg);
        if(msg.type==='state')state=msg;
        if(msg.type==='welcome'||msg.type==='left'||msg.type==='rating')rank=msg.rank;
        if(msg.type==='left')state=undefined;
        if(msg.type==='error')lastError=msg.message;
      };
    });
    return {socket,send,welcome,get state(){return state;},get rank(){return rank;},get lastError(){return lastError;}};
  };
  async function until(check:()=>unknown){
    for(let i=0;i<350;i++){
      if(check())return;
      await new Promise(r=>setTimeout(r,35));
    }
    throw Error('timed out waiting for room');
  }
  let timer:ReturnType<typeof setInterval>|undefined;
  try{
    const a=await connect('One'),b=await connect('Two');
    assert.notEqual(a.welcome.id,b.welcome.id);
    a.send('create');await until(()=>a.state?.code);
    b.send('join',{code:a.state!.code});await until(()=>a.state?.players.length===2);
    assert.equal(status().playersOnline,2);
    b.socket.close();
    await until(()=>status().playersOnline===1);
    const c=await connect('Two',b.welcome.token);
    assert.equal(c.welcome.rejoined,true);
    a.send('start');
    let seq=0;
    timer=setInterval(()=>{
      if(a.socket.readyState===1)a.send('input',{input:{...idleInput(Math.PI),fire:true,aim:true,forward:seq<57?1:0,seq:++seq,x:999,hp:999,damage:999}});
      if(c.socket.readyState===1)c.send('ping');
    },40);
    await until(()=>c.state?.phase==='finished');
    const first=c.state!.players[0];
    assert.equal(first.kills,2);
    assert.equal(first.damage,400);
    assert.equal(first.hp,200);
    assert.equal(first.x,-4);
    assert.equal(c.state!.winner,'Amber');
    await until(()=>a.rank?.matches===1&&c.rank?.matches===1);
    assert.equal(a.rank!.rating,1000);assert.equal(a.rank!.rankedMatches,0);
    clearInterval(timer);a.send('leave');c.send('leave');await until(()=>!a.state&&!c.state);
    a.send('quick');await until(()=>a.state?.phase==='waiting');
    c.send('join',{code:a.state!.code});await until(()=>c.lastError?.includes('quick matchmaking'));
    c.send('quick');await until(()=>a.state?.phase==='playing'&&c.state?.phase==='playing');
    seq=0;timer=setInterval(()=>{
      if(a.socket.readyState===1)a.send('input',{input:{...idleInput(Math.PI),fire:true,aim:true,forward:seq<57?1:0,seq:++seq}});
      if(c.socket.readyState===1)c.send('ping');
    },40);
    await until(()=>c.state?.phase==='finished');await until(()=>a.rank?.rankedMatches===1&&c.rank?.rankedMatches===1);
    assert.equal(a.rank!.rating,1012);assert.equal(c.rank!.rating,988);assert.equal(a.rank!.matches,2);
    console.log('verified',seq,'rated client updates, score',c.state!.score,'ratings',a.rank!.rating,c.rank!.rating);
  }finally{
    clearInterval(timer);clients.forEach(c=>c.close());server.close();
  }
});