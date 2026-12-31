from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import sys
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=sys.argv[1] if len(sys.argv)>1 else '/tmp/apex-native-final'));Thread(target=s.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{s.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio'])
 for w,h in [(390,844),(844,390),(1280,720)]:
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=True,reduced_motion='reduce');page=c.new_page();page.goto(base+'/',wait_until='domcontentloaded')
  page.locator('.launch-enter').wait_for(timeout=25000)
  assert not page.locator('.launch-route').count()
  cta=page.locator('.rift88-title-link');assert 'enter monster fight lobby' in cta.inner_text().lower()
  assert cta.get_attribute('href')=='/challenge.html'
  rect=cta.bounding_box();assert rect['x']>=0 and rect['x']+rect['width']<=w+1,rect
  page.screenshot(path=f'/tmp/native-opening-{w}.png');print(w,h,'opening CTA PASS',flush=True)
  c.close()
 b.close()
s.shutdown()
