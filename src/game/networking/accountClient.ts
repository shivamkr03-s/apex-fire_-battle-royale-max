/** Same-origin account requests only. Never send a password or a cookie to a
 * configured cross-origin arena, static release, arbitrary URL or file page. */
export type OnlineAccount={id:string;handle:string};
export type AccountReply={available:true;account:OnlineAccount|null;googleAvailable?:true};
export type AccountOperation='session'|'register'|'login'|'logout';
export function accountApiBase(locationLike:Pick<Location,'protocol'|'host'>,arena:string|null,offline=false):string|null{
  if(!arena||offline||!['https:','http:'].includes(locationLike.protocol))return null;
  const protocol=locationLike.protocol;
  if(protocol==='http:'&&!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(locationLike.host))return null;
  try{
    const u=new URL(arena);
    if(u.host!==locationLike.host||u.protocol!==(protocol==='https:'?'wss:':'ws:')||u.pathname!=='/arena'||u.username||u.password||u.search||u.hash)return null;
    return protocol+'//'+locationLike.host+'/api/auth';
  }catch{return null;}
}
export class AccountError extends Error{
  constructor(message:string,readonly status:number){super(message);}
}
const valid=(v:unknown):v is OnlineAccount=>{
  const a=v as OnlineAccount|undefined;
  return !!a&&typeof a.id==='string'&&/^[A-Za-z0-9_-]{22}$/.test(a.id)&&typeof a.handle==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(a.handle);
};
export async function accountRequest(base:string,operation:AccountOperation,credentials?:{handle:string;password:string},signal?:AbortSignal,request:typeof fetch=fetch):Promise<AccountReply>{
  // The caller already derives base from accountApiBase; defend against future
  // accidental reuse on an unrelated browser origin as well.
  if(typeof window!=='undefined'&&base!==window.location.origin+'/api/auth')throw new AccountError('Account server does not match this game origin.',0);
  const post=operation!=='session';
  const response=await request(base+'/'+operation,{method:post?'POST':'GET',credentials:'same-origin',
    redirect:'error',cache:'no-store',signal,
    ...(post?{headers:{'Content-Type':'application/json'},body:JSON.stringify(credentials??{})}:{})});
  if(!response.headers.get('Content-Type')?.toLowerCase().includes('application/json'))throw new AccountError('Account server unavailable.',response.status);
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw new AccountError(typeof data?.error==='string'?data.error:'Account request failed.',response.status);
  if(data?.available!==true||!(data.account===null||valid(data.account)))throw new AccountError('Account server returned an invalid reply.',response.status);
  return {available:true,account:data.account,...(data.googleAvailable===true?{googleAvailable:true}:{})};
}

/** Server-created URL must still match Google's fixed HTTPS authorization endpoint.
 * No credentials, redirects to other providers, or configurable user URL. */
export async function beginGoogleSignIn(base:string,signal?:AbortSignal,request:typeof fetch=fetch):Promise<string>{
  if(typeof window!=='undefined'&&base!==window.location.origin+'/api/auth')throw new AccountError('Account server does not match this game origin.',0);
  const response=await request(base+'/google/start',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',signal,headers:{'Content-Type':'application/json'},body:'{}'});
  if(!response.headers.get('Content-Type')?.toLowerCase().includes('application/json'))throw new AccountError('Google sign-in unavailable.',response.status);
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw new AccountError(typeof data?.error==='string'?data.error:'Google sign-in unavailable.',response.status);
  try{
    const url=new URL(data?.url);
    if(url.origin!=='https://accounts.google.com'||url.pathname!=='/o/oauth2/v2/auth'||url.username||url.password||url.hash||url.searchParams.get('response_type')!=='code'||url.searchParams.get('scope')!=='openid'||url.searchParams.get('redirect_uri')!==base+'/google/callback'||url.searchParams.get('code_challenge_method')!=='S256'||!['state','nonce','code_challenge'].every(k=>/^[A-Za-z0-9_-]{43}$/.test(url.searchParams.get(k)??'')))throw Error('invalid endpoint');
    return url.href;
  }catch{throw new AccountError('The account server returned an invalid Google sign-in URL.',response.status);}
}
