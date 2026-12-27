import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read = file => fs.readFileSync(file, 'utf8');
const embed = (file, type) => 'data:'+type+';base64,'+fs.readFileSync('dist/'+file).toString('base64');
const page = read('dist/index.html');
const js = page.match(/src="\/(assets\/[^"]+\.js)"/)[1];
const css = page.match(/href="\/(assets\/[^"]+\.css)"/)[1];
const models = Object.fromEntries(['studio','field'].map(quality=>[quality,embed('assets/characters/phantom-'+quality+'.glb','model/gltf-binary')]));
const code = read('dist/'+js).replaceAll('/oasis-cinematic.jpg',embed('oasis-cinematic.jpg','image/jpeg')).replaceAll('/terrain-cinematic.jpg',embed('terrain-cinematic.jpg','image/jpeg')).replaceAll('/ph-diff.jpg',embed('ph-diff.jpg','image/jpeg')).replaceAll('/ph-normal.jpg',embed('ph-normal.jpg','image/jpeg')).replaceAll('/ph-rough.jpg',embed('ph-rough.jpg','image/jpeg')).replaceAll('/ph-rock-face.glb',embed('ph-rock-face.glb','model/gltf-binary')).replaceAll('/ph-foliage-cluster.png',embed('ph-foliage-cluster.png','image/png')).replaceAll('/assets/characters/field-operator.glb',embed('assets/characters/field-operator.glb','model/gltf-binary')).replaceAll('/ph-facade-windows.glb',embed('ph-facade-windows.glb','model/gltf-binary')).replaceAll('/transport-aircraft.glb',embed('transport-aircraft.glb','model/gltf-binary')).replaceAll('/assets/characters/coast-ranger.glb',embed('assets/characters/coast-ranger.glb','model/gltf-binary')).replaceAll('/assets/characters/female-operator.glb',embed('assets/characters/female-operator.glb','model/gltf-binary')).replaceAll('/companion-fox.glb',embed('companion-fox.glb','model/gltf-binary')).replaceAll('/vehicle-pickup-detail.glb',embed('vehicle-pickup-detail.glb','model/gltf-binary')).replaceAll('/vehicle-pickup-small.glb',embed('vehicle-pickup-small.glb','model/gltf-binary')).replaceAll('/landmark-workshop.glb',embed('landmark-workshop.glb','model/gltf-binary')).replaceAll('/landmark-shop.glb',embed('landmark-shop.glb','model/gltf-binary'));
const config = 'window.__apexOffline=true;window.__apexModels='+JSON.stringify(models)+';';
const result = page.replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+read('dist/'+css)+'</style>')
  .replace(/<script type="module"[^>]*><\/script>/,()=>'<script type="module">'+config+code.replace(/<\/script/gi,'<\\/script')+'</script>');
assert.ok(!/(?:src|href)="\/assets\//.test(result));
assert.ok(!result.includes('/oasis-cinematic.jpg') && !result.includes('/terrain-cinematic.jpg'));
assert.equal(result.match(/data:model\/gltf-binary;base64,/g).length,13);
for(const model of Object.values(models)){
  const bytes=Buffer.from(model.split(',')[1],'base64');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
}
assert.equal(result.match(/<script type="module">/g).length,1);
assert.equal(result.match(/<\/script>/gi).length,1);
if(!code.includes('import.meta'))new vm.Script(config+code);
fs.mkdirSync('release',{recursive:true});
fs.writeFileSync('release/Apex-Fire-V2.html',result);
console.log('Portable game saved with local textures, both operator models, and inline code.',Buffer.byteLength(result),'bytes');
