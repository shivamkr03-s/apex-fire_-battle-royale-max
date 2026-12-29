"""Make a portable client and server bundle. Standard library only."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json,base64,hashlib
root='ApexV8'
files=['build.py','patch7.py','restore_assets.py','package_v7.py','live.html','patch8.py','extra_qa.py','run8.sh',
 'browser_qa.py','two_browsers.py','profile.py','br.py','validate.py','Start-Online.cmd','README.md']
page=Path('server/public/index.html').read_bytes()
assets={}
with ZipFile('ApexV8-Online.zip','w',compression=ZIP_DEFLATED,compresslevel=6) as z:
 def add(path):
  if path.is_file() and '__pycache__' not in path.parts:
   if path.suffix=='.cmd':
    z.writestr(root+'/'+path.name,path.read_text().replace('\n','\r\n'))
   else:z.write(path,root+'/'+path.as_posix())
 for path in files:add(Path(path))
 for ext in ['*.js','*.css','*-test.cjs','server/**/*']:
  for path in Path('.').glob(ext):add(path)
 for path in sorted(Path('web-assets').iterdir()):
  if path.suffix in ['.css','.js']:add(path);continue
  raw=path.read_bytes(); data=base64.b64encode(raw)
  index=page.find(data[:80])
  if index>=0 and page[index:index+len(data)]==data:
   assets[path.name]=[index,len(data),hashlib.sha256(raw).hexdigest()]
  else:add(path)
 z.writestr(root+'/asset-index.json',json.dumps(assets))
print('Shared assets',len(assets))
with ZipFile('ApexV8-Online.zip') as z:
 assert z.testzip() is None
 assert len(z.namelist())==len(set(z.namelist()))
 print('Checked',len(z.namelist()),'files')
