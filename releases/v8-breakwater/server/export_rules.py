"""Build single-source movement, collision and loadout values for the Node arena."""
from pathlib import Path
import re,json
def rules(s):
 def extract(start,end):
  i=s.index(start)
  return s[i:s.index(end,i)]
 layout=extract('if(e===`mill_yard`){','return r9')
 boxes=[]
 def add(id,x,y,z,w,h,d):
  boxes.append(dict(id=id,minX=x-w/2,maxX=x+w/2,minZ=z-d/2,maxZ=z+d/2,minY=y,maxY=y+h))
 for key,nums in re.findall('mO\\(n,r,`([a-z_0-9]+)`,([-.,0-9]+),[a-z],!0\\)',layout):
  add(key,*map(float,nums.split(',')))
 assert len(boxes)==6 and 'hO(n,r,`mill_c`,0,0' in layout
 assert 'mO(e,t,`${n}_c1`,r,0,i,2.1,1.5,2.1' in s and 'mO(e,t,`${n}_c2`,r+1.9,0,i+.5,1.4,1.25,1.4' in s
 add('mill_c1',0,0,0,2.1,1.5,2.1)
 add('mill_c2',1.9,0,.5,1.4,1.25,1.4)
 for x,z,w,d in json.loads('[['+layout.split('of[[')[1].split(']])')[0]+']]'):
  add(f'edge{x}_{z}',x,0,z,w,3.2,d)
 stats=[]
 for weapon in ['m4a1_draco','m500_seahorse']:
  body=s.split('id:`'+weapon+'`',1)[1].split('}',1)[0]
  stats.append({key:float(re.search('(?:^|,)'+key+':([0-9.]+)',body)[1]) for key in ['magSize','reserveAmmo','fireRate','damage','reloadTime','range','spread']})
 move=extract('function tM(e,t,n,r=wj)','var nM')
 assert move.count(',n,39,e.y)')==1
 move=move.replace(',n,39,e.y)',',n,n.limit??39,e.y)')
 ray=extract('function xj(e,t,n,r=0)','function Sj(')
 body=['// Generated from the offline client. Rebuild with build.py.','const wj=.04;',extract('function le(e,t,n,r,i,a=0)','function ue('),move,ray,
       'export {tM as move,xj as intercept,wj as tick};',
       'export const boxes='+json.dumps(boxes)+';',
       'export const guns='+json.dumps(stats)+';']
 Path('server/rules.mjs').write_text('\n'.join(body))
if __name__=='__main__':rules(next(Path('web-assets').glob('*.js')).read_text())
