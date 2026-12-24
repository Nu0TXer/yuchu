"""Yuhuai Junior High | Original diorama based on a 2019 schematic, Y up."""

import random, struct, json, math, sys
from pathlib import Path
from math import sin, cos, sqrt, pi, atan2, hypot
from contextlib import contextmanager
from functools import lru_cache
import argparse, os
import mapbox_earcut as earcut
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

random.seed(2002)
R = random.uniform
C = random.choice
D = pi * 2
root = Path(__file__).resolve().parents[1]


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def unit(v):
    l = sqrt(sum(i * i for i in v)) or 1
    return tuple(i / l for i in v)


@lru_cache(None)
def rgb(c):
    return bytes.fromhex(c.lstrip("#"))


def tint(c, t):
    return "#" + "".join("%02x" % min(255, max(0, int(x * t))) for x in rgb(c))


class Model:
    def __init__(self):
        self.groups = {}
        self.group("Stone - Street island")
        self.frame = (0, 0, 0, 1, 0)
        self.role = 0

    def group(self, name):
        self.items = self.groups.setdefault(name, [])
        self.role = 0

    def pos(self, p):
        x, y, z, c, s = self.frame
        return (x + c * p[0] + s * p[2], y + p[1], z - s * p[0] + c * p[2])

    @contextmanager
    def at(self, x=0, y=0, z=0, ang=0):
        old = self.frame
        l = old[3]
        k = old[4]
        self.frame = (*self.pos((x, y, z)), l * cos(ang) - k * sin(ang), k * cos(ang) + l * sin(ang))
        yield
        self.frame = old

    def tri(self, a, b, c, col):
        self.items.append((self.pos(a), self.pos(b), self.pos(c), col))

    def quad(self, a, b, c, d, col):
        self.tri(a, b, c, col)
        self.tri(a, c, d, col)

    def box(self, x, y, z, w, h, d, col):
        a, b = x - w / 2, x + w / 2
        c, e = z - d / 2, z + d / 2
        f, g = y - h / 2, y + h / 2
        self.quad((a, f, e), (b, f, e), (b, g, e), (a, g, e), col)
        self.quad((a, f, c), (a, g, c), (b, g, c), (b, f, c), col)
        self.quad((a, g, c), (a, g, e), (b, g, e), (b, g, c), col)
        self.quad((a, f, c), (b, f, c), (b, f, e), (a, f, e), col)
        self.quad((a, f, c), (a, f, e), (a, g, e), (a, g, c), col)
        self.quad((b, f, c), (b, g, c), (b, g, e), (b, f, e), col)

    def beam(self, a, b, r, col, n=6, r2=None):
        if r2 is None:
            r2 = r
        u = unit([y - x for x, y in zip(a, b)])
        v = unit(cross(u, (1, 0, 0) if abs(u[0]) < 0.9 else (0, 1, 0)))
        w = cross(u, v)

        def edge(p, r, i):
            return tuple(p[j] + r * (v[j] * cos(D * i / n) + w[j] * sin(D * i / n)) for j in range(3))

        for i in range(n):
            aa, ab = edge(a, r, i), edge(a, r, i + 1)
            ba, bb = edge(b, r2, i), edge(b, r2, i + 1)
            self.quad(aa, ab, bb, ba, col)
            if i > 0 and i < n - 1:
                self.tri(edge(a, r, 0), ab, aa, col)
                self.tri(edge(b, r2, 0), ba, bb, col)

    def dump(self, path):
        data = bytearray()
        meshes = []
        views = []
        acc = []
        nodes = []

        def add(a, typ, attrib, norm=False):
            raw = a.tobytes()
            views.append(dict(buffer=0, byteLength=len(raw), byteOffset=len(data), target=34962))
            data.extend(raw)
            z = dict(bufferView=len(views) - 1, componentType=typ, count=len(a), type=attrib)
            if norm:
                z["normalized"] = True
            else:
                z.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
            acc.append(z)
            return len(acc) - 1

        kept = 0
        materials = []
        for label, r, m in [
            ("Porcelain and plaster", 0.82, 0),
            ("Window satin blue", 0.36, 0.12),
            ("Bronze and silver", 0.32, 0.55),
            ("Lamp opal", 0.55, 0),
            ("Foliage", 0.96, 0),
            ("Stone and paving", 0.93, 0),
        ]:
            materials.append(
                dict(
                    name=label,
                    doubleSided=True,
                    pbrMetallicRoughness=dict(roughnessFactor=r, metallicFactor=m),
                )
            )

        def material(name):
            for word, number in [
                ("Window", 1),
                ("Metal", 2),
                ("Lamp", 3),
                ("Foliage", 4),
                ("Stone", 5),
            ]:
                if word in name:
                    return number
            return 0

        for name, faces in self.groups.items():
            if not faces:
                continue
            v = np.asarray([t[:3] for t in faces], dtype="<f4").reshape(-1, 3)
            co = np.asarray([list(rgb(f[-1])) for f in faces], dtype=float) / 255
            co = np.where(co < 0.04045, co / 12.92, ((co + 0.055) / 1.055) ** 2.4)
            co = (
                np.hstack([np.round(co * 255), np.ones((len(co), 1)) * 255])
                .astype("u1")
                .repeat(3, axis=0)
            )
            # The poles of the two spheres and the end points of the glyphs can
            # yield zero-area triangles after packing the coordinates into float32.
            t = v.reshape(-1, 3, 3)
            area = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1)
            assert np.isfinite(t).all()
            mask = np.repeat(area > 1e-8, 3)
            v, co = v[mask], co[mask]
            kept += int(mask.sum()) // 3
            nodes.append(dict(name=name, mesh=len(meshes)))
            meshes.append(
                dict(
                    name=name,
                    primitives=[
                        dict(
                            attributes=dict(
                                POSITION=add(v, 5126, "VEC3"), COLOR_0=add(co, 5121, "VEC4", True)
                            ),
                            material=material(name),
                        )
                    ],
                )
            )
            print(name, len(v) // 3)
        g = dict(
            asset=dict(version="2.0", generator="Yuhuai Junior High / Tianshan North Road"),
            scene=0,
            scenes=[dict(nodes=list(range(len(nodes))))],
            nodes=nodes,
            meshes=meshes,
            accessors=acc,
            bufferViews=views,
            buffers=[dict(byteLength=len(data))],
            materials=materials,
        )
        meta = json.dumps(g, separators=(",", ":")).encode()
        meta += b" " * (-len(meta) % 4)
        payload = (
            struct.pack("<4sII", b"glTF", 2, 28 + len(meta) + len(data))
            + struct.pack("<I4s", len(meta), b"JSON")
            + meta
            + struct.pack("<I4s", len(data), b"BIN\0")
            + data
        )
        path.write_bytes(payload)
        print("triangles", kept, "bytes", len(payload))


m = Model()
b = m.box
q = m.quad
tri = m.tri
ln = m.beam


def disc(x, y, z, rx, rz, color, n=32):
    for i in range(n):
        u, v = D * i / n, D * (i + 1) / n
        tri(
            (x, y, z),
            (x + rx * sin(u), y, z + rz * cos(u)),
            (x + rx * sin(v), y, z + rz * cos(v)),
            color,
        )


def blob(x, y, z, rx, ry, rz, col, n=7, rough=0.13, shade=0.8):
    a = R(0, 6)

    def ring(h, r, offset):
        pts = []
        for i in range(n):
            u = a + D * (i + offset) / n
            f = R(1 - rough, 1 + rough)
            pts.append(
                (x + r * rx * f * cos(u), y + ry * (h + R(-rough, rough)), z + r * rz * f * sin(u))
            )
        return pts

    lo = ring(-0.32, 1, 0)
    hi = ring(0.49, 0.81, 0.43)
    for i in range(n):
        tri((x, y + ry, z), hi[i], hi[i - 1], tint(col, R(0.96, 1.09)))
        tri(hi[i - 1], hi[i], lo[i], tint(col, R(0.9, 1)))
        tri(hi[i], lo[(i + 1) % n], lo[i], tint(col, R(shade, 0.95)))
        tri((x, y - ry, z), lo[i - 1], lo[i], tint(col, shade))


# Flatten glyph curves. Holes are triangulated in local font units before scaling.
class Outline(BasePen):
    def __init__(self, gs):
        super().__init__(gs)
        self.paths = []

    def _moveTo(self, p):
        self.paths.append([p])

    def _lineTo(self, p):
        self.paths[-1].append(p)

    def _curveToOne(self, b, c, d):
        a = self.paths[-1][-1]
        for i in range(1, 5):
            t = i / 4
            u = 1 - t
            self._lineTo(
                tuple(
                    a[k] * u**3 + 3 * b[k] * u * u * t + 3 * c[k] * u * t * t + d[k] * t**3
                    for k in (0, 1)
                )
            )

    def _closePath(self):
        pass


# All architectural dimensions are relative to the old gate photograph.
# The diagram's north is intentionally undefined. +Z points to Tianshan North Road.
W = "#fffdf3"
I = "#eceff0"
V = "#e5ebed"
G = "#f8f1d6"
J = "#92c0c8"
B = "#4eabd9"
B2 = "#58c1ea"
U = "#326f91"
T = "#29898c"
N = "#345b70"
A = "#e9e1ca"
S = "#c3caca"
RED = "#cc2634"
GOLD = "#e4af49"
GRASS = "#83b765"
H = 2.06
F = 7 * H
Y = 1.6


def mat(x, y, z, w, d, col):
    q(
        (x - w / 2, y, z - d / 2),
        (x - w / 2, y, z + d / 2),
        (x + w / 2, y, z + d / 2),
        (x + w / 2, y, z - d / 2),
        col,
    )


def wall(x, y, z, w, d, col):
    q(
        (x - w / 2, y - d / 2, z),
        (x + w / 2, y - d / 2, z),
        (x + w / 2, y + d / 2, z),
        (x - w / 2, y + d / 2, z),
        col,
    )


def slab(x, z, w, d, r, y1, y2, col, cc=None):
    def corners(y):
        return [
            (
                x + sx * (w / 2 - r + r * cos(i * D / 32)),
                y,
                z + sz * (d / 2 - r + r * sin(i * D / 32)),
            )
            for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1))
            for i in (range(9) if sx == sz else range(8, -1, -1))
        ]

    a = corners(y1)
    c = corners(y2)
    for i in range(len(a)):
        tri((x, y2, z), c[i], c[i - 1], col)
        tri((x, y1, z), a[i - 1], a[i], cc or col)
        q(a[i - 1], c[i - 1], c[i], a[i], cc or col)


