"""Model for Monster Rift. Blender -b -t 2 -P rift-drake.py -- /path/to/rift-drake.glb.
Design reference: creator supplied image.webp. Input measurements in Y-up coordinates.
Swept cross sections for skull, muzzle, whiskers, recurved horns, paws, fur and armour.
"""
import bpy,sys,random
from mathutils import Vector as V
from math import sin,cos,pi
random.seed(745)
bpy.ops.wm.read_factory_settings(use_empty=True)
def xyz(v):return (v[0],-v[2],v[1])
def obj(label,parent=None,loc=(0,0,0),mesh=None):
    o=bpy.data.objects.new(label,mesh)
    bpy.context.scene.collection.objects.link(o)
    o.parent=parent;o.location=xyz(loc)
    return o
def mat(name,col,rough,metal=.12,emit=0):
    a=bpy.data.materials.new(name);a.use_nodes=True
    n=a.node_tree.nodes.get('Principled BSDF')
    for k,val in [('Base Color',(*col,1)),('Metallic',metal),('Roughness',rough),('Emission Color',(*col,1)),('Emission Strength',emit)]:n.inputs[k].default_value=val
    return a
materials=[mat('NightScales',(.024,.105,.16),.56),mat('BrowScales',(.042,.19,.238),.49),mat('Spine',(.016,.051,.089),.53),mat('BlueMane',(.023,.062,.115),.61),mat('IceMane',(.075,.204,.255),.56),mat('Charcoal',(.006,.009,.016),.62),mat('Fangs',(.89,.724,.498),.36),mat('Gums',(.104,.009,.014),.65),mat('Cinder',(1,.105,.006),.33,.03,1.65),mat('Iris',(1,.55,.016),.41,.06,3),mat('Magma',(.65,.046,.006),.41,.12,.78)]
def start():
    global vs,fs,ms,uvs
    vs=[];fs=[];ms=[];uvs=[]
def end(label,parent):
    me=bpy.data.meshes.new(label);me.from_pydata(vs,[],fs);me.update()
    ids=sorted(set(ms))
    for i in ids:me.materials.append(materials[i])
    uv=me.uv_layers.new()
    for f,m in zip(me.polygons,ms):
        f.material_index=ids.index(m);f.use_smooth=True
        for j,index in zip(f.loop_indices,f.vertices):uv.data[j].uv=uvs[index]
    return obj(label,parent,mesh=me)
def strand(path,widths,mid,n=9,rough=0,root=(1,0,0)):
    path=list(map(V,path));U=V(root);base=len(vs);dist=0
    for i,p in enumerate(path):
        if i:dist+=(p-path[i-1]).length
        d=(path[min(len(path)-1,i+1)]-path[max(i-1,0)]).normalized()
        if abs(U.dot(d))>.96:U=V((0,1,0)) if abs(d.y)<.96 else V((0,0,1))
        U=(U-d*U.dot(d)).normalized();B=d.cross(U)
        a,b=widths[i] if isinstance(widths[i],tuple) else (widths[i],widths[i])
        for k in range(n):
            t=2*pi*k/n
            off=(U*a*cos(t)+B*b*sin(t))*(1+rough*(sin(5*t+i*.51)+.43*cos(7*t-i*.14)))
            vs.append(xyz(p+off));uvs.append((k/n,dist*1.3))
            if i:
                u=base+(i-1)*n+k;v=base+(i-1)*n+(k+1)%n
                fs.append((u,v,v+n,u+n));ms.append(mid if type(mid)==int else mid[min(i-1,len(mid)-1)])
def lock(a,b,c,r,m,n=7,segments=5,flat=.78):
    a,b,c=map(V,(a,b,c));pts=[];sizes=[]
    for j in range(segments+1):
        t=j/segments;pts.append(a*(1-t)**2+2*b*t*(1-t)+c*t*t)
        rad=r*(1-t**1.4)**.9*(.81+.23*sin(5*t))+.0008
        sizes.append((rad,rad*flat))
    strand(pts,sizes,m,n,.07)
def orb(center,r,m,tilt=0,n=12):
    x,y,z=center;w,h,l=r
    strand([(x,y+tilt*l*sin(j*pi/8),z+l*sin(j*pi/8)) for j in range(-4,5)],[(max(.0001,w*cos(j*pi/8)),max(.0001,h*cos(j*pi/8))) for j in range(-4,5)],m,n)
