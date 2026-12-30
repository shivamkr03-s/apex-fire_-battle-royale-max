import {readdirSync,statSync,createReadStream} from 'node:fs'
const type={mp3:'audio/mpeg',glb:'model/gltf-binary',jpg:'image/jpeg',png:'image/png',hdr:'application/octet-stream',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp',bin:'application/octet-stream',md:'text/plain; charset=utf-8',txt:'text/plain; charset=utf-8',html:'text/html; charset=utf-8'}
export function publicFiles(root){
 const files=new Map()
 const add=(path,file)=>{
  const ext=path.split('.').at(-1),mime=type[ext]
  if(!mime)return
  const size=statSync(file).size
  // Only generated copied files; URL path is an exact map key, never a filesystem path.
  files.set(path,{file,size,mime,cache:/-[a-f0-9]{16}\.[a-z]+$/i.test(path)?'public, max-age=31536000, immutable':'no-cache'})
 }
 for(const [directory,prefix] of [['web-assets/','/web-assets/'],['licenses/','/licenses/']]){
  const dir=new URL(directory,root)
  let entries
  try{entries=readdirSync(dir,{withFileTypes:true})}catch(err){if(err.code==='ENOENT')continue;throw err}
  for(const ent of entries)if(ent.isFile()&&/^[a-zA-Z0-9_.-]+$/.test(ent.name))add(prefix+ent.name,new URL(ent.name,dir))
 }
 for(const page of ['graphics-lab.html','privacy.html','monster-rift.html']){
  try{add('/'+page,new URL(page,root))}catch(err){if(err.code!=='ENOENT')throw err}
 }
 return files
}
export function servePublic(req,res,files,path){
 const asset=files.get(path)
 if(!asset||!['GET','HEAD'].includes(req.method))return false
 res.writeHead(200,{'Content-Type':asset.mime,'Content-Length':asset.size,'Cache-Control':asset.cache})
 if(req.method==='HEAD')res.end()
 else createReadStream(asset.file).on('error',()=>res.destroy()).pipe(res)
 return true
}
