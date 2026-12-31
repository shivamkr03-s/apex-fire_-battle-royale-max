"""Make a cache-safe, relative static web build. Run after build.py."""
from pathlib import Path as P
import re,hashlib,json,sys,shutil
out=P(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
files={}
def put(key,src):
 dest=out/key;dest.parent.mkdir(exist_ok=True,parents=True);dest.write_bytes(src)
 files['/'+key]={'sha256':hashlib.sha256(src).hexdigest(),'size':len(src)}
def chunk(ext,b):
 name='web-assets/infinity-'+hashlib.sha256(b).hexdigest()[:16]+'.'+ext
 put(name,b);return '/'+name
page=P('ApexV8Web.html').read_text()
js=page.split('<script type="module">',1)[1].split('</script>',1)[0]
style=page.split('<style>',1)[1].split('</style>',1)[0]
key=hashlib.sha256(js.encode()).hexdigest()[:16]
for name in ['monster-rift.html','challenge.html','privacy.html','graphics-lab.html']:
 put(name,P(name).read_bytes())
extra=P('monster-rift-source.mjs').read_text()+P('eight-source.mjs').read_text()+P('graphics-lab-source.mjs').read_text()
for ref in sorted(set(re.findall(r'/web-assets/[\w.-]+',page+extra+P('monster-rift.html').read_text()+P('challenge.html').read_text()+P('graphics-lab.html').read_text()))):
 put(ref[1:],P(ref[1:]).read_bytes())
for name in ['ASSET_CREDITS.md','graphics-lab-three-MIT.txt','field-operator-MIT.txt','rapier-license.txt','HORSE87-CREDITS.md']:
 put('licenses/'+name,P(name).read_bytes())
page=page.replace('<script type="module">'+js+'</script>','<script type="module" crossorigin src="'+chunk('js',js.encode())+'"></script>').replace('<style>'+style+'</style>','<link rel="stylesheet" crossorigin href="'+chunk('css',style.encode())+'">')
(out/'index.html').write_text(page)
version=re.search(r'"version":"([^"]+)"',page)[1]
(out/'manifest.json').write_text(json.dumps(dict(version=version,buildId=key,files=files,offline=True),indent=2)+'\n')
assert all((out/name[1:]).is_file() for name in files)
print('Packaged',version,key,len(files),'assets',sum(r['size'] for r in files.values()))

