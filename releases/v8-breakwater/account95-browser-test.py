"""Real local account form test. No Google credentials or production data."""
import os, subprocess, tempfile, re
from pathlib import Path
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory(prefix='apex95-test-') as data:
    env={**os.environ,'PORT':'35991','APEX_DATA':data}
    for k in ['RAILWAY_ENVIRONMENT_ID','RAILWAY_PUBLIC_DOMAIN','APEX_ORIGIN','APEX_BIND','APEX_GOOGLE_CLIENT_ID','APEX_GOOGLE_CLIENT_SECRET','APEX_GOOGLE_REDIRECT_URI']:
        env.pop(k,None)
    server=subprocess.Popen(['node','server/start.mjs'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
    try:
        for line in server.stdout:
            if 'http://127.0.0.1:35991' in line:break
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'])
            tab=browser.new_page(viewport={'width':844,'height':468})
            tab.set_default_timeout(150000)
            errors=[];posts=[]
            tab.on('pageerror',lambda x:errors.append(str(x)))
            tab.on('request',lambda r:posts.append(r.url) if '/api/auth/' in r.url and r.method=='POST' else None)
            tab.goto('http://127.0.0.1:35991/',wait_until='domcontentloaded')
            tab.get_by_role('button',name='Enter lobby',exact=True).evaluate('e=>e.click()')
            tab.get_by_role('button',name='Play online',exact=True).evaluate('e=>e.click()')
            account=tab.get_by_role('region',name='Online account')
            name=account.get_by_label('Player username (not email)')
            pwd=account.get_by_label('Game password')
            name.wait_for()
            account.get_by_role('button',name=re.compile(r'^Create account instead$',re.I)).evaluate('e=>e.click()')
            test_email='synthetic.long.user@example.com'
            name.fill(test_email);pwd.fill('test-only-password')
            assert name.input_value()==test_email
            assert 'Google sign-in is not enabled' in account.locator('#account-handle-hint95').inner_text()
            assert account.locator('button[type=submit]').is_disabled()
            assert not posts,posts
            print('Invalid email retained and submit blocked',flush=True)
            name.fill('TestPlayer95');pwd.fill('short123')
            assert account.locator('button[type=submit]').is_disabled()
            print('Short password blocked',flush=True)
            pwd.fill('test-only-password')
            assert account.locator('button[type=submit]').is_enabled()
            account.locator('button[type=submit]').evaluate('e=>e.click()')
            account.get_by_text(re.compile(r'Signed in as TestPlayer95',re.I)).wait_for()
            print('Valid account registration passed',flush=True)
            account.get_by_role('button',name=re.compile(r'^Sign out$',re.I)).evaluate('e=>e.click()')
            account.get_by_role('button',name=re.compile(r'^Use an existing account$',re.I)).wait_for()
            account.get_by_role('button',name=re.compile(r'^Use an existing account$',re.I)).evaluate('e=>e.click()')
            name.fill('TestPlayer95');pwd.fill('test-only-password')
            assert account.locator('button[type=submit]').is_enabled()
            account.locator('button[type=submit]').evaluate('e=>e.click()')
            account.get_by_text(re.compile(r'Signed in as TestPlayer95',re.I)).wait_for()
            assert not errors,errors
            print('PASS actual local browser: full email retained, blocked submit, short password blocked, valid registration, sign out, sign in',flush=True)
            browser.close()
    finally:
        server.terminate();server.wait(timeout=10)