root=obj('Veyr')
start()
strand([(0,y,z) for y,z in [(1.1,-1.36),(1.14,-1.12),(1.15,-.78),(1.08,-.35),(1.15,.05),(1.21,.32),(1.37,.52),(1.49,.62),(1.69,.64)]],[.003,.355,(.42,.45),(.36,.41),(.46,.56),(.55,.68),(.49,.61),.4,.27],0,20,.043)
for j in range(13):
    z=.47-.147*j;h=1.65-.019*j+.12*cos(j*.52)
    lock((0,h-.09,z),(0,h+.34,z-.13),(0,h+.31,z-.45),.123,2)
# Shaggy ruff: alternate dark locks, light tips and hot fissures.
for side in [-1,1]:
    s=side
    for row in range(4):
        for j in range(10):
            t=j/9;z=.72-.28*row;w=.14+.235*sin(t*2.7)+.04*row
            y=1.96-t*1.09-row*.062
            tip=(s*(w+.25+.115*sin(t*3)),y+.19-.55*t+random.uniform(-.12,.12),z-.61-.25*random.random())
            lock((s*w,y,z),(s*(w+.17),y+.15-t*.32,z-.28),tip,.136+.056*random.random(),[3,4,3,2][(j+row)%4],8,6)
            if not row or j%3==0:
                lock((s*w,y-.08,z+.011),(s*(w+.26),y+.08-t*.24,z-.24),(tip[0],tip[1]-.053,tip[2]),.072,[10,8,10,3],6)
    for j in range(5):
        z=-.28-.145*j
        lock((s*.265,1.24,z),(s*.46,1.55,z-.14),(s*.44,1.42,z-.41),.175,1 if j%2 else 2)
end('CinderRuff',root)
head=obj('DrakeHead',root,(0,1.88,.69))
start()
# A single continuous skull narrowing at the bridge, then widening at the nares.
strand([(0,y,z) for y,z in [(.0,-.56),(.04,-.41),(.04,-.21),(.01,.04),(.0,.24),(-.02,.42),(-.068,.63),(-.087,.86),(-.07,.99),(-.065,1.052),(-.066,1.08)]],[.002,(.35,.32),(.461,.401),(.46,.367),(.392,.30),(.316,.22),(.284,.172),(.26,.153),(.245,.172),(.189,.125),.004],0,28,.039)
strand([(0,-.18,.07),(0,-.205,.39),(0,-.218,.83),(0,-.203,.985)],[.21,(.295,.072),(.247,.05),(.18,.046)],7,14)
for s in [-1,1]:
    # Horn rings, lateral ridges, ears, whiskers.
    pts=[];rad=[]
    for j in range(25):
        t=j/24;pts.append((s*(.297+.52*t+.086*sin(t*pi)),.205+.655*t-.092*sin(t*4.6),-.09-.92*t))
        rad.append(.231*(1-t)**.82*(1+.09*cos(j*2.95))+.0006)
    strand(pts,rad,2,15,.075)
    for j in range(4):
        t=j/4
        lock((s*(.32+.27*t),.326+.16*t,-.17-.48*t),(s*(.34+.32*t),.62+.2*t,-.18-.54*t),(s*(.35+.37*t),.615+.19*t,-.28-.58*t),.072,1)
    lock((s*.33,.149,-.04),(s*.63,.25,-.46),(s*.84,.36,-.85),.244,3,10)
    orb((.306*s,.045,.317),(.118,.115,.124),5)
    orb((.335*s,.051,.359),(.089,.055,.094),8,-.39,16)
    orb((.37*s,.05,.397),(.05,.037,.051),9,-.39)
    orb((.395*s,.052,.43),(.011,.029,.01),7)
    lock((s*.139,.114,.493),(s*.453,.108,.21),(s*.52,.406,-.02),.125,1,10,8)
    lock((s*.24,.129,.47),(s*.456,.134,.258),(s*.6,.313,.013),.053,[1,1,10,4],7)
    lock((s*.27,-.03,.46),(s*.432,-.12,.25),(s*.561,-.08,-.04),.083,0,10)
    for j in range(10):
        t=j/9
        a=(s*(.305+.113*sin(t*pi)),.31-.6*t,.16-.1*t)
        b=(s*(.55+.08*t),a[1]+.08-.18*t,-.15)
        c=(s*(.72+.114*sin(t*6)),a[1]+.27-.38*t,-.53-.19*t)
        lock(a,b,c,.111,[3,4,3,1][j%4],8,6)
        if j%2==0:lock((a[0],a[1]-.05,a[2]),(b[0],b[1]-.05,b[2]),(c[0],c[1]-.08,c[2]),.055,[10,10,4,3],6)
    orb((s*.147,-.046,.984),(.121,.122,.108),2)
    orb((s*.161,-.015,1.055),(.081,.072,.054),5,.33)
    for j in range(11):
        k=j/10;z=.29+.678*k;x=s*(.262-.058*k+.025*sin(k*pi))
        size=.097+.03*cos(j*2.37)+(.113 if j==8 else 0)
        lock((x,-.198,z),(x*1.06,-.264,z+.017),(x*.94,-.212-size,z-.027),.032+(j==8)*.021,6,7)
    for j in range(6):
        lock((s*.09,.067+.043*j,.865-.141*j),(s*.13,.127+.048*j,.78-.141*j),(s*.156,.13+.06*j,.685-.141*j),.096,1,8)
