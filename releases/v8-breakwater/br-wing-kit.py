"""Blender 4.3. Run from the release folder with -b -P br-wing-kit.py -- web-assets/kestrel-v1.glb.
Adds turbine housings and light strips to the existing Meshy-inspired Blender wing design."""
from pathlib import Path
source=Path(__file__).with_name('rift-wings.py').read_text()
extra="""
        if not outer:
            # Twin nacelles, exhaust irises and segmented heat shields.
            at=pos((486,177),.285)-origin
            rows=[]
            for depth,r in [(-.34,.024),(-.265,.103),(-.16,.136),(.11,.135),(.19,.124),(.215,.116),(.212,.09),(.15,.08),(.127,.012)]:
                rows.append([at+V((r*cos(j*pi/10),depth,r*sin(j*pi/10))) for j in range(20)])
            profile(rows,[1,1,1,4,1])
            for dep,r,m in [(-.13,.137,2),(.082,.136,4),(.167,.131,2),(.213,.094,3),(.197,.055,3),(.178,.024,3)]:hoop(at+V((0,dep,0)),r,.009,m)
            for j in range(10):
                a=pi*j/5
                tube([at+V((.137*cos(a),y,.137*sin(a))) for y in [-.12,-.05,.075]],.008,4,4)
        else:
            spar([(523,146),(551,133),(582,119),(644,92),(690,68)],.268,[.011,.011,.008,.006,.002],3)
"""
exec(compile(source.replace("        finish('Vaned'",extra+"        finish('Vaned'"),"rift-wings.py","exec"))