def path(x, z, w, d, c="#f1e6ce", y=0.055):
    mat(x, y, z, w, d, c)


def post(x, z, r, top, col, lo=0, n=12):
    ln((x, lo, z), (x, top, z), r, col, n)


def ring(rx, rz, y, yy, gap, c, arc=(-pi, pi), z=6.45, n=48, dx=0):
    def v(i, a, b=0):
        t = arc[0] + i / n * (arc[1] - arc[0])
        return (dx + sin(t) * (rx - b), a, z + cos(t) * (rz - b))

    for i in range(n):
        q(v(i, y), v(i + 1, y), v(i + 1, yy), v(i, yy), c)
        if gap > 0:
            q(v(i, yy), v(i + 1, yy), v(i + 1, yy, gap), v(i, yy, gap), c)
            q(v(i, y, gap), v(i, yy, gap), v(i + 1, yy, gap), v(i + 1, y, gap), c)
            q(v(i, y, gap), v(i + 1, y, gap), v(i + 1, y), v(i, y), c)
    if arc[1] - arc[0] < D and gap > 0:
        for i in (0, n):
            q(v(i, y), v(i, yy), v(i, yy, gap), v(i, y, gap), c)


def orb(x, y, z, r, col, n=18, h=11):
    def node(i, j):
        a = i * D / n
        t = -pi / 2 + j * pi / h
        return x + r * sin(a) * cos(t), y + r * sin(t), z + r * cos(a) * cos(t)

    for j in range(h):
        for i in range(n):
            q(node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1), col)


