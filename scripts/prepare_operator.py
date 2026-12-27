"""Run in a fresh Blender background session with an already rigged project file."""
from pathlib import Path
import sys
import bpy

dest = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
if dest.suffix != ".glb" or dest.exists() or dest.name in ("phantom-studio.glb","phantom-field.glb"):
    raise ValueError("Choose a new staging .glb filename")
rigs = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
if len(rigs) != 1:
    raise ValueError("Select a scene with one operator armature")
rig = rigs[0]
required = {"hips","torso","head","headWorldAnchor","neck"}
required.update(side+part for side in ("left","right") for part in ("Arm","Forearm","Leg","Shin","Ankle","Hand","Eye","Grip0","Grip1","Grip2","Grip3"))
missing = required.difference(rig.data.bones.keys())
if missing:
    raise ValueError(f"Retarget these bones first {sorted(missing)}")
meshes = [o for o in bpy.context.scene.objects if o.type=="MESH" and o.find_armature()==rig]
if not meshes or any(not o.data.uv_layers or not o.vertex_groups for o in meshes):
    raise ValueError("Expected UV mapped, skinned meshes")
bpy.ops.object.select_all(action="DESELECT")
for obj in [rig]+meshes:
    obj.select_set(True)
dest.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(dest),use_selection=True,export_format="GLB",export_animations=True,export_yup=True,export_skins=True)
print("Staged operator",dest)
