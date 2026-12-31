import bpy, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,c,metal,rough,emission=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=emission
 return m
gold=mat('Brushed amber alloy',(.77,.32,.052),.82,.24)
steel=mat('Dark titanium',(.035,.065,.086),.75,.29)
light=mat('Hot core',(.95,.29,.035),.25,.25,.8)
def plate(name,points,z,depth,material,bevel=.045):
 n=len(points);verts=[(x,y,z-depth/2) for x,y in points]+[(x,y,z+depth/2) for x,y in points]
 faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(material)
 mod=ob.modifiers.new('Machined bevel','BEVEL');mod.width=bevel;mod.segments=3
 ob.modifiers.new('Weighted normals','WEIGHTED_NORMAL');return ob
plate('Titanium shield',[(-1.42,-1.15),(-1.38,.8),(0,1.65),(1.38,.8),(1.42,-1.15),(0,-1.65)],0,.17,steel)
plate('Left spear',[(-1.08,-.77),(-.5,-.77),(.22,.62),(0,1.02)],.2,.22,gold)
plate('Right spear',[(.1,1.02),(.56,.39),(1.12,-.77),(.56,-.77),(.04,.24)],.2,.22,gold)
plate('Rift core',[(-.29,-.79),(0,-.29),(.29,-.79),(0,-1.12)],.24,.18,light,.025)
sc=bpy.context.scene
def aim(obj,point):obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.4,1.1,8.5));cam=bpy.context.object;aim(cam,(0,0,0));cam.data.type='ORTHO';cam.data.ortho_scale=3.75;sc.camera=cam
for name,pos,power,color,size in [('Warm key',(-3,4,5),650,(1,.57,.26),3.5),('Ice rim',(3,2,2),400,(.22,.67,1),2.2),('Fill',(0,-4,5),230,(1,.85,.65),3)]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size;aim(o,(0,0,0))
sc.render.engine='CYCLES';sc.cycles.samples=16;sc.cycles.use_denoising=False
sc.render.resolution_x=512;sc.render.resolution_y=512;sc.render.resolution_percentage=100;sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG';sc.render.filepath='/tmp/sonata-crest.png'
bpy.ops.wm.save_as_mainfile(filepath='Sonata-Crest.blend')
bpy.ops.render.render(write_still=True)
