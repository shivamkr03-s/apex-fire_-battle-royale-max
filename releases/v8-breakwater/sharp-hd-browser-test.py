from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
import time, sys
from playwright.sync_api import sync_playwright
root=sys.argv[1] if len(sys.argv)>1 else '/tmp/apex-hd-dist'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
 def do_GET(self):
  if '/web-assets/infinity-4c71d3ebaae1d043.js' in self.path: time.sleep(7)
  super().do_GET()
sv=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));Thread(target=sv.serve_forever,daemon=True).start()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio'])
 for width,height in [(844,390),(390,844)]:
  ctx=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=2.5,has_touch=True,reduced_motion='reduce')
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='commit')
  page.locator('#infLoading').wait_for(timeout=15000)
  page.wait_for_function("getComputedStyle(document.querySelector('#infLoading')).backgroundImage.includes('premiere')&&document.querySelector('.infSplash img').complete")
  box=page.locator('.infSplash').bounding_box();assert box and box['x']>=0 and box['x']+box['width']<=width+1 and box['y']>=0 and box['y']+box['height']<=height+1,box
  page.screenshot(path=f'/tmp/sharp-splash-{width}.png')
  page.locator('#infLoading').wait_for(state='detached',timeout=30000)
  page.locator('.launch-enter').wait_for(timeout=30000)
  assert not errors,errors
  print(width,height,'cinematic splash + real transition PASS',flush=True)
  ctx.close()
 browser.close()
sv.shutdown()
