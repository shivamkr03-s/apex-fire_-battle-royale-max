from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(); page.goto('about:blank')
 code=Path('sonata.mjs').read_text().replace('export function','function')
 result=page.evaluate('''async code => {
  const make = new Function(code+'; return sonataMixer')();
  const events=['start','arrival','windup','enemy-impact','death','slash','hit','wall-break','fire','lightning','ward','counter','perfect','dodge','step','reward','victory','defeat'];
  let out={};
  for(const key of events){
   let ctx=new OfflineAudioContext(2,96000,48000);
   // Offline context is suspended before rendering; only invoke the test cue after marking its state.
   let proxy=new Proxy(ctx,{get(t,k){if(k==='state')return 'running';let x=t[k];return typeof x==='function'?x.bind(t):x}});
   let mix=make(proxy,ctx.destination);mix.cue(key,{element:'sovereign',combo:3},.2);
   let a=await ctx.startRendering();let d=a.getChannelData(0);out[key]=[Math.sqrt(d.reduce((s,x)=>s+x*x,0)/d.length),d.reduce((s,x)=>Math.max(s,Math.abs(x)),0)]
  }
  return out;
 }''',code)
 print(result,flush=True); assert all(v[0]>.0002 and v[1]<1 for v in result.values())
 b.close()
