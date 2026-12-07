"""Read back GLB accessors, check modular envelopes, collider seams and deck elevations."""
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
items = json.loads((ROOT/'asset-kit/asset_manifest.json').read_text())['assets']
boxes = {}


def close(a,b):
    assert len(a)==len(b) and all(math.isclose(x,y,abs_tol=1e-5) for x,y in zip(a,b)), (a,b)


for item in (i for i in items if i['category']=='01_terrain'):
    path = ROOT/'assets'/item['output']
    raw = path.read_bytes()
    magic,version,length,json_len,kind = struct.unpack_from('<4sIII4s',raw)
    assert (magic,version,length,kind)==(b'glTF',2,len(raw),b'JSON')
    doc = json.loads(raw[20:20+json_len])
    bin_len,kind = struct.unpack_from('<I4s',raw,20+json_len)
    binary = raw[28+json_len:]
    assert bin_len==len(binary) and kind==b'BIN\0'
    meta = doc['nodes'][0]['extras']
    assert meta['assetId']==item['id']
    n=int(item['id'][-2:])
    boxes[n]=meta['colliders']
    vertices=[]
    triangles=0

    def read(index,fmt):
        accessor=doc['accessors'][index]
        view=doc['bufferViews'][accessor['bufferView']]
        start=view['byteOffset']
        values=list(struct.iter_unpack(fmt,binary[start:start+view['byteLength']]))
        assert len(values)==accessor['count']
        return values

    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            p=read(prim['attributes']['POSITION'],'<fff')
            normals=read(prim['attributes']['NORMAL'],'<fff')
            ids=[i for i, in read(prim['indices'],'<H')]
            assert max(ids)<len(p)==len(normals) and len(ids)%3==0
            for normal in normals:
                assert abs(math.hypot(*normal)-1)<.00001
            for i in range(0,len(ids),3):
                a,b,c=(p[j] for j in ids[i:i+3])
                ab=[v-u for u,v in zip(a,b)]
                ac=[v-u for u,v in zip(a,c)]
                cross=[ab[(j+1)%3]*ac[(j+2)%3]-ab[(j+2)%3]*ac[(j+1)%3] for j in range(3)]
                assert sum(u*v for u,v in zip(cross,normals[ids[i]]))>0
            triangles+=len(ids)//3
            vertices.extend(p)
    w,h,d=item['nominal_dimensions_m_XYZ']
    bottom=-h if n in (1,2,3,4,8,12) else -.12 if n==6 else 0
    top=h if n in (5,6,7,9,10,11) else 0
    close(list(map(min,zip(*vertices))),[-w/2,bottom,-d/2])
    close(list(map(max,zip(*vertices))),[w/2,top,d/2])
    print(item['id'],triangles,'triangles')

# Each rectangle is computed from the exported collider, translated onto the demo grid.
def deck_bounds(n,x,z):
    box=next(b for b in boxes[n] if b['role']=='walkable')
    cx,cy,cz=box['center']
    w,h,d=box['size']
    return [x+cx-w/2,z+cz-d/2,x+cx+w/2,z+cz+d/2,cy+h/2]

for x in (-2,0,2):
    for z in (-2,0,2):
        close(deck_bounds(1,x,z),[x-1,z-1,x+1,z+1,0])
close(deck_bounds(8,0,1.5),[-1,1,1,2,0])
close(deck_bounds(8,0,2.5),[-1,2,1,3,0])
for n,height in [(2,0),(3,0),(4,0),(9,1.5),(10,3),(12,0)]:
    close(deck_bounds(n,0,0),[-1,-1,1,1,height])
left,right=boxes[11]
assert right['center'][0]-right['size'][0]/2-(left['center'][0]+left['size'][0]/2) >= .6
print('Verified 3 × 3 deck, paired half cells, elevations and broken-edge clearance.')
