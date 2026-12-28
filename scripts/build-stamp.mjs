import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
// The caller may supply the verified published source commit after GitHub
// updates. Local/dev builds do not fabricate a published commit SHA.
export function releaseStamp({js,css,assets,sourceCommit=process.env.APEX_SOURCE_COMMIT,dist='dist'}){
 assert.ok(!sourceCommit||/^[0-9a-f]{40}$/.test(sourceCommit),'APEX_SOURCE_COMMIT must be a full Git SHA');
 const h=crypto.createHash('sha256');
 for(const file of [...new Set([js,css,...assets,'assets/characters/phantom-studio.glb','assets/characters/phantom-field.glb'])].sort()){
  const contents=fs.readFileSync(path.join(dist,file));h.update(file+'\0'+contents.length+'\0');h.update(contents);
 }
 return {version:'V4 Visual Preview',buildId:h.digest('hex').slice(0,16),sourceCommit:sourceCommit||null};
}
