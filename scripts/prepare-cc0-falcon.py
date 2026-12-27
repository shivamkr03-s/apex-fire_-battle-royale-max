"""Run with Blender: blender -b -P scripts/prepare-cc0-falcon.py -- SOURCE.glb DESTINATION.glb. Original CC0 falcon, local cosmetic perched head animation."""
import bpy, math, sys, json, struct
from mathutils import Vector
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
source,destination=map(Path,args)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(source.resolve()))
mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bpy.context.view_layer.objects.active=mesh
mesh.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mesh.name='Horus Falcon mesh'
mesh.data.name='PeregrineFalcon_LobbyLOD'
# The original source contains a small disconnected tail island with a visible
# gap below the rump. Move it into the body silhouette before decimation.
# In Blender coordinates all tail-island vertices have y > .63 m.
for v in mesh.data.vertices:
    if v.co.y>.63:
        v.co.y-=.15
        v.co.z+=.19
mesh.data.update()
mesh.data.calc_loop_triangles()
print('Source triangles',len(mesh.data.loop_triangles))
dec=mesh.modifiers.new('Mobile showcase LOD','DECIMATE');dec.ratio=.24
bpy.ops.object.modifier_apply(modifier=dec.name)
mesh.data.calc_loop_triangles()
print('Optimized triangles',len(mesh.data.loop_triangles))
for image in bpy.data.images:
    if image.size[0]>512 or image.size[1]>512:
        k=512/max(image.size)
        image.scale(max(1,round(image.size[0]*k)),max(1,round(image.size[1]*k)))
        image.pack()
# Two-bone cosmetic perch rig: the body and feet stay stationary; a soft
# upper-neck mask blends the small idle head turns into the plumage.
arm_data=bpy.data.armatures.new('FalconPerchRig')
arm=bpy.data.objects.new('FalconPerchRig',arm_data)
bpy.context.collection.objects.link(arm)
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True);bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='EDIT')
body=arm.data.edit_bones.new('PerchBody');body.head=(0,0,-.15);body.tail=(0,0,.15)
head=arm.data.edit_bones.new('FalconHead');head.head=(0,-.45,.53);head.tail=(0,-.58,.84);head.parent=body
bpy.ops.object.mode_set(mode='OBJECT')
body_group=mesh.vertex_groups.new(name='PerchBody')
head_group=mesh.vertex_groups.new(name='FalconHead')
def smoothstep(lo,hi,x):
    t=max(0,min(1,(x-lo)/(hi-lo)));return t*t*(3-2*t)
for v in mesh.data.vertices:
    w=smoothstep(.46,.64,v.co.z)*smoothstep(.26,.48,-v.co.y)
    if 1-w>1e-5:body_group.add([v.index],1-w,'REPLACE')
    if w>1e-5:head_group.add([v.index],w,'REPLACE')
mesh.parent=arm
modifier=mesh.modifiers.new('Perch idle skin','ARMATURE');modifier.object=arm;modifier.use_vertex_groups=True
bone=arm.pose.bones['FalconHead'];bone.rotation_mode='XYZ'
for f,xyz in [(1,(0,0,0)),(25,(.01,.105,-.03)),(49,(-.035,.025,.025)),(73,(.022,-.10,-.02)),(97,(.035,-.035,.012)),(121,(0,0,0))]:
    bone.rotation_euler=xyz
    bone.keyframe_insert(data_path='rotation_euler',frame=f,group='FalconHead')
arm.animation_data.action.name='PerchedIdle'
bpy.context.scene.render.fps=24
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=121
bpy.context.scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT');mesh.select_set(True);arm.select_set(True)
bpy.context.view_layer.objects.active=arm
bpy.ops.export_scene.gltf(filepath=str(destination.resolve()),export_format='GLB',
    use_selection=True,export_animations=True,export_image_format='JPEG',export_jpeg_quality=86,
    export_animation_mode='ACTIONS',export_force_sampling=True)
# Embed original CC0 source and the local adaptation alongside model metadata.
data=destination.read_bytes()
n=struct.unpack_from('<I',data,12)[0]
j=json.loads(data[20:20+n]); payload=data[20+n:]
j['asset']['copyright']='CC0 1.0, Mint Falcon (https://mint.gg/free-3d-models/peregrine-falcon)'
j['asset']['extras']={'license':'CC0 1.0 Universal','source':'https://mint.gg/free-3d-models/peregrine-falcon','adaptation':'decimation, detached-tail correction, two-bone original cosmetic idle rig, texture size cap 512'}
raw=json.dumps(j,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
destination.write_bytes(struct.pack('<III',0x46546c67,2,20+len(raw)+len(payload))+struct.pack('<II',len(raw),0x4e4f534a)+raw+payload)
