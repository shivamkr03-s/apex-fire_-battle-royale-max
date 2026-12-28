import {releaseStamp} from './build-stamp.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
// Keep the full portable HTML for offline use; the website requests only needed files.
const root=path.resolve('release/web');fs.mkdirSync(path.join(root,'web-assets'),{recursive:true});
const read=p=>fs.readFileSync(path.join('dist',p));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);
function emit(name,bytes){const ext=path.extname(name),base=path.basename(name,ext),rel='web-assets/'+base+'-'+hash(bytes)+ext;fs.writeFileSync(path.join(root,rel),bytes);return '/'+rel;}
const assets=['arctic-specter-preview.jpg','assets/characters/arctic-specter.glb','ember-vanguard-preview.jpg','assets/characters/ember-vanguard.glb','operator-portraits.jpg','outdoor-sky.hdr','oasis-cinematic.jpg','ph-diff.jpg','ph-normal.jpg','ph-rough.jpg','coastal-surfaces-diff.jpg','coastal-surfaces-normal.jpg','coastal-surfaces-rough.jpg','coastal-lighthouse.glb','coastal-adobe.glb','fort-stone-diff.jpg','fort-stone-normal.jpg','fort-stone-rough.jpg','campus-brick-diff.jpg','campus-brick-normal.jpg','campus-brick-rough.jpg','industrial-steel-diff.jpg','industrial-steel-normal.jpg','industrial-steel-rough.jpg','ph-rock-face-lod.glb','ph-foliage-cluster.png','solar-farm-panel.glb','forest-bark.jpg','forest-aspen.glb','forest-fern.glb','ph-facade-windows.glb','transport-aircraft.glb','companion-fox.glb','companion-robot.glb','companion-falcon.glb','vehicle-pickup-detail.glb','vehicle-pickup-small.glb','vehicle-moto-detail.glb','vehicle-moto-small.glb','landmark-workshop.glb','landmark-shop.glb','city-apartment.glb','city-tenant.glb','rail-track.glb','rail-platform.glb','observatory-dish.glb','cottage-door.glb','cottage-floor.glb','cottage-cabinet.glb','cottage-bed.glb','cargo-container.glb','lobby-floodlight.glb','assets/characters/field-operator.glb','assets/characters/coast-ranger.glb','assets/characters/female-operator.glb','assets/characters/breacher-operator.glb','assets/characters/scout-operator.glb','assets/characters/commander-operator.glb','assets/characters/female-ranger.glb'];
const page=read('index.html').toString(),js=page.match(/src="\/(assets\/[^"]+\.js)"/)[1],css=page.match(/href="\/(assets\/[^"]+\.css)"/)[1];
let code=read(js).toString();const manifest={};for(const a of assets){assert.ok(code.includes('/'+a),'Missing literal asset reference: '+a);const url=emit(a,read(a));manifest[a]=url;code=code.replaceAll('/'+a,url);}
const models=Object.fromEntries(['studio','field'].map(q=>[q,emit('phantom-'+q+'.glb',read('assets/characters/phantom-'+q+'.glb'))]));
const jsOut=emit('apex-client.js',Buffer.from(code)),cssOut=emit('apex-client.css',read(css));
let arena='';if(process.env.APEX_PUBLIC_ARENA_URL){const u=new URL(process.env.APEX_PUBLIC_ARENA_URL);assert.equal(u.protocol,'wss:');assert.equal(u.pathname,'/arena');assert.ok(!u.username&&!u.password&&!u.hash&&!u.search);arena='window.__apexArenaUrl='+JSON.stringify(u.href)+';';}
const stamp=releaseStamp({js,css,assets});
const config='<script>window.__apexBuildInfo='+JSON.stringify(stamp)+';window.__apexOffline=true;window.__apexModels='+JSON.stringify(models)+';'+arena+'</script>';
const index=page.replace('<script type="module"',config+'<script type="module"').replace('/'+js,jsOut).replace('/'+css,cssOut);
assert.ok(Buffer.byteLength(index)<3000);assert.ok(!index.includes('data:model/'));
fs.writeFileSync(path.join(root,'index.html'),index);fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify({build:stamp,entry:jsOut,css:cssOut,models,assets:manifest},null,2));
fs.copyFileSync('public/assets/characters/field-operator-MIT.txt',path.join(root,'web-assets','field-operator-MIT.txt'));
fs.copyFileSync('ASSET_CREDITS.md',path.join(root,'ASSET_CREDITS.md'));
console.log('Split web index',Buffer.byteLength(index),'bytes; client',Buffer.byteLength(code),'bytes; assets loaded independently.');
// Keep deployment headers reproducible from the source release, not manual edits.
const {webCacheConfig}=await import('./web-cache-policy.mjs');
fs.writeFileSync(path.join(root,'vercel.json'),JSON.stringify(webCacheConfig(),null,2)+'\n');
