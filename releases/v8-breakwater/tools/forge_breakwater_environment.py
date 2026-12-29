"""Original V8.2 cast-concrete cover and back-mounted field pack.
No borrowed mesh, imagery or insignia. Metres, +Z forward in glTF.
Usage: blender -b -t 2 --python tools/forge_breakwater_environment.py -- web-assets
"""
import bpy, math, numpy as np, sys
from pathlib import Path
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
size=384
rng=np.random.default_rng(38128)
Y,X=np.mgrid[0:size,0:size]/size
def noise():
    n=np.zeros((size,size))
    for f,a in [(2,.22),(5,.16),(11,.12),(27,.09),(61,.065),(119,.035)]:
        for i in range(3):
            x,y=rng.integers(1, f+1,2)
            n+=a*np.cos(2*math.pi*(x*X+y*Y)+rng.uniform(0,2*math.pi))/3
    return n
n=noise()
def image(name, rgb, linear=False):
    img=bpy.data.images.new(name,width=size,height=size,alpha=False,float_buffer=False)
    if linear:img.colorspace_settings.name='Non-Color'
    rgba=np.ones((size,size,4),dtype=np.float32)
    rgba[:,:,:3]=np.clip(rgb,0,1)
    if not linear:
        rgba[:,:,:3]=np.where(rgba[:,:,:3]<=.0031308,12.92*rgba[:,:,:3],1.055*rgba[:,:,:3]**(1/2.4)-.055)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img
def textured(name,base,metal,rough,cloth=False):
    # Aggregate/pitting or a woven fabric height field. The low-frequency
    # moisture variation, fine texture and normal map share one seeded pattern.
    if cloth:
        weave=.5+.24*np.sin(X*2*math.pi*104)*np.cos(Y*2*math.pi*104)
        height=.25*n+.037*(weave-.5)+rng.normal(0,.004,(size,size))
        tint=1+n*.86+.14*(weave-.5)
    else:
        grain=rng.normal(0,.035,(size,size))
        pits=(rng.random((size,size))>.986)*.07
        height=.31*n+.2*grain-pits
        streak=np.cos(2*math.pi*(7*X+np.sin(Y*2*math.pi)*.32))
        tint=1+.74*n+grain-.19*np.maximum(0,streak-.6)*(1-Y)-pits*1.8
    rgb=np.array(base)[None,None,:]*tint[:,:,None]
    # OpenGL tangent normal (glTF +Y convention).
    dx=(np.roll(height,-1,1)-np.roll(height,1,1))*2.5
    dy=(np.roll(height,-1,0)-np.roll(height,1,0))*2.5
    normal=np.stack([-dx,-dy,np.ones_like(dx)],axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*base,1)
    nd=m.node_tree.nodes;links=m.node_tree.links;pr=nd.get('Principled BSDF')
    pr.inputs['Metallic'].default_value=metal;pr.inputs['Roughness'].default_value=rough
    for img,slot in [(image(name+'_albedo',rgb),'Base Color'),(image(name+'_normal',normal*.5+.5,True),'Normal')]:
        node=nd.new('ShaderNodeTexImage');node.image=img
        if slot=='Normal':
            nm=nd.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.48
            links.new(node.outputs['Color'],nm.inputs['Color']);links.new(nm.outputs['Normal'],pr.inputs['Normal'])
        else:links.new(node.outputs['Color'],pr.inputs[slot])
    return m
def mat(name,color,metal=0,rough=.8):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    return m
def reset():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def b(v):return (v[0],-v[2],v[1])
def box(name,c,d,m,bev=.008,theta=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=b(c));o=bpy.context.object;o.name=name
    o.scale=(d[0],d[2],d[1]);o.rotation_euler.y=theta
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);o.data.materials.append(m)
    if bev:
        mod=o.modifiers.new('edge wear','BEVEL');mod.width=bev;mod.segments=1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.select_set(False)
    return o