for j in range(5):
    lock((0,.214+.04*j,.437-j*.139),(0,.395+.06*j,.4-.139*j),(0,.433+.059*j,.26-.162*j),.133,[0,1,2],9)
end('ObsidianMask',head)
jaw=obj('DrakeJaw',head,(0,-.218,.15))
start()
strand([(0,y,z) for y,z in [(0,-.19),(-.064,-.025),(-.093,.19),(-.09,.49),(-.079,.72),(-.045,.854),(-.04,.89)]],[.02,(.284,.157),(.268,.135),(.214,.083),(.194,.082),(.159,.085),.001],0,16,.05)
orb((0,-.012,.388),(.206,.047,.411),7)
orb((0,.028,.34),(.13,.028,.327),10)
for s in [-1,1]:
    for j in range(9):
        z=.14+j*.082;x=s*(.213-.05*j/9)
        lock((x,-.039,z),(x*1.07,.046,z),(x,.08+.042*sin(1.98*j),z-.027),.033,6)
    for j in range(4):
        lock((s*.159,-.103,.32+j*.14),(s*.167,-.206,.26+j*.14),(s*.22,-.268,.18+j*.14),.072,2)
end('Furnace',jaw)
for s in [-1,1]:
    for front in [True,False]:
        label=('Fore' if front else 'Hind')+('L' if s<0 else 'R')
        pivot=obj(label,root,(s*.332,1.244,.412 if front else -.92))
        start()
        z=-.112 if front else .22
        strand([(0,.272,0),(0,.006,0),(s*.084,-.32,z),(s*.105,-.565,z),(s*.105,-.813,-.15),(s*.108,-1.107,.024)], [.07,.263,.211,.153,.111,.114],0,12,.058)
        orb((s*.113,-1.114,.084),(.177,.121,.226),2)
        for j in range(3):
            x=s*.106+(j-1)*.112
            orb((x,-1.144,.228),(.072,.081,.119),0)
            lock((x,-1.131,.299),(x,-1.156,.389),(x,-1.222,.433),.042,6)
            lock((s*.118,-.51-j*.127,z),(s*.19,-.564-j*.127,z-.18),(s*.221,-.632-j*.127,z-.324),.122,1 if j==1 else 2)
        end('Paw'+label,pivot)
tail=obj('DrakeTail',root,(0,1.19,-1.071))
start()
strand([(0,0,0),(.135,-.04,-.32),(.34,-.285,-.69),(.37,-.536,-1.12),(.118,-.803,-1.66),(-.3,-.65,-1.98),(-.553,-.45,-2.21)],[.236,.211,.166,.147,.11,.081,.002],2,12)
for i in range(8):
    t=i/8;x=.36*sin(t*4)
    lock((x,-t*.77,-t*2),(x,.271-t*.83,-t*2-.21),(x,.236-t*.8,-t*2-.399),.092,1)
end('Barbs',tail)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_yup=True,export_animations=False)

