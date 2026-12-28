"""Render five real, licensed tactical model busts to a compact catalog atlas.
Run Blender background after unpack-portrait-glb.mjs. Runtime heroes remain
the skinned models and may wear another equipped outfit; these are labelled
field-uniform reference portraits, not current gameplay screenshots.
"""
import bpy, math, sys
from mathutils import Vector
from pathlib import Path
source, out = map(Path,sys.argv[sys.argv.index('--')+1:])
out.mkdir(parents=True,exist_ok=True)
models=['field-operator','female-operator','breacher-operator','scout-operator','commander-operator']
def light(name,pos,power,color,size,aim):
    ob=bpy.data.objects.new(name,bpy.data.lights.new(name,'AREA'));bpy.context.collection.objects.link(ob)
    ob.location=pos;ob.data.energy=power;ob.data.color=color;ob.data.shape='DISK';ob.data.size=size
    ob.rotation_euler=(Vector(aim)-ob.location).to_track_quat('-Z','Y').to_euler()
for model in models:
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=str(source/model)+'.glb')
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    if not meshes: raise ValueError('No visible mesh '+model)
    # World bounds include exact imported model scale.
    bpy.context.view_layer.update()
    points=[]
    dep=bpy.context.evaluated_depsgraph_get()
    for o in meshes:
        evaluated=o.evaluated_get(dep);mesh=evaluated.to_mesh()
        points.extend(evaluated.matrix_world@v.co for v in mesh.vertices)
        evaluated.to_mesh_clear()
    lo=Vector(tuple(min(p[i] for p in points) for i in range(3)));hi=Vector(tuple(max(p[i] for p in points) for i in range(3)))
    h=hi.z-lo.z;assert .5<h<3.4,(model,lo,hi)
    center=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,hi.z-h*.105))
    # Rig imports have +Z forward in glTF, i.e. Blender -Y.
    bpy.ops.object.camera_add(location=center+Vector((h*.30,-h*2.6,h*.055)))
    cam=bpy.context.object;cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=h*.34
    scene=bpy.context.scene;scene.camera=cam
    light('Key',center+Vector((-h*1.25,-h*1.3,h*1.1)),90*h*h,(.98,.94,.86),h*.9,center)
    light('Fill',center+Vector((h*1.3,-h*.6,h*.5)),40*h*h,(.58,.82,1),h*.8,center)
    light('Rim',center+Vector((h*.5,h*1.4,h*.8)),110*h*h,(.32,.78,1),h*.66,center)
    scene.world.color=(.055,.055,.055);scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_denoising=False
    scene.render.threads_mode='FIXED';scene.render.threads=2
    scene.render.resolution_x=320;scene.render.resolution_y=384;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
    scene.view_settings.view_transform='AgX'
    scene.render.filepath=str(out/(model+'.png'));bpy.ops.render.render(write_still=True)
    print('PORTRAIT',model,'bounds',lo[:],hi[:],flush=True)
