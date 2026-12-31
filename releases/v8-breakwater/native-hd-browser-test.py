from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import sys
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=sys.argv[1] if len(sys.argv)>1 else '/tmp/apex-native-dist'));Thread(target=s.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{s.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio'])
 c=b.new_context(viewport={'width':360,'height':240},device_scale_factor=2,has_touch=True,reduced_motion='reduce')
 c.add_init_script("""localStorage.setItem('apex_fire_settings_v1',JSON.stringify({graphicsPreset:'medium',resolutionScale:.5,frameLimit:45,sensitivity:1.3}));""")
 page=c.new_page();page.goto(base+'/',wait_until='domcontentloaded');page.locator('.launch-enter').wait_for(timeout=30000)
 pref=page.evaluate("JSON.parse(localStorage.getItem('apex_fire_settings_v1'))")
 assert pref['graphicsPreset']=='ultra' and pref['resolutionScale']==0 and pref['frameLimit']==45 and pref['sensitivity']==1.3,pref
 print('Real browser legacy upgrade and title rendering PASS',flush=True)
 page.close();c.close()
 c=b.new_context(viewport={'width':360,'height':240},device_scale_factor=2,has_touch=True,reduced_motion='reduce')
 # Test hardware branch on software GL by replacing the adapter string only;
 # this does NOT constitute a hardware benchmark.
 c.add_init_script("""for(const cls of [WebGLRenderingContext,WebGL2RenderingContext]){const old=cls.prototype.getParameter;cls.prototype.getParameter=function(k){return k===37446?'Test Hardware Adapter':old.call(this,k)}}""")
 p2=c.new_page();p2.goto(base+'/challenge.html?render=3d',wait_until='domcontentloaded');p2.wait_for_function("document.body.dataset.backend==='webgl2'",timeout=45000)
 p2.wait_for_timeout(2200)
 result=p2.evaluate("(()=>{let c=document.querySelector('#stage canvas');return {width:c.width,height:c.height,display:c.clientWidth,dpr:devicePixelRatio,resolution:document.body.dataset.resolution}})()")
 print('Rift simulated hardware policy canvas',result,flush=True);assert result['width']==720 and result['height']==480 and result['resolution']=='native-hd',result
 b.close()
s.shutdown()
