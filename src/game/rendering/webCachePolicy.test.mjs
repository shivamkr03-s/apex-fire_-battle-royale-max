import test from 'node:test';import assert from 'node:assert/strict';
import {webCacheConfig,immutableSource,freshPaths} from '../../../scripts/web-cache-policy.mjs';
test('immutable deployment caching is limited to content-addressed names',()=>{
 const regex=new RegExp('^/web-assets/'+immutableSource.split(':file')[1]+'$');
 for(const p of ['/web-assets/apex-client-2816ea1b4b0347db.js','/web-assets/outdoor-sky-7fbcb159ce96f424.hdr','/web-assets/solar-farm-panel-dcde4480fd3eaf1d.glb'])assert.ok(regex.test(p));
 for(const p of [...freshPaths,'/web-assets/modified.js','/web-assets/a-g23456789abcdeff.js','/web-assets/a-abcd1234.js'])assert.equal(regex.test(p),false);
 const config=webCacheConfig();assert.equal(config.headers[0].headers[0].value,'public, max-age=31536000, immutable');
 for(const p of freshPaths)assert.equal(config.headers.find(h=>h.source===p).headers[0].value,'no-cache');
});
