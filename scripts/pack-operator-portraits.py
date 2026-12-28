"""Combine exactly five model renders into one compact web gallery atlas.
The source model images come from our Blender script, not external artwork.
"""
from pathlib import Path
import argparse,math
from PIL import Image
p=argparse.ArgumentParser()
p.add_argument('render_directory',type=Path)
p.add_argument('atlas',type=Path)
args=p.parse_args()
names=['field-operator','female-operator','breacher-operator','scout-operator','commander-operator']
w,h=320,384
atlas=Image.new('RGB',(w*len(names),h))
for index,name in enumerate(names):
    im=Image.open(args.render_directory/(name+'.png')).convert('RGBA')
    assert im.size==(w,h),name
    # Actual cutout against a subtle studio-grade teal backdrop; no fake model detail.
    bg=Image.new('RGB',(w,h));px=bg.load()
    for y in range(h):
        for x in range(w):
            glow=max(0,1-math.sqrt(((x-w*.52)/(w*.78))**2+((y-h*.30)/(h*.90))**2))
            px[x,y]=(int(8+23*glow),int(20+48*glow),int(29+52*glow))
    bg.paste(im,(0,0),im.getchannel('A'))
    atlas.paste(bg,(w*index,0))
args.atlas.parent.mkdir(parents=True,exist_ok=True)
atlas.save(args.atlas,'JPEG',quality=85,optimize=True,progressive=True,subsampling=1)
assert args.atlas.stat().st_size<250_000,args.atlas.stat().st_size
print(args.atlas,atlas.size,args.atlas.stat().st_size)
