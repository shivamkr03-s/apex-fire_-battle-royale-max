"""Remove obsolete compressed source-image blobs after pack-cc0-transport.mjs.
For static, non-sparse GLBs whose only bufferView consumers are accessors and images.
Preserves EXT_meshopt_compression payload byte-for-byte and fallback virtual buffers.
"""
import json
import struct
import sys
from pathlib import Path

source, destination = map(Path, sys.argv[1:3])
data = source.read_bytes()
magic, version, file_size = struct.unpack_from('<III', data)
assert (magic, version, file_size) == (0x46546c67, 2, len(data))
json_size, json_tag = struct.unpack_from('<II', data, 12)
assert json_tag == 0x4e4f534a
doc = json.loads(data[20:20 + json_size])
bin_size, bin_tag = struct.unpack_from('<II', data, 20 + json_size)
assert bin_tag == 0x004e4942
old = data[28 + json_size:28 + json_size + bin_size]
assert not doc.get('animations') and not doc.get('skins')
assert not any('sparse' in a for a in doc['accessors'])
assert not set(doc.get('extensionsUsed', [])) - {
    'EXT_meshopt_compression', 'KHR_materials_emissive_strength', 'KHR_materials_specular', 'KHR_mesh_quantization'
}
consumers = doc['accessors'] + doc['images']
used = sorted({o['bufferView'] for o in consumers})
mapping = {old_i: new_i for new_i, old_i in enumerate(used)}
binary = bytearray()

def copy_span(view):
    assert view['buffer'] == 0
    start, size = view.get('byteOffset', 0), view['byteLength']
    assert 0 <= start and start + size <= len(old)
    binary.extend(b'\0' * ((-len(binary)) % 4))
    view['byteOffset'] = len(binary)
    binary.extend(old[start:start+size])

views = []
for i in used:
    view = doc['bufferViews'][i]
    if view['buffer'] == 0:
        copy_span(view)
    compression = view.get('extensions', {}).get('EXT_meshopt_compression')
    if compression:
        copy_span(compression)
    views.append(view)
for o in consumers:
    o['bufferView'] = mapping[o['bufferView']]
doc['bufferViews'] = views
binary.extend(b'\0' * ((-len(binary)) % 4))
doc['buffers'][0]['byteLength'] = len(binary)
header = json.dumps(doc, separators=(',', ':')).encode()
header += b' ' * ((-len(header)) % 4)
result = (struct.pack('<III', magic, version, 28 + len(header) + len(binary))
          + struct.pack('<II', len(header), json_tag) + header
          + struct.pack('<II', len(binary), bin_tag) + binary)
destination.write_bytes(result)
print(f'{source.name}: {len(data):,} -> {len(result):,} bytes')
