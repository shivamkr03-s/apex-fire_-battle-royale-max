from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 t=b.new_page(viewport={'width':800,'height':450},offline=True)
 t.set_default_timeout(150000)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('pageerror',lambda e:print(str(e)[:140],e.stack[:185],flush=True))
 t.on('console',lambda m:print(m.text[:130],flush=True) if m.type=='error' else None)
 t.goto(next(Path('.').glob('*Ultra.html')).absolute().as_uri(),wait_until='domcontentloaded')
 def status():
  t.wait_for_timeout(2200)
  print(t.locator('body').inner_text()[:420],flush=True)
 status()
 t.keyboard.press('Enter')
 status()
 def click(selector):
  t.locator(selector).first.evaluate('el=>el.click()')
 t.wait_for_function("document.querySelector('canvas[data-deck=polar]')?.dataset.operatorVisual && document.querySelector('canvas[data-deck=polar]').dataset.operatorVisual !== 'fallback'")
 t.wait_for_timeout(4300)
 t.screenshot(path='V6-Deck.jpg',quality=95,timeout=140000)
 t.set_viewport_size({"width":844,"height":390})
 t.get_by_text("Flux Walls",exact=True).first.evaluate("e=>e.click()")
 click('[aria-label="Inspect Glacial Crest"]')
 t.wait_for_selector('.wear-toggle:enabled')
 click('[aria-label="Pause showcase rotation"]')
 click('.barrier-equip')
 for name in ['Full','Chipped','Damaged','Critical']:
  t.wait_for_timeout(900)
  print(t.locator('.wear-toggle').inner_text(),flush=True)
  t.screenshot(path='Shield-'+name+'.jpg',quality=92)
  click('.wear-toggle')
 assert t.locator('.barrier-equip').is_disabled()
 assert not errors,errors
