import {readBuildIdentity} from '../game/buildIdentity';
export function BuildIdentity(){
 const info=readBuildIdentity();
 return <footer className="border-t border-slate-700 pt-3 text-[11px] text-slate-400 leading-relaxed" aria-label="Release build information">
  <strong className="text-amber-200">APEX FIRE · {info.version.toUpperCase()}</strong>
  <p>Build: <code className="text-slate-200">{info.buildId??'Unstamped development build'}</code></p>
  <p>Published source: {info.sourceCommit?<a className="text-cyan-300 break-all underline" href={'https://github.com/shivamkr03-s/apex-fire_-battle-royale-max/commit/'+info.sourceCommit} target="_blank" rel="noopener noreferrer"><code>{info.sourceCommit}</code></a>:<span>Not recorded for this build</span>}</p>
 </footer>;
}
