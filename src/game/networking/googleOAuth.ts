/** Optional server-side Google OpenID Connect authorization-code flow.
 * Google verifies the user; this game neither requests nor stores Gmail passwords. */
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {OAuth2Client,type TokenPayload} from 'google-auth-library';

export const GOOGLE_FLOW_COOKIE='__Host-apex_google_flow';
const FLOW_MS=10*60000,MAX_FLOWS=512,MAX_EXCHANGES=4;
const AUTH='https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN='https://oauth2.googleapis.com/token';
const CALLBACK='/api/auth/google/callback';
type RawConfig={clientId?:string;clientSecret?:string;redirectUri?:string};
export type GoogleConfig={clientId:string;clientSecret:string;redirectUri:string};
export type GoogleExchange=(config:GoogleConfig,code:string,verifier:string)=>Promise<TokenPayload|null>;
const random=()=>randomBytes(32).toString('base64url');
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
function equal(a:string,b:string){
  const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);
}
export function googleConfig(origin:string|null,raw?:RawConfig):GoogleConfig|null{
 const id=raw?.clientId,secret=raw?.clientSecret,redirect=raw?.redirectUri;
 if(!origin||!id||!secret||!redirect||!/^https:\/\//.test(origin))return null;
 if(!/^[A-Za-z0-9_-]{4,180}\.apps\.googleusercontent\.com$/.test(id)||secret.length<8||secret.length>512||/\s/.test(secret)||redirect!==origin+CALLBACK)return null;
 try{const u=new URL(origin);if(u.origin!==origin||u.protocol!=='https:')return null;}catch{return null;}
 return {clientId:id,clientSecret:secret,redirectUri:redirect};
}
/** The official library verifies Google certificate signatures and audience.
 * The app additionally validates issuer, authorized party, strict expiry,
 * issued-at and its own one-time OIDC nonce. No email is used to bind accounts. */
export function verifiedGoogleSubject(config:GoogleConfig,payload:TokenPayload|null,nonce:string,now:number):string|null{
 if(!payload||!['https://accounts.google.com','accounts.google.com'].includes(payload.iss)||payload.aud!==config.clientId||(payload.azp&&payload.azp!==config.clientId))return null;
 if(!Number.isSafeInteger(payload.exp)||!Number.isSafeInteger(payload.iat)||payload.exp*1000<=now||payload.iat*1000>now+60000||payload.iat*1000<now-FLOW_MS-60000||payload.exp<=payload.iat)return null;
 if(typeof payload.nonce!=='string'||!equal(payload.nonce,nonce))return null;
 // Google subject is an opaque identifier (do not trust email/display name).
 if(typeof payload.sub!=='string'||!/^[\x21-\x7e]{1,255}$/.test(payload.sub))return null;
 return payload.sub;
}
export async function exchangeGoogleCode(config:GoogleConfig,code:string,verifier:string,request:typeof fetch=fetch,verifierClient?:Pick<OAuth2Client,'verifyIdToken'>):Promise<TokenPayload|null>{
 const body=new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,code,code_verifier:verifier,grant_type:'authorization_code',redirect_uri:config.redirectUri});
 const response=await request(TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'application/json'},body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)return null;
 const raw=await response.text();
 if(raw.length>128000)return null;
 const data=JSON.parse(raw);
 if(typeof data?.id_token!=='string'||data.id_token.length===0||data.id_token.length>20000)return null;
 // Never retain access/refresh tokens; we need only a signed authentication assertion.
 const client=verifierClient??new OAuth2Client({clientId:config.clientId,transporterOptions:{timeout:10000,retry:false}});
 const ticket=await client.verifyIdToken({idToken:data.id_token,audience:config.clientId});
 return ticket.getPayload()??null;
}

type Flow={cookieHash:string;verifier:string;nonce:string;expires:number;used?:boolean};
export function createGoogleOAuth(config:GoogleConfig,now:()=>number,exchange?:GoogleExchange){
 const flows=new Map<string,Flow>();
 const verifierClient=exchange?undefined:new OAuth2Client({clientId:config.clientId,transporterOptions:{timeout:10000,retry:false}});
 const redeem=exchange??((cfg,code,verifier)=>exchangeGoogleCode(cfg,code,verifier,fetch,verifierClient));
 let pending=0;
 function start(previousCookie?:string){
   for(const [key,flow] of flows)if(flow.expires<=now()||(previousCookie&&equal(flow.cookieHash,hash(previousCookie))))flows.delete(key);
   if(flows.size>=MAX_FLOWS)return null;
   const state=random(),cookie=random(),verifier=random(),nonce=random();
   flows.set(hash(state),{cookieHash:hash(cookie),verifier,nonce,expires:now()+FLOW_MS});
   const url=new URL(AUTH);
   url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:'code',scope:'openid',state,nonce,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account',access_type:'online'}).toString();
   return {url:url.href,cookie};
 }
 function consume(state:unknown,cookie:string){
   if(typeof state!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(state)||!/^[A-Za-z0-9_-]{43}$/.test(cookie))return null;
   const key=hash(state),flow=flows.get(key);
   if(!flow)return null;
   if(flow.expires<=now()){flows.delete(key);return null;}
   if(!equal(flow.cookieHash,hash(cookie)))return null;
   flows.delete(key);return flow;
 }
 async function complete(flow:Flow,code:unknown){
   if(flow.used||flow.expires<=now())return null;flow.used=true;
   if(typeof code!=='string'||code.length<1||code.length>4096||/[\x00-\x20\x7f]/.test(code)||pending>=MAX_EXCHANGES)return null;
   pending++;
   try{
     const payload=await redeem(config,code,flow.verifier);
     return verifiedGoogleSubject(config,payload,flow.nonce,now());
   }catch{return null;}
   finally{pending--;}
 }
 return {start,consume,complete,clear:()=>flows.clear()};
}