def join_export(materials,path):
    for m in materials:
        obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and m.name in o.data.materials]
        if not obs:continue
        if len(obs)==1:obs[0].name=m.name;continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:o.select_set(True)
        bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join()
        bpy.context.object.name=m.name
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_apply=True)
reset()
concrete=textured('Cast aggregate concrete',(.28,.29,.27),0,.91)
rib=mat('Oxidized frame',(.105,.12,.106),.35,.66)
dark=mat('Weathered seams',(.058,.064,.055),.12,.85)
yellow=mat('Faded amber warning paint',(.60,.36,.055),.03,.78)
# Profile within standard source 5.5 x 1.25 x .75 collider.
# Solid inner panel prevents sight holes. Repeated segmented front pilasters,
# upper sloped cap, steel footing and subtle original geometric warning markings.
box('core', (0,.61,0),(5.48,1.20,.66),concrete,.019)
box('continuous base', (0,.065,0),(5.5,.13,.75),rib,.02)
box('top cap', (0,1.18,0),(5.5,.14,.75),concrete,.024)
for side in [-1,1]:
    s=side
    for x in [-2.48,-.83,.83,2.48]:
        box('cast pilaster',(x,.595,s*.349),(.16,1.03,.050),concrete,.012)
    for x in [-1.68,0,1.68]:
        box('recessed joint',(x,.591,s*.334),(.024,1.01,.007),dark,.002)
        for h in [.22,.96]:
            box('original reinforcement seam plate',(x,h,s*.35),(.16,.07,.037),rib,.006)
    for x in [-2.24,2.24]:
        for k in range(3):
            box('worn yellow graphic',(x+(.11*k-.11),.90,s*.342),(.045,.155,.011),yellow,.001,.45)
join_export([concrete,rib,dark,yellow],out/'forged-environment.glb')
reset()
fabric=textured('Weathered woven olive textile',(.071,.096,.074),0,.89,True)
pocket=textured('Woven basalt accent textile',(.043,.055,.049),0,.89,True)
web=mat('Matte olive webbing',(.060,.078,.053),0,.94)
zipper=mat('Weathered graphite closures',(.105,.118,.105),.40,.55)
mark=mat('Original red ochre badge',(.38,.14,.041),.02,.78)
def superbag(name,center,scale,m,n=24,rows=14,power=.54):
    v=[];f=[];uv=[]
    for j in range(rows+1):
        p=-math.pi/2+math.pi*j/rows
        c=max(1e-5,math.cos(p))
        for i in range(n+1):
            a=2*math.pi*i/n
            form=lambda x:math.copysign(abs(x)**power,x)
            v.append(b((center[0]+scale[0]*c**power*form(math.sin(a)),
                center[1]+scale[1]*form(math.sin(p)),
                center[2]+scale[2]*c**power*form(math.cos(a)))))
            uv.append((i/n,j/rows))
    for j in range(rows):
        for i in range(n):
            a=j*(n+1)+i;f.append((a,a+1,a+n+2,a+n+1))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.data.materials.append(m)
    # Verify normals face outwards after conversion.
    from mathutils import Vector
    bc=Vector(b(center))
    if sum(poly.normal.dot(poly.center-bc) for poly in mesh.polygons)<0:
        mesh.flip_normals()
    for poly in mesh.polygons:poly.use_smooth=True
    uv_layer=mesh.uv_layers.new()
    for poly in mesh.polygons:
        for i in poly.loop_indices:uv_layer.data[i].uv=uv[mesh.loops[i].vertex_index]
    return ob
# Sized to the existing torso-space (back is -Z), using softly collapsed
# rounded volumes rather than unrounded rectangles. Details are cosmetic.
superbag('ruck textile shell',(0,.278,-.165),(.157,.177,.091),fabric)
superbag('lower cargo pocket',(0,.192,-.235),(.132,.075,.058),pocket,n=20)
superbag('top pocket',(0,.367,-.226),(.122,.062,.047),pocket,n=20)
for s in [-1,1]:
    superbag('side utility sleeve',(s*.141,.218,-.157),(.041,.097,.043),fabric,n=16,rows=10)
    box('tension band',(s*.101,.289,-.254),(.023,.30,.012),web,.003,-s*.09)
    box('strap slider',(s*.101,.28,-.265),(.039,.037,.015),zipper,.004)
    box('strap inset',(s*.101,.28,-.273),(.021,.021,.005),web,.002)
    box('shoulder carry strap',(s*.106,.409,-.107),(.028,.103,.119),web,.005,-s*.18)
for i in range(4):box('compression webbing',(0,.140+i*.025,-.286),(.18,.012,.007),web,.002)
box('horizontal closure',(0,.359,-.268),(.199,.011,.008),zipper,.003)
box('closure zipper pull',(.062,.352,-.276),(.021,.019,.008),zipper,.003)
box('identity panel',(0,.29,-.263),(.066,.042,.008),web,.004)
box('original chevron',(0,.29,-.269),(.027,.016,.006),mark,.002)
box('carry loop',(0,.455,-.156),(.087,.016,.035),web,.003)
join_export([fabric,pocket,web,zipper,mark],out/'forged-pack.glb')