# Separate edit and lighting groups, without coupling the loader to ordinal IDs.
@contextmanager
def part(name):
    old = m.items
    try:
        m.group(name)
        yield
    finally:
        m.items = old


def pane(x, y, z, w, h, c=None, col="#dde5e4", role="Teaching"):
    with part("Window - " + role):
        wall(x, y, z, w, h, c or C(["#376071", "#476e7b", "#4f7b88", "#325471", "#456473"]))
    wall(x, y + h * 0.335, z + 0.009, w, h * 0.23, "#6d98a4")
    for i in range(1, 4):
        wall(x + w * (i / 4 - 0.5), y, z + 0.018, 0.041, h, col)
    for dy in (0.21, -0.489, 0.493):
        wall(x, y + h * dy, z + 0.016, w, 0.042, col)
    for dx in (-0.5, 0.5):
        wall(x + w * dx, y, z + 0.016, 0.052, h, col)


def select_font(file, index):
    from fontTools.ttLib import TTCollection

    chars = "聿怀初级中学端毅诚爱教育要面向现代化世界未来办学理念崇尚理性追求和谐科学创新方略依法治校民主服务立质量兴YUHAIJNORMDLESCH"
    win = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
    paths = (
        [Path(file)]
        if file
        else [
            win / p
            for p in ("simkai.ttf", "STKAITI.TTF", "NotoSerifSC-VF.ttf", "msyhbd.ttc", "simsun.ttc")
        ]
        + [
            Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"),
            Path("/System/Library/Fonts/PingFang.ttc"),
        ]
    )
    matches = []
    for p in paths:
        if not p.is_file():
            continue
        count = 1
        if p.suffix.lower() in (".ttc", ".otc"):
            with TTCollection(p, lazy=True) as col:
                count = len(col.fonts)
        for i in range(count) if index is None else [index]:
            if i < 0 or i >= count:
                continue
            with TTFont(p, fontNumber=i, lazy=True) as f:
                name = f["name"].getDebugName(4) or p.stem
                if all(f.getBestCmap().get(ord(c)) not in (None, ".notdef") for c in chars):
                    matches.append(
                        (
                            0 if any(s in name for s in ["SC", "CN", "Simplified", "KaiTi"]) else 1,
                            i,
                            name,
                        )
                    )
        if matches:
            _, i, name = min(matches)
            print("Font", p.name, i, name)
            return TTFont(p, fontNumber=i)
    raise ValueError("A Chinese font with the full school name and motto is required.")


