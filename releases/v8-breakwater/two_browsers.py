log={'shots':0,'damage':0,'moves':0,'turn':False}
def observe(socket):
 def check(raw):
  m=json.loads(raw)
  if m.get('type')!='state' or m.get('phase')!='playing':return
  h=m['players'][0]
  if h['shots']>log['shots']:log['shots']=h['shots']
  log['damage']=max(log['damage'],h['damage'])
  if abs(h['x']+4)>.01 or abs(abs(h['z'])-25)>.01:log['moves']+=1
  if h['pitch']!=0:log['turn']=True
 socket.on('framereceived',check)
t.on('websocket',observe)
def join(page,handle):
 ready(page)
 stamp(page.get_by_text('Play online',exact=True).count())
 page.get_by_text('Play online',exact=True).first.evaluate('el=>el.click()')
 page.locator('input[name=username]').first.wait_for(state='attached')
 if page==t: page.screenshot(path='ApexV8-Online.jpg',quality=93)
 btn(page,'Create account instead')
 page.locator('input[name=username]').fill(handle)
 page.locator('input[type=password]').fill(uuid.uuid4().hex)
 btn(page,'Register')
 page.get_by_text('Signed in as '+handle,exact=True).wait_for(state='attached')
 page.wait_for_function("""()=>[...document.querySelectorAll('button')].some(e=>e.textContent==='Create private room'&&!e.disabled)""")
 stamp("Online lobby",label(page)[-300:])
join(t,'North_'+uuid.uuid4().hex[:6])
btn(t,'Create private room')
t.get_by_text(re.compile('Room [0-9A-F]{6}')).first.wait_for(state='attached')
code=re.search('Room ([0-9A-F]{6})',label(t))[1]
stamp("Created room")
b=new()
join(b,'South_'+uuid.uuid4().hex[:6])
b.get_by_label('Room code').fill(code)
btn(b,'Join')
btn(b,'Ready')
t.wait_for_function("""()=>[...document.querySelectorAll('button')].some(e=>e.textContent==='Start round'&&!e.disabled)""")
btn(t,"Start round")
for p0 in (t,b):
 p0.locator('.arena canvas[data-engine]').wait_for()
 stamp("Health",p0.locator('.online-health').inner_text())
t.bring_to_front()
t.wait_for_timeout(2900)
r=controls(t);stamp('Controls',r)
stamp('Surface',t.locator('.arena canvas[data-engine]').first.evaluate("e=>({...e.dataset})"))
initial=t.locator('.online-health').inner_text()
stamp('Start',initial)
t.screenshot(path="ApexV8-Start.jpg",quality=95)
drag(t,r)
t.wait_for_timeout(550)
after=t.locator('.online-health').inner_text()
stamp('After shots',after)
if initial==after and not log['shots']:
 t.wait_for_function("initial=>document.querySelector('.online-health')?.innerText!==initial",arg=initial,timeout=14500)
 after=t.locator('.online-health').inner_text()
stamp('Server',log)
assert log['shots']>0,'check server'
t.screenshot(path="ApexV8-Duel.jpg",quality=95)
btn(t,'Leave')
t.get_by_text('Quick duel',exact=True).first.wait_for(state='attached')
stamp('Two accounts reached match and host exited')
