from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 t=b.new_page(viewport={'width':800,'height':450},offline=True)
 t.add_init_script('window.__measureV6=true')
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
 t.wait_for_timeout(3200)
 click('.map-select')
 print(t.locator('.mode-secondary-grid').inner_text(),flush=True)
 click('.mode-secondary-grid button:has-text("Lone Wolf")')
 if t.locator('.mode-close').count():click('.mode-close')
 status()
 click('.launch')
 t.wait_for_selector('canvas[data-terrain]',timeout=160000)
 status()
 if t.get_by_text('READY NOW',exact=True).count():t.get_by_text('READY NOW',exact=True).evaluate('e=>e.click()')
 t.wait_for_timeout(5800)
 t.screenshot(path='Docks.jpg',quality=95)
 assert not errors,errors
