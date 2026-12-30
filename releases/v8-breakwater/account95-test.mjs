import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const source=fs.readFileSync('ApexV8Web.html','utf8')
const start=source.indexOf('function accountInput95('),end=source.indexOf('function rk(',start)
assert(start>=0&&end>start)
// The helper is prepended to the client. Extract its exact function body.
const code=source.slice(start,source.indexOf('\n}',start)+2)
const c=vm.createContext({});vm.runInContext(code,c)
for(const name of ['Player123','A_1','Abcdefghijklmnopqrst'])assert(c.accountInput95(name,'test-only-secret',false).valid)
for(const name of ['','AB','User!','User Name','Abcdefghijklmnopqrstu','test.account.long.name@example.com']){
 const a=c.accountInput95(name,'test-only-secret',false);assert(!a.valid,name)
}
assert.match(c.accountInput95('test.account.long.name@example.com','test-only-secret',false).handleError,/Google sign-in is not enabled/)
assert.match(c.accountInput95('test.account.long.name@example.com','test-only-secret',true).handleError,/Continue with Google/)
for(const password of ['','123456789','x'.repeat(129)])assert(!c.accountInput95('Player123',password,false).valid)
assert.match(c.accountInput95('Player123','123456789',false).passwordError,/10–128/)
assert(source.includes('maxLength:254,minLength:3,"aria-describedby":`account-handle-hint95`'))
assert(source.includes('if(e.preventDefault(),n||!accountInput95(s,l).valid)return;'))
console.log('PASS actual compiled form validator: complete pasted email retained locally, invalid email or short password cannot submit, Google-only hint and valid username')
