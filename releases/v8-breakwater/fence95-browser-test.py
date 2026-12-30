"""Actual disposable Chromium lobby with instrumented software WebGL fence.

The test prolongs one real context's fence poll; normal UI mode selection must
cancel it. This is lifecycle QA, not a GPU timing / FPS benchmark.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

instrument = r"""(()=>{
 const p=WebGL2RenderingContext.prototype,create=p.fenceSync,query=p.getSyncParameter,release=p.deleteSync;
 const t=window.__fence95Test={target:null,hold:false,created:0,polled:0,released:0,active:new Set()};
 p.fenceSync=function(...args){const sync=create.apply(this,args);if(sync&&t.hold&&this.canvas===t.target){t.active.add(sync);t.created++}return sync};
 p.getSyncParameter=function(sync,param){if(t.active.has(sync)&&param===this.SYNC_STATUS){t.polled++;return this.UNSIGNALED}return query.call(this,sync,param)};
 p.deleteSync=function(sync){if(t.active.delete(sync))t.released++;return release.call(this,sync)}
})()"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),
        args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'])
    tab=browser.new_page(viewport={'width':832,'height':468},offline=True)
    tab.set_default_timeout(150000)
    faults=[]
    tab.on('pageerror',lambda error:faults.append(str(error)))
    tab.add_init_script(instrument)
    tab.goto(Path('ApexV8.html').absolute().as_uri(),wait_until='domcontentloaded')
    tab.get_by_role('button',name='Enter lobby',exact=True).wait_for()
    tab.get_by_role('button',name='Enter lobby',exact=True).evaluate('e=>e.click()')
    tab.locator('.basecamp nav').wait_for()
    tab.evaluate("""()=>{const t=window.__fence95Test;
     t.target=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];
     if(!t.target)throw Error('Missing lobby canvas');t.hold=true}""")
    tab.wait_for_function('window.__fence95Test.polled>=2',timeout=100000)
    before=tab.evaluate('({created:__fence95Test.created,polled:__fence95Test.polled,active:__fence95Test.active.size})')
    assert before['active']==1,before
    tab.get_by_role('button',name='Select Game Mode and Map').evaluate('e=>e.click()')
    tab.get_by_role('dialog',name='Choose your battlefield').wait_for()
    tab.wait_for_function('__fence95Test.active.size===0&&__fence95Test.released===1',timeout=50000)
    after=tab.evaluate('({created:__fence95Test.created,polled:__fence95Test.polled,released:__fence95Test.released,active:__fence95Test.active.size})')
    assert after['released']==1 and after['active']==0,after
    tab.evaluate('__fence95Test.hold=false')
    tab.get_by_role('button',name='Close Mode Selection').evaluate('e=>e.click()')
    tab.get_by_role('dialog',name='Choose your battlefield').wait_for(state='hidden')
    tab.get_by_role('button',name='Select Game Mode and Map').wait_for()
    assert not faults,faults
    print('PASS actual lobby mode open/close, held WebGL fence cleaned',before,after,flush=True)
    browser.close()
