from pathlib import Path
def sonata(s):
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,(a,s.count(a))
  s=s.replace(a,b)
 edit('pM.setAmbience(t===`lobby`?`lobby`:t===`playing`?`match`:`quiet`)','pM.setAmbience(t===`title`||t===`lobby`?`lobby`:t===`playing`?`match`:`quiet`)')
 edit('this.scoreVoice(t[2],e+2.35,.64,.018,`sine`,!0);return','this.scoreVoice(t[2],e+2.35,.64,.03,`sine`,!0);for(let i=0;i<8;i++){this.scoreVoice(t[0]+12,e+i*.58,.26,.045,`triangle`);if(i%2===0)this.scoreVoice(t[1],e+i*.58,.22,.034,`sine`)}return')
 edit('className:`launch-enter`,children:[','className:`launch-enter`,children:[') # anchor verification
 edit('onClick:e,className:`launch-enter`','onClick:()=>{sonataStart(pM);e()},className:`launch-enter`')
 edit('className:`launch-title stormlight87-title`,children:[','className:`launch-title stormlight87-title sonata-title`,children:[')
 edit('Q.jsx(tz,{}),Q.jsxs(`span`,{className:`launch-local`','Q.jsxs(`span`,{className:`sonata-badge`,children:[Q.jsx(`img`,{src:`/web-assets/sonata-crest.webp`,alt:``}),Q.jsx(tz,{})]}),Q.jsx(sonataAudioButton,{}),Q.jsxs(`span`,{className:`launch-local`')
 edit('this.setAmbience(`match`)','this.setAmbience(`match`)') # anchor
 edit('Q.jsxs(`div`,{className:`launch-route`,children:[Q.jsxs(`span`,{children:[Q.jsx(gL,{size:16}),Q.jsx(`small`,{children:`Map`}),Q.jsx(`strong`,{children:t.map})]}),Q.jsxs(`span`,{children:[Q.jsx(lL,{size:16}),Q.jsx(`small`,{children:`Mode`}),Q.jsx(`strong`,{children:t.mode})]})]}),','')
 edit('`Rift Gauntlet • Play Challenge`','`Enter Monster Fight Lobby`')
 return Path('sonata.mjs').read_text().replace('export function ','function ')+'\n'+Path('sonataFront.js').read_text()+'\n'+s
