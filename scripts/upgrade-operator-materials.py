#!/usr/bin/env python3
"""Create bounded packed PBR response maps for the existing MIT Rocketbox rigs.

Run once on the original seven converted GLBs. The artist-authored albedo and
tangent normals remain byte-for-byte; the new, original-derived response map
is an artistic approximation (not a measured scan): occlusion in R, roughness
in G, dielectric metalness in B. Never change geometry, joints, weights, or
animations. Source assets and license notices remain embedded.
"""
from __future__ import annotations
import argparse
import io
import json
import struct
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

MODELS = {
    # restrained original costume colors; painted fabric, not shiny steel
    "field-operator.glb": {"body": (.70, .76, .82), "helmet": (.76,.81,.86), "equipment": (.74,.78,.82)},
    "coast-ranger.glb": {"body": (.80,.84,.82)},
    "female-operator.glb": {"body": (.71,.77,.83),"helmet": (.77,.82,.87),"equipment": (.73,.79,.83)},
    "female-ranger.glb": {"body": (.80,.84,.82),"helmet": (.85,.87,.83),"equipment": (.80,.84,.82)},
    "breacher-operator.glb": {"body": (.74,.75,.79),"helmet": (.73,.76,.80),"equipment": (.72,.75,.79)},
    "scout-operator.glb": {"body": (.81,.83,.79)},
    "commander-operator.glb": {"body": (.77,.78,.83),"helmet": (.76,.80,.86),"equipment": (.73,.77,.81)},
}
# Head is always unchanged color, with mild response variation for natural skin.
PARAMS = {
    "body": (.83, .13, .11),
    "helmet": (.68, .18, .10),
    "equipment": (.74, .16, .11),
    "head": (.65, .08, .055),
}

def read_glb(data: bytes):
    magic, version, length = struct.unpack_from("<III", data, 0)
    assert (magic, version, length) == (0x46546C67, 2, len(data))
    n, kind = struct.unpack_from("<II", data, 12)
    assert kind == 0x4E4F534A
    nb, kb = struct.unpack_from("<II", data, 20 + n)
    assert kb == 0x004E4942 and 28 + n + nb == len(data)
    return json.loads(data[20:20+n]), bytearray(data[28+n:])

def make_glb(doc: dict, payload: bytearray) -> bytes:
    raw = json.dumps(doc, ensure_ascii=True, separators=(",",":")).encode("utf8")
    raw += b" " * (-len(raw)%4)
    payload += b"\x00" * (-len(payload)%4)
    return struct.pack("<IIIII",0x46546C67,2,28+len(raw)+len(payload),len(raw),0x4E4F534A) + raw + struct.pack("<II",len(payload),0x004E4942) + payload

def image_bytes(doc, payload, texture_index):
    tex = doc["textures"][texture_index]
    src = tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source", tex.get("source"))
    view = doc["bufferViews"][doc["images"][src]["bufferView"]]
    assert view["buffer"] == 0
    start = view.get("byteOffset",0)
    return payload[start:start+view["byteLength"]]

def blur(x: np.ndarray, radius: float) -> np.ndarray:
    return np.asarray(Image.fromarray(np.uint8(np.clip(x,0,1)*255)).filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32)/255

def response_map(albedo, normal, role: str) -> tuple[bytes, dict]:
    # 256 texels per longest edge are enough for broad wet/dry and seam response.
    # The artist's 1024px normal maps still provide separate fine-scale shape.
    raw_rgb = Image.open(io.BytesIO(albedo)).convert("RGB")
    ratio = 256/max(raw_rgb.size)
    size = tuple(max(1, round(x*ratio)) for x in raw_rgb.size)
    rgb = np.asarray(raw_rgb.resize(size,Image.Resampling.LANCZOS),dtype=np.float32)/255
    n = np.asarray(Image.open(io.BytesIO(normal)).convert("RGB").resize(size,Image.Resampling.BILINEAR),dtype=np.float32)/255
    # Respond to local tonal contrast around the original material's seams;
    # not to overall garment color. This avoids over-darkening dark fabrics.
    luma = rgb @ np.array([.2126,.7152,.0722],dtype=np.float32)
    avg = blur(luma,2.4)
    crevice = np.clip((avg-luma)*3.3,0,1)
    xy = (n[:,:,:2]-.5)*2
    relief = np.clip(np.linalg.norm(xy,axis=-1),0,1)
    coarse = blur(relief,1.2)
    seam = np.clip(np.abs(relief-coarse)*3.7,0,1)
    base, variation, ao_strength = PARAMS[role]
    # Slightly different specular response across matte fabric / leather
    # folds / coated gear. Dielectric B=0, so it stays physically plausible:
    # dark texels are NOT magically classified as metal.
    rough = np.clip(base+(luma-.46)*variation*1.25+seam*variation*.50-crevice*variation*.55, .43,.96)
    ao = np.clip(1-ao_strength*(.60*crevice+.40*seam),.84,1)
    # Unused fully-black atlas islands are optically neutral, not shiny.
    valid=(luma>.018)
    rough=np.where(valid,rough,base)
    ao=np.where(valid,ao,1)
    orm=np.stack([np.round(ao*255),np.round(rough*255),np.zeros_like(rough)],axis=-1).astype(np.uint8)
    stream=io.BytesIO()
    Image.fromarray(orm).save(stream,format="WEBP",lossless=True,method=5)
    report={"width":size[0],"height":size[1],"roughMin":int(orm[:,:,1].min()),"roughMax":int(orm[:,:,1].max()),"occlusionMin":int(orm[:,:,0].min()),"bytes":len(stream.getvalue())}
    return stream.getvalue(), report

