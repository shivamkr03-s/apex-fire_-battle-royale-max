import {TouchOwner} from '../game/touchInput';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import type {SettingsState} from '../game/types';
import {startArena} from '../game/networking/ArenaView';
import {loadout,type Snapshot} from '../game/networking/arena';
import {soundEngine} from '../game/audio';
import {ArenaClientSession,createGuestTokenStore,type ArenaClientStatus} from '../game/networking/clientSession';
import {rankDivision,type RankSummary,type LeaderboardEntry} from '../game/networking/ranking';
import {currentArenaEndpoint,arenaGuestKey} from '../game/networking/endpoint';
import {accountApiBase} from '../game/networking/accountClient';
import {OnlineAccountPanel,useOnlineAccount} from './OnlineAccountPanel';

export function NetworkPanel({name,settings,close,hero,outfit}:{name:string;hero:string;outfit:string;settings:SettingsState;close:()=>void}){
  const endpoint=currentArenaEndpoint();
  const accountBase=typeof window==='undefined'?null:accountApiBase(window.location,endpoint,window.__apexOffline);
  const account=useOnlineAccount(accountBase);
  const accountId=account.state.account?.id;
  const session=useRef<ArenaClientSession|null>(null);
  const activeViewCode=useRef('');
  const host=useRef<HTMLDivElement|null>(null);
  const view=useRef<ReturnType<typeof startArena>|null>(null);
  const [id,identify]=useState('');
  const [code,setCode]=useState('');
  const [state,update]=useState<Snapshot>();
  const [status,setStatus]=useState('Connecting…');
  const [ping,setPing]=useState<number>();
  const [leaders,setLeaders]=useState<LeaderboardEntry[]>([]);
  const [rank,setRank]=useState<RankSummary>();
  const [connection,setConnection]=useState<ArenaClientStatus>('connecting');
  const connected=connection==='connected'&&!account.busy&&account.state.phase!=='checking';
  const [mayRetry,setMayRetry]=useState(false);
  const fireOwner=useRef(new TouchOwner());
  const unavailable=connection==='unavailable';
  const send=(type:string,data={})=>session.current?.send(type,data)??false;
  useEffect(()=>{
    setConnection('connecting');setStatus('Connecting…');setPing(undefined);update(undefined);identify('');setLeaders([]);setRank(undefined);
    if(account.state.phase==='checking'){setStatus('Checking account server…');return;}
    if(!endpoint){setConnection('unavailable');setStatus('This static release has no live arena server. Local bot matches are available.');return;}
    setMayRetry(true);
    const token=createGuestTokenStore(arenaGuestKey(endpoint,window.location.host),[()=>window.sessionStorage,()=>window.localStorage]);
    const client=new ArenaClientSession({endpoint,identity:{name,hero,outfit},token,account:!!accountId,
      onStatus:next=>{
        setConnection(next);if(next!=='connected'){view.current?.setConnectionActive(false);fireOwner.current.reset();setPing(undefined);if(document.pointerLockElement&&host.current?.contains(document.pointerLockElement))document.exitPointerLock();}
        setStatus(({connecting:'Connecting…',syncing:'Restoring room state…',connected:'Connected',reconnecting:'Connection lost. Reconnecting…',unavailable:'Online arena unavailable. A live arena server is required.'})[next]);
      },
      onMessage:msg=>{
        if(msg.type==='welcome'){
          identify(msg.id);setLeaders(Array.isArray(msg.leaders)?msg.leaders:[]);setRank(msg.rank);
          if(!msg.rejoined)update(undefined);
        }else if(msg.type==='pong'){if(Number.isFinite(msg.time))setPing(Math.max(0,Math.round(performance.now()-msg.time)));}
        else if(msg.type==='error')setStatus(msg.message);
        else if(msg.type==='left'){update(undefined);setLeaders(Array.isArray(msg.leaders)?msg.leaders:[]);setRank(msg.rank);setStatus('Connected');}
        else if(msg.type==='rating'){setLeaders(Array.isArray(msg.leaders)?msg.leaders:[]);setRank(msg.rank);}
        else if(msg.type==='state'){
          if(msg.phase==='playing'&&activeViewCode.current===msg.code)view.current?.receive(msg);
          update(msg);
        }
      }
    });
    session.current=client;client.start();
    return ()=>{client.stop();session.current=null;};
  },[endpoint,account.state.phase,accountId]);
  const retry=()=>{update(undefined);setPing(undefined);setStatus('Connecting…');session.current?.start();};
  const playing=state?.phase==='playing' && !unavailable;
  useEffect(()=>{
    if(!playing || !host.current || !state || !state.players.some(p=>p.id===id))return;
    soundEngine.startMatchAmbience();
    view.current=startArena(host.current,state,id,settings,input=>send('input',{input}));
    activeViewCode.current=state.code;view.current.setConnectionActive(connected);
    return ()=>{view.current?.dispose();view.current=null;activeViewCode.current='';soundEngine.startLobbyAmbience();};
  },[playing,id,state?.code]);
  useEffect(()=>{view.current?.setConnectionActive(connected);if(!connected||!playing)fireOwner.current.reset();},[connected,playing]);
  const me=state?.players.find(p=>p.id===id);
  const touch=settings.controlScheme==='touch' || (settings.controlScheme==='auto' && typeof navigator!=='undefined'&&navigator.maxTouchPoints>0);
  const ctl=view.current?.control;
  const endFire=(e:PointerEvent<HTMLButtonElement>)=>{if(fireOwner.current.end(e.pointerId)&&view.current)view.current.control.fire=false;};
  return <section className="arena fixed inset-0 z-50 bg-slate-950 grid place-items-center">
    <div ref={host} className="absolute inset-0"/>
    {playing && me && state ? <>
      <div className="pointer-events-none absolute top-3 bg-black/75 px-4 py-2 text-center font-bold">
        <span className="text-amber-300">{state.score.Amber}</span>　R{state.round}　{Math.ceil(state.remaining)}s　<span className="text-cyan-300">{state.score.Cyan}</span>　{ping??'–'} ms<br/>
        {!connected?status:state.countdown>0?'Starting in '+Math.ceil(state.countdown):me.hp?me.team+' team':'Eliminated · Wait for next round'}
      </div>
      <div className="pointer-events-none text-white text-xl absolute">＋</div>
      <div className="online-health absolute bottom-3 flex items-center gap-2 text-sm bg-slate-950/85 p-2">
        HP {me.hp} · {me.healing?'Healing':me.reload?'Reloading':loadout[me.slot].name+' '+me.ammo[me.slot]+'/'+me.reserve[me.slot]}
        <button disabled={!connected} onClick={()=>{if(ctl)ctl.slot=1-me.slot;}}>Swap</button>
        <button disabled={!connected} onClick={()=>{if(ctl)ctl.heal=true;}}>Heal {me.meds}</button>
      </div>
      {touch && <div className="online-touch-actions absolute right-2 bottom-20 grid grid-cols-2 gap-2">
        <button disabled={!connected} onClick={()=>{if(ctl)ctl.jump=true;}}>Jump</button>
        <button disabled={!connected} onClick={()=>{if(ctl)ctl.crouch=!ctl.crouch;}}>Crouch</button>
        <button disabled={!connected} onClick={()=>{if(ctl)ctl.reload=true;}}>Reload</button>
        <button disabled={!connected} onClick={()=>{if(ctl)ctl.aim=!ctl.aim;}}>Aim</button>
        <button disabled={!connected} aria-label="Fire" onPointerDown={e=>{if(!connected||!fireOwner.current.begin(e.pointerId))return;try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}if(ctl)ctl.fire=true;}}
          onPointerUp={endFire} onPointerCancel={endFire} onLostPointerCapture={endFire}>Fire</button>
      </div>}
      <button className="absolute top-3 right-2" onClick={()=>connected?send('leave'):close()}>{connected?'Leave':'Lobby'}</button>
      {!connected&&<ConnectionOverlay status={connection} onLobby={close}/>}
    </> :
    <div className="relative w-[min(94vw,530px)] p-6 max-h-[94dvh] overflow-y-auto bg-slate-900 border-t-2 border-amber-400 space-y-4">
      <button className="float-right" onClick={close}>Lobby</button>
      <h2 className="text-2xl font-black uppercase italic">Online arena</h2>
      <p role="status" aria-live="polite" className="text-cyan-200 text-sm">{status} {ping!=null && connected && ' · '+ping+' ms'}</p>
      {!state&&<OnlineAccountPanel {...account}/>}
      {unavailable ? <div role="alert" className="rounded border border-amber-400/30 p-4 text-sm">Online rooms are not available on this connection. Your local bot matches still work. {mayRetry&&<button className="mt-3 block font-bold text-cyan-300" onClick={retry}>Retry connection</button>} <button className="mt-3 block font-bold text-amber-300" onClick={close}>Return to lobby</button></div> : !state ? <>
        <p>Mill Yard · First team to win two rounds. Ranked quick duel pairs two online players; private rooms are casual and do not change rating.</p>
        {rank&&<div className="rounded-lg border border-cyan-800 bg-slate-950 p-3"><span className="text-xs uppercase tracking-[.18em] text-cyan-300">Online skill rating</span><div className="text-xl font-bold">{rankDivision(rank.rating,rank.rankedMatches)} · {rank.rating}</div><div className="text-xs text-slate-400">{rank.rankedMatches} ranked duels · {rank.matches} total matches</div></div>}
        <div className="flex gap-2"><button disabled={!connected} onClick={()=>send('quick')}>Ranked quick duel</button>
        <button disabled={!connected} onClick={()=>send('create')}>Create private room</button></div>
        <form className="flex gap-2" onSubmit={e=>{e.preventDefault();if(connected&&/^[A-F0-9]{6}$/.test(code))send('join',{code});}}>
          <input placeholder="Room code" aria-label="Room code" className="bg-slate-950 p-3 w-40 uppercase" maxLength={6} value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,6))}/>
          <button disabled={!connected || code.length!==6}>Join</button>
        </form>
        {connected && <><h3 className="text-amber-300">Leaderboard</h3>
          {leaders.length===0 && <p>No completed games yet.</p>}
          {leaders.map((l,i)=><div key={i} className="flex justify-between gap-2 border-b border-slate-800 py-2 text-sm"><span>{i+1}. {l.name}<small className="block text-slate-400">{l.wins} wins · {l.rankedMatches??0} ranked</small></span><span className="text-right text-cyan-200">{rankDivision(l.rating??1000,l.rankedMatches??0)}<small className="block">{l.rating??1000}</small></span></div>)}</>}
      </> : <>
        <h3 className="text-amber-300 text-xl font-bold">{state.winner?state.winner+' wins · '+state.score.Amber+' – '+state.score.Cyan:'Room '+state.code}</h3>
        {!state.winner && <p>Waiting for players. Share the code with players on this server. On mobile, drag left to move and right to look.</p>}
        {state.winner&&rank&&<p className="text-cyan-200">Online rating: {rank.rating} · {rankDivision(rank.rating,rank.rankedMatches)}</p>}
        {state.players.map(p=><div key={p.id}>{p.team} · {p.name}{p.id===id?' (you)':''} · {p.kills} kills · {p.damage} damage</div>)}
        {state.host===id && !state.winner && <button disabled={state.players.length<2 || !connected} onClick={()=>send('start')}>Start round</button>}
        <button onClick={()=>connected?send('leave'):close()}>{!connected?'Return to lobby':state.winner?'Back to arena':'Leave room'}</button>
      </>}
    </div>}
  </section>;
}
export function ConnectionOverlay({status,onLobby}:{status:ArenaClientStatus;onLobby:()=>void}){
 return <div className="arena-reconnect-overlay"><section role="status" aria-live="polite"><small>ONLINE SESSION / LIVE SERVER</small><h2>{status==='syncing'?'Restoring room state':'Connection interrupted'}</h2><p>Controls are suspended until the server confirms the current room. Online play requires a connection; your local bot matches remain separate.</p><button type="button" onClick={onLobby}>Return to local lobby</button><small>Leaving while disconnected cannot confirm immediate room departure.</small></section></div>;
}