def setup_letters(file=None, index=None):
    global ft, gs, cmap
    ft = select_font(file, index)
    gs = ft.getGlyphSet(location={"wght": 720} if "fvar" in ft else None)
    cmap = ft.getBestCmap()
    glyph.cache_clear()


def inside(p, pts):
    x, y = p
    return (
        sum(
            (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b) + a
            for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1])
        )
        % 2
    )


@lru_cache(None)
def glyph(ch):
    p = Outline(gs)
    gs[cmap[ord(ch)]].draw(p)
    loops = []
    for path in p.paths:
        pts = [tuple(v) for v in path]
        if pts[-1] == pts[0]:
            pts.pop()
        if len(pts) >= 3:
            loops.append(pts)

    def area(pts):
        return abs(sum(a * d - b * c for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1])))

    loops.sort(key=area, reverse=True)
    parents = []
    for k, path in enumerate(loops):
        parents.append(next((j for j in range(k - 1, -1, -1) if inside(path[0], loops[j])), -1))
    depth = []
    for i in parents:
        depth.append(0 if i < 0 else depth[i] + 1)
    faces = []
    for i, path in enumerate(loops):
        if depth[i] % 2:
            continue
        ps = [path] + [loop for j, loop in enumerate(loops) if parents[j] == i]
        v = np.array(sum(ps, []), dtype=np.float64)
        ix = earcut.triangulate_float64(v, np.cumsum(list(map(len, ps)), dtype=np.uint32))
        faces.extend(v[ix].reshape(-1, 3, 2).tolist())
    assert faces, ch
    v = np.asarray(faces)
    lo, hi = v.min(axis=(0, 1)), v.max(axis=(0, 1))
    return ((v - (lo + hi) / 2) / max(hi - lo)).tolist()


