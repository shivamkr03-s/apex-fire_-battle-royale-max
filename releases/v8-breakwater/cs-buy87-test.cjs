const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process'),{resolve}=require('node:path');
const dir=__dirname;
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(c=>c!==false&&c!=null)});
const env={ _: {createElement:h,Fragment:'fragment'}, Math, Number, Object };
vm.createContext(env);vm.runInContext(fs.readFileSync(resolve(dir,'csShop87.js'),'utf8'),env);
const walk=(n,keep)=>{
 if(n===null||n===undefined||typeof n!=='object')return [];
 return (keep(n)?[n]:[]).concat((n.children||[]).flatMap(c=>walk(c,keep)));
};
const text=n=>typeof n==='object'?n?.children?.map(text).join('')||'':String(n);
const button=(tree,label)=>walk(tree,n=>n.type==='button'&&String(n.props['aria-label']||'').startsWith(label))[0];
const calls=[];
const ref={current:{buyCsItem:(...a)=>calls.push(a),skipBuyPhase:()=>calls.push(['ready'])}};
const catalog=[{id:'a',name:'Game item A',skinName:'Original',price:400},{id:'b',name:'Game item B',skinName:'Original',price:500},{id:'c',name:'Game item C',price:0},{id:'d',name:'Game item D',price:1300}];
let hud={round:1,phaseRemaining:10,csMoney:1200,vestLevel:0,helmetLevel:0,armor:0,glooWalls:1,medkits:2,slots:[{id:'a'},null,null]};
let tree=env.csShop87Local(hud,ref,catalog);
assert(text(tree).includes('MATCH CREDITS')&&text(tree).includes('10s')&&text(tree).includes('No real payment'));
assert.equal(button(tree,'Game item A').props.disabled,true);
assert.equal(button(tree,'Game item B').props.disabled,false);
assert.equal(button(tree,'Game item C'),undefined);
assert.equal(button(tree,'Game item D').props.disabled,true);
button(tree,'Game item B').props.onClick();
button(tree,'Gloo wall').props.onClick();
button(tree,'Medkit').props.onClick();
walk(tree,n=>n.type==='button'&&text(n)==='Ready now')[0].props.onClick();
assert.deepEqual(calls,[['weapon','b'],['gloo',undefined],['medkit',undefined],['ready']]);
tree=env.csShop87Local({...hud,vestLevel:3,helmetLevel:3,armor:200,glooWalls:5,medkits:5},ref,catalog);
for(const label of ['Vest & helmet','Gloo wall','Medkit'])assert.equal(button(tree,label).props.disabled,true);
const shop={rifle:['Game equipment',600],vest:['Vest',400],wall:['Wall',200],kit:['Medkit',100]};
let sent=[];
let online=env.csShop87Online({round:3,buy:8.1},{cash:900,hp:200,down:0,rifle:false,vest:0,walls:0,meds:3},true,(...a)=>sent.push(a),shop);
assert(text(online).includes('9s')&&text(online).includes('Server-synced'));
assert(!text(online).includes('Ready now'));assert.equal(button(online,'Medkit').props.disabled,true);
button(online,'Game equipment').props.onClick();assert.equal(sent[0][0],'buy');assert.equal(sent[0][1].item,'rifle');
online=env.csShop87Online({round:3,buy:1},{cash:900,hp:200,down:0},false,()=>{},shop);
assert(walk(online,n=>n.type==='button').every(n=>n.props.disabled));
// Validate exact patch integration against the real source and replacement arena module.
// The local engine method is extracted from the patched source so the test cannot
// accidentally pass on a separate hand-written implementation.
const python=cp.spawnSync('python',['-c',`
from pathlib import Path
from patchCS87 import upgradeCS87
source=next(Path('web-assets').glob('*.js')).read_text()
i=source.index('function oN('); j=source.index('function sN(',i)
source=source[:i]+Path('room8.js').read_text()+'\\n'+source[j:]
out=upgradeCS87(source)
assert ("e.phase==="+chr(96)+"buy"+chr(96)+"&&!a&&csShop87Local(e,t,S)") in out
assert 'g.buy>0&&csShop87Online(g,me,k,N,shop8)' in out
i=out.index('buyCsItem(e,t){');j=out.index('getEffectiveWeaponStats(e,t){',i)
print(out[i:j])
`],{cwd:dir,encoding:'utf8'});
assert.equal(python.status,0,python.stderr);
const method=python.stdout.trim();
const engine=new vm.Script('class Engine{'+method+'} ; Engine');
vm.runInContext('var S=[{id:"a",price:400,category:"rifle",magSize:30,reserveAmmo:60},{id:"b",price:300,category:"rifle",magSize:30,reserveAmmo:60}];var nj=()=>{};var pM={playEquip(){}};',env);
const E=engine.runInContext(env);const e=new E();
Object.assign(e,{phase:'buy',csMoney:1200,player:{slots:[{id:'a'},null,null],ammo:[0,0,0],reserve:[0,0,0],vestLevel:0,helmetLevel:0,armor:0,glooWalls:4,medkits:4},config:{evoLevel:0},emitHud(){}});
assert.equal(e.buyCsItem('weapon','a'),false);assert.equal(e.csMoney,1200);
assert.equal(e.buyCsItem('weapon','b'),true);assert.equal(e.csMoney,900);
assert.equal(e.buyCsItem('gloo'),true);assert.equal(e.player.glooWalls,5);assert.equal(e.csMoney,600);
assert.equal(e.buyCsItem('gloo'),false);assert.equal(e.csMoney,600);
assert.equal(e.buyCsItem('medkit'),true);assert.equal(e.player.medkits,5);assert.equal(e.buyCsItem('medkit'),false);assert.equal(e.csMoney,400);
assert.equal(e.buyCsItem('vest'),true);assert.equal(e.csMoney,0);assert.equal(e.player.armor,200);
e.csMoney=900;assert.equal(e.buyCsItem('vest'),false);assert.equal(e.csMoney,900);
e.phase='active';assert.equal(e.buyCsItem('weapon','a'),false);assert.equal(e.csMoney,900);
(async()=>{
 const {Match}=await import('./server/arena.mjs');
 const m=new Match('TEST','0',false,'cs');
 for(let n=0;n<8;n++){const id=''+n;assert(m.join({id,name:'P'+n}));m.ready(id,true)}
 assert(m.start('0'));assert.equal(m.s.buy,9);assert.equal(m.s.countdown,12);
 const p=m.s.players[0];assert.equal(p.cash,900);
 assert(!m.action('0',{type:'buy',item:'rifle'}));assert.equal(p.cash,300);assert.equal(p.rifle,true);
 const money=p.cash;assert(m.action('0',{type:'buy',item:'rifle'}));assert.equal(p.cash,money);
 assert(!m.action('0',{type:'buy',item:'kit'}));assert.equal(p.cash,200);
 const q=m.s.players[1];q.cash=1900;
 for(let n=0;n<3;n++)assert(!m.action('1',{type:'buy',item:'wall'}));
 assert.equal(q.walls,3);const capMoney=q.cash;assert(m.action('1',{type:'buy',item:'wall'}));assert.equal(q.cash,capMoney);
 assert(m.action('1',{type:'buy',item:'invalid'}));
 while(m.s.buy)m.step();
 assert(m.s.countdown>0);const lockMoney=q.cash;assert(m.action('1',{type:'buy',item:'vest'}));assert.equal(q.cash,lockMoney);
 while(m.s.countdown)m.step();
 assert.equal(m.s.buy,0);assert.equal(m.s.countdown,0);
 console.log('CS shop UI (local and online), exact integration, local duplicate/full/late checks, real authoritative online buy-phase and caps passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