def append_texture(doc,payload,raw,name,sampler):
    payload += b"\x00" * (-len(payload)%4)
    offset=len(payload);payload.extend(raw)
    index=len(doc["bufferViews"]);doc["bufferViews"].append({"buffer":0,"byteOffset":offset,"byteLength":len(raw)})
    src=len(doc["images"]);doc["images"].append({"name":name,"mimeType":"image/webp","bufferView":index})
    idx=len(doc["textures"]);doc["textures"].append({"sampler":sampler,"extensions":{"EXT_texture_webp":{"source":src}}})
    return idx

def upgrade(path: Path, palette: dict):
    data=path.read_bytes(); doc,payload=read_glb(data)
    if doc["asset"]["extras"].get("apexMaterialRevision")==1:
        print(f"{path.name}: already upgraded"); return
    assert doc["asset"]["extras"]["license"]=="MIT"
    reports=[]
    for m in doc["materials"]:
        role=m["name"].rsplit("_",1)[-1]
        # Architectural/costume pass only: no changes to props.
        if role not in PARAMS:
            continue
        pbr=m["pbrMetallicRoughness"]
        assert "metallicRoughnessTexture" not in pbr and "occlusionTexture" not in m
        col_idx=pbr["baseColorTexture"]["index"]; nor_idx=m["normalTexture"]["index"]
        out,report=response_map(image_bytes(doc,payload,col_idx),image_bytes(doc,payload,nor_idx),role)
        tex=append_texture(doc,payload,out,m["name"]+"_apex_orm.webp",doc["textures"][col_idx]["sampler"])
        pbr["metallicRoughnessTexture"]={"index":tex}
        pbr["metallicFactor"]=1 # B channel is exactly zero
        pbr["roughnessFactor"]=1
        # Reuse one packed texture for both inputs; no duplicate texture storage.
        m["occlusionTexture"]={"index":tex,"strength":.8}
        if role in palette:
            pbr["baseColorFactor"]=[*palette[role],1]
        reports.append((role,report))
    doc["asset"]["extras"]["apexMaterialRevision"]=1
    # Baked response approximation derived from MIT source maps, not measured
    # reflectance. Source colors/normals/bone data remain byte-identical.
    payload += b"\x00" * (-len(payload)%4)
    doc["buffers"][0]["byteLength"]=len(payload)
    result=make_glb(doc,payload)
    assert result and len(result)-len(data)<160_000,(path.name,len(result)-len(data))
    path.write_bytes(result)
    print(path.name,len(data),len(result),[(role,r) for role,r in reports])

def audit(directory: Path, base: str):
    """Validate actual decoded response pixels and every untouched source byte."""
    total=maps=triangles=0
    for filename in MODELS:
        path=directory/filename
        original=subprocess.check_output(["git","show",base+":public/assets/characters/"+filename])
        changed=path.read_bytes()
        old,before=read_glb(original);new,after=read_glb(changed)
        assert before==after[:len(before)],filename
        for key in ("accessors","nodes","scenes","skins","meshes","animations","samplers","extensionsUsed","extensionsRequired"):
            assert old.get(key)==new.get(key),(filename,key)
        for key in ("bufferViews","textures","images"):
            assert old[key]==new[key][:len(old[key])],(filename,key)
        assert old["asset"]["extras"]["licenseText"]==new["asset"]["extras"]["licenseText"]
        assert new["asset"]["extras"]["apexMaterialRevision"]==1
        for m in new["materials"]:
            role=m["name"].rsplit("_",1)[-1]
            pbr=m["pbrMetallicRoughness"]
            if role not in PARAMS:
                assert m in old["materials"],(filename,role)
                continue
            idx=pbr["metallicRoughnessTexture"]["index"]
            tex=np.asarray(Image.open(io.BytesIO(image_bytes(new,after,idx))))
            assert max(tex.shape[:2])<=256
            assert (tex[:,:,2]==0).all() and np.ptp(tex[:,:,1])>=20 and tex[:,:,0].min()>=214
            assert m["occlusionTexture"]["index"]==idx
            maps+=1
        delta=len(changed)-len(original);total+=delta
        count=sum(new["accessors"][q["indices"]]["count"]//3 for m in new["meshes"] for q in m["primitives"])
        triangles+=count
        print(filename,"+",delta,"bytes;",count,"preserved triangles; original binary unchanged")
    print("Total:",total,"new bytes;",maps,"decoded response maps;",triangles,"unchanged triangles")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory",type=Path,default=Path("public/assets/characters"))
    parser.add_argument("--audit-base", help="Audit against the exact original Git commit, without modifying files")
    args=parser.parse_args()
    if args.audit_base:
        audit(args.directory,args.audit_base)
        return
    for filename,palette in MODELS.items():
        upgrade(args.directory/filename,palette)
if __name__=="__main__": main()
