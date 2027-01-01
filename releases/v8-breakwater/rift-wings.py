"""Blender 4.3. Run with blender -b -t 2 -P rift-wings.py -- /path/to/rift-pinions.glb.
Feather profiles and spars measured by eye from the Meshy design, in an 800 unit grid.
All meshes are built here, with no external texture dependencies."""
import bpy,sys
from mathutils import Vector as V
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(label,parent=None,loc=(0,0,0),mesh=None):
    o=bpy.data.objects.new(label,mesh)
    bpy.context.scene.collection.objects.link(o)
    o.parent=parent;o.location=loc
    return o
def mat(label,rgb,m,r,glow=0):
    a=bpy.data.materials.new(label);a.use_nodes=True
    n=a.node_tree.nodes.get('Principled BSDF')
    for k,val in [('Base Color',(*rgb,1)),('Metallic',m),('Roughness',r),('Emission Color',(*rgb,1)),('Emission Strength',glow)]:n.inputs[k].default_value=val
    return a
alloys=[mat('Petroleum',(.028,.14,.177),.48,.4),mat('Indigo',(.019,.048,.081),.5,.44),mat('Gilt',(.75,.421,.138),.63,.37),mat('Flux',(.065,.87,1),.23,.26,2.5),mat('Patina',(.28,.135,.048),.57,.39),mat('Peacock',(.038,.25,.266),.54,.37)]
def begin():
    global vs,fs,ms
    vs=[];fs=[];ms=[]
def finish(label,parent):
    me=bpy.data.meshes.new(label);me.from_pydata(vs,[],fs);me.update()
    ids=sorted(set(ms))
    for i in ids:me.materials.append(alloys[i])
    for f,m in zip(me.polygons,ms):f.material_index=ids.index(m);f.use_smooth=True
    return obj(label,parent,mesh=me)
def profile(rows,palette):
    n=len(rows[0]);base=len(vs)
    for row in rows:vs.extend(row)
    for i in range(len(rows)-1):
        for j in range(n):
            a=base+n*i+j;b=base+n*i+(j+1)%n
            fs.append((a,b,b+n,a+n));ms.append(palette[j%len(palette)])
def tube(path,r,m,n=6):
    rows=[]
    for k,p in enumerate(path):
        f=(V(path[min(k+1,len(path)-1)])-V(path[max(0,k-1)])).normalized()
        axis=f.cross(V((0,1,0))).normalized();across=f.cross(axis)
        R=r[k] if isinstance(r,list) else r
        rows.append([V(p)+R*(axis*cos(a*2*pi/n)+across*sin(a*2*pi/n)) for a in range(n)])
    profile(rows,[m])
def hoop(pos,rad,r,m):
    tube([V(pos)+V((rad*cos(i*pi/16),0,rad*sin(i*pi/16))) for i in range(33)],r,m,8)
root=obj('PinionRig')
begin()
for i in [-1,1]:
    tube([(i*.09,.081,-.3),(i*.123,.096,-.07),(i*.16,.082,.19)],.024,2)
    tube([(i*.08,.025,-.3),(i*.08,.025,.18)],.102,1,8)
    for j in range(5):tube([(i*.11,.095,.11-j*.084),(i*.161,.093,.127-j*.084)],.023,4)
for rad,d,r,mi in [(.141,.136,.019,2),(.117,.144,.012,1),(.064,.154,.012,3),(.043,.163,.025,0),(.014,.168,.017,3)]:hoop((0,d,-.047),rad,r,mi)
for j in range(14):
    a=j*pi/7
    tube([(r*cos(a+u),.15,-.047+r*sin(a+u)) for r,u in [(.069,0),(.097,.22),(.117,.29)]],.009,2)
finish('Reactor',root)
tips=[(699,54),(773,38),(764,78),(746,117),(727,151),(710,177),(688,202),(663,222),(644,238),(620,253),(603,270),(581,281),(564,296),(550,307),(531,317),(517,324),(501,329),(487,333),(470,335),(457,334)]
for side,name in [(1,'R'),(-1,'L')]:
    def pos(p,lift=0):
        x,z=(p[0]-400)*.00655,(244-p[1])*.00655
        return V((side*x,.05+x*.22+x*x*.05-z*.26+lift,z))
    shoulder=pos((425,244));wrist=pos((521,158))
    arm=obj('Hinge'+name,root,shoulder)
    hand=obj('Fan'+name,arm,wrist-shoulder)
    for outer in [False,True]:
        origin=wrist if outer else shoulder
        begin()
        def quill(a,b,w,depth,m,trim,ridge):
            u,v=pos(a,depth)-origin,pos(b,depth)-origin
            cross=V((-(v.z-u.z),0,(v.x-u.x))).normalized()*side
            rows=[];spine=[]
            for k in range(9):
                f=k/8
                W=w*(.61+.42*sin(f*pi))*(1-.97*f**6)
                p=u.lerp(v,f)+V((0,.076*sin(pi*f),-.042*sin(pi*f)))
                q=V((0,W*.185,0));r=cross*W
                row=[p+r+q*.35,p+r*.91+q*.6,p+q*1.58,p-r*.92+q*.58,p-r,p-q*.12]
                rows.append(row if side==1 else row[::-1])
                spine.append(p+q*1.58)
            profile(rows,[trim,m,m,trim,1,1] if side==1 else [1,trim,m,m,trim,1])
            if ridge:tube(spine,[.007*(1-k/10) for k in range(9)],4 if m==0 else 2,4)
        for i,(x,y) in enumerate(tips):
            if (i<11)!=outer:continue
            j=i/19
            a,b=528-95*j**1.5,145+110*j
            quill((a,b),(x,y),.146-.071*j,.006*i,0 if i%3 else 1,4,True)
            quill((a,b),(a*.49+x*.51,b*.49+y*.51),.087-.018*j,.13+i*.003,5 if i%2 else 0,2,False)
            quill((a-8,b+3),(a*.78+x*.22,b*.78+y*.22),.067,.219+i*.002,1,4,False)
        path=[(427,251),(444,228),(458,202),(460,176),(464,160),(490,151),(521,147)] if not outer else [(482,161),(516,146),(551,130),(582,116),(644,89),(696,61)]
        def spar(points,offset,radii,mi):tube([pos(p,offset)-origin for p in points],radii,mi,8)
        spar(path,.216,[.052,.052,.068,.067,.055,.04,.005] if not outer else [.061,.058,.049,.035,.018,.002],2)
        spar(path,.248,.019,4)
        spar(path[1:4],.268,.011,3)
        if not outer:
            at=pos((475,166),.266)-origin
            for rad,r,mi in [(.098,.023,4),(.077,.012,2),(.044,.018,3)]:hoop(at,rad,r,mi)
            spar([(421,240),(445,239),(459,219),(478,189)],.10,.055,1)
        finish('Vaned'+name+str(int(outer)),hand if outer else arm)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_yup=True,export_animations=False,export_texcoords=False,export_materials='EXPORT')

