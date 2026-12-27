import { Component, type ReactNode } from 'react';

export type RecoveryMode = 'graphics' | 'startup';
export function recoveryMode(error:unknown):RecoveryMode {
  const message=error instanceof Error?error.message:String(error??'');
  return /webgl|graphics context|gpu context|context lost/i.test(message)?'graphics':'startup';
}
export function selectRecoveryPreset(storage:Pick<Storage,'getItem'|'setItem'>):void {
  const key='apex_fire_settings_v1';
  let saved:Record<string,unknown>={};
  try {
    const value=JSON.parse(storage.getItem(key)||'{}');
    if(value && typeof value==='object'&&!Array.isArray(value))saved=value;
  }catch{ /* Preserve gameplay profile; only preferences are changed. */ }
  storage.setItem(key,JSON.stringify({...saved,graphicsPreset:'low',resolutionScale:0,frameLimit:30}));
}
export function RecoveryScreen({mode,retry,low}:{mode:RecoveryMode;retry:()=>void;low:()=>void}){
  const graphics=mode==='graphics';
  return <main role="alert" className="recovery-shell">
    <section className="recovery-card">
      <p className="recovery-eyebrow">APEX FIRE / COASTAL COMMAND</p>
      <div className="recovery-badge">{graphics?'GRAPHICS CHECK':'STARTUP CHECK'}</div>
      <h1>{graphics?'3D graphics unavailable':'The game could not start'}</h1>
      <p>{graphics?'This browser could not create a WebGL graphics context. Apex Fire needs working WebGL 2 to render the 3D lobby and matches.':'An unexpected loading problem interrupted startup. Your saved profile and progress have not been reset.'}</p>
      <div className="recovery-guidance">
        <h2>Try this</h2>
        <ul><li>Open the game in an up-to-date Chrome, Edge or Safari browser, rather than an embedded preview.</li>
        <li>Make sure graphics acceleration is available and close other graphics-heavy tabs.</li>
        <li>Try Low graphics if a supported device is short on graphics memory.</li></ul>
      </div>
      <div className="recovery-actions"><button type="button" onClick={retry}>Retry</button><button type="button" onClick={low}>Retry with Low graphics</button></div>
      <small>Settings changes do not delete your saved progress. Low graphics cannot enable WebGL on unsupported browsers.</small>
    </section>
  </main>;
}
export class GraphicsRecoveryBoundary extends Component<{children:ReactNode},{mode:RecoveryMode|null}>{
  state:{mode:RecoveryMode|null}={mode:null};
  static getDerivedStateFromError(error:unknown){return {mode:recoveryMode(error)};}
  render(){
    if(this.state.mode)return <RecoveryScreen mode={this.state.mode} retry={()=>window.location.reload()} low={()=>{try{selectRecoveryPreset(window.localStorage)}catch{}window.location.reload()}}/>;
    return this.props.children;
  }
}
