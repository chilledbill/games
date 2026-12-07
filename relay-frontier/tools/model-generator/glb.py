"""Minimal indexed, flat-shaded glTF writer. One primitive per part/material."""
import json
import math
import struct
from collections import defaultdict


def linear(hex_color):
    rgb = [int(hex_color[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]


class Model:
    def __init__(self):
        self.parts = defaultdict(lambda: defaultdict(list))
        self.part = 'Chassis'
        self.transform = lambda x, y, z: (x, y, z)
        self.colliders = []

    def face(self, mat, points):
        points = [self.transform(*p) for p in points]
        self.parts[self.part][mat].append(points)

    def collider(self, role, center, size):
        self.colliders.append(dict(role=role, center=center, size=size))

    def save(self, path, palette, extras):
        blob = bytearray()
        doc = dict(asset=dict(version='2.0', generator='Relay Frontier terrain generator'),
                   scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name=path.stem, extras=extras, children=[])],
                   meshes=[], materials=[], buffers=[], bufferViews=[], accessors=[])

        def accessor(values, fmt, kind, component, target):
            while len(blob) % 4:
                blob.append(0)
            start = len(blob)
            pack = struct.Struct('<' + fmt)
            for v in values:
                blob.extend(pack.pack(*v))
            view = len(doc['bufferViews'])
            doc['bufferViews'].append(dict(buffer=0, byteOffset=start, byteLength=len(blob)-start, target=target))
            entry = dict(bufferView=view, componentType=component, count=len(values), type=kind)
            if kind == 'VEC3':
                entry.update(min=list(map(min, zip(*values))), max=list(map(max, zip(*values))))
            doc['accessors'].append(entry)
            return len(doc['accessors'])-1

        used = {m for part in self.parts.values() for m in part}
        mats = [m for m in palette if m in used]
        for name in mats:
            p = palette[name]
            material = dict(name=name, pbrMetallicRoughness=dict(
                baseColorFactor=linear(p['color']) + [p.get('alpha', 1)],
                metallicFactor=p.get('metal', .1), roughnessFactor=p.get('rough', .43)))
            if 'emission' in p:
                material['emissiveFactor'] = linear(p['emission'])
            if 'alpha' in p:
                material.update(alphaMode='BLEND', doubleSided=True)
            doc['materials'].append(material)

        for name, groups in self.parts.items():
            primitives = []
            for mat, faces in groups.items():
                verts, normals, indices, lookup = [], [], [], {}
                for pts in faces:
                    a, b, c = pts[:3]
                    u, v = [j-i for i,j in zip(a,b)], [j-i for i,j in zip(a,c)]
                    n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]
                    normal = tuple(round(x/math.hypot(*n), 6) for x in n)
                    face = []
                    for pt in pts:
                        pos = tuple(round(x, 6) for x in pt)
                        key = pos, normal
                        if key not in lookup:
                            lookup[key] = len(verts)
                            verts.append(pos)
                            normals.append(normal)
                        face.append(lookup[key])
                    for i in range(1, len(face)-1):
                        indices.extend([(face[0],), (face[i],), (face[i+1],)])
                primitives.append(dict(attributes=dict(POSITION=accessor(verts,'fff','VEC3',5126,34962),
                                                        NORMAL=accessor(normals,'fff','VEC3',5126,34962)),
                                       indices=accessor(indices,'H','SCALAR',5123,34963), material=mats.index(mat)))
            doc['nodes'][0]['children'].append(len(doc['nodes']))
            doc['nodes'].append(dict(name=name, mesh=len(doc['meshes'])))
            if any(box.get('optionalPart') == name for box in self.colliders):
                doc['nodes'][-1]['extras'] = dict(optionalPart=name)
            doc['meshes'].append(dict(name=name, primitives=primitives))
        doc['buffers'].append(dict(byteLength=len(blob)))
        header = json.dumps(doc, separators=(',', ':')).encode()
        header += b' ' * (-len(header) % 4)
        blob.extend(b'\0' * (-len(blob) % 4))
        path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(blob), len(header), b'JSON')
                         + header + struct.pack('<I4s',len(blob), b'BIN\0') + blob)
