#!/usr/bin/env python3
"""Pack verified Poly Haven CC0 wall and palm textures into three small atlases.
Use the official API manifests, acquire their 1K JPEG URLs, verify MD5 before
resizing, and regenerate the checked-in browser assets without hidden inputs.
"""
import argparse,hashlib,json,subprocess
from pathlib import Path
from PIL import Image

ASSETS=('white_plaster_rough_01','blue_plaster_weathered','palm_tree_bark')
CHANNELS=(('Diffuse','diff',512),('nor_gl','normal',256),('Rough','rough',256))
UA='ApexFireAssetResearch/1.0'

def main():
 p=argparse.ArgumentParser();p.add_argument('--cache',type=Path,required=True);p.add_argument('--output',type=Path,default=Path('public'));p.add_argument('--fetch',action='store_true');a=p.parse_args();a.cache.mkdir(parents=True,exist_ok=True);a.output.mkdir(parents=True,exist_ok=True)
 manifests={}
 for name in ASSETS:
  mp=a.cache/(name+'.json')
  if a.fetch and not mp.exists():subprocess.run(['curl','-fsSL','--max-time','30','-A',UA,'https://api.polyhaven.com/files/'+name,'-o',str(mp)],check=True)
  manifests[name]=json.loads(mp.read_text())
 details={}
 for source,channel,size in CHANNELS:
  canvas=Image.new('RGB',(size*3,size))
  for i,name in enumerate(ASSETS):
   entry=manifests[name][source]['1k']['jpg'];f=a.cache/(name+'-'+channel+'.jpg')
   if a.fetch and not f.exists():subprocess.run(['curl','-fsSL','--max-time','45','-A',UA,entry['url'],'-o',str(f)],check=True)
   raw=f.read_bytes();assert len(raw)==entry['size'] and hashlib.md5(raw).hexdigest()==entry['md5'],(name,channel)
   im=Image.open(f).convert('RGB').resize((size,size),Image.Resampling.LANCZOS)
   canvas.paste(im,(i*size,0));details[name+'-'+channel]=entry
  target=a.output/('coastal-surfaces-'+channel+'.jpg');canvas.save(target,format='JPEG',quality=90 if channel=='diff' else 93,subsampling=0,optimize=True)
  print(target,target.stat().st_size,hashlib.sha256(target.read_bytes()).hexdigest(),flush=True)
 (a.cache/'verified-source-manifest.json').write_text(json.dumps(details,indent=2))
if __name__=='__main__':main()
