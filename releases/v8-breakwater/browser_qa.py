from playwright.sync_api import sync_playwright
from pathlib import Path
import os,re,sys,time,json,uuid
live='online' in sys.argv
url=os.environ.get("ARENA","http://127.0.0.1:3077") if live else Path('ApexV8.html').absolute().as_uri()
errors=[]
def stamp(*s):print(time.strftime('%H.%M.%S'), *s,flush=True)
def ready(t):
 t.set_default_timeout(145000)
 t.on('pageerror',lambda err:(errors.append(str(err)),stamp("PAGE ERROR",str(err)[:170],err.stack[:270])))
 def console(m):
  if m.type=='error' and "favicon" not in m.text:
   stamp('Console error',m.text[:480])
   if 'WebGL' in m.text or 'Shader' in m.text:errors.append(m.text[:230])
 t.on('console',console)
 t.add_init_script("window.__measureV6=true;window.__v7TestMirror="+str(('mirror' in sys.argv)).lower())
 t.goto(url,wait_until="domcontentloaded")
 t.locator('#root *').first.wait_for(state='attached')
 t.wait_for_timeout(800);t.keyboard.press("Enter")
 t.locator('.launch').wait_for(state='attached')
 stamp('Lobby',t.locator('body').inner_text()[:190])
def click(t,s):t.locator(s).first.evaluate('el=>el.click()')
def btn(t,s):t.locator('button').filter(has_text=re.compile('^'+re.escape(s)+'$',re.I)).or_(t.locator('button[aria-label="'+s+'"]')).first.evaluate('el=>el.click()')
def label(t):
 return t.locator('body').inner_text()[:480].replace('\n',' ')
def controls(t):
 return t.evaluate('''()=>Object.fromEntries([...document.querySelectorAll("[data-hud-control],.online-touch-actions button,.v7-stick")].map(e=>{let {x,y,width:w,height:h}=e.getBoundingClientRect();return [e.dataset.hudControl||e.ariaLabel||'joystick',[Math.round(x+w/2),Math.round(y+h/2),Math.round(w),Math.round(h)]]}))''')
def drag(t,layout):
 t.evaluate("""()=>{window.inputs7=[];for(const type of ['pointerdown','pointerup','pointercancel']) addEventListener(type,e=>window.inputs7.push([type,e.target.closest('button,[data-hud-control]')?.outerHTML.substring(0,78)]),true)}""")
 js=t.context.new_cdp_session(t)
 def fingers(typ,*xy):
  js.send("Input.dispatchTouchEvent",{'type':'touch'+typ,'touchPoints':[{'x':a,'y':b,'id':i+1} for i,(a,b) in enumerate(xy)]})
 x,y=layout['joystick'][:2];fx,fy=(layout.get('fire') or layout['Fire'])[:2]
 fingers("Start",(x,y));fingers("Move",(x,y-36));fingers("Start",(x,y-36),(fx,fy))
 for i in range(1,5):
  fingers("Move",(x,y-36),(fx+3*i,fy-5*i));t.wait_for_timeout(120)
 fingers('End');stamp('Touch sequence',t.evaluate('window.inputs7'))
def offline(t):
 ready(t)
 click(t,'.map-select')
 click(t,'.mode-primary-grid button:has-text("CS Ranked")')
 if t.locator('.mode-close').count():click(t,'.mode-close')
 click(t,'.launch')
 t.get_by_text('READY NOW',exact=True).first.evaluate('el=>el.click()')
 t.locator('[data-hud-control="fire"]').first.wait_for()
 t.wait_for_timeout(1200)
 stamp('CS',label(t))
 assert 'FIGHT!' not in label(t) and 'LIVE ROUND' not in label(t)
 stamp('Terrain',t.locator('canvas[data-terrain]').first.evaluate("e=>({...e.dataset})"))
 r=controls(t);stamp('Inputs',r)
 t.screenshot(path="ApexV8-College.jpg",quality=95)
 before=t.locator('.hud-slots').inner_text()
 drag(t,r)
 t.wait_for_function("s=>document.querySelector('.hud-slots').innerText!==s",arg=before,timeout=38000)
 t.wait_for_timeout(900)
 stamp('After fire',label(t))
 btn(t,'Customize HUD Layout')
 t.get_by_label('Custom HUD editor',exact=True).wait_for()
 stamp('Control editor',label(t))
 t.screenshot(path='HUD8.jpg',quality=91)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
 def new():
  return browser.new_page(viewport={'width':844,'height':390},has_touch=True,offline=not live)
 t=new()
 try:
  if live:exec(Path("extra_qa.py" if 'extra' in sys.argv else "two_browsers.py").read_text())
  else:offline(t)
  assert not errors,errors[:2]
  stamp('PASS')
 except Exception:
  stamp('Stopped at',label(t));t.screenshot(path="error-"+str(live)+".jpg",quality=80,timeout=14000)
  raise
 finally:browser.close()
