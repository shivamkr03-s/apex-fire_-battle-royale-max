"""Opening key art and title screen only; no changes to real match rendering."""
def upgradeTitle87(s):
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,(a,s.count(a))
  s=s.replace(a,b)
 edit('className:`launch-title`,children:[','className:`launch-title stormlight87-title`,children:[')
 edit('Q.jsx(`i`,{}),` COASTAL COMMAND`]}),Q.jsxs(`h1`','Q.jsx(`i`,{}),` STORMLIGHT • SEASON 01`]}),Q.jsxs(`h1`')
 edit('A new front. Your next mission.','Rise above the storm.')
 edit('Choose operators, customize your collection and deploy into a local bot match.','Enter the live 3D lobby. Choose your operator, squad and battlefield.')
 # Key art is a fast-loading title scene. The real 3D stage is created on
 # entering the lobby, not invisibly behind the full-screen illustration.
 edit('let ae=t===`title`||t===`lobby`&&g!==`online`;','let ae=t===`lobby`&&g!==`online`;')
 # Accessible visual distinction: illustration is not an in-game screenshot.
 edit('children:[`V8 Breakwater · `,t.quality,` preset selected`]','children:[`V8 Breakwater • Cinematic key art · `,t.quality,` preset`]')
 return s
