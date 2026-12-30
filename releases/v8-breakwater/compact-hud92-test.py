"""Real Chromium mobile layout and BR flight smoke checks against built game.

Run python build.py first. Set CHROMIUM to the browser executable. Use
--flight to exercise BR's actual start/plane/freefall transitions (unranked
disposable offline profile). This is software-rendering QA, not an FPS claim.
"""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),
        args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    tab=browser.new_page(viewport={'width':844,'height':390},has_touch=True,offline=True)
    tab.set_default_timeout(140000)
    errors=[]
    tab.on('pageerror',lambda error:errors.append(str(error)))
    tab.goto(Path('ApexV8.html').absolute().as_uri(),wait_until='domcontentloaded')
    tab.locator('#root *').first.wait_for(state='attached')
    tab.wait_for_timeout(800);tab.keyboard.press('Enter')
    tab.locator('.basecamp nav').wait_for(state='attached')
    for w,h in [(844,390),(740,360),(915,412),(568,320),(1024,768),(390,844)]:
        tab.set_viewport_size({'width':w,'height':h})
        result=tab.evaluate("""()=>{const bounds=e=>e.getBoundingClientRect();
          const nav=[...document.querySelectorAll('.basecamp nav>button')].map(bounds);
          const profile=bounds(document.querySelector('.player-card'));
          const footer=bounds(document.querySelector('.basecamp .operator'));
          return {count:nav.length,errors:nav.filter(v=>v.top<profile.bottom||v.bottom>innerHeight||(footer.height&&v.bottom>footer.top)).length}
        }""")
        assert result=={'count':7,'errors':0},(w,h,result)
        print('Lobby geometry PASS',w,h,flush=True)
    tab.set_viewport_size({'width':844,'height':390})
    if '--flight' in sys.argv:
        tab.locator('.launch').first.evaluate('el=>el.click()')
        tab.locator('button[title="Jump from plane"]').wait_for(state='visible')
        controls=tab.evaluate("""()=>Object.fromEntries(['bag','barrier','medkit','bandage','skill','slots','map','vitals'].map(k=>{let e=document.querySelector('[data-hud-control='+k+']');return [k,e?getComputedStyle(e).display:'absent']}))""")
        assert all(controls[k] in ('none','absent') for k in ['bag','barrier','medkit','bandage','skill','slots']),controls
        assert all(controls[k] not in ('none','absent') for k in ['map','vitals']),controls
        tab.locator('button[title="Jump from plane"]').first.evaluate('el=>el.click()')
        tab.locator('button[title="Open parachute"]').wait_for(state='visible')
        print('BR actual jump/freefall and hidden flight inventory PASS',flush=True)
    assert not errors,errors
    browser.close()
