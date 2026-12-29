// A remote host must opt into HTTPS and persistent storage. Local play remains loopback-only.
import {homedir} from 'node:os'
import {isAbsolute,join} from 'node:path'
export function hostSettings(env=process.env) {
 const port=Number(env.PORT||3077)
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT.')
 const railway=Boolean(env.RAILWAY_ENVIRONMENT_ID)
 const domain=env.RAILWAY_PUBLIC_DOMAIN
 if(railway&&!domain)throw Error('Generate the Railway public HTTPS domain first.')
 // Railway's documented generated domain is a hostname, not a URL.
 if(domain&&!/^[a-z0-9][a-z0-9.-]*\.up\.railway\.app$/i.test(domain))throw Error('Invalid RAILWAY_PUBLIC_DOMAIN.')
 const base=new URL(env.APEX_ORIGIN||(domain?'https://'+domain:'http://127.0.0.1:'+port))
 if(base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('APEX_ORIGIN must be one exact origin.')
 if(base.origin!=='http://127.0.0.1:'+port&&base.protocol!=='https:')throw Error('Remote play needs an HTTPS origin.')
 const bind=env.APEX_BIND||(railway?'0.0.0.0':'127.0.0.1')
 if(!['127.0.0.1','0.0.0.0'].includes(bind))throw Error('Invalid APEX_BIND.')
 if(bind==='0.0.0.0'&&base.protocol!=='https:')throw Error('Non-loopback play requires HTTPS.')
 let data=env.APEX_DATA||join(homedir(),'.apex-fire-v7')
 if(railway){
  const volume=env.RAILWAY_VOLUME_MOUNT_PATH
  if(!volume||!isAbsolute(volume)||volume==='/')throw Error('Attach a persistent volume at /data first. Refusing ephemeral account storage.')
  // Use the provider mount path, not a separate accidental ephemeral directory.
  data=join(volume,'apex')
 }
 return {port,base,bind,data,railway}
}
