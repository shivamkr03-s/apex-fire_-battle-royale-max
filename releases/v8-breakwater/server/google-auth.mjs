// Optional, owner-configured OpenID Connect sign-in. Only identity scope;
// Google passwords, email addresses, access tokens and refresh tokens are
// never stored or requested by this game.
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto'
const random=()=>randomBytes(32).toString('base64url')
const hash=v=>createHash('sha256').update(v).digest('base64url')
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const ttl=5*60*1000
const tokenRE=/^[A-Za-z0-9_-]{43}$/
const callbackPath='/api/auth/google/callback'
export function googleConfig(env,base){
 const clientId=env.APEX_GOOGLE_CLIENT_ID,clientSecret=env.APEX_GOOGLE_CLIENT_SECRET
 const redirectUri=base.origin+callbackPath
 if(base.protocol!=='https:'||typeof clientId!=='string'||!clientId.endsWith('.apps.googleusercontent.com')||!clientSecret||env.APEX_GOOGLE_REDIRECT_URI&&env.APEX_GOOGLE_REDIRECT_URI!==redirectUri)return null
 return {clientId,clientSecret,redirectUri}
}
export async function googleProvider(config){
 const {OAuth2Client}=await import('google-auth-library')
 const verifier=new OAuth2Client(config.clientId)
 return async ({code,codeVerifier,nonce})=>{
  const request=new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:config.redirectUri,code_verifier:codeVerifier,grant_type:'authorization_code'})
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:request,redirect:'error',signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('Google exchange failed')
  const {id_token:token}=await response.json()
  if(typeof token!=='string'||token.length>16384)throw Error('Missing ID token')
  const ticket=await verifier.verifyIdToken({idToken:token,audience:config.clientId})
  const payload=ticket.getPayload()
  if(!payload||!equal(payload.nonce,nonce)||payload.azp&&payload.azp!==config.clientId||typeof payload.sub!=='string'||payload.sub.length<1||payload.sub.length>255)throw Error('Identity verification failed')
  return payload.sub
 }
}
export function googleAccount(db,subject,newId){
 const select=()=>db.prepare('SELECT a.id,a.handle FROM google_identities g JOIN accounts a ON a.id=g.account_id WHERE g.subject=?').get(subject)
 const existing=select();if(existing)return existing
 db.exec('BEGIN IMMEDIATE')
 try{
  const found=select();if(found){db.exec('COMMIT');return found}
  let a
  for(let i=0;i<8;i++){
   const id=newId(),handle='Google_'+randomBytes(6).toString('hex')
   if(db.prepare('INSERT OR IGNORE INTO accounts(id,handle,salt,verifier) VALUES(?,?,NULL,NULL)').run(id,handle).changes){a={id,handle};break}
  }
  if(!a)throw Error('Could not allocate player')
  db.prepare('INSERT INTO google_identities(subject,account_id) VALUES(?,?)').run(subject,a.id)
  db.exec('COMMIT');return a
 }catch(e){db.exec('ROLLBACK');throw e}
}
export function createGoogleFlow(config,verify,now=Date.now){
 const pending=new Map
 const cookieName='__Host-afgoogle'
 const cookie=(secret,age)=>cookieName+'='+secret+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age
 const prune=()=>{for(const [k,v] of pending)if(v.expires<=now())pending.delete(k)}
 function start(){
  prune()
  if(pending.size>=256)throw Error('Too many sign-ins')
  const state=random(),nonce=random(),verifier=random(),browser=random()
  pending.set(state,{nonce,verifier,browser:hash(browser),expires:now()+ttl})
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:'code',scope:'openid',state,nonce,code_challenge:hash(verifier),code_challenge_method:'S256',prompt:'select_account'}).toString()
  return {url:url.href,cookie:cookie(browser,ttl/1000)}
 }
 async function finish(query,header=''){
  prune()
  const state=query.get('state'),code=query.get('code')
  if(!tokenRE.test(state??'')||query.getAll('state').length!==1||query.getAll('code').length!==1||!code||code.length>2048||query.has('error'))throw Error('Invalid callback')
  const browser=header.split(/; */).find(k=>k.startsWith(cookieName+'='))?.slice(cookieName.length+1)
  const entry=pending.get(state)
  if(!entry||!tokenRE.test(browser??'')||!equal(hash(browser),entry.browser))throw Error('Missing sign-in state')
  // Consume before network exchange; a successful code cannot be replayed.
  pending.delete(state)
  const subject=await verify({code,codeVerifier:entry.verifier,nonce:entry.nonce})
  if(typeof subject!=='string'||!subject||subject.length>255)throw Error('Invalid subject')
  return subject
 }
 return {start,finish,clearCookie:()=>cookie('',0)}
}
