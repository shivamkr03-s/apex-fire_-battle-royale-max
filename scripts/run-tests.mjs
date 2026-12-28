import {readdirSync} from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const root=path.resolve('src');
function discover(folder){
 return readdirSync(folder,{withFileTypes:true}).flatMap(e=>{
  const f=path.join(folder,e.name);
  return e.isDirectory()?discover(f):e.isFile()&&/\.test\.(?:ts|tsx|mjs)$/.test(e.name)?[f]:[];
 });
}
const tests=discover(root).sort();
if(!tests.length)throw Error('No tests discovered');
console.log('Discovered '+tests.length+' test files (recursive).');
if(process.argv.includes('--list')){for(const f of tests)console.log(path.relative(process.cwd(),f));process.exit(0);}
const result=spawnSync(process.execPath,['--import','tsx','--test',...tests],{stdio:'inherit'});
if(result.error)throw result.error;
process.exit(result.status??1);
