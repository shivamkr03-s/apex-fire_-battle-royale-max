"""Restore editable source assets from the included game without network access."""
import base64, hashlib, json, pathlib
def restore():
    src=pathlib.Path('server/public/index.html')
    manifest=pathlib.Path('asset-index.json')
    if not manifest.exists(): return
    html=None
    for name,(i,count,checksum) in json.loads(manifest.read_text()).items():
        if pathlib.Path(name).name!=name: raise ValueError('Unexpected asset name')
        dest=pathlib.Path('web-assets')/name
        if dest.exists():continue
        if html is None:html=src.read_bytes()
        data=base64.b64decode(html[i:i+count],validate=True)
        if hashlib.sha256(data).hexdigest()!=checksum:raise ValueError('Asset checksum failed for '+name)
        dest.write_bytes(data)
if __name__=='__main__':restore()
