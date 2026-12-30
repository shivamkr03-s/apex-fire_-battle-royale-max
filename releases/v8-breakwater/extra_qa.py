import threading
from websockets.sync.client import connect
def partner():
 try:
  with connect('ws://127.0.0.1:3077/arena',origin=url,proxy=None) as ws:
   ws.send(json.dumps({'type':'hello'}))
   for raw in ws:
    m=json.loads(raw)
    if m['type']=='welcome':
     ws.send(json.dumps({'type':'join','code':code}))
     ws.send(json.dumps({'type':'ready','value':True}))
    if m['type']=='echo':ws.send(raw)
    if m['type']=='state' and m['phase']=='finished':break
 except Exception as e:stamp('Partner',str(e)[:70])
ready(t)
btn(t,'Play online')
t.locator('.lobby8').wait_for()
btn(t,'Custom HUD')
t.locator('#hud8').wait_for()
for w,h in [(740,360),(844,390),(915,412),(1024,768),(1920,1080)]:
 t.set_viewport_size({'width':w,'height':h})
 for count in (2,3,4,5):
  click(t,'[data-op=p%d]'%count)
  errs=t.evaluate("""()=>{const boxes=[...document.querySelectorAll('[data-pad]:not([hidden])')].map(b=>b.getBoundingClientRect());return boxes.filter((b,i)=>b.x<0||b.y<0||b.right>innerWidth+.1||b.bottom>innerHeight+.1||boxes.slice(i+1).some(q=>Math.hypot(b.x+b.width/2-q.x-q.width/2,b.y+b.height/2-q.y-q.height/2)<(b.width+q.width)/2-.5)).length}""")
  if errs:stamp('Overlap',w,h,count,errs)
 stamp('Checked layout',w,h)
t.set_viewport_size({'width':844,'height':390})
click(t,'[data-op=p3]')
click(t,'[data-op="w1"]')
click(t,'[data-op="Undo"]')
click(t,'[data-op="Redo"]')
t.screenshot(path='ApexV8-HUD.jpg',quality=93)
click(t,'[data-op="save"]')
t.locator('#hud8').wait_for(state='detached')
btn(t,'CS 4v4' if 'cs' in sys.argv else 'BR Solo')
btn(t,'Create private room')
t.locator('.code8').wait_for()
code=t.locator('.code8').inner_text().split(' ')[1]
for i in range(7 if 'cs' in sys.argv else 1):threading.Thread(target=partner,daemon=True).start()
t.wait_for_function("""()=>[...document.querySelectorAll('button')].some(e=>e.textContent==='Start round'&&!e.disabled)""")
btn(t,'Start round')
t.locator('.arena canvas[data-engine]').wait_for()
stamp('Scene',label(t)[:135])
if 'cs' in sys.argv:
 click(t,'.shop87-card:not([disabled])')
 t.screenshot(path='ApexV8-CS.jpg',quality=93)
 t.wait_for_timeout(12500)
 t.keyboard.press('q')
 t.wait_for_timeout(1000)
 t.screenshot(path='ApexV8-Ice.jpg',quality=93)
else:
 t.wait_for_function("""()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Jump'&&!b.disabled)""")
 stamp('Plane',label(t)[:120])
 t.screenshot(path='ApexV8-Flight.jpg',quality=92)
 if t.locator('.drop8').count():click(t,'.drop8')
 t.wait_for_timeout(800)
 t.screenshot(path='ApexV8-Drop.jpg',quality=94)
 t.wait_for_timeout(9200)
 t.keyboard.press("m")
 t.locator(".infFull").wait_for()
 t.locator(".infFull canvas").click(position={"x":115,"y":98})
 t.screenshot(path="ApexV8-Tactical.jpg",quality=93)
 btn(t,"Close")
 stamp('BR',label(t)[:185])
 t.screenshot(path='ApexV8-Island.jpg',quality=95)
btn(t,'Leave')
