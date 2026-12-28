export type BuildIdentity={version:'V4 Visual Preview';buildId:string|null;sourceCommit:string|null};
export function readBuildIdentity(raw:unknown=typeof window!=='undefined'?window.__apexBuildInfo:undefined):BuildIdentity{
 const x=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};
 return {version:'V4 Visual Preview',buildId:typeof x.buildId==='string'&&/^[0-9a-f]{16}$/.test(x.buildId)?x.buildId:null,
  sourceCommit:typeof x.sourceCommit==='string'&&/^[0-9a-f]{40}$/.test(x.sourceCommit)?x.sourceCommit:null};
}
