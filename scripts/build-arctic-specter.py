#!/usr/bin/env python3
"""Original fitted Arctic Specter cosmetic kit on the licensed Scout body.

The base rig, weights, authored 1K material maps and original binary data stay
untouched. Rigid layered armor surfaces are baked in each controlling bone's
local space, with their own original weathered material atlas. No external
character artwork or mesh extraction. Python 3, Pillow and NumPy only.
"""
from __future__ import annotations
import argparse,io,json,math,struct
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter

SOURCE=Path('public/assets/characters/scout-operator.glb')
DEST=Path('public/assets/characters/arctic-specter.glb')
class Assembly:
    def __init__(self):
        self.groups={}
    def add(self,bone,points,faces,uv,role):
        p=np.array(points,dtype=float);f=np.array(faces,dtype=np.uint32)
        assert len(p)==len(uv)
        # Shape surfaces are explicitly consistently wound by their generator.
        # UV atlas skin is a new artistic material (never the source game images).
        u=np.asarray(uv,dtype=float)
        u[:,0]=(role%4*128+5+u[:,0]*118)/512
        u[:,1]=(role//4*128+5+u[:,1]*118)/256
        entry=self.groups.setdefault(bone,[[],[],[]]);start=len(entry[0])
        entry[0].extend(p.tolist());entry[1].extend(u.tolist());entry[2].extend((f+start).tolist())

A=Assembly()
# role index: weathered ice ceramic, graphite edge, quilted textile, smoked visor,
# muted cyan ceramic inlays, brushed steel, storm ceramic, dark padded polymer.
CERAMIC,EDGE,CLOTH,VISOR,ACCENT,STEEL,DARK,PAD=range(8)
def outward_faces(points,faces,center):
    p=np.asarray(points);o=np.asarray(center);out=[]
    for i,j,k in faces:
        a,b,c=p[[i,j,k]]
        if np.dot(np.cross(b-a,c-a),(a+b+c)/3-o)<0:j,k=k,j
        out.append([i,j,k])
    return out

def panel(bone,poly,depth,role,side=1,thick=.022,bevel=.11,crown=.009):
    """Closed curved beveled plate, positive or negative Z face.
    Ring inset creates actual light-catching bevels, not painted silhouettes.
    """
    q=np.asarray(poly,dtype=float);c=q.mean(0);lo=q.min(0);span=np.maximum(q.max(0)-lo,.001)
    points=[];uv=[]
    for scale,dz in [(0.98,-thick*.52),(1,-thick*.20),(1-bevel,thick*.46),(.52,thick*.48+crown)]:
        for x,y in c+(q-c)*scale:
            points.append([x,y,depth(x,y)+side*dz]);uv.append([(x-lo[0])/span[0],1-(y-lo[1])/span[1]])
    cnt=len(q);f=[]
    for k in range(3):
        for i in range(cnt):
            j=(i+1)%cnt;aa=k*cnt+i;bb=k*cnt+j
            f.extend([(aa,bb,bb+cnt),(aa,bb+cnt,aa+cnt)])
    for rr,z in [(0,-thick*.52),(3,thick*.48+crown*1.2)]:
        idx=len(points);x,y=c
        points.append([x,y,depth(x,y)+side*z]);uv.append([.5,.5])
        for i in range(cnt):f.append((idx,rr*cnt+i,rr*cnt+(i+1)%cnt))
    # Choose the orientation from the interior center of this shallow curved solid.
    A.add(bone,points,outward_faces(points,f,[*c,depth(*c)]),uv,role)

def bolt(bone,x,y,depth,role=STEEL,side=1,r=.007):
    # Authored recessed hex fastener avoids a texture-only dot.
    poly=[(x+r*math.cos(a*math.pi/3),y+r*math.sin(a*math.pi/3)) for a in range(6)]
    panel(bone,poly,depth,role,side=side,thick=.005,bevel=.25,crown=.0015)

def loft(bone,sections,role,samples=36):
    """Rounded, independently sculpted section loft with profiled helmet/collar."""
    points=[];uv=[];f=[]
    for yy,rx,rz,cz in sections:
        for i in range(samples+1):
            a=2*math.pi*i/samples
            # subtly flattened temple panels and an oblong front/back silhouette
            x=rx*math.sin(a); z=cz+rz*math.cos(a)
            points.append([x,yy,z]);uv.append([i/samples,1-(yy-sections[0][0])/(sections[-1][0]-sections[0][0])])
    for j in range(len(sections)-1):
        for i in range(samples):
            a=j*(samples+1)+i;b=a+samples+1
            f.extend([(a,a+1,b+1),(a,b+1,b)])
    # close at the ends; section radii are nonzero at base/upper lip
    for j in [0,len(sections)-1]:
        yy,_,_,cz=sections[j];idx=len(points);points.append([0,yy,cz]);uv.append([.5,1-j/(len(sections)-1)])
        for i in range(samples):f.append((idx,j*(samples+1)+i,j*(samples+1)+i+1))
    A.add(bone,points,outward_faces(points,f,[0,(sections[0][0]+sections[-1][0])/2,.009]),uv,role)

def curved_arc(bone,center,axis,span,role,layers,angles=(-1.23,1.23),segments=16,thickness=.009):
    """Piece fitted along a real limb's axis, shell open underneath, beveled rims."""
    center=np.array(center);d=np.array(axis);d=d/np.linalg.norm(d)
    front=np.array([0.,0.,1.]);front-=d*np.dot(front,d);front/=np.linalg.norm(front)
    up=np.cross(d,front)
    if up[1]<0:up=-up
    # span controls how far front/back the curved shape wraps; rotate by angle.
    points=[];uv=[];fc=[]
    a0,a1=angles;R=len(layers);N=segments+1
    for layer in (0,1):
        for k,(t,r) in enumerate(layers):
            for i,a in enumerate(np.linspace(a0,a1,N)):
                # a=0 is front; shoulder arcs can instead use side/top
                angle=a+span
                q=center+d*t+(front*math.cos(angle)+up*math.sin(angle))*(r-thickness*layer)
                points.append(q.tolist());uv.append([i/segments,k/(R-1)])
        offset=layer*R*N
        for k in range(R-1):
            for i in range(segments):
                j=offset+k*N+i
                fc.extend([(j,j+1,j+N+1),(j,j+N+1,j+N)] if layer==0 else [(j,j+N+1,j+1),(j,j+N,j+N+1)])
    S=R*N
    # perimeter connecting outer shell to its inset inner surface
    border=[*range(N),*[k*N+segments for k in range(1,R)],*[((R-1)*N+i) for i in range(segments-1,-1,-1)],*[k*N for k in range(R-2,0,-1)]]
    for i,j in zip(border,border[1:]+border[:1]):fc.extend([(i,j,j+S),(i,j+S,i+S)])
    # Determine the outer normal using the radial direction (not a global box).
    P=np.asarray(points);faces=[]
    for f in fc:
        i,j,k=f;p,q,r=P[[i,j,k]];mid=(p+q+r)/3
        radial=mid-center-d*np.dot(mid-center,d)
        face_norm=np.cross(q-p,r-p)
        if all(i<S for i in f):
            if np.dot(face_norm,radial)<0:j,k=k,j
        elif all(i>=S for i in f):
            if np.dot(face_norm,radial)>0:j,k=k,j
        faces.append((i,j,k))
    A.add(bone,points,faces,uv,role)

def transforms(doc):
    def matrix(node):
        if 'matrix' in node:return np.array(node['matrix']).reshape(4,4).T
        x,y,z,w=node.get('rotation',[0,0,0,1])
        m=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),0],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),0],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y),0],[0,0,0,1.]])
        m[:3,:3]=m[:3,:3]@np.diag(node.get('scale',[1,1,1]));m[:3,3]=node.get('translation',[0,0,0]);return m
    worlds={}
    def rec(i,parent):
        n=doc['nodes'][i];m=parent@matrix(n)
        worlds[n.get('name','node'+str(i))]=(i,m)
        for c in n.get('children',[]):rec(c,m)
    for i in doc['scenes'][doc.get('scene',0)]['nodes']:rec(i,np.eye(4))
    return worlds

