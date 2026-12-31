"""Actual offline Cinematic CS with CPU WebGL, auto scale, and unchanged preference.
Does not measure physical GPU FPS. Verify visible canvas adapts under actual slow
frames, and that gameplay remains usable."""
from playwright.sync_api import sync_playwright
import os
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'])
 t=b.new_page(viewport={'width':844,'height':390},has_touch=True,offline=True)
 t.set_default_timeout(150000)
 t.add_init_script("""localStorage.setItem('apex_fire_settings_v1', JSON.stringify({graphicsPreset:'ultra',resolutionScale:0,controlScheme:'touch'}))""")
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto(Path('ApexV8.html').absolute().as_uri(),wait_until='domcontentloaded')
 def press(sel):t.locator(sel).first.evaluate('e=>e.click()')
 press('button:has-text("Enter lobby")')
 press('.map-select')
 press('.mode-primary-grid button:has-text("CS Ranked")')
 if t.locator('.mode-close').count():press('.mode-close')
 press('.launch')
 t.locator('.shop87-ready').first.wait_for()
 press('.shop87-ready')
 t.locator('[data-hud-control="fire"]').first.wait_for()
 snap="""()=>{const c=document.querySelector('canvas[data-terrain]');return c&&{ratio:c.width/c.clientWidth,width:c.width,height:c.height,clientWidth:c.clientWidth,performance:c.dataset.performance,settings:JSON.parse(localStorage.getItem('apex_fire_settings_v1'))}}"""
 print('Initial',t.evaluate(snap),flush=True)
 t.wait_for_function("""()=>{const c=document.querySelector('canvas[data-terrain]');return c?.clientWidth>0&&c.width/c.clientWidth<.7}""",timeout=100000)
 auto=t.evaluate(snap)
 assert .44<=auto['ratio']<.7,auto
 assert auto['settings']['graphicsPreset']=='ultra' and auto['settings']['resolutionScale']==0,auto
 assert t.locator('[data-hud-control="fire"]').first.is_visible()
 assert not errors,errors
 print('PASS actual software CS auto-scale',auto,flush=True)
 b.close()
