from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os
out=Path('qa-art');out.mkdir(exist_ok=True)
html=(Path('release')/'Apex-Fire-V2.html').resolve().as_uri()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE') or None,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 records=[]
 for name,w,h in [('desktop',1280,720),('phone-landscape',844,390)]:
  ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=(name!='desktop'),has_touch=(name!='desktop'))
  page=ctx.new_page();errors=[];failed=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('requestfailed',lambda r:failed.append({'url':r.url[:120], 'failure':r.failure}))
  page.goto(html,wait_until='domcontentloaded',timeout=60000)
  page.get_by_role('button',name='Enter lobby').wait_for(timeout=30000)
  page.locator('canvas').first.wait_for(timeout=30000)
  page.wait_for_timeout(2000)
  page.screenshot(path=str(out/(name+'-title.jpg')),quality=88,timeout=60000)
  page.get_by_role('button',name='Enter lobby').click(timeout=30000)
  page.get_by_test_id('lobby-start-btn').wait_for(timeout=30000)
  page.wait_for_timeout(2000)
  page.screenshot(path=str(out/(name+'-lobby.jpg')),quality=88,timeout=60000)
  page.get_by_role('button',name='Select Game Mode and Map').click(timeout=30000)
  page.get_by_text('TRAINING GROUND',exact=True).click(timeout=30000)
  page.get_by_role('button',name='Close Mode Selection').click(timeout=30000)
  page.get_by_test_id('lobby-start-btn').click(timeout=30000)
  page.get_by_role('button',name='Pause Game').wait_for(timeout=60000)
  page.wait_for_timeout(2500)
  page.screenshot(path=str(out/(name+'-training.jpg')),quality=88,timeout=60000)
  renderer=page.evaluate("""() => { const c=document.createElement('canvas');const gl=c.getContext('webgl2');const d=gl?.getExtension('WEBGL_debug_renderer_info');return gl&&d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):null }""")
  records.append({'screen':name,'renderer':renderer,'training':True,'pageErrors':errors,'failedRequests':failed,'canvasCount':page.locator('canvas').count()})
  ctx.close()
 browser.close()
 print(json.dumps(records,indent=2))
 (out/'result.json').write_text(json.dumps(records,indent=2))
 assert not any(r['pageErrors'] or r['failedRequests'] or r['canvasCount']<1 for r in records),records
