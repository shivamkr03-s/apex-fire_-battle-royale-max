"""Make the separate original Monster Rift solo game reachable from Apex title and lobby."""
def upgradeRift88(s):
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,(a,s.count(a))
  s=s.replace(a,b)
 # Keep current profile and existing BR/CS selection; the independent mode
 # is non-ranked and never modifies online statistics.
 href='(location.protocol===`file:`?`https://apex-fire-v2.vercel.app/monster-rift.html`:`/monster-rift.html`)'
 edit('Q.jsx(`small`,{children:`Breakwater`})','Q.jsx(`small`,{children:`Stormlight`})')
 edit('Q.jsx(`p`,{className:`launch-note`,children:`Enter the live 3D lobby. Choose your operator, squad and battlefield.`})',
      'Q.jsxs(`a`,{href:'+href.replace(':`/monster-rift.html`',':`/challenge.html`')+',className:`rift88-title-link`,children:[Q.jsx(ER,{size:17}),`Rift Gauntlet • Play Challenge`,Q.jsx(fI,{size:16})]}),Q.jsx(`p`,{className:`launch-note`,children:`Choose your operator, squad and battlefield.`})')
 edit('Q.jsx(pR,{size:21}),`Emotes`]}),m&&Q.jsx(`aside`',
      'Q.jsx(pR,{size:21}),`Emotes`]}),Q.jsxs(`button`,{className:`rift88-nav`,onClick:()=>location.assign('+href+'),title:`Five-level solo elemental monster mode`,children:[Q.jsx(ER,{size:21}),`Monster Rift`]}),m&&Q.jsx(`aside`')
 return s
