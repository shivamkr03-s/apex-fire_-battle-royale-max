from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
root=sys.argv[1] if len(sys.argv)>1 else '/tmp/apex-sonata-dist'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root));Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
instrument="""(() => {window.__meters=[]; const C=AudioContext; window.AudioContext=class extends C{constructor(...a){super(...a);let analyser=this.createAnalyser();analyser.fftSize=1024;let dest=this.destination;analyser.connect(dest);const old=AudioNode.prototype.connect;window.__meters.push({c:this,a:analyser});AudioNode.prototype.connect=function(target,...rest){return old.call(this,target===dest&&this!==analyser?analyser:target,...rest)}}}; window.__rms=()=>Math.max(0,...__meters.map(({c,a})=>{let d=new Float32Array(a.fftSize);a.getFloatTimeDomainData(d);return Math.sqrt(d.reduce((v,n)=>v+n*n,0)/d.length)}))})()"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
 ctx=browser.new_context(viewport={'width':1280,'height':720})
 ctx.add_init_script(instrument)
 page=ctx.new_page();errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/challenge.html?render=2d',wait_until='domcontentloaded')
 page.wait_for_function("!document.getElementById('launch').disabled")
 page.screenshot(path='/tmp/sonata-rift-opening.png')
 page.locator('#launch').click()
 page.wait_for_function("document.body.dataset.audio==='running'")
 page.wait_for_timeout(350)
 active=max(page.evaluate('__rms()') for _ in range(8));print('Start RMS',active);assert active>.003
 page.locator('#skip').click();page.keyboard.press('f');page.wait_for_timeout(200)
 val=max(page.evaluate('__rms()') for _ in range(8));print('Combat RMS',val);assert val>.0001
 page.locator('#soundToggle').click();page.wait_for_timeout(400)
 silence=page.evaluate('__rms()');print('Muted RMS',silence);assert silence<.001
 page.locator('#soundToggle').click();page.wait_for_timeout(400);assert max(page.evaluate('__rms()') for _ in range(8))>.0001
 page.locator('#pause').click();page.wait_for_timeout(400);assert page.evaluate('__rms()')<.001
 print('Rift sound, mute, resume and pause PASS',errors);assert not errors,errors
 page.close()
 page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/',wait_until='domcontentloaded');page.locator('.sonata-audio').wait_for(timeout=30000);page.locator('.sonata-audio').click();page.wait_for_timeout(1100)
 page.screenshot(path='/tmp/sonata-main-opening.png');print('Main title RMS',page.evaluate('__rms()'));assert max(page.evaluate('__rms()') for _ in range(8))>.0001;assert not errors,errors
 print('Main opening crest and sound PASS')
 browser.close()
server.shutdown()
