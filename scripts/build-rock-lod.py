"""Derive a lower triangle version of the existing licensed CC0 rock scan.
Run: blender -b --threads 2 --python scripts/build-rock-lod.py
Preserves the imported material, texture and UVs; no new external input."""
import bpy
from pathlib import Path
root=Path.cwd();src=root/'public/ph-rock-face.glb';dest=root/'public/ph-rock-face-lod.glb'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(src))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(meshes)==1
o=meshes[0];bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.object.mode_set(mode='OBJECT')
before=sum(len(p.vertices)-2 for p in o.data.polygons)
mod=o.modifiers.new('Preserve CC0 rock silhouette','DECIMATE');mod.decimate_type='COLLAPSE';mod.ratio=.12
bpy.ops.object.modifier_apply(modifier=mod.name)
after=sum(len(p.vertices)-2 for p in o.data.polygons)
assert 2500<after<4200 and o.data.uv_layers
bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',export_yup=True,export_apply=True)
print(f'Original CC0 rock scan: {before} -> {after} triangles; {dest.stat().st_size} bytes')
# Blender export drops source author metadata; restore clear CC0 attribution.
import struct,json
raw=dest.read_bytes();json_len=struct.unpack_from('<I',raw,12)[0]
j=json.loads(raw[20:20+json_len]);j['asset']['copyright']='Poly Haven Rock Face 02 by Dario Barresi and Rico Cilliers (CC0); decimated by Apex Fire'
j['asset']['extras']={'license':'CC0','source':'https://polyhaven.com/a/rock_face_02','triangles':after}
payload=json.dumps(j,separators=(',',':')).encode();payload+=b' '*((-len(payload))%4)
remainder=raw[20+json_len:]
dest.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(payload)+len(remainder))+struct.pack('<I4s',len(payload),b'JSON')+payload+remainder)
