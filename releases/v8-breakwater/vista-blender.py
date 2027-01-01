# Run with blender -b -t 2 -P vista-blender.py
import bpy, math, random, os
from math import sin,cos,pi,exp
from mathutils import noise,Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(101)
def finish(name,verts,faces,colors):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
    for v,c in zip(attr.data,colors):v.color=(*c,1)
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    tree=mat.node_tree
    bs=tree.nodes.get("Principled BSDF")
    bs.inputs['Roughness'].default_value=.91
    node=tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name='Color'
    tree.links.new(node.outputs[0],bs.inputs['Base Color'])
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    return obj
# 360-degree ridgeline with eroded radial gullies and brighter exposed rock.
vs=[];fs=[];cs=[]
N=256
for j in range(15):
 for i in range(N):
    a=i*2*pi/N
    q=j/14
    r=1+q*.68
    x,y=r*cos(a),r*sin(a)
    h=noise.fractal(Vector((x*3,y*3,1.4)),.87,2.12,5)
    w=sin(pi*q)**.72
    u=w*(.3+.17*sin(5*a)+.08*cos(13*a)+.20*(1-abs(h))+.095*sin(19*a+q*4))-.08
    u+=w*.047*random.random()
    vs.append((x,y,u))
    shade=.24+w*.39+.17*h+.15*random.random()
    cs.append(tuple(k*shade for k in ((.41,.39,.34) if u>.24 else (.115,.185,.153))))
    if j:
        k=j*N+i;l=j*N+(i+1)%N
        fs.append((k-N,k,l,l-N))
ridge=finish('Escarpment',vs,fs,cs)
# Basalt column cluster with chipped cap stones and fractured strata
vs=[];fs=[];cs=[]
for j in range(33):
 a=j*2.4;r=.43*math.sqrt(j);cx=r*cos(a);cy=r*sin(a)
 height=(4.6-r)*random.uniform(.45,1.33)
 n=random.randrange(5,9);profile=[random.uniform(.35,.64) for _ in range(n)]
 tip=random.uniform(-.26,.26)
 for m,(s,z) in enumerate([(1.05,-.45),(1,.04),(.96,.49),(.89,.95),(.78,1)]):
    for i in range(n):
        ang=i*2*pi/n+.1*j
        d=s*profile[i]
        vs.append((cx+cos(ang)*d+tip*z,cy+sin(ang)*d+.16*z,z*height+random.uniform(-.072,.072)))
        shade=(.18+.74*max(z,0))*(.65+.35*random.random())
        cs.append((.15*shade,.125*shade,.154*shade))
        if m:
            k=len(vs)-1;l=k+1 if i<n-1 else k-n+1
            fs.append((k-n,l-n,l,k))
 fs.append(tuple(range(len(vs)-n,len(vs))))
finish('Basalt',vs,fs,cs)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('web-assets/vista-v1.glb'),export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False)
