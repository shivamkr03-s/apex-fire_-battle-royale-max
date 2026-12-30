"""Show actionable validation before a local username/password submission."""
HELPER='''function accountInput95(handle,password,googleAvailable){
 const email=handle.includes('@')||handle.includes('.');
 const validHandle=/^[A-Za-z0-9_]{3,20}$/.test(handle);
 const validPassword=password.length>=10&&password.length<=128;
 return {valid:validHandle&&validPassword,handleError:handle&&!validHandle?
  email?(googleAvailable?'Email addresses use Continue with Google below. For a game account, enter only a username.':'Google sign-in is not enabled yet. Enter a game username, for example Player123, without @gmail.com.'):
  'Use 3–20 letters, numbers or underscores.':'',
  passwordError:password&&!validPassword?'Use a separate game password of 10–128 characters.':''}
}
'''
def upgradeAccount95(s):
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,(a,s.count(a))
  s=s.replace(a,b)
 # Place the pure validator near the actual React account panel.
 marker='Q.jsxs(`section`,{className:`online-account-panel`'
 i=s.index(marker)
 # The helper is safe at module scope, before the compiled UI.
 s=HELPER+'\n'+s
 # Retain complete input locally for validation instead of silently truncating
 # an email to 20 chars. The server still accepts only usernames; no email
 # or Gmail password is transmitted by an invalid submit.
 edit('name:`username`,autoComplete:`username`,autoCapitalize:`none`,spellCheck:!1,pattern:`[A-Za-z0-9_]{3,20}`,maxLength:20,minLength:3,value:s','name:`username`,autoComplete:`username`,autoCapitalize:`none`,spellCheck:!1,pattern:`[A-Za-z0-9_]{3,20}`,maxLength:254,minLength:3,\"aria-describedby\":`account-handle-hint95`,\"aria-invalid\":!!accountInput95(s,l,e.googleAvailable).handleError,value:s')
 edit('if(e.preventDefault(),n)return;let t={handle:s,password:l};','if(e.preventDefault(),n||!accountInput95(s,l).valid)return;let t={handle:s,password:l};')
 edit('c(e.target.value)},required:!0,disabled:n})]}),Q.jsxs(`label`,{children:[`Game password`','c(e.target.value)},required:!0,disabled:n}),Q.jsx(`small`,{id:`account-handle-hint95`,role:`status`,children:accountInput95(s,l,e.googleAvailable).handleError||`3–20 letters, numbers or underscores.`})]}),Q.jsxs(`label`,{children:[`Game password`')
 edit('minLength:10,maxLength:128,value:l,onChange:e=>u(e.target.value),required:!0,disabled:n})]}),Q.jsx(`button`,{type:`submit`,disabled:n,children:n?','minLength:10,maxLength:128,\"aria-describedby\":`account-password-hint95`,\"aria-invalid\":!!accountInput95(s,l,e.googleAvailable).passwordError,value:l,onChange:e=>u(e.target.value),required:!0,disabled:n}),Q.jsx(`small`,{id:`account-password-hint95`,role:`status`,children:accountInput95(s,l,e.googleAvailable).passwordError||`At least 10 characters; not your Google password.`})]}),Q.jsx(`button`,{type:`submit`,disabled:n||!accountInput95(s,l,e.googleAvailable).valid,children:n?')
 # onSubmit uses its event parameter e; the pure validity check does not
 # require Google availability, only the displayed hint does.
 return s