def create_geometry(world):
    # Coordinates derived from the exact source rig/mesh world measurements:
    # ~1.82m high, chest front ~0.151m, hip front ~0.171m; armor clearance
    # 15–30mm in most areas. Sculpting layer separates coat and rigid shell.
    def front(x,y):return .173+.020*(1-min(abs(x)/.21,1))-.088*max(0,y-1.24)
    def back(x,y):return -.155-.012*(1-min(abs(x)/.21,1))+.04*max(0,y-1.28)
    # Chest core wraps existing actual human jacket; segmented front plates.
    panel('Bip01 Spine2',[(-.18,1.18),(-.204,1.34),(-.157,1.445),(-.079,1.464),(0,1.404),(.079,1.464),(.157,1.445),(.204,1.34),(.18,1.18),(0,1.145)],front,EDGE,thick=.033)
    for s in [-1,1]:
        # angular ceramic wing, center rib and asymmetric vent panel
        p=[(s*.012,1.394),(s*.083,1.438),(s*.146,1.418),(s*.182,1.34),(s*.152,1.249),(s*.053,1.22),(s*.012,1.263)]
        panel('Bip01 Spine2',p,lambda x,y:front(x,y)+.026,CERAMIC,thick=.030,bevel=.14,crown=.012)
        panel('Bip01 Spine2',[(s*.025,1.374),(s*.083,1.412),(s*.135,1.394),(s*.123,1.378),(s*.081,1.39),(s*.038,1.358)],lambda x,y:front(x,y)+.048,STEEL,thick=.006,bevel=.18,crown=.003)
        # subtle recessed cyan status notch, not neon-covered
        panel('Bip01 Spine2',[(s*.043,1.352),(s*.081,1.375),(s*.095,1.369),(s*.081,1.357),(s*.046,1.339)],lambda x,y:front(x,y)+.045,ACCENT,thick=.004,crown=.001)
        for xx,yy in [(s*.137,1.353),(s*.111,1.278),(s*.051,1.261)]:
            bolt('Bip01 Spine2',xx,yy,lambda x,y:front(x,y)+.043,role=EDGE)
        # short folded metal lower-lame inserts and side ventilation folds
        for yy in [1.305,1.291]:
            panel('Bip01 Spine2',[(s*.127,yy+.013),(s*.154,yy+.026),(s*.157,yy+.02),(s*.13,yy+.008)],lambda x,y:front(x,y)+.045,EDGE,thick=.004,crown=.001)
    panel('Bip01 Spine2',[(-.024,1.39),(0,1.402),(.024,1.39),(.032,1.265),(0,1.223),(-.032,1.265)],lambda x,y:front(x,y)+.021,DARK,thick=.018)
    # Split abdomen armor leaves reaching arms and bending waist free.
    for y,w in [(1.181,.148),(1.118,.145),(1.055,.136)]:
        panel('Bip01 Spine1',[(-w,y+.026),(-w*.87,y-.027),(0,y-.04),(w*.87,y-.027),(w,y+.026),(0,y+.017)],lambda x,y:front(x,y)-.004,DARK,thick=.023)
        panel('Bip01 Spine1',[(-w*.83,y+.015),(0,y+.007),(w*.83,y+.015),(w*.69,y+.003),(0,y-.013),(-w*.69,y+.003)],lambda x,y:front(x,y)+.013,STEEL,thick=.004,crown=.002)
    # Spine/shoulder armor and restraint rails readable in rear gallery views.
    panel('Bip01 Spine2',[(-.173,1.19),(-.193,1.37),(-.145,1.438),(0,1.397),(.145,1.438),(.193,1.37),(.173,1.19),(0,1.15)],back,EDGE,side=-1,thick=.032)
    for s in [-1,1]:
        panel('Bip01 Spine2',[(s*.022,1.382),(s*.137,1.411),(s*.161,1.347),(s*.147,1.208),(s*.06,1.193),(s*.022,1.282)],lambda x,y:back(x,y)-.024,DARK,side=-1,thick=.024)
        for y in [1.33,1.275]:
            panel('Bip01 Spine2',[(s*.07,y),(s*.12,y+.014),(s*.138,y+.004),(s*.13,y-.011),(s*.074,y-.012)],lambda x,y:back(x,y)-.043,STEEL,side=-1,thick=.006,crown=.003)
    # Waist belt and hip flanks, moving with the real pelvis.
    for s in [-1,1]:
        panel('Bip01 Pelvis',[(s*.084,.992),(s*.163,.984),(s*.178,.925),(s*.153,.857),(s*.091,.861)],lambda x,y:.144+.027*(1-abs(x)/.19),DARK,thick=.018)
    panel('Bip01 Pelvis',[(-.048,.991),(.048,.991),(.054,.951),(0,.932),(-.054,.951)],lambda x,y:.183,STEEL,thick=.026)
    # Closed shaped helmet, fitted over the original scout cap, not a primitive orb.
    loft('Bip01 Head',[(1.552,.076,.074,.028),(1.58,.103,.098,.018),(1.62,.119,.13,.018),(1.686,.142,.171,.029),(1.732,.137,.164,.026),(1.78,.125,.124,.005),(1.818,.093,.09,-.006),(1.848,.042,.042,-.006),(1.856,.002,.002,-.006)],DARK)
    # Helmet brow/crown and open seam at side cheek. Depth varies by x to wrap.
    def helmet_z(x,y):
        return .022+.180*math.sqrt(max(.06,1-(x/.147)**2)) - .4*max(y-1.735,0)-.46*max(1.671-y,0)
    for s in [-1,1]:
        panel('Bip01 Head',[(s*.007,1.797),(s*.063,1.805),(s*.119,1.761),(s*.13,1.72),(s*.081,1.739),(s*.014,1.749)],lambda x,y:helmet_z(x,y)+.014,CERAMIC,thick=.017,crown=.002)
        panel('Bip01 Head',[(s*.097,1.695),(s*.131,1.712),(s*.125,1.659),(s*.091,1.603),(s*.039,1.582),(s*.034,1.626),(s*.068,1.66)],lambda x,y:helmet_z(x,y)+.014,CERAMIC,thick=.014)
        for n in range(3):
            ya=1.652-n*.012
            panel('Bip01 Head',[(s*.078,ya),(s*.109,ya+.018),(s*.117,ya+.014),(s*.087,ya-.004)],lambda x,y:helmet_z(x,y)+.025,EDGE,thick=.005,crown=.001)
    # Single continuous smoked visor with tailored tapered geometry.
    panel('Bip01 Head',[(-.116,1.724),(-.077,1.737),(0,1.731),(.077,1.737),(.116,1.724),(.11,1.683),(.054,1.666),(0,1.677),(-.054,1.666),(-.11,1.683)],lambda x,y:helmet_z(x,y)+.021,EDGE,thick=.019,crown=.002)
    panel('Bip01 Head',[(-.104,1.716),(-.073,1.729),(0,1.724),(.073,1.729),(.104,1.716),(.098,1.69),(.051,1.675),(0,1.684),(-.051,1.675),(-.098,1.69)],lambda x,y:helmet_z(x,y)+.032,VISOR,thick=.010,crown=.006)
    # Two restrained arctic sensor highlights in the rim.
    for s in [-1,1]:
        panel('Bip01 Head',[(s*.018,1.728),(s*.068,1.734),(s*.1,1.724),(s*.095,1.718),(s*.067,1.728),(s*.018,1.722)],lambda x,y:helmet_z(x,y)+.040,ACCENT,thick=.004,crown=.001)
    # Extended graphite chin shield closes the exposed original cap/skin edge.
    def chin_z(x,y):return .146+.037*(1-min(abs(x)/.083,1))+.10*(y-1.56)
    panel('Bip01 Head',[(-.055,1.639),(0,1.654),(.055,1.639),(.079,1.604),(.043,1.570),(0,1.555),(-.043,1.570),(-.079,1.604)],chin_z,EDGE,thick=.024,crown=.004)
    panel('Bip01 Head',[(-.044,1.626),(0,1.64),(.044,1.626),(.037,1.586),(0,1.57),(-.037,1.586)],lambda x,y:chin_z(x,y)+.016,DARK,thick=.010,crown=.003)
    for s in [-1,1]:
        bolt('Bip01 Head',s*.063,1.605,lambda x,y:chin_z(x,y)+.013,role=STEEL,r=.006)
    for y in [1.613,1.603]:
        panel('Bip01 Head',[(-.026,y),(.026,y),(.023,y-.004),(-.023,y-.004)],lambda x,y:chin_z(x,y)+.024,DARK,thick=.003,crown=.001)
    # Lower neck fabric grommet stays on chest to avoid helmet crossing the neck joint.
    loft('Bip01 Spine2',[(1.472,.086,.079,.003),(1.504,.098,.088,.004),(1.55,.082,.081,.012)],CLOTH,samples=28)
    for s,name in [(1,'L'),(-1,'R')]:
        # Curved real bone-axis shoulder shell; asymmetry in ceramic/graphite.
        b='Bip01 '+name+' UpperArm';c=world[b][1][:3,3]
        f=world['Bip01 '+name+' Forearm'][1][:3,3];d=f-c
        curved_arc(b,c,d,.76,EDGE,[(-.049,.091),(-.02,.119),(.055,.139),(.124,.111),(.17,.083)],(-1.37,1.22))
        curved_arc(b,c,d,.77,CERAMIC if s==1 else DARK,[(-.026,.111),(.01,.136),(.061,.146),(.123,.117)],(-1.17,1.04))
        curved_arc(b,c,d,.76,STEEL,[(.132,.102),(.151,.092),(.16,.085)],(-1.16,1.06),12,.004)
        # Front forearm shells, short insets leave elbow/wrist clear.
        b='Bip01 '+name+' Forearm';c=world[b][1][:3,3];f=world['Bip01 '+name+' Hand'][1][:3,3];d=f-c
        curved_arc(b,c,d,.0,EDGE,[(.043,.073),(.075,.082),(.143,.075),(.208,.058)],(-1.37,1.38))
        curved_arc(b,c,d,0,CERAMIC if s<0 else DARK,[(.063,.082),(.087,.086),(.144,.079),(.19,.060)],(-1.0,1.0))
        curved_arc(b,c,d,0,ACCENT,[(.083,.088),(.104,.088)],(-.15,.15),8,.004)
        # Articulated thigh and shin shields: actual fitted outlines and visible cloth between.
        b='Bip01 '+name+' Thigh';cx=s*.106
        panel(b,[(cx-.052,.838),(cx+.056,.83),(cx+.062,.735),(cx+.043,.65),(cx-.035,.658),(cx-.055,.734)],lambda x,y:.127+.015*(1-min(abs(x-cx)/.065,1)),EDGE,thick=.02)
        panel(b,[(cx-.038,.815),(cx+.041,.804),(cx+.048,.735),(cx+.026,.683),(cx-.027,.69),(cx-.041,.739)],lambda x,y:.143+.013*(1-min(abs(x-cx)/.065,1)),DARK,thick=.019)
        # Kneecap follows calf; upper edge remains close to the actual knee.
        b='Bip01 '+name+' Calf';cx=s*.112
        panel(b,[(cx-.064,.522),(cx+.057,.53),(cx+.073,.48),(cx+.055,.426),(cx-.05,.429),(cx-.073,.48)],lambda x,y:.116+.029*(1-min(abs(x-cx)/.075,1)),EDGE,thick=.025)
        panel(b,[(cx-.051,.51),(cx+.045,.514),(cx+.052,.48),(cx+.034,.443),(cx-.035,.443),(cx-.052,.48)],lambda x,y:.142+.018*(1-min(abs(x-cx)/.075,1)),CERAMIC,thick=.017)
        def shin_z(x,y):return .100+.018*(1-min(abs(x-cx)/.07,1))-.07*max(.32-y,0)
        panel(b,[(cx-.047,.41),(cx+.05,.41),(cx+.061,.31),(cx+.045,.145),(cx-.03,.141),(cx-.057,.31)],shin_z,EDGE,thick=.020)
        panel(b,[(cx-.035,.391),(cx+.039,.394),(cx+.044,.306),(cx+.032,.17),(cx-.024,.165),(cx-.042,.306)],lambda x,y:shin_z(x,y)+.017,CERAMIC,thick=.019)
        for xx,yy in [(cx-.039,.478),(cx+.039,.478),(cx-.025,.368),(cx+.026,.368),(cx+.023,.2)]:
            if yy>.42:bolt(b,xx,yy,lambda x,y:.15+.016*(1-min(abs(x-cx)/.075,1)),role=STEEL,r=.006)
            else:bolt(b,xx,yy,lambda x,y:shin_z(x,y)+.028,role=EDGE,r=.006)
        panel(b,[(cx-.008,.369),(cx+.012,.382),(cx+.02,.312),(cx+.008,.229),(cx-.01,.24)],lambda x,y:shin_z(x,y)+.032,DARK,thick=.007)

