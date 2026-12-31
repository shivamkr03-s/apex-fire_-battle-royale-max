"""Build a lean same-origin hosted client; the offline package remains intact."""
from pathlib import Path
import re, shutil
src=Path('ApexV8Web.html')
page=src.read_text()
marker='window.__apexOffline=true'
assert page.count(marker)==1, 'Changed build marker'
public=Path('server/public')
public.mkdir(parents=True,exist_ok=True)
(public/'index.html').write_text(page.replace(marker,'window.__apexOffline=false'))
lab=Path('graphics-lab.html')
assert lab.is_file()
shutil.copyfile(lab,public/lab.name)
shutil.copyfile('privacy.html',public/'privacy.html')
shutil.copyfile('monster-rift.html',public/'monster-rift.html')
shutil.copyfile('challenge.html',public/'challenge.html')
refs=set(re.findall(r'/web-assets/([\w.-]+)',page+lab.read_text()+Path('monster-rift.html').read_text()+Path('challenge.html').read_text()))
# The lab's JS bundle itself refers to the operator and HDR assets; collect
# every explicit asset literal from that separately compiled entry point.
refs.update(re.findall(r'/web-assets/([\w.-]+)',Path('graphics-lab-source.mjs').read_text()))
refs.update(re.findall(r'/web-assets/([\w.-]+)',Path('monster-rift-source.mjs').read_text()+Path('eight-source.mjs').read_text()))
# WebGPU match branches can add assets in the same way through build.py.
out=public/'web-assets';out.mkdir(exist_ok=True)
for name in sorted(refs):
    asset=Path('web-assets')/name
    assert asset.is_file() and not asset.is_symlink(), 'Missing client asset: '+name
    shutil.copyfile(asset,out/name)
licenses=public/'licenses';licenses.mkdir(exist_ok=True)
for name in ['ASSET_CREDITS.md','HORSE87-CREDITS.md','field-operator-MIT.txt','rapier-license.txt','graphics-lab-three-MIT.txt']:
    shutil.copyfile(name,licenses/name)
shutil.copyfile('server/vendor/ws/LICENSE',licenses/'ws-MIT.txt')
print(f'Hosted index: {(public/"index.html").stat().st_size:,} bytes, {len(refs)} client assets. No server/database files in public.')
