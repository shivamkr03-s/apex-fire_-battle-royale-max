import assert from 'node:assert/strict'
import {createHash,randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {googleConfig,createGoogleFlow,googleAccount,googleProvider} from './google-auth.mjs'
const env={APEX_GOOGLE_CLIENT_ID:'test-only.apps.googleusercontent.com',APEX_GOOGLE_CLIENT_SECRET:'synthetic-test-not-real'}
const base=new URL('https://game.example.com')
const cfg=googleConfig(env,base);assert(cfg)
assert.equal(googleConfig({},base),null);assert.equal(googleConfig(env,new URL('http://127.0.0.1')),null)
assert.equal(googleConfig({...env,APEX_GOOGLE_REDIRECT_URI:'https://other.example/callback'},base),null)
let clock=100000,verified=0,expected
const flow=createGoogleFlow(cfg,async({code,codeVerifier,nonce})=>{
 verified++;assert.equal(code,'one-time-code');assert.equal(nonce,expected.searchParams.get('nonce'));assert.equal(createHash('sha256').update(codeVerifier).digest('base64url'),expected.searchParams.get('code_challenge'));return 'synthetic-subject'
},()=>clock)
const first=flow.start()
expected=new URL(first.url)
assert.equal(expected.origin,'https://accounts.google.com')
assert.equal(expected.searchParams.get('scope'),'openid')
assert.equal(expected.searchParams.get('redirect_uri'),base.origin+'/api/auth/google/callback')
assert.equal(expected.searchParams.get('code_challenge_method'),'S256')
assert.match(first.cookie,/HttpOnly; Secure; SameSite=Lax/)
const make=()=>new URLSearchParams({code:'one-time-code',state:expected.searchParams.get('state')})
const cookie=first.cookie.split(';')[0]
await assert.rejects(flow.finish(make(),''))
await assert.rejects(flow.finish(make(),cookie+'x'))
assert.equal(verified,0)
assert.equal(await flow.finish(make(),cookie),'synthetic-subject')
await assert.rejects(flow.finish(make(),cookie));assert.equal(verified,1)
const second=flow.start();expected=new URL(second.url);clock+=300001
await assert.rejects(flow.finish(make(),second.cookie.split(';')[0]));assert.equal(verified,1)
const third=flow.start();expected=new URL(third.url)
const duplicate=make();duplicate.append('state',expected.searchParams.get('state'))
await assert.rejects(flow.finish(duplicate,third.cookie.split(';')[0]))
assert.match(flow.clearCookie(),/Max-Age=0/)
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE accounts(id TEXT PRIMARY KEY,handle TEXT UNIQUE COLLATE NOCASE,salt BLOB,verifier BLOB,wins INTEGER DEFAULT 0);CREATE TABLE google_identities(subject TEXT PRIMARY KEY,account_id TEXT UNIQUE NOT NULL REFERENCES accounts(id));')
db.prepare('INSERT INTO accounts(id,handle,salt,verifier) VALUES(?,?,?,?)').run('existing','OldPlayer',Buffer.from('salt'),Buffer.from('password'))
const newId=()=>randomBytes(16).toString('base64url')
const a=googleAccount(db,'subject-a',newId)
const b=googleAccount(db,'subject-b',newId)
assert.notEqual(a.id,b.id);assert.notEqual(a.handle,b.handle)
assert.match(a.handle,/^[A-Za-z0-9_]{3,20}$/)
assert.deepEqual({...googleAccount(db,'subject-a',newId)},a)
assert.equal(db.prepare('SELECT verifier FROM accounts WHERE id=?').get(a.id).verifier,null)
assert.equal(db.prepare('SELECT COUNT(*) count FROM accounts').get().count,3)
assert.equal(db.prepare('SELECT handle FROM accounts WHERE id=?').get('existing').handle,'OldPlayer')
db.close()
assert.equal(typeof await googleProvider(cfg),'function')
console.log('Google OIDC: official library import; HTTPS config, PKCE, state/browser binding, expiry/replay, nonce forwarding, persistent subject identities, no password/email storage, existing account preservation pass')
