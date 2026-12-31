"""Original fantasy game assets. Blender 4.3.2, game-scale stylized visual meshes only."""
import bpy, math, random
from pathlib import Path
out=Path(__file__).resolve().parent.parent/'web-assets'
random.seed(97)
def clear():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for coll in list(bpy.data.collections):
  if not coll.users: bpy.data.collections.remove(coll)
def mat(name,color,metal=0,rough=.6,emission=None):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if emission: p.inputs['Emission Color'].default_value=(*emission,1);p.inputs['Emission Strength'].default_value=.7
 return m
def box(name,loc,scale,m,bevel=.025):
 bpy.ops.mesh.primitive_cube_add(size=1, location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if bevel: mod=o.modifiers.new('Hand-finished edges','BEVEL');mod.width=bevel;mod.segments=2
 mod=o.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL')
 return o
def cyl(name,loc,r1,r2,depth,m,verts=12):
 bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r1,radius2=r2,depth=depth,location=loc);o=bpy.context.object;o.name=name;o.data.materials.append(m)
 return o
def export(name):
 bpy.ops.export_scene.gltf(filepath=str(out/name),export_format='GLB',export_apply=True,export_animations=False,export_materials='EXPORT')
clear()
steel=mat('Moonsteel | brushed alloy',(.43,.59,.67),.86,.30)
edge=mat('Polished edge',(.74,.86,.91),.90,.23)
bronze=mat('Copper guard',(.42,.22,.09),.81,.36)
leather=mat('Graphite grip',(.045,.055,.06),.10,.84)
rift=mat('Rift inlay',(.08,.44,.6),.42,.38,(.09,.45,.70))
# Purely decorative fantasy blade profile, hand anchor at origin.
verts=[]
for z,w,d in [(0.16,.092,.034),(.30,.109,.033),(.72,.083,.025),(.99,.055,.016),(1.20,.004,.004)]:
 verts += [(-w,0,z),(0,-d,z),(w,0,z),(0,d,z)]
faces=[]
for i in range(4):
 for j in range(4):faces.append((i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j))
faces.extend([(3,2,1,0),(16,17,18,19)])
mesh=bpy.data.meshes.new('Faceted fantasy blade');mesh.from_pydata(verts,[],faces);mesh.update()
o=bpy.data.objects.new('Rift sword blade',mesh);bpy.context.collection.objects.link(o)
o.data.materials.append(steel);o.data.materials.append(edge)
for poly in o.data.polygons: poly.material_index=1 if poly.index%4 in (0,3) else 0
for sign in [-1,1]:
 q=box('Copper flared guard', (sign*.115,0,.12),(.22,.065,.08),bronze,.018);q.rotation_euler[1]=sign*.22
 box('Crystal channel',(0,sign*.025,.62),(.023,.008,.55),rift,.003)
cyl('Wrapped handle',(0,0,-.015),.035,.039,.23,leather)
for i in range(7):cyl('Copper grip wrap',(0,0,-.117+i*.032),.041,.041,.010,bronze)
cyl('Pommel',(0,0,-.15),.052,.035,.075,steel)
export('rift-premiere-sword.glb')
bpy.ops.wm.save_as_mainfile(filepath=str(out.parent/'Rift-Premiere-Sword.blend'))
clear()
stones=[mat('Weathered stone '+str(i), (v,v*.92,v*.84),.03,.92) for i,v in enumerate([.25,.34,.43,.30,.37])]
# Individual blocks, not baked into one object, so the runtime can collapse them.
for row in range(3):
 for col in range(3):
  if row==2 and col==2: continue
  x=(col-1)*.55+(.10 if row%2 else 0)
  o=box(f'Fragment_{row}_{col}',(x,0,.24+row*.44),(.53,.38,.41),stones[(row+col)%len(stones)],.048)
  o.rotation_euler[1]=random.uniform(-.07,.07);o.rotation_euler[2]=random.uniform(-.06,.06)
# A chipped cap and fallen bricks for scenic articulation
box('Cap_fragment',(-.47,0,1.30),(.5,.41,.18),stones[2],.04)
export('rift-premiere-wall.glb')
bpy.ops.wm.save_as_mainfile(filepath=str(out.parent/'Rift-Premiere-Wall.blend'))
