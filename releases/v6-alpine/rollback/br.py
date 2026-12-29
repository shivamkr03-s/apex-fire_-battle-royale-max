from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 t=b.new_page(viewport={'width':844,'height':390},offline=True)
 t.set_default_timeout(150000)
 t.on('pageerror',lambda e:print(str(e)[:140],e.stack[:185],flush=True))
 t.on('console',lambda m:print(m.text[:130],flush=True) if m.type=='error' else None)
 t.goto(next(Path('.').glob('*Frostline.html')).absolute().as_uri(),wait_until='domcontentloaded')
 def status():
  t.wait_for_timeout(2200)
  print(t.locator('body').inner_text()[:420],flush=True)
 status()
 t.keyboard.press('Enter')
 status()
 def click(selector):
  t.locator(selector).first.evaluate('el=>el.click()')
 click('.launch')
 t.wait_for_timeout(6000)
 status()
 t.keyboard.press("Space")
 t.wait_for_timeout(2300)
 status()
 t.screenshot(path="Frostline-BR.jpg",quality=87,timeout=180000)