def create_ember_overlays(world):
    """Distinct original sculpted Ember Vanguard fittings, attached to the same
    visual bones. No physical gear simulation or hitbox changes."""
    # Matte segmented backplate with angular bronze spine, offset panels,
    # broad upper shoulder seams and a central ceramic medallion.
    def back(x,y):return -.211+.047*max(0,y-1.30)+.025*min(abs(x)/.18,1)
    for side in [-1,1]:
        panel('Bip01 Spine2',[(side*.025,1.387),(side*.132,1.435),(side*.158,1.384),(side*.112,1.265),(side*.05,1.226),(side*.018,1.28)],back,ACCENT,side=-1,thick=.020,bevel=.16,crown=.012)
        panel('Bip01 Spine2',[(side*.041,1.374),(side*.118,1.409),(side*.141,1.377),(side*.108,1.31),(side*.058,1.285)],lambda x,y:back(x,y)-.018,DARK,side=-1,thick=.012,bevel=.12,crown=.006)
        for y in [1.32,1.282,1.244]:
            panel('Bip01 Spine2',[(side*.054,y),(side*.093,y+.018),(side*.115,y+.016),(side*.102,y-.006),(side*.061,y-.011)],lambda x,y:back(x,y)-.031,STEEL,side=-1,thick=.009,crown=.003)
    for y,w in [(1.368,.048),(1.303,.04),(1.24,.034)]:
        panel('Bip01 Spine2',[(-w,y+.024),(0,y+.037),(w,y+.024),(w*.72,y-.02),(0,y-.036),(-w*.72,y-.02)],lambda x,y:back(x,y)-.037,CERAMIC,side=-1,thick=.022,bevel=.2,crown=.009)
    # Extra raised collar insignia and sternum fillet; visually distinct V silhouette.
    def front(x,y):return .238+.009*(1-min(abs(x)/.13,1))-.055*max(0,y-1.3)
    for s in [-1,1]:
        panel('Bip01 Spine2',[(s*.028,1.374),(s*.106,1.407),(s*.128,1.386),(s*.085,1.342),(s*.037,1.309)],front,ACCENT,thick=.013,bevel=.17,crown=.006)
        panel('Bip01 Spine2',[(s*.026,1.322),(s*.075,1.35),(s*.087,1.33),(s*.045,1.285),(s*.025,1.272)],lambda x,y:front(x,y)-.005,STEEL,thick=.008,bevel=.15,crown=.002)
    panel('Bip01 Spine2',[(-.024,1.356),(0,1.372),(.024,1.356),(.018,1.316),(0,1.303),(-.018,1.316)],lambda x,y:.263,CERAMIC,thick=.011,bevel=.20,crown=.004)
    # New crown profile and cheek trim. Not copied from another game.
    def crown_z(x,y):return .026+.17*math.sqrt(max(.08,1-(x/.145)**2))-.50*max(y-1.735,0)
    panel('Bip01 Head',[(-.04,1.795),(-.026,1.824),(0,1.835),(.026,1.824),(.04,1.795),(.02,1.757),(0,1.75),(-.02,1.757)],lambda x,y:crown_z(x,y)+.015,ACCENT,thick=.018,bevel=.17,crown=.004)
    for s in [-1,1]:
        panel('Bip01 Head',[(s*.082,1.68),(s*.129,1.705),(s*.13,1.672),(s*.103,1.634),(s*.071,1.623)],lambda x,y:.035+.164*math.sqrt(max(.06,1-(x/.15)**2))-.31*max(1.68-y,0),STEEL,thick=.012,crown=.003)
    # Articulated outer shoulder lamellae. Leave elbow and wrist clear.
    for s,name in [(1,'L'),(-1,'R')]:
        b='Bip01 '+name+' UpperArm';c=world[b][1][:3,3]
        d=world['Bip01 '+name+' Forearm'][1][:3,3]-c
        curved_arc(b,c,d,.74,ACCENT,[(.004,.144),(.037,.153),(.065,.153),(.089,.137)],(-1.03,.94),14,.008)
        curved_arc(b,c,d,.74,STEEL,[(.091,.135),(.117,.125),(.143,.108)],(-1.07,1.01),12,.005)

