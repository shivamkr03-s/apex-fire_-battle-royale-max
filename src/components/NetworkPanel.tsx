import {useEffect,useRef,useState} from 'react';
import type {SettingsState} from '../game/types';
import {startArena} from '../game/networking/ArenaView';
import {loadout,type Snapshot} from '../game/networking/arena';
import {soundEngine} from '../game/audio';
import {ArenaReconnectPolicy, ARENA_HANDSHAKE_MS} from '../game/networking/reconnect';

export function NetworkPanel({name,settings,close,hero,outfit}:{name:string;hero:string;outfit:string;settings:SettingsState;close:()=>void}){
  const socket=useRef<WebSocket|null>(null);
  const host=useRef<HTMLDivElement|null>(null);
  const view=useRef<ReturnType<typeof startArena>|null>(null);
  const [id,identify]=useState('');
  const [code,setCode]=useState('');
  const [state,update]=useState<Snapshot>();
  const [status,setStatus]=useState('Connecting…');
  const [ping,setPing]=useState<number>();
  const [leaders,setLeaders]=useState<{name:string;wins:number;kills:number}[]>([]);
  const [connected,ready]=useState(false);
  const [unavailable,setUnavailable]=useState(false);
  const send=(type:string,data={})=>{
    if(socket.current?.readyState===1)socket.current.send(JSON.stringify({type,...data}));
  };
  useEffect(()=>{
    if(location.protocol==='file:'||window.__apexOffline){setStatus('Online rooms require the server. Run npm.cmd run dev and open http://127.0.0.1:3000.');return;}
    let stopped=false,retry=0,handshake=0;
    const policy=new ArenaReconnectPolicy();
    const connect=()=>{
      if(stopped)return;
      const s=socket.current=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/arena');
      handshake=window.setTimeout(()=>s.close(),ARENA_HANDSHAKE_MS);
      s.onopen=()=>send('hello',{name,hero,outfit,token:sessionStorage.getItem('af_guest') || localStorage.getItem('af_guest')});
      s.onmessage=e=>{
        if(stopped||socket.current!==s)return;
        let msg;try{msg=JSON.parse(e.data);}catch{return;}
        if(msg.type==='welcome'){
          clearTimeout(handshake);policy.welcomed();setUnavailable(false);
          sessionStorage.setItem('af_guest',msg.token);
          localStorage.setItem('af_guest',msg.token);
          identify(msg.id);ready(true);setLeaders(msg.leaders);
          setStatus('Connected');if(!msg.rejoined)update(undefined);
        }
        if(msg.type==='pong')setPing(Math.round(performance.now()-msg.time));
        if(msg.type==='echo')send('echo',{time:msg.time});
        if(msg.type==='error')setStatus(msg.message);
        if(msg.type==='left'){update(undefined);setLeaders(msg.leaders);setStatus('Connected');}
        if(msg.type==='state'){
          if(msg.phase==='playing')view.current?.receive(msg);
          update(msg);
        }
      };
      s.onclose=()=>{
        clearTimeout(handshake);
        if(stopped||socket.current!==s)return;
        ready(false);
        const delay=policy.nextDelay();
        if(delay===null){
          setUnavailable(true);
          setStatus('Online arena unavailable. A live arena server is required. Return to Lobby for bot matches.');
        }else{
          setStatus('Connection lost. Reconnecting...');
          retry=window.setTimeout(connect,delay);
        }
      };
    };
    connect();
    const clock=window.setInterval(()=>send('ping',{time:performance.now()}),1800);
    return ()=>{stopped=true;clearTimeout(retry);clearTimeout(handshake);clearInterval(clock);send('leave');socket.current?.close();};
  },[]);
  const playing=state?.phase==='playing' && !unavailable;
  useEffect(()=>{
    if(!playing || !host.current || !state)return;
    soundEngine.startMatchAmbience();
    view.current=startArena(host.current,state,id,settings,input=>send('input',{input}));
    return ()=>{view.current?.dispose();view.current=null;soundEngine.startLobbyAmbience();};
  },[playing,id]);
  const me=state?.players.find(p=>p.id===id);
  const touch=settings.controlScheme==='touch' || (settings.controlScheme==='auto' && navigator.maxTouchPoints>0);
  const ctl=view.current?.control;
  return <section className="arena fixed inset-0 z-50 bg-slate-950 grid place-items-center">
    <div ref={host} className="absolute inset-0"/>
    {playing && me && state ? <>
      <div className="pointer-events-none absolute top-3 bg-black/75 px-4 py-2 text-center font-bold">
        <span className="text-amber-300">{state.score.Amber}</span>　R{state.round}　{Math.ceil(state.remaining)}s　<span className="text-cyan-300">{state.score.Cyan}</span>　{ping??'–'} ms<br/>
        {!connected?status:state.countdown>0?'Starting in '+Math.ceil(state.countdown):me.hp?me.team+' team':'Eliminated · Wait for next round'}
      </div>
      <div className="pointer-events-none text-white text-xl absolute">＋</div>
      <div className="absolute bottom-3 flex items-center gap-2 text-sm bg-slate-950/85 p-2">
        HP {me.hp} · {me.healing?'Healing':me.reload?'Reloading':loadout[me.slot].name+' '+me.ammo[me.slot]+'/'+me.reserve[me.slot]}
        <button onClick={()=>{if(ctl)ctl.slot=1-me.slot;}}>Swap</button>
        <button onClick={()=>{if(ctl)ctl.heal=true;}}>Heal {me.meds}</button>
      </div>
      {touch && <div className="absolute right-2 bottom-20 grid grid-cols-2 gap-2">
        <button onClick={()=>{if(ctl)ctl.jump=true;}}>Jump</button>
        <button onClick={()=>{if(ctl)ctl.crouch=!ctl.crouch;}}>Crouch</button>
        <button onClick={()=>{if(ctl)ctl.reload=true;}}>Reload</button>
        <button onClick={()=>{if(ctl)ctl.aim=!ctl.aim;}}>Aim</button>
        <button onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);if(ctl)ctl.fire=true;}}
          onLostPointerCapture={()=>{if(ctl)ctl.fire=false;}}>Fire</button>
      </div>}
      <button className="absolute top-3 right-2" onClick={()=>send('leave')}>Leave</button>
    </> :
    <div className="relative w-[min(94vw,530px)] p-6 max-h-[94dvh] overflow-y-auto bg-slate-900 border-t-2 border-amber-400 space-y-4">
      <button className="float-right" onClick={close}>Lobby</button>
      <h2 className="text-2xl font-black uppercase italic">Online arena</h2>
      <p className="text-cyan-200 text-sm">{status} {ping!=null && connected && ' · '+ping+' ms'}</p>
      {unavailable ? <div role="alert" className="rounded border border-amber-400/30 p-4 text-sm">Online rooms are not available on this connection. Your local bot matches still work. <button className="mt-3 block font-bold text-amber-300" onClick={close}>Return to lobby</button></div> : !state ? <>
        <p>Mill Yard · First team to win two rounds. Quick duel pairs two guests. Private rooms support 2–8 players.</p>
        <div className="flex gap-2"><button disabled={!connected} onClick={()=>send('quick')}>Quick duel</button>
        <button disabled={!connected} onClick={()=>send('create')}>Create private room</button></div>
        <form className="flex gap-2" onSubmit={e=>{e.preventDefault();send('join',{code});}}>
          <input placeholder="Room code" aria-label="Room code" className="bg-slate-950 p-3 w-40 uppercase" maxLength={6} value={code} onChange={e=>setCode(e.target.value.trim().toUpperCase())}/>
          <button disabled={!connected || code.length!==6}>Join</button>
        </form>
        {connected && <><h3 className="text-amber-300">Leaderboard</h3>
          {leaders.length===0 && <p>No completed games yet.</p>}
          {leaders.map((l,i)=><p key={i}>{i+1}. {l.name}　{l.wins} wins · {l.kills} eliminations</p>)}</>}
      </> : <>
        <h3 className="text-amber-300 text-xl font-bold">{state.winner?state.winner+' wins · '+state.score.Amber+' – '+state.score.Cyan:'Room '+state.code}</h3>
        {!state.winner && <p>Waiting for players. Share the code with guests on this server. On mobile, drag left to move and right to look.</p>}
        {state.players.map(p=><div key={p.id}>{p.team} · {p.name}{p.id===id?' (you)':''} · {p.kills} kills · {p.damage} damage</div>)}
        {state.host===id && !state.winner && <button disabled={state.players.length<2 || !connected} onClick={()=>send('start')}>Start round</button>}
        <button onClick={()=>send('leave')}>{state.winner?'Back to arena':'Leave room'}</button>
      </>}
    </div>}
  </section>;
}