def letters(text, x, y, z, h, col, step=1.15, width=1, relief=0):
    for k, ch in enumerate(text):
        if ch == " ":
            continue
        xx = x + (k - (len(text) - 1) / 2) * h * step
        for face in glyph(ch):
            points = [(xx + u * h * width, y + v * h, z) for u, v in face]
            if relief:
                tri(*[(a + relief, b - relief, c - 0.012) for a, b, c in points], tint(col, 0.54))
            tri(*points, col)


def crest(x, y, z, r):
    # Simplified round red seal, drawn on the local +Z facade.
    for c, f, d in [("#a0472e", 1, 0), ("#edbd64", 0.96, 0.012), ("#b12820", 0.89, 0.024)]:
        ln((x, y, z + d), (x, y, z + d + 0.018), f * r, c, 36)
    # Compact seal forms: 聿 at right, the old form of 怀 at left.
    gold = "#ffce6c"

    def stroke(a, b, c, d, width=0.043):
        l = hypot(c - a, d - b)
        u = width * (d - b) / l / 2
        v = width * (a - c) / l / 2

        def pt(x0, y0):
            return x + x0 * r, y + y0 * r, z + 0.05

        q(pt(a + u, b + v), pt(c + u, d + v), pt(c - u, d - v), pt(a - u, b - v), gold)

    for i in range(36):
        a = i * D / 36
        b0 = a + D / 36
        stroke(0.654 * cos(a), 0.654 * sin(a), 0.654 * cos(b0), 0.654 * sin(b0), 0.025)
    for i in range(18):
        a = i * D / 18
        stroke(0.741 * cos(a), 0.741 * sin(a), 0.818 * cos(a), 0.818 * sin(a), 0.057)
    stroke(0.175, -0.492, 0.175, 0.527, 0.062)
    for i, w in enumerate((0.351, 0.468, 0.418, 0.485, 0.427)):
        stroke(0.036, 0.368 - i * 0.151, w, 0.368 - i * 0.151, 0.047)
    stroke(0.364, 0.362, 0.364, 0.074)
    stroke(-0.475, 0.189, -0.475, -0.247, 0.048)
    stroke(-0.55, 0.13, -0.55, -0.058)
    stroke(-0.413, 0.137, -0.373, 0.228)
    stroke(-0.209, 0.44, -0.209, 0.531)
    stroke(-0.329, 0.415, -0.052, 0.415)
    for k in range(3):
        stroke(-0.346 + k * 0.143, 0.314, -0.346 + k * 0.143, 0.146)
    for h in (0.315, 0.145):
        stroke(-0.343, h, -0.051, h)
    stroke(-0.16, 0.138, -0.42, -0.08)
    stroke(-0.069, 0.077, -0.358, -0.216)
    stroke(-0.275, -0.151, -0.275, -0.448, 0.061)
    stroke(-0.266, -0.446, -0.177, -0.389)
    stroke(-0.179, -0.13, -0.049, -0.392)
    stroke(-0.058, -0.098, -0.156, -0.206)
