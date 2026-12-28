import {useEffect,useRef,useState,type FormEvent} from 'react';
import {accountRequest,beginGoogleSignIn,type OnlineAccount} from '../game/networking/accountClient';

export type AccountState={phase:'checking'|'available'|'disabled';account:OnlineAccount|null;googleAvailable?:boolean};
export function useOnlineAccount(base:string|null){
  const [state,setState]=useState<AccountState>({phase:base?'checking':'disabled',account:null});
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>{
    const marker=typeof window==='undefined'?'':window.location.hash;
    if(marker==='#account-google'||marker==='#account-google-failed'){
      window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);
      setMessage(marker==='#account-google-failed'?'Google sign-in was not completed. Try again.':'');
    }else setMessage('');
    if(!base){setState({phase:'disabled',account:null});return;}
    const controller=new AbortController();pending.current=controller;
    setState({phase:'checking',account:null});
    accountRequest(base,'session',undefined,controller.signal).then(reply=>{
      if(!controller.signal.aborted)setState({phase:'available',account:reply.account,googleAvailable:reply.googleAvailable===true});
    }).catch(()=>{if(!controller.signal.aborted)setState({phase:'disabled',account:null});});
    return ()=>{pending.current?.abort();pending.current=null;};
  },[base]);
  async function mutate(operation:'login'|'register'|'logout',credentials?:{handle:string;password:string}){
    if(!base||busy||state.phase!=='available')return;
    const controller=new AbortController();pending.current=controller;
    setBusy(true);setMessage('');
    try{
      const reply=await accountRequest(base,operation,credentials,controller.signal);
      if(!controller.signal.aborted){setState({phase:'available',account:reply.account,googleAvailable:reply.googleAvailable===true});setMessage(operation==='logout'?'Signed out. Guest play is still available.':'Account verified. Your online rating belongs to this account.');}
    }catch(error){
      if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Account request failed.');
    }finally{if(!controller.signal.aborted)setBusy(false);}
  }
  async function signInGoogle(){
    if(!base||busy||state.phase!=='available'||!state.googleAvailable||state.account)return;
    const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
    try{
      const url=await beginGoogleSignIn(base,controller.signal);
      if(!controller.signal.aborted)window.location.assign(url);
    }catch(error){if(!controller.signal.aborted){setBusy(false);setMessage(error instanceof Error?error.message:'Google sign-in unavailable.');}}
  }
  return {state,message,busy,mutate,signInGoogle};
}

export function OnlineAccountPanel({state,message,busy,mutate,signInGoogle}:ReturnType<typeof useOnlineAccount>){
  const [mode,setMode]=useState<'login'|'register'>('login');
  const [handle,setHandle]=useState('');
  const [password,setPassword]=useState('');
  const submit=(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(busy)return;
    const details={handle,password};
    setPassword('');void mutate(mode,details);
  };
  return <section className="online-account-panel" aria-label="Online account">
    <small>ONLINE PROFILE · SERVER AUTHENTICATION</small>
    {state.phase==='disabled'?<p>Account sign-in is unavailable on this build. It needs the game's same-origin account server. Google sign-in also needs a configured server. No password is requested here; local play remains available.</p>:
      state.phase==='checking'?<p role="status">Checking the account server…</p>:
      state.account?<><h3>Signed in as {state.account.handle}</h3><p>Your online arena rating follows this account. Local cosmetics, currency and bot progress stay on this device.</p><button type="button" disabled={busy} onClick={()=>void mutate('logout')}>Sign out</button></>:
      <><h3>{mode==='login'?'Sign in':'Create an account'}</h3>
        <p>Use a separate username and password to keep your online arena identity. Guest online play does not require an account.</p>
        <form onSubmit={submit}>
          <label>Player handle<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} pattern="[A-Za-z0-9_]{3,20}" maxLength={20} minLength={3} value={handle} onChange={e=>setHandle(e.target.value)} required disabled={busy}/></label>
          <label>Password<input type="password" autoComplete={mode==='register'?'new-password':'current-password'} autoCapitalize="none" minLength={10} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} required disabled={busy}/></label>
          <button type="submit" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in':'Register'}</button>
          <button type="button" disabled={busy} onClick={()=>{setPassword('');setMode(mode==='login'?'register':'login');}}>{mode==='login'?'Create account instead':'Use an existing account'}</button>
        </form>
        {state.googleAvailable?<button type="button" className="google-signin" disabled={busy} onClick={()=>void signInGoogle()}>Continue with Google</button>:<small>Google sign-in is unavailable until the server has a configured OAuth client.</small>}
        <small>Handles: 3–20 letters, digits or underscores. Use a unique password of at least 10 characters (maximum 128 UTF-8 bytes); recovery is not yet provided.</small>
      </>}
    {!!message&&<p role="status" aria-live="polite">{message}</p>}
  </section>;
}
