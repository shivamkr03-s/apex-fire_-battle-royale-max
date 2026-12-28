import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {verifyRelease,verifyLive} from '../../../scripts/verify-release.mjs';
import {releaseStamp} from '../../../scripts/build-stamp.mjs';
import {webCacheConfig} from '../../../scripts/web-cache-policy.mjs';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const data=(b,mime='application/octet-stream')=>'data:'+mime+';base64,'+Buffer.from(b).toString('base64');
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'apex-release-check-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const dist=path.join(root,'dist'),web=path.join(root,'web'),portable=path.join(root,'portable.html');
 const put=(dir,file,bytes)=>{const dest=path.join(dir,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);return dest;};
 const asset='test.hdr',sourceCommit='a'.repeat(40),rawJs='assets/app.js',rawCss='assets/app.css',code='const url="/test.hdr";',css='body{color:red}';
 put(dist,'index.html',`<script type="module" src="/${rawJs}"></script><link href="/${rawCss}"/>`);
 put(dist,rawJs,code);put(dist,rawCss,css);put(dist,asset,'photo');
 const modelBytes={studio:'model-a',field:'model-b'};
 for(const [quality,b] of Object.entries(modelBytes))put(dist,'assets/characters/phantom-'+quality+'.glb',b);
 put(dist,'assets/characters/field-operator-MIT.txt','license');put(web,'web-assets/field-operator-MIT.txt','license');
 const emit=(name,b)=>{const ext=path.extname(name),url='/web-assets/'+path.basename(name,ext)+'-'+sha(b).slice(0,16)+ext;put(web,url.slice(1),b);return url;};
 const assets={[asset]:emit(asset,'photo')},models=Object.fromEntries(Object.entries(modelBytes).map(([q,b])=>[q,emit('phantom-'+q+'.glb',b)]));
 const entry=emit('apex-client.js',code.replace('/test.hdr',assets[asset])),cssUrl=emit('apex-client.css',css);
 const build=releaseStamp({js:rawJs,css:rawCss,assets:[asset],sourceCommit,dist});
 const packConfig=(m)=>'window.__apexBuildInfo='+JSON.stringify(build)+';window.__apexModels='+JSON.stringify(m)+';';
 put(web,'index.html',`<script>${packConfig(models)}</script><script src="${entry}"></script><link href="${cssUrl}">`);
 put(root,'portable.html',`<style>${css}</style><script type="module">${packConfig(Object.fromEntries(Object.entries(modelBytes).map(([q,b])=>[q,data(b,'model/gltf-binary')])))}window.__apexAssetUrls=${JSON.stringify({'/test.hdr':data('photo')})};${code.replace('"/test.hdr"','window.__apexAssetUrls["/test.hdr"]')}</script>`);
 const credits=put(root,'ASSET_CREDITS.md','credits');put(web,'ASSET_CREDITS.md','credits');
 put(web,'manifest.json',JSON.stringify({build,entry,css:cssUrl,models,assets}));put(web,'vercel.json',JSON.stringify(webCacheConfig()));
 return {args:{dist,web,portable,credits,sourceCommit},assetPath:path.join(web,assets[asset].slice(1))};
}
test('release verifier validates original, split and embedded bytes and rejects mutation',t=>{
 const {args,assetPath}=fixture(t);const report=verifyRelease(args);assert.equal(report.assets,1);assert.equal(report.models,2);assert.equal(report.stamp.sourceCommit,args.sourceCommit);
 const original=fs.readFileSync(args.portable,'utf8');fs.writeFileSync(args.portable,original.replace(data('photo'),data('wrong')));assert.throws(()=>verifyRelease(args),/portable asset/);fs.writeFileSync(args.portable,original);
 fs.writeFileSync(assetPath,'wrong');assert.throws(()=>verifyRelease(args),/URL hash/);
});
test('live verifier checks exact body, cache policy and refuses insecure URLs',async t=>{
 const {args}=fixture(t);const report=verifyRelease(args);let bad=false;
 t.mock.method(globalThis,'fetch',async url=>{const pathname=url.pathname;const body=fs.readFileSync(path.join(args.web,pathname==='/'?'index.html':pathname.slice(1)));return new Response(bad&&pathname==='/'?'tampered':body,{status:200,headers:{'cache-control':report.files[pathname].immutable?'public, immutable':'no-cache'}});});
 assert.equal(await verifyLive(report,'https://example.com/'),Object.keys(report.files).length);
 bad=true;await assert.rejects(verifyLive(report,'https://example.com/'));await assert.rejects(verifyLive(report,'http://example.com/'));
});
