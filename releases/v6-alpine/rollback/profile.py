"""Optional local GPU test. Run with Chrome installed and close other heavy programs."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, time
# Keep the foreground tab visible. Samples measure presentation cadence, not GPU time.
sample = """async seconds=>{
 const c=document.querySelector("canvas[data-terrain=college]")
 const gl=c.getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info')
 const gpu=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
 let start=performance.now(),last=start,dt=[],hidden=false
 while(performance.now()-start<seconds*1000){
   await new Promise(resolve=>requestAnimationFrame(resolve))
   const now=performance.now()
   hidden ||= document.hidden
   dt.push(now-last);last=now
 }
 dt.sort((a,b)=>a-b)
 const q=p=>dt[Math.floor((dt.length-1)*p)]
 return {gpu,hidden,seconds:(last-start)/1000,frames:dt.length,internal:[c.width,c.height],
 medianFps:1000/q(.5),p95ms:q(.95),p99ms:q(.99),stalls50:dt.filter(x=>x>50).length,
 stayedInScene:c.isConnected}
}"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=False)
 for run in range(3):
  page=browser.new_page(viewport={'width':1920,'height':1080},offline=True)
  page.set_default_timeout(180000)
  page.goto(Path('Apex-Fire-V5-Frostline.html').resolve().as_uri())
  page.keyboard.press('Enter')
  def activate(selector):
   page.locator(selector).first.evaluate('el=>el.click()')
  activate('.map-select')
  activate('.mode-primary-grid button:has-text("CS Ranked")')
  if page.locator('.mode-close').count():activate('.mode-close')
  activate('.launch')
  page.get_by_text('READY NOW',exact=True).evaluate('el=>el.click()')
  page.get_by_text('FIGHT!',exact=True).first.wait_for()
  page.wait_for_selector('canvas[data-terrain=college]')
  page.wait_for_timeout(3000)
  result=page.evaluate(sample,60)
  result.update(run=run+1,browser=browser.version,time=time.time())
  print(result,flush=True)
  with open('college-profile.jsonl','a') as f:f.write(json.dumps(result)+'\n')
  page.close()
 browser.close()
