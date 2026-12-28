#!/usr/bin/env python3
"""Prepare CC0 tevy coastal scenery from pinned, locally downloaded GLBs.
After KTX2 -> PNG via pack-cc0-transport.mjs, remove the real-time glass
transmission cost for a distant daylight scene; retain actual meshopt data.
"""
import json,struct,sys
from pathlib import Path
p,q=map(Path,sys.argv[1:3]);b=p.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);payload=b[28+n:]
assert 'CC0' in j['asset']['copyright'] and not j.get('animations') and not j.get('skins')
for m in j['materials']:
 ext=m.get('extensions',{})
 if 'KHR_materials_transmission' in ext:
  del ext['KHR_materials_transmission'];pbr=m.setdefault('pbrMetallicRoughness',{})
  pbr['baseColorFactor']=[.17,.22,.25,1];pbr['roughnessFactor']=.32;pbr['metallicFactor']=.1;m['alphaMode']='OPAQUE'
  if not ext:m.pop('extensions',None)
 if 'KHR_materials_emissive_strength' in ext:ext['KHR_materials_emissive_strength']['emissiveStrength']=.40
for key in ['extensionsUsed','extensionsRequired']:
 if key in j:j[key]=[e for e in j[key] if e!='KHR_materials_transmission']
j['asset']['extras']={'apexVisualOnly':True,'textureTranscode':'Embedded PNG; daylight glass opaque'}
header=json.dumps(j,separators=(',',':')).encode();header+=b' '*(-len(header)%4)
assert len(payload)%4==0
q.write_bytes(struct.pack('<IIIII',0x46546c67,2,28+len(header)+len(payload),len(header),0x4e4f534a)+header+struct.pack('<II',len(payload),0x004e4942)+payload)