def atlas(variant='arctic'):
    """Original procedural texture material samples. PBR maps are generated
    from authored region roles, not inferred proprietary art."""
    rng=np.random.default_rng(1723)
    n=128;y,x=np.mgrid[0:n,0:n]
    rgb=np.zeros((256,512,3),dtype=np.uint8);orm=np.zeros_like(rgb);normal=np.zeros_like(rgb);emission=np.zeros_like(rgb)
    settings=[
        ((168,185,191),.62,.12,.18),((48,59,68),.44,.48,.30),
        ((35,43,49),.85,0,.60),((20,38,48),.25,.24,.10),
        ((80,139,146),.5,.14,.24),((95,106,113),.41,.68,.27),
        ((62,79,91),.59,.18,.3),((37,44,50),.82,0,.48)]
    if variant=='ember':
        settings=[
          ((111,31,22),.52,.19,.28),((28,30,34),.46,.44,.32),
          ((34,32,34),.88,0,.60),((30,19,14),.19,.30,.10),
          ((209,94,28),.47,.32,.24),((166,139,94),.37,.74,.30),
          ((40,43,49),.57,.20,.30),((41,35,31),.84,0,.48)]

    for role,(color,rough,metal,hscale) in enumerate(settings):
        grain=rng.normal(0,1,(n,n));macro=np.asarray(Image.fromarray(rng.integers(0,255,(16,16),dtype=np.uint8)).resize((n,n),Image.Resampling.BICUBIC),float)/255-.5
        # narrow weathered scratches, incidental finish variation rather than
        # uniform color or fake painted shape. Textile gets directional weave.
        marks=Image.new('L',(n,n));draw=ImageDraw.Draw(marks)
        for i in range(40):
            xx=int(rng.integers(0,n));yy=int(rng.integers(0,n));length=int(rng.integers(3,22))
            draw.line((xx,yy,xx+int(rng.integers(-2,3)),yy+length),fill=int(rng.integers(28,110)),width=1)
        wear=np.asarray(marks.filter(ImageFilter.GaussianBlur(.35)),float)/255
        if role in [CLOTH,PAD]:
            pattern=np.sin(x*math.pi/2)*np.sin(y*math.pi/2)+.28*np.sin((x+y)*math.pi/4)
            height=pattern*.28+grain*.045+macro*.2;variation=pattern*5+grain*1.8+macro*11
        elif role==VISOR:
            height=grain*.016+macro*.08;variation=grain*.6+macro*5
        else:
            brush=np.sin(x*1.1+np.sin(y*.15)*.7)*.09
            height=grain*.045+macro*.3+wear*.18+brush
            variation=grain*2.8+macro*24+wear*40
        rr=np.clip(rough+macro*.10+grain*.012+wear*.13,.18,.94)
        grad_y,grad_x=np.gradient(height*hscale)
        norm=np.stack([-grad_x*2,-grad_y*2,np.ones_like(height)],-1);norm/=np.linalg.norm(norm,axis=-1)[:,:,None]
        a,b=(role//4)*128,(role%4)*128
        rgb[a:a+n,b:b+n]=np.clip(np.array(color)+variation[:,:,None],0,255).astype(np.uint8)
        orm[a:a+n,b:b+n]=np.stack([np.full((n,n),250),np.uint8(rr*255),np.full((n,n),round(metal*255))],-1)
        normal[a:a+n,b:b+n]=np.uint8(np.clip((norm*.5+.5)*255,0,255))
        if role==ACCENT:emission[a:a+n,b:b+n]=[60,22,4] if variant=='ember' else [15,54,60]
    result={}
    for name,arr in [('Color',rgb),('ORM',orm),('Normal',normal),('Emission',emission)]:
        stream=io.BytesIO();Image.fromarray(arr).save(stream,format='WEBP',lossless=(name!='Color'),quality=90,method=5);result[name]=stream.getvalue()
    return result

def glb_read(data):
    magic,version,length,n,kind=struct.unpack_from('<IIIII',data)
    assert (magic,version,length,kind)==(0x46546C67,2,len(data),0x4E4F534A)
    return json.loads(data[20:20+n]),bytearray(data[28+n:])

def glb_write(doc,payload):
    payload+=b'\x00'*(-len(payload)%4);doc['buffers'][0]['byteLength']=len(payload)
    raw=json.dumps(doc,separators=(',',':')).encode();raw+=b' '*(-len(raw)%4)
    return struct.pack('<IIIII',0x46546c67,2,28+len(raw)+len(payload),len(raw),0x4e4f534a)+raw+struct.pack('<II',len(payload),0x004e4942)+payload

def build(source,dest,variant='arctic'):
    A.groups.clear()
    original=source.read_bytes();doc,payload=glb_read(original);assert doc['asset']['extras']['license']=='MIT'
    worlds=transforms(doc)
    create_geometry(worlds)
    if variant=='ember':create_ember_overlays(worlds)
    title='Ember Vanguard' if variant=='ember' else 'Arctic Specter'
    prefix='VanguardArmor' if variant=='ember' else 'SpecterArmor'
    original_materials=len(doc['materials'])
    def view(raw,target=None):
        payload.extend(b'\x00'*(-len(payload)%4));offset=len(payload);payload.extend(raw);i=len(doc['bufferViews'])
        d={'buffer':0,'byteOffset':offset,'byteLength':len(raw)}
        if target:d['target']=target
        doc['bufferViews'].append(d);return i
    tex={}
    for name,raw in atlas(variant).items():
        i=len(doc['images']);doc['images'].append({'name':title+' '+name+'.webp','mimeType':'image/webp','bufferView':view(raw)})
        idx=len(doc['textures']);doc['textures'].append({'name':('Vanguard ' if variant=='ember' else 'Specter ')+name,'sampler':0,'extensions':{'EXT_texture_webp':{'source':i}}});tex[name]=idx
    doc['materials'].append({'name':title+' composite armor (original)','pbrMetallicRoughness':{'baseColorTexture':{'index':tex['Color']},'metallicRoughnessTexture':{'index':tex['ORM']},'metallicFactor':1,'roughnessFactor':1},'normalTexture':{'index':tex['Normal'],'scale':.8},'occlusionTexture':{'index':tex['ORM'],'strength':.6},'emissiveTexture':{'index':tex['Emission']},'emissiveFactor':([.5,.34,.18] if variant=='ember' else [.3,.45,.5])})
    # Darken only the existing licensed body textile so the original plate
    # layer reads clearly; the source face/normal/material images remain exact.
    doc['materials'][0]['pbrMetallicRoughness']['baseColorFactor']=([.15,.14,.14,1] if variant=='ember' else [.21,.29,.36,1])
    def accessor(arr,typ,comp,target):
        n=len(doc['accessors'])
        e={'bufferView':view(arr.tobytes(),target),'componentType':comp,'count':len(arr),'type':typ}
        if typ=='VEC3':e.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
        doc['accessors'].append(e);return n
    tris=0
    for bone,(p,uv,f) in A.groups.items():
        parent,m=worlds[bone]
        points=np.array(p);v=(np.linalg.inv(m)@np.c_[points,np.ones(len(points))].T).T[:,:3].astype('<f4')
        faces=np.asarray(f,dtype=np.uint32)
        normals=np.zeros_like(v)
        # Smooth beveled rim normals and area-weighted surface response.
        c=np.cross(v[faces[:,1]]-v[faces[:,0]],v[faces[:,2]]-v[faces[:,0]])
        for i in range(3):np.add.at(normals,faces[:,i],c)
        norms=np.linalg.norm(normals,axis=-1);normals[norms<1e-8]=[0,1,0];normals/=np.linalg.norm(normals,axis=-1)[:,None]
        assert np.isfinite(v).all() and np.isfinite(normals).all() and len(v)<65536
        idx=accessor(faces.reshape(-1).astype('<u2'),'SCALAR',5123,34963)
        attrs={key:accessor(arr,typ,5126,34962) for key,arr,typ in [('POSITION',v,'VEC3'),('NORMAL',normals.astype('<f4'),'VEC3'),('TEXCOORD_0',np.array(uv,dtype='<f4'),'VEC2')]}
        name=prefix+' '+bone.removeprefix('Bip01 ')
        mesh=len(doc['meshes']);doc['meshes'].append({'name':name,'primitives':[{'attributes':attrs,'indices':idx,'material':original_materials}]})
        nod=len(doc['nodes']);doc['nodes'].append({'name':name,'mesh':mesh,'extras':{('emberVanguard' if variant=='ember' else 'arcticSpecter'):True,'attachment':bone}})
        doc['nodes'][parent].setdefault('children',[]).append(nod)
        tris+=len(faces)
        print(name,'vertices',len(v),'tris',len(faces))
    doc['asset']['extras']['apexEmberVanguard' if variant=='ember' else 'apexArcticSpecter']={'originalKit':title+', an original armor design on the MIT Rocketbox Scout rig','armorTriangles':tris,'armorGroups':len(A.groups)}
    result=glb_write(doc,payload)
    assert tris<14000 and len(result)<2_400_000,(tris,len(result))
    dest.write_bytes(result);print(dest,len(result),'armor triangles',tris,'groups',len(A.groups))
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',type=Path,default=SOURCE);p.add_argument('--output',type=Path);p.add_argument('--variant',choices=['arctic','ember'],default='arctic');args=p.parse_args();build(args.source,args.output or (Path('public/assets/characters/ember-vanguard.glb') if args.variant=='ember' else DEST),args.variant)
if __name__=='__main__':main()
