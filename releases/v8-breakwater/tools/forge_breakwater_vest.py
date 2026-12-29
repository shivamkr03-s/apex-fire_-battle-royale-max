"""Original Breakwater composite vest, authored in metres (+Z forward glTF).
No proprietary meshes, photos, or real-world logos; cosmetic game prop only.
blender -b --python tools/forge_breakwater_vest.py -- web-assets/forged-vest.glb
"""
import bpy, math, os, sys
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def b(v):return (v[0],-v[2],v[1])
def mat(name,c,metal,rough):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;return m
cloth=mat('Original graphite textile',(.038,.058,.067),.03,.9)
ceramic=mat('Original slate composite',(.105,.17,.205),.23,.62)
steel=mat('Original brushed hardware',(.31,.36,.37),.64,.42)
amber=mat('Original copper identity trim',(.53,.25,.065),.48,.5)
def shell(name,rows,mat):
 # Sculpted closed front panel follows the torso: each horizontal row is an
 # arc with tapered outer edges. The reverse has thickness and smooth bevel.
 verts=[];faces=[];n=10
 for y,w,z,curve in rows:
  for i in range(n+1):
   u=i/n*2-1;verts.append(b((w*u,y,z-curve*u*u)))
 for j in range(len(rows)-1):
  for i in range(n):
   k=j*(n+1)+i;faces.append((k,k+1,k+n+2,k+n+1))
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(mat)
 for p in mesh.polygons:p.use_smooth=True
 uv=mesh.uv_layers.new(); 
 for poly in mesh.polygons:
  for i in poly.loop_indices:
   v=mesh.loops[i].vertex_index;uv.data[i].uv=((v%(n+1))/n,(v//(n+1))/(len(rows)-1))
 bpy.context.view_layer.objects.active=ob;ob.select_set(True)
 sd=ob.modifiers.new('sculpt thickness','SOLIDIFY');sd.thickness=.008
 bpy.ops.object.modifier_apply(modifier=sd.name)
 bv=ob.modifiers.new('soft rolled edge','BEVEL');bv.width=.003;bv.segments=2
 bpy.ops.object.modifier_apply(modifier=bv.name);ob.select_set(False)
 return ob
def cube(name,center,dims,mat,bevel=.004,angle=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=b(center))
 o=bpy.context.object;o.name=name;o.scale=(dims[0],dims[2],dims[1]);o.rotation_euler.y=angle
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(mat);mod=o.modifiers.new('rounded seam','BEVEL');mod.width=bevel;mod.segments=2
 bpy.ops.object.modifier_apply(modifier=mod.name);o.select_set(False);return o
shell('textile carrier',[(.102,.112,.157,.023),(.14,.145,.176,.037),(.23,.166,.179,.045),(.35,.162,.174,.052),(.428,.127,.142,.032),(.448,.098,.125,.022)],cloth)
shell('curved composite breastplate',[(.191,.103,.192,.014),(.218,.139,.204,.034),(.300,.146,.206,.035),(.363,.129,.192,.032),(.394,.091,.170,.022)],ceramic)
# Small upper shoulder bands and original geometric ash-mark.
for sign in [-1,1]:
 cube('webbing shoulder', (sign*.123,.405,.150),(.062,.112,.018),cloth,.006,-sign*.16)
 cube('quick-release clasp',(sign*.10,.367,.182),(.035,.033,.018),steel,.004)
 cube('woven side seam',(sign*.142,.25,.146),(.018,.19,.026),cloth,.004,-sign*.06)
 for i in range(3):
  cube('stitch',(sign*.125,.175+i*.034,.179),(.012,.012,.008),steel,.002)
for i in range(3):
 x=(i-1)*.07
 cube('soft pouch',(x,.148,.197),(.061,.09,.044),cloth,.008)
 cube('pouch flap',(x,.177,.219),(.055,.028,.014),ceramic,.004)
 cube('small closure',(x,.157,.227),(.017,.014,.008),steel,.002)
cube('original identity crest',(0,.332,.211),(.056,.034,.013),amber,.004)
cube('center inset',(0,.332,.221),(.032,.019,.005),cloth,.002)
# Four material batches, original smooth shell plus small rounded seam details.
bpy.ops.object.select_all(action='SELECT')
for m in [cloth,ceramic,steel,amber]:
 objs=[o for o in bpy.context.collection.objects if o.type=='MESH' and m.name in o.data.materials]
 bpy.ops.object.select_all(action='DESELECT')
 for o in objs:o.select_set(True)
 bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();bpy.context.object.name=m.name
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(sys.argv[sys.argv.index('--')+1]),export_format='GLB',export_yup=True,export_apply=True)
