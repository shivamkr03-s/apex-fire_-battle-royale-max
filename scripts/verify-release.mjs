import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {releaseStamp} from './build-stamp.mjs';
import {webCacheConfig} from './web-cache-policy.mjs';

const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const read=(dir,file)=>fs.readFileSync(path.join(dir,file));
const hashUrl=/^\/web-assets\/[A-Za-z0-9_-]+-([0-9a-f]{16})\.[A-Za-z0-9]+$/;
const safeKey=/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/;
function assignment(html,name){
 const prefix='window.'+name+'=';
 const start=html.indexOf(prefix);
 assert.ok(start>=0,'missing '+name);
 const tail=html.slice(start+prefix.length);
 // Config assignments contain JSON objects only; JSON strings in our manifest
 // use no semicolons except the data URI MIME delimiter. Match the final brace.
 const end=tail.indexOf('};');
 assert.ok(end>=0,'unterminated '+name);
 return JSON.parse(tail.slice(0,end+1));
}
export function verifyRelease({dist='dist',web='release/web',portable='release/Apex-Fire-V2.html',credits='ASSET_CREDITS.md',sourceCommit}={}){
 const original=read(dist,'index.html').toString();
 const rawJs=original.match(/src="\/(assets\/[^" ]+\.js)"/)?.[1];
 const rawCss=original.match(/href="\/(assets\/[^" ]+\.css)"/)?.[1];
 assert.ok(rawJs&&rawCss,'dist entries missing');
 const index=read(web,'index.html').toString(), standalone=fs.readFileSync(portable,'utf8');
 const manifest=JSON.parse(read(web,'manifest.json'));
 const urls=assignment(standalone,'__apexAssetUrls');
 const packedModels=assignment(standalone,'__apexModels');
 assert.deepEqual(Object.keys(urls).sort(),Object.keys(manifest.assets).map(k=>'/'+k).sort());
 assert.deepEqual(Object.keys(manifest.models).sort(),['field','studio']);
 assert.deepEqual(Object.keys(packedModels).sort(),['field','studio']);
 assert.deepEqual(assignment(index,'__apexModels'),manifest.models);
 assert.deepEqual(assignment(index,'__apexBuildInfo'),manifest.build);
 assert.deepEqual(assignment(standalone,'__apexBuildInfo'),manifest.build);
 assert.deepEqual(manifest.build,releaseStamp({js:rawJs,css:rawCss,assets:Object.keys(manifest.assets),dist,sourceCommit:sourceCommit??manifest.build.sourceCommit??''}));
 assert.deepEqual(JSON.parse(read(web,'vercel.json')),webCacheConfig());
 const checked=new Map();
 const hashed=(url)=>{
  const match=hashUrl.exec(url);assert.ok(match,'unsafe or unhashed URL '+url);
  const b=read(web,url.slice(1));assert.equal(digest(b).slice(0,16),match[1],'URL hash '+url);
  checked.set(url,{size:b.length,sha256:digest(b),immutable:true});return b;
 };
 const rawCode=read(dist,rawJs).toString();let expectedCode=rawCode;
 let inlineCode=rawCode;
 for(const [key,url] of Object.entries(manifest.assets)){
  assert.ok(safeKey.test(key),'unsafe asset key');
  assert.ok(rawCode.includes('/'+key),'unused asset '+key);
  expectedCode=expectedCode.replaceAll('/'+key,url);
  for(const quote of ['"',"'",'`'])inlineCode=inlineCode.replaceAll(quote+'/'+key+quote,'window.__apexAssetUrls['+JSON.stringify('/'+key)+']');
  const originalBytes=read(dist,key);
  assert.deepEqual(hashed(url),originalBytes,'split asset '+key);
  const data=urls['/'+key];assert.match(data,/^data:[\w/.-]+;base64,[\w+/]+=*$/);
  assert.deepEqual(Buffer.from(data.split(',')[1],'base64'),originalBytes,'portable asset '+key);
 }
 for(const quality of ['studio','field']){
  const b=read(dist,'assets/characters/phantom-'+quality+'.glb');
  assert.deepEqual(hashed(manifest.models[quality]),b,'split '+quality);
  assert.match(packedModels[quality],/^data:model\/gltf-binary;base64,\S+$/);
  assert.deepEqual(Buffer.from(packedModels[quality].split(',')[1],'base64'),b,'portable '+quality);
 }
 assert.equal(hashed(manifest.entry).toString(),expectedCode,'client JS differs from dist rewrite');
 assert.deepEqual(hashed(manifest.css),read(dist,rawCss),'client CSS differs from dist');
 assert.ok(index.includes('src="'+manifest.entry+'"')&&index.includes('href="'+manifest.css+'"'),'index entries mismatch');
 assert.ok(standalone.includes(inlineCode.replace(/<\/script/gi,'<\\/script')+'</script>'),'portable client JS mismatch');
 assert.ok(standalone.includes('<style>'+read(dist,rawCss).toString()+'</style>'),'portable CSS mismatch');
 for(const url of ['/','/index.html','/manifest.json','/ASSET_CREDITS.md','/web-assets/field-operator-MIT.txt']){
  const b=read(web,url==='/'?'index.html':url.slice(1));checked.set(url,{size:b.length,sha256:digest(b),immutable:false});
 }
 assert.deepEqual(read(web,'ASSET_CREDITS.md'),fs.readFileSync(credits),'release credits differ');
 assert.deepEqual(read(web,'web-assets/field-operator-MIT.txt'),read(dist,'assets/characters/field-operator-MIT.txt'));
 return {stamp:manifest.build,assets:Object.keys(manifest.assets).length,models:Object.keys(manifest.models).length,portable:{size:Buffer.byteLength(standalone),sha256:digest(standalone)},files:Object.fromEntries(checked)};
}
export async function verifyLive(report,base){
 const root=new URL(base);assert.equal(root.protocol,'https:');assert.equal(root.pathname,'/');assert.ok(!root.username&&!root.password&&!root.search&&!root.hash);
 const entries=Object.entries(report.files);
 // Restrict concurrent requests and byte allocations; don't render or run the game.
 for(let start=0;start<entries.length;start+=4)await Promise.all(entries.slice(start,start+4).map(async([url,expected])=>{
  const response=await fetch(new URL(url,root),{redirect:'error',signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,200,url);
  const header=response.headers.get('cache-control')??'';
  assert.ok(expected.immutable? /\bimmutable\b/i.test(header): /\bno-cache\b/i.test(header),'cache policy '+url+': '+header);
  const body=Buffer.from(await response.arrayBuffer());assert.equal(body.length,expected.size,url);assert.equal(digest(body),expected.sha256,url);
 }));
 return entries.length;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);assert.ok(!args.length||(args.length===2&&args[0]==='--live'),'usage: node scripts/verify-release.mjs [--live https://example.com/]');
 const report=verifyRelease({sourceCommit:process.env.APEX_SOURCE_COMMIT});
 console.log(JSON.stringify({stamp:report.stamp,assets:report.assets,models:report.models,portable:report.portable,verifiedFiles:Object.keys(report.files).length},null,2));
 if(args.length)console.log('Exact live HTTP/body/cache checks:',await verifyLive(report,args[1]));
}
