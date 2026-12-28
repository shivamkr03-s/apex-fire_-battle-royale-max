"""Render front and rear real armored game geometry using the unpacked GLB. CPU asset inspection, not actual browser gameplay.
Run after scripts/unpack-portrait-glb.mjs and pass the unpacked asset path and output directory.
"""
import bpy,math,sys
from mathutils import Vector
from pathlib import Path
source,out=map(Path,sys.argv[sys.argv.index("--")+1:]);out.mkdir(parents=True,exist_ok=True);bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False);bpy.ops.import_scene.gltf(filepath=str(source))
bpy.context.view_layer.update()
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and (o.name.startswith(('SpecterArmor','VanguardArmor')) or o.name.startswith('sm022'))];
for o in bpy.context.scene.objects:
 if o.type=='MESH' and o not in meshes:o.hide_render=True
dep=bpy.context.evaluated_depsgraph_get();points=[]
for o in meshes:
 ev=o.evaluated_get(dep);mesh=ev.to_mesh();p=[ev.matrix_world@v.co for v in mesh.vertices];points.extend(p);ev.to_mesh_clear();print(o.name,'bounds',tuple(min(t[i] for t in p) for i in range(3)),tuple(max(t[i] for t in p) for i in range(3)),flush=True)
lo=Vector(tuple(min(p[i] for p in points) for i in range(3)));hi=Vector(tuple(max(p[i] for p in points) for i in range(3)));h=hi.z-lo.z;center=Vector((0,0,h*.5));assert 1.7<h<2.2,(lo,hi)
def light(name,pos,power,color,size,aim):
  ob=bpy.data.objects.new(name,bpy.data.lights.new(name,'AREA'));bpy.context.collection.objects.link(ob)
  ob.location=pos;ob.data.energy=power;ob.data.color=color;ob.data.shape='DISK';ob.data.size=size
  ob.rotation_euler=(Vector(aim)-ob.location).to_track_quat('-Z','Y').to_euler()
light('Soft key',(-2.1,-3.1,3.0),280,(.99,.96,.91),2,center)
light('Fill',(2.5,-2.0,2.2),125,(.6,.8,1),1.5,center)
light('Rim',(1,2.1,3),320,(.45,.8,1),1.5,center)
# Slight bounce light reveals back armor.
light('Rear soft',(-2.2,2.5,2.4),180,(.89,.94,1),1.8,center)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006));floor=bpy.context.object;floor.name='Neutral studio floor'
mat=bpy.data.materials.new('Slate stage');mat.diffuse_color=(.025,.037,.048,1);floor.data.materials.append(mat)
bpy.ops.object.camera_add();cam=bpy.context.object;scene=bpy.context.scene;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=2.13
scene.world.color=(.055,.055,.055);scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False;scene.render.threads_mode='FIXED';scene.render.threads=2
scene.render.resolution_x=560;scene.render.resolution_y=720;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB';scene.render.film_transparent=False;scene.view_settings.view_transform='AgX'
for name,pos in [('front',(0.72,-4.5,1.24)),('back',(-1.0,4.5,1.35))]:
 cam.location=pos;cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();scene.render.filepath=str(out/f'arctic-specter-{name}.png');bpy.ops.render.render(write_still=True)
