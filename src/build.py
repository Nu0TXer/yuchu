"""Embed the canonical geometry and camera data in one offline HTML document."""
import base64
import io
import json
import math
from pathlib import Path
import struct
from zipfile import ZipFile, ZipInfo

folder = Path(__file__).resolve().parent
root = folder.parent
data = (root / 'yuhuai.glb').read_bytes()
magic, version, size, header_len, kind = struct.unpack_from('<4sIII4s', data)
assert (magic, version, size, kind) == (b'glTF', 2, len(data), b'JSON')
glb = json.loads(data[20:20 + header_len])
assert glb['meshes'] and all('mesh' in n and not set(n) & {'matrix','translation','rotation','scale'} for n in glb['nodes'])
for mesh in glb['meshes']:
    for p in mesh['primitives']:
        assert p.get('mode', 4) == 4 and 'indices' not in p
        pos, color = [glb['accessors'][p['attributes'][k]] for k in ('POSITION', 'COLOR_0')]
        assert pos['count'] == color['count'] > 0 and pos['count'] % 3 == 0
        assert pos['componentType'] == 5126 and pos['type'] == 'VEC3'
        assert color['componentType'] == 5121 and color['type'] == 'VEC4' and color['normalized']
        assert all('byteStride' not in glb['bufferViews'][a['bufferView']] for a in (pos,color))
views = json.loads((root / 'views.json').read_text(encoding='utf8'))
required = ['全景','正门','玻璃双塔','环形教学楼','地球仪','运动场','食堂与综合楼','校外平视','天井仰望','场边回望']
assert [v['name'] for v in views] == required
for i,v in enumerate(views):
    assert all(math.isfinite(v[k]) for k in 'xyzaewh') and v['w']>0 and v['h']>0
    assert len(v['tag']) == 3 and all(math.isfinite(n) for n in v['tag'])
    assert v['projection'] in ('perspective','orthographic')
    assert v['projection'] == ('perspective' if i in (0,4,7,8,9) else 'orthographic')
    if v['projection']=='perspective': assert v['d']>0 and math.isfinite(v['d'])
scenes = 'const CampusViews=' + json.dumps(views,ensure_ascii=False,indent=2) + ';\n'
(folder/'scenes.js').write_text(scenes,encoding='utf8',newline='\n')

# Ship only the inputs of this web build. Never glob the private workspace.
# ZIP_STORED with fixed dates and LF keeps a rebuild byte-identical. Split the
# archive around the existing GLB so the HTML only needs one copy of the model.
scripts = ('outskirts','renderer','webgl','footing','foot','control')
public = ('LICENSE','LICENSES/CC-BY-NC-SA-4.0.txt','LICENSING.md','SOURCE.md',
          'views.json','src/build.py','src/template.html',*(f'src/{s}.js' for s in scripts))
def write_entry(archive, name, payload):
    entry = ZipInfo(name)
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    archive.writestr(entry, payload)

stream = io.BytesIO()
with ZipFile(stream, 'w') as archive:
    for name in public:
        src = root / name
        if src.resolve() != src:
            raise ValueError('Unexpected symlink in web source: '+name)
        write_entry(archive, name, src.read_text(encoding='utf8').encode('utf8'))
    write_entry(archive, 'yuhuai.glb', data)
bundle = stream.getvalue()
start = bundle.index(data)
parts = (bundle[:start], bundle[start+len(data):])
out = (folder/'template.html').read_text(encoding='utf8')
assert out.count('/*WEB_SOURCE*/') == 1
out = out.replace('/*WEB_SOURCE*/', '.'.join(base64.b64encode(b).decode('ascii') for b in parts))
for key in ('scenes',*scripts,'payload'):
    marker='/*'+key.upper()+'*/'
    assert out.count(marker) == 1
    text=base64.b64encode(data).decode('ascii') if key=='payload' else (folder/(key+'.js')).read_text(encoding='utf8')
    out=out.replace(marker,text)
target = root/'dist'
target.mkdir(exist_ok=True)
(target/'index.html').write_bytes(out.encode('utf8'))
print('Built dist/index.html:',len(out.encode('utf8')),'bytes,',len(views),'views')
