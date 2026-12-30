"""Run from the game directory with blender -b -t 2 -P tools/meridian_blender.py.
Build a navigational water tower and coastal palm. Export indexed triangle
streams with quantized metres and sRGB plus editable objects in a .blend.
"""
import bpy,math,random,base64,struct,json
from mathutils import Vector
from math import sin,cos,pi
from pathlib import Path
random.seed(8736)
bpy.ops.wm.read_factory_settings(use_empty=True)
assets={}
def start():
 global verts,faces,colors
 verts=[];faces=[];colors=[]
def pt(v,c):
 verts.append(tuple(v));colors.append(bytes.fromhex(c));return len(verts)-1
def tube(a,b,r,c,n=6,end=None):
 a,b=Vector(a),Vector(b)
 d=(b-a).normalized()
 u=d.orthogonal().normalized();v=d.cross(u)
 ring=[]
 for p,w in [(a,r),(b,end if end!=None else r)]:
  ring.append([pt(p+(cos(t*2*pi/n)*u+sin(t*2*pi/n)*v)*w,c) for t in range(n)])
 A,B=ring
 for t in range(n):faces.append((A[t-1],A[t],B[t],B[t-1]))
 faces.extend([list(reversed(A)),B])
def finish(name):
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(verts,[],faces);mesh.update()
 attr=mesh.color_attributes.new(name='Weathering',type='BYTE_COLOR',domain='POINT')
 for i,col in enumerate(colors):attr.data[i].color_srgb=[v/255 for v in col]+[1.]
 obj=bpy.data.objects.new(name,mesh)
 bpy.context.scene.collection.objects.link(obj)
 mat=bpy.data.materials.new(name+' finish');mat.use_nodes=True
 t=mat.node_tree
 vc=t.nodes.new('ShaderNodeVertexColor');vc.layer_name='Weathering'
 t.links.new(vc.outputs[0],t.nodes.get("Principled BSDF").inputs[0])
 mesh.materials.append(mat)
 mesh.calc_loop_triangles()
 blob=bytearray(struct.pack('<H',len(verts)))
 for (x,y,z),col in zip(verts,colors):
  blob+=struct.pack('<hhh',round(x*1500),round(z*1500),round(-y*1500))+col
 for f in mesh.loop_triangles:blob+=struct.pack('<HHH',*f.vertices)
 assets[name]=base64.b64encode(blob).decode()
 print(name,len(verts),len(mesh.loop_triangles))
def pole(r,z,h,c,end=None,n=24):tube((0,0,z),(0,0,z+h),r,c,n,end)
def xy(i,r,z,n=6):
 a=i*2*pi/n
 return (cos(a)*r,sin(a)*r,z)
start()
iron='474747';rim='343d3e';rust='894f34';tank='788581'
for i in range(6):
 tube(xy(i,2.9,-.68),xy(i,2.9,.46),.32,'959183',8,.26)
 tube(xy(i,2.9,.3),xy(i,1.93,11.5),.15,iron,8,.115)
 for j in range(3):
  def anchor(k,l):return xy(k,2.91-l*.32,.52+3.59*l)
  for a,b in [(anchor(i,j),anchor(i-1,j+1)),(anchor(i-1,j),anchor(i,j+1))]:tube(a,b,.032,rim,4)
  if j:tube(anchor(i,j),anchor(i-1,j),.067,rust,5)
pole(.19,-.3,11.9,rim,None,10)
pole(.75,10.4,1.25,iron,2.52,32)
pole(3.07,11.3,.12,rim,None,32)
pole(2.52,11.42,3.94,tank,None,36)
for z,r,h,c in [(11.54,2.54,.22,rust),(12.35,2.552,.062,iron),(13.27,2.55,.25,'c0b99f'),(13.54,2.55,.45,'924f35'),(14.03,2.55,.07,iron),(15.28,2.63,.19,iron)]:
 pole(r,z,h,c,None,36)
for i in range(24):
 tube(xy(i,3,11.36,24),xy(i,3,12.34,24),.032,iron,4)
 for z in [11.89,12.34]:tube(xy(i,3,z,24),xy(i-1,3,z,24),.033,iron,4)
 tube(xy(i,2.51,11.65,24),xy(i,2.51,15.33,24),.029,'515b59',4)
pole(2.77,15.44,1.21,'495154',.24,36)
pole(.23,16.65,.33,iron,None,12);pole(.31,16.98,.13,rim,None,12)
for s in [-1,1]:tube((3.06,s*.29,-.35),(3.06,s*.29,12.41),.038,iron,6)
for i in range(34):tube((3.06,-.29,.36*i),(3.06,.29,.36*i),.027,iron,4)
finish('Reservoir')
start()
def center(t):return Vector((t*t*.89,.38*sin(2*t),t*7.6))
for i in range(-1,15):
 t=i/15; w=.215-.092*t+.032*sin(t*6)
 tube(center(t),center(t+1/15),w,random.choice(['736149','7b6852','614f42','79654d']),7,w*.86)
for i in range(15):
 a=i*2.4
 u=Vector((cos(a),sin(a),0));v=Vector((-sin(a),cos(a),0))
 up=Vector((0,0,1))
 strength=i/15
 L=3.61-strength*1.34
 def spine(t):return center(1)+u*(t*L)+v*.22*t*t+up*((2+strength*2.2)*t-(3.6-1.76*strength)*t*t)
 def width(t):return .072+.51*sin(pi*t)**.75
 color=random.choice(['596c32','4d642a','496430','78823f','596f32','476536']) if i>1 else '827442'
 for j in range(8):
  a0=j/8;a1=a0+.125
  for s in [-1,1]:
   a=pt(spine(a0),'5e712e');b=pt(spine(a1),'97a443')
   def blade(t,k):return spine(t)+width(t)*k*(s*v+.52*u-up*(.42+.39*t))
   c=pt(blade(a1,.88),color);d=pt(blade(a0,.91),color)
   faces.append((a,b,c,d))
   e=pt(blade(a0+.035,random.uniform(1.05,1.27)),color)
   faces.append((c,d,e))
finish('FanPalm')
bpy.ops.wm.save_as_mainfile(filepath=str(Path('Meridian.blend').resolve()),compress=True)
Path('meridianMesh.js').write_text('// Generated from tools/meridian_blender.py\nconst meridianMesh='+json.dumps(assets,separators=(',',':'))+'\n')
