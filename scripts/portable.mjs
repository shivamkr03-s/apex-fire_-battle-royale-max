import {releaseStamp} from './build-stamp.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read = file => fs.readFileSync(file, 'utf8');
const embed = (file, type) => 'data:'+type+';base64,'+fs.readFileSync('dist/'+file).toString('base64');
const page = read('dist/index.html');
const js = page.match(/src="\/(assets\/[^"]+\.js)"/)[1];
const css = page.match(/href="\/(assets\/[^"]+\.css)"/)[1];
const models = Object.fromEntries(['studio','field'].map(quality=>[quality,embed('assets/characters/phantom-'+quality+'.glb','model/gltf-binary')]));
const files=['arctic-specter-preview.jpg','assets/characters/arctic-specter.glb','ember-vanguard-preview.jpg','assets/characters/ember-vanguard.glb','operator-portraits.jpg','outdoor-sky.hdr','oasis-cinematic.jpg','ph-diff.jpg','ph-normal.jpg','ph-rough.jpg','coastal-surfaces-diff.jpg','coastal-surfaces-normal.jpg','coastal-surfaces-rough.jpg','coastal-lighthouse.glb','coastal-adobe.glb','fort-stone-diff.jpg','fort-stone-normal.jpg','fort-stone-rough.jpg','campus-brick-diff.jpg','campus-brick-normal.jpg','campus-brick-rough.jpg','industrial-steel-diff.jpg','industrial-steel-normal.jpg','industrial-steel-rough.jpg','ph-rock-face-lod.glb','ph-foliage-cluster.png','solar-farm-panel.glb','forest-bark.jpg','forest-aspen.glb','forest-fern.glb','assets/characters/field-operator.glb','ph-facade-windows.glb','transport-aircraft.glb','assets/characters/coast-ranger.glb','assets/characters/female-operator.glb','assets/characters/breacher-operator.glb','assets/characters/scout-operator.glb','assets/characters/commander-operator.glb','assets/characters/female-ranger.glb','companion-fox.glb','companion-robot.glb','companion-falcon.glb','vehicle-pickup-detail.glb','vehicle-pickup-small.glb','vehicle-moto-detail.glb','vehicle-moto-small.glb','landmark-workshop.glb','landmark-shop.glb','city-apartment.glb','city-tenant.glb','rail-track.glb','rail-platform.glb','observatory-dish.glb','cottage-door.glb','cottage-floor.glb','cottage-cabinet.glb','cottage-bed.glb','cargo-container.glb','lobby-floodlight.glb'];
let code=read('dist/'+js);const assetUrls={};
for(const file of files){const key='/'+file;assert.ok(code.includes(key),'Missing literal asset reference: '+key);const type=file.endsWith('.glb')?'model/gltf-binary':file.endsWith('.png')?'image/png':file.endsWith('.hdr')?'application/octet-stream':'image/jpeg';assetUrls[key]=embed(file,type);
  for(const quote of ['"',"'",String.fromCharCode(96)])code=code.replaceAll(quote+key+quote,'window.__apexAssetUrls['+JSON.stringify(key)+']');
  // Original path is allowed only as an asset-map key, not an external URL.
  assert.ok(code.includes('window.__apexAssetUrls['+JSON.stringify(key)+']'),key);
}
const stamp=releaseStamp({js,css,assets:files});
const config='window.__apexBuildInfo='+JSON.stringify(stamp)+';window.__apexOffline=true;window.__apexModels='+JSON.stringify(models)+';window.__apexAssetUrls='+JSON.stringify(assetUrls)+';';
const result = page.replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+read('dist/'+css)+'</style>')
  .replace(/<script type="module"[^>]*><\/script>/,()=>'<script type="module">'+config+code.replace(/<\/script/gi,'<\\/script')+'</script>');
assert.ok(!/(?:src|href)="\/assets\//.test(result));
assert.ok(assetUrls['/oasis-cinematic.jpg']);
assert.equal(result.match(/data:model\/gltf-binary;base64,/g).length,files.filter(file=>file.endsWith('.glb')).length+Object.keys(models).length);
assert.equal(new Set([...Object.values(models),...Object.values(assetUrls)].filter(x=>x.startsWith('data:model/'))).size,files.filter(file=>file.endsWith('.glb')).length+Object.keys(models).length);
for(const model of [...Object.values(models),...Object.values(assetUrls)].filter(x=>x.startsWith('data:model/'))){
  const bytes=Buffer.from(model.split(',')[1],'base64');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
}
assert.equal(result.match(/<script type="module">/g).length,1);
assert.equal(result.match(/<\/script>/gi).length,1);
if(!code.includes('import.meta'))new vm.Script(config+code);
fs.mkdirSync('release',{recursive:true});
fs.writeFileSync('release/Apex-Fire-V2.html',result);
console.log('Portable game saved with local textures, both operator models, and inline code.',Buffer.byteLength(result),'bytes');
