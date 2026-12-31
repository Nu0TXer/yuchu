"""天山北路与春江路周边。只保留图上能与旧校园对应的一圈街坊。
邻楼的檐高、开间、绿化和车辆均为尺度参照，不代表实测或具体住户。
"""

from geometry import *
from sitework import ROAD, WALK, BACK, LANE, PAVER, CURB, EDGE, strip, panel, apron

SILL = "#e2dfd4"
ROOF = "#aaa99c"
PANES = ["#62747a", "#78888a", "#73888d", "#9babad", "#556e73"]
GLASS = "District - Windows"


def streets():
    m.group("Stone - Streets and courts")
    # Three sides of the block. The far sidewalk drops at the service lane.
    apron(-25.56, 27.79, -80, -76, 0.068, BACK, PAVER)
    apron(-54, 58, -93.8, -86, WALK, WALK, "#c9bdad")
    for x0, x1 in [(-54, -33.84), (27.79, 58)]:
        if x0 < 0:
            for z0, z1 in [(-80, -56.45), (-47.55, 36)]:
                apron(x0, x1, z0, z1, WALK, WALK, "#c0bcab")
            apron(x0, x1, 36, 42, WALK, WALK, PAVER)
            wall((x0 + x1) / 2, 0.025, 42, x1 - x0, 0.138, CURB)
        else:
            apron(29.92, x1, -80, 36, WALK, WALK, "#b9b8a3")
    # East lane and rolled thresholds onto the cross street and front walk.
    for a, c, lo, hi in [
        (-80, -78.68, ROAD, 0.067),
        (-78.68, 34.81, 0.067, 0.067),
        (34.81, 36, 0.067, WALK),
    ]:
        apron(27.79, 29.92, a, c, lo, hi, "#a6a49d")
        panel(29.65, 29.84, a, c, lo + 0.006, hi + 0.006, CURB)
    for x0, x1 in [(-54, -31.6), (-25.56, 27.79), (29.92, 58)]:
        wall((x0 + x1) / 2, 0.015, -80, x1 - x0, 0.106, CURB)
    wall(2, 0.03, -86, 112, 0.128, CURB)
    # Only the footpath drops to the west lane. Keep a raised edge
    # against the end buildings and a transverse drain before the ramp.
    for a, c, lo, hi in [(-56.45, -55, WALK, ROAD), (-49, -47.55, ROAD, WALK)]:
        apron(-54, -35.55, a, c, WALK, WALK, "#c0bcab")
        apron(-35.55, -31.6, a, c, lo, hi, PAVER)
        wall(-44.775, 0.025, c if lo == WALK else a, 18.45, 0.138, CURB)
        panel(-33.08, -32.81, a, c, lo + 0.007, hi + 0.007, "#dbb374")
    with part("Stone - Drainage"):
        for x, z in [
            (-31.46, -56.26),
            (-31.46, -47.4),
            (-25.68, -15.46),
            (-25.68, -8.69),
            (-31.46, 35.97),
            (-25.68, 35.89),
        ]:
            mat(x, 0.019, z, 0.21, 0.589, "#585f5c")
            for i in range(6):
                mat(x, 0.024, z - 0.242 + i * 0.097, 0.205, 0.028, "#9fa6a3")
    # Service drive across Tianshan Road; walker and cars meet at a flush lip.
    for x0, x1 in [(-54, -19.8), (-19.8, -16.6), (-16.6, 58)]:
        c = PAVER if x0 == -19.8 else "#999c98"
        apron(x0, x1, 62.54, 63.9, WALK, 0.035, c)
        apron(x0, x1, 63.9, 65.98, 0.035, 0.035, c)
        apron(x0, x1, 65.98, 67.17, 0.035, WALK, c)
        verge = "#87a469" if c != PAVER else c
        # Follow the rounded corner of the display plinth at the east end.
        outer = 57.74 if x1 == 58 else x1
        q((x0, WALK, 67.17), (x0, WALK, 68.89), (outer, WALK, 68.89), (x1, WALK, 67.17), verge)
        for a, b in [(x0, x0), (x1, outer)]:
            q((a, -0.04, 67.17), (a, WALK, 67.17), (b, WALK, 68.89), (b, -0.04, 68.89), CURB)
    for a, c in [(-53.36, -19.89), (-16.51, -3.47), (3.47, 57.29)]:
        mat((a + c) / 2, 0.099, 67.19, c - a, 0.16, CURB)
    m.group("Stone - Street markings")
    for i in range(28):
        x = -52.7 + 4 * i
        if abs(x + 28.6) > 4.6:
            mat(x, 0.017, -83, 1.87, 0.069, "#e5d9af")
    for i in range(5):
        mat(-52.74 + i * 4, 0.017, -52, 1.68, 0.064, "#eee1c5")
    # Painted parking bays beside Chunjiang Road.
    for i in range(10):
        mat(-35.29, 0.1, 22.98 + 1.39 * i, 2.66, 0.037, EDGE)
    for i in range(11):
        mat(30.25 + 2.35 * i, 0.103, 37, 2.24, 0.041, "#eee1c5")


def tree(x, z, h, base=WALK):
    with part("District - Foliage"):
        color = C(["#54835c", "#54825c", "#638853", "#517d59", "#74904d"])
        ln((x, base - 0.02, z), (x, base + h * 0.66, z), 0.148, "#796049", 5, 0.085)
        blob(x, base + h * 0.74, z, h * 0.366, h * 0.285, h * 0.332, color, 7, 0.197, 0.66)
        for i in range(3):
            u = 2.094 * i + z
            blob(
                x + cos(u) * h * 0.22,
                base + h * 0.58,
                z + sin(u) * h * 0.23,
                h * 0.24,
                h * 0.209,
                h * 0.227,
                tint(color, R(0.86, 1.07)),
                5,
                0.176,
                0.67,
            )


def landscape():
    # Dedicated batch lets the viewer remove the foreground in one action.
    with part("District - Stone borders"):
        for a, c in [(-53.5, -35.95), (29.68, 57.47)]:
            for z in [41.22, 51, 61.85]:
                if z != 51:
                    slab((a + c) / 2, z, c - a, 0.95, 0.34, 0.076, 0.167, CURB)
                    mat((a + c) / 2, 0.172, z, c - a - 0.34, 0.786, "#7e9a51")
                for j in range(4 if c - a < 18 else 7):
                    tree(
                        a + 1.68 + 4.23 * j,
                        z,
                        R(2.53, 3.36) if z == 51 else R(3.6, 5.02),
                        0.16 if z != 51 else 0.2,
                    )
        for x in [
            -51,
            -46,
            -41.3,
            -37,
            -32,
            -27.3,
            -22.87,
            -14.17,
            -9.72,
            -5.22,
            5.56,
            10.05,
            14.78,
            19.6,
            24.94,
            29.4,
            34.85,
            39.64,
            44.32,
            48.31,
            53.24,
        ]:
            tree(x, 67.93, R(3.4, 5.2) if abs(x) < 9 else R(4.33, 6.88))
        for x in [
            -48.52,
            -43.94,
            -39.4,
            -34.91,
            -24.1,
            -19.74,
            -14.17,
            -8.72,
            -3.23,
            2.6,
            7.2,
            12.72,
            17.8,
            21.53,
            25.32,
            32.54,
            37.64,
            42.77,
            47.89,
            53.15,
        ]:
            tree(x, -87.13, R(3.3, 5.12))
        for x in [-50.23, -45.91, -41.56, -37.88]:
            tree(x, 39.84, R(3.76, 5.53))
        # Hang the simple street lamps clear of the traffic lane.
        for x in [-49, -33.04, -11.14, 13.88, 37.4, 48.87]:
            for z, s in [(41.72, 1), (60.37, -1)]:
                if z < 50 and -24 < x < 24:
                    continue
                post(x, z, 0.061, 5.81, "#95a5a4", 0.094, 6)
                ln((x, 5.29, z), (x, 5.92, z + s * 1.26), 0.047, "#aebdbb", 5)
                b(x, 5.91, z + 1.37 * s, 0.245, 0.156, 0.611, "#afbebd")
                with part("District - Lamp"):
                    mat(x, 5.826, z + 1.37 * s, 0.209, 0.559, "#ffe099")


def parked(x, z, y, angle=0):
    # One length unit is roughly two metres on the track scale.
    with m.at(x, y, z, angle), part("District - Parked cars"):
        c = C(["#e3e6e2", "#e0e3dd", "#334756", "#f1efe9", "#a4584c", "#9fa8a7"])
        b(0, 0.282, 0, 0.907, 0.318, 2.22, c)
        b(0, 0.432, -0.028, 0.887, 0.092, 2.148, c)
        for s in [-1, 1]:
            q(
                (-0.405, 0.475, s * 0.845),
                (0.405, 0.475, s * 0.845),
                (0.349, 0.735, s * 0.438 - 0.079),
                (-0.349, 0.735, s * 0.438 - 0.079),
                "#48606b",
            )
            q(
                (s * 0.429, 0.475, -0.845),
                (s * 0.429, 0.475, 0.845),
                (s * 0.349, 0.735, 0.359),
                (s * 0.349, 0.735, -0.517),
                "#3e545e",
            )
            for p in [-1, 1]:
                ln((s * 0.38, 0.162, p * 0.72), (s * 0.469, 0.162, p * 0.72), 0.162, "#3d4446", 6)
                wall(s * 0.312, 0.34, p * 1.112, 0.205, 0.112, "#bb4437" if p < 0 else "#fff6df")
        b(0, 0.743, -0.079, 0.712, 0.052, 0.901, c)


# Positions come from the aligned roof edges, not a procedurally jittered grid.
# (z, west wing x, east wing x, middle tower x/z, plan, street-facing shop base)
EAST_ROWS = [
    (33.10, 33.60, 52.64, (42.95, 30.41), "front", True),
    (19.40, 34.19, 52.37, None, "garden", False),
    (5.34, 33.31, 52.74, (42.70, 5.37), "court", False),
    (-9.82, 34.50, 52.48, None, "garden", False),
    (-24.97, 34.27, 52.16, None, "garden", False),
    (-39.34, 33.40, 52.46, (42.12, -38.56), "court", False),
    (-54.16, 34.20, 51.38, None, "wing", False),
    (-66.53, 33.47, 52.28, (42.43, -65.76), "court", False),
]
# Row z, segment centre x, width, depth, storeys, offset z, roof finish.
WEST_ROWS = [
    (
        -1.26,
        [
            (-49.84, 7.66, 6.32, 7, -0.30, 1),
            (-42.32, 7.23, 6.00, 7, 0.07, 0),
            (-36.96, 3.27, 6.20, 7, -0.24, 1),
        ],
    ),
    (-14.40, [(-49.06, 9.39, 5.69, 6, 0.16, 2), (-39.47, 8.48, 6.14, 6, 0.66, 1)]),
    (-26.35, [(-48.42, 10.06, 5.52, 7, -0.74, 0), (-37.34, 5.12, 5.75, 7, 0.32, 3)]),
    (
        -39.00,
        [
            (-51.10, 4.93, 5.24, 6, 0.15, 1),
            (-44.04, 5.62, 5.73, 7, -0.08, 3),
            (-38.29, 5.68, 6.2, 7, 0.53, 1),
        ],
    ),
]
MILK = "#ebe6d9"
SHADE = "#53666b"
AQUA = "#588492"
TILE = ["#d1c6ae", "#b58468", "#8f9993", "#6791a0"]


def window(x, y, z, w, h, divided=True, glass=None):
    with part(GLASS):
        wall(x, y, z, w, h, glass or C(PANES))
    if divided:
        wall(x - 0.08 * w, y, z + 0.012, 0.045, h + 0.02, SILL)


def ledge(x, y, z, w, d, h, color):
    """Shaded projecting sill, with an open back against the wall."""
    a, c, j, k, end = x - w / 2, x + w / 2, y - h / 2, y + h / 2, z + d
    wall(x, y, end, w, h, color)
    mat(x, k, z + d / 2, w, d, color)
    mat(x, j, z + d / 2, w, d, tint(color, 0.82))
    for u in [a, c]:
        q((u, j, z), (u, k, z), (u, k, end), (u, j, end), color)


def roof_landing(x, z, y, w, d, color):
    b(x, y + 0.56, z, w, 1.13, d, color)
    b(x, y + 1.16, z, w + 0.21, 0.115, d + 0.24, MILK)
    mat(x, y + 1.221, z, w - 0.16, d - 0.12, "#a49985")
    wall(x, y + 0.48, z + d / 2 + 0.012, 0.52, 0.89, SHADE)


def residence(x, z, w, d, levels, base, style, accent, flip):
    """Pale stepped bays flank a dark strip of stair glazing.
    The taller blocks have a recessed twin spine, not stacked copies of the wings.
    """
    tall = levels >= 12
    fh = 1.49 if tall else 1.52
    h = levels * fh
    roof = "#ada89a" if tall else ("#c1b298" if flip > 0 else "#bdbeb1")
    body = "#ddd6c6" if style != "front" else "#e2ded1"
    with m.at(x, base, z):
        b(0, h / 2, 0, w, h, d, body)
        # Projecting front rooms and a deep stair notch on the reverse.
        for s in (-1, 1):
            bay = w * (0.297 if tall else 0.323)
            u = s * (w * 0.5 - bay * 0.5 - 0.09)
            proj = (1.02 if s == flip else 0.72) if tall else (0.86 if s == flip else 0.38)
            v = d / 2 + proj
            b(u, h / 2, d / 2 + proj / 2 - 0.02, bay, h, proj + 0.04, body)
            b(u, h + 0.116, d / 2 + proj / 2 - 0.04, bay + 0.16, 0.257, proj + 0.29, SILL)
            wall(u, (h - fh) * 0.5, v + 0.012, bay - 0.14, h - fh, accent)
            if tall or style == "front":
                b(u + s * (bay * 0.458), h * 0.5, v + 0.052, 0.074, h, 0.119, MILK)
            b(u - s * 0.46 * bay, h * 0.5, v + 0.06, 0.125, h, 0.147, MILK)
            for k in range(levels):
                y = k * fh
                window(u, y + 0.835, v + 0.033, bay * 0.66, 0.86)
                if tall or style == "front":
                    wall(u + bay * 0.142, y + 0.835, v + 0.049, 0.039, 0.864, SILL)
                    wall(u, y + 1.124, v + 0.048, bay * 0.66, 0.04, SILL)
                wall(u, y + 0.36, v + 0.048, bay * 0.72, 0.076, MILK)
                ledge(u, y + fh - 0.09, v - 0.012, bay + 0.14, 0.2, 0.119, MILK)
                if k % 3 == 1 and s == flip:
                    b(u + 0.31 * s, y + 0.21, v + 0.142, 0.48, 0.285, 0.26, "#d7d6ce")
                    wall(u + 0.31 * s, y + 0.21, v + 0.278, 0.34, 0.175, "#8e9998")
        # Deep open galleries, some enclosed by later window frames.
        v = d / 2
        span = w * (0.396 if tall else 0.337)
        wall(0, h / 2, v + 0.013, span, h, "#9a9e97")
        for k in range(levels):
            y = k * fh
            window(
                0,
                y + 0.765,
                v + 0.039,
                span - 0.22,
                1.28,
                True,
                C(["#466575", "#5f7578", "#7d8c89"]),
            )
            ledge(0, y + 0.114, v + 0.054, span + 0.04, 0.81, 0.169, MILK)
            wall(0, y + 0.378, v + 0.834, span - 0.066, 0.392, C(["#a2b5b3", "#92a2a1", "#cfcbbf"]))
            wall(0, y + 0.599, v + 0.862, span, 0.05, SHADE)
            if (k + flip) % 5 == 1:
                window(0, y + 1.005, v + 0.81, span - 0.12, 0.771)
        if tall:
            b(0, h / 2, v + 0.52, 0.207, h, 0.779, SILL)
            wall(0, h / 2, v + 0.916, 0.135, h, AQUA)
        for s in [-1, 1]:
            with m.at(ang=s * pi / 2):
                v = w / 2
                wall(0, (h - fh) * 0.5, v + 0.014, d - 0.16, h - fh, accent)
                u = s * d * 0.315
                b(u, h / 2, v + 0.106, 0.66, h, 0.272, SILL)
                window(u, h / 2, v + 0.253, 0.49, h - 0.22, False, AQUA)
                for k in range(levels):
                    y = k * fh
                    window(-0.08 * s, y + 0.837, v + 0.046, 1.24, 0.887)
                    wall(-0.08 * s, y + 0.837, v + 0.063, 0.045, 0.907, SILL)
                    wall(-0.08 * s + 0.627, y + 0.837, v + 0.062, 0.056, 0.907, SILL)
                    wall(-0.08 * s - 0.627, y + 0.837, v + 0.062, 0.056, 0.907, SILL)
                    if tall or style == "garden":
                        window(-u, y + 0.84, v + 0.042, 0.619, 0.78, False)
                    wall(0, y + fh - 0.082, v + 0.061, d + 0.06, 0.114, MILK)
                    wall(u, y + fh - 0.082, v + 0.273, 0.645, 0.111, SILL)
                    if k % 4 == 2:
                        ledge(-0.69 * s, y + 0.24, v + 0.072, 0.63, 0.266, 0.31, "#c4bfac")
        with m.at(ang=pi):
            v = d / 2
            for k in range(levels):
                y = k * fh
                for s in (-1, 1):
                    window(w * 0.32 * s, y + 0.835, v + 0.02, w * 0.212, 0.819)
                    wall(w * 0.32 * s, y + 0.292, v + 0.03, w * 0.279, 0.17, accent)
                wall(0, y + fh - 0.099, v + 0.044, w, 0.124, SILL)
            spine = 0 if tall else 0.54 * flip
            rw = w * (0.31 if tall else 0.28)
            b(spine, h / 2, v + 0.51, rw, h, 1.08, tint(body, 0.9))
            window(spine, h / 2, v + 1.064, rw * 0.48, h - 0.24, False, "#5b7c86")
            for k in range(levels):
                wall(spine, k * fh + 0.3, v + 1.081, rw, 0.237, SILL)
            b(spine, h + 0.114, v + 0.55, rw + 0.15, 0.242, 1.19, SILL)
        # Splayed service bay on the taller shafts and a sheltered lobby.
        if tall:
            with m.at(ang=flip * pi / 2):
                b(-d * 0.28, h * 0.51, w * 0.5 + 0.108, 1.23, h * 0.98, 0.314, body)
                window(-d * 0.28, h * 0.51, w * 0.5 + 0.276, 0.773, h * 0.95, False, AQUA)
                for level in range(1, levels):
                    wall(-d * 0.28, fh * level, w * 0.5 + 0.292, 1.177, 0.135, MILK)
            b(0, h - 0.177, 0, w + 0.69, 0.094, d + 0.496, MILK)
        if base == WALK:
            with m.at(ang=pi):
                ledge(spine, 1.538, d / 2 + 1.069, rw + 0.356, 0.859, 0.106, "#bbad92")
                window(spine, 0.71, d / 2 + 1.086, 1.175, 1.385, True, SHADE)
        b(0, h + 0.096, 0, w + 0.23, 0.205, d + 0.22, MILK)
        mat(0, h + 0.205, 0, w - 0.21, d - 0.19, roof)
        for side in range(4):
            with m.at(ang=side * pi / 2):
                a, v = (d, w / 2) if side % 2 else (w, d / 2)
                b(0, h + 0.299, v, a + 0.085, 0.239, 0.099, SILL)
        roof_landing(-0.55 * flip, -d * 0.249, h + 0.18, 2.53, 2.05, body)
        if tall:
            # Twin lift heads and a slatted shade on top of the tall core.
            roof_landing(1.71 * flip, 0.614, h + 0.189, 2.16, 2.866, accent)
            for i in range(5):
                b(-flip * (0.85 + 0.376 * i), h + 0.72, d * 0.32, 0.15, 0.104, 1.51, MILK)
            for v in [d * 0.32 - 0.68, d * 0.32 + 0.68]:
                b(-1.61 * flip, h + 0.461, v, 1.939, 0.487, 0.11, SILL)
        elif z < -18 and flip < 0:
            # Roof terraces facing away from the school alternate with tank bays.
            for i in range(5):
                mat(-0.996 + 0.43 * i, h + 0.255, 0.994, 0.38, 1.437, "#799199")
                b(-0.996 + 0.43 * i, h + 0.238, 0.994, 0.398, 0.024, 1.441, SILL)
            b(2.88, h + 0.486, 0.889, 0.905, 0.552, 1.65, "#afa995")
        else:
            mat(0.72 * flip, h + 0.22, d * 0.19, w * 0.328, 1.42, "#978f77")
            for i in (-1, 1):
                post(-2.29 * flip, 0.11 + i * 0.48, 0.335, h + 0.742, "#99a5a6", h + 0.203, 8)
                disc(-2.29 * flip, h + 0.75, 0.11 + i * 0.48, 0.353, 0.353, MILK, 8)


def terrace(x, z, w, d, floors, roof, scheme, corner=False, former_levels=None):
    """Party-wall units of different widths, with added shade roofs and utility rooms."""
    col = ["#d9cfbc", "#cbb693", "#c3bab0", "#d1bdaf", "#c3c5b7", "#cdb69d"][scheme % 6]
    fh = 1.545 if not corner else 1.687
    h = floors * fh
    with m.at(x, WALK, z):
        b(0, h / 2, 0, w, h, d, col)
        b(0, h + 0.028, 0, w + 0.108, 0.122, d + 0.123, SILL)
        mat(0, h + 0.094, 0, w - 0.16, d - 0.18, TILE[roof])
        for side in range(4):
            with m.at(ang=side * pi / 2):
                a, v = (d, w / 2) if side % 2 else (w, d / 2)
                b(0, h + 0.18, v, a + 0.091, 0.196, 0.087, SILL)
                n = max(2, round(a / 1.94))
                pitch = a / n
                balcony = side == 0 or (side == 1 and corner)
                for k in range(floors):
                    # Keep the original colour sequence in the other wings.
                    if k == former_levels:
                        palette_state = random.getstate()
                    y = k * fh
                    wall(0, y + fh - 0.08, v + 0.014, a, 0.101, SILL)
                    for i in range(n):
                        u = (i + 0.5) * pitch - a / 2
                        if side % 2 and not corner and i == n - 1:
                            continue
                        wide = balcony and i % 3 != 1
                        window(
                            u, y + 0.86, v + 0.032, pitch * (0.78 if wide else 0.55), 0.887, wide
                        )
                        if not wide and (i + k + side + scheme) % 5 == 1:
                            b(u + 0.19, y + 0.301, v + 0.159, 0.511, 0.281, 0.291, "#deded0")
                            wall(u + 0.19, y + 0.301, v + 0.311, 0.341, 0.156, "#8d9a95")
                        if wide:
                            ledge(
                                u,
                                y + 0.19,
                                v + 0.009,
                                pitch - 0.071,
                                0.476,
                                0.331,
                                tint(col, 1.038),
                            )
                            wall(
                                u,
                                y + 0.46,
                                v + 0.481,
                                pitch - 0.124,
                                0.249,
                                C(["#7c928e", "#9e9690", "#829d9d"]),
                            )
                            wall(u, y + 0.583, v + 0.498, pitch - 0.084, 0.051, MILK)
                            if (k + scheme) % 4 == 0:
                                ledge(
                                    u,
                                    y + fh - 0.105,
                                    v + 0.016,
                                    pitch - 0.141,
                                    0.635,
                                    0.074,
                                    C(["#638894", "#ae7966", "#7c938e"]),
                                )
                if former_levels is not None:
                    random.setstate(palette_state)
                if balcony:
                    for j in range(1, n):
                        b(-a * 0.5 + j * pitch, h * 0.5, v + 0.163, 0.139, h, 0.382, SILL)
        hand = 1 if scheme % 2 else -1
        roof_landing(
            w * 0.212 * hand, -0.2 * d, h + 0.06, min(2.203, w * 0.422), min(2.026, d * 0.44), col
        )
        # Steel shade roofs in the lane facing the court.
        if roof in (1, 3) or scheme == 2:
            cw, cd = w * 0.505, d * 0.761
            with m.at(-hand * w * 0.216, h + 0.107, 0.208):
                for s in [-1, 1]:
                    for t in [-1, 1]:
                        b(s * cw * 0.448, 0.341, t * cd * 0.449, 0.061, 0.674, 0.061, SHADE)
                for j in range(9):
                    mat(
                        -cw * 0.5 + (j + 0.5) * cw / 9,
                        0.704,
                        0,
                        cw / 9,
                        cd,
                        tint(TILE[roof], 1.023 if j % 2 else 0.956),
                    )
                b(0, 0.651, 0, cw, 0.101, cd, SILL)
        elif w > 5.5:
            for i in range(1 + scheme % 2):
                post(-hand * w * 0.233, -0.47 + i * 1.24, 0.469, h + 1.094, "#9caaa6", h + 0.094, 9)
                disc(-hand * w * 0.233, h + 1.106, -0.47 + i * 1.24, 0.483, 0.483, SILL, 9)


def courts():
    # Crosswalks within the estate follow roof gaps. Keep trees off passages.
    with part("District - Stone gardens"):
        for z in [25.87, 12.02, -2.31, -17.29, -32.47, -46.78, -59.92, -73.19]:
            mat(43.56, 0.106, z, 27.13, 1.087, "#d7cbb3")
            for u in [31.16, 36.95, 47.39, 56.46]:
                mat(u, 0.109, z, 0.066, 1.049, "#af9f83")
        for x, z, l in [
            (42.99, 18.9, 9.82),
            (42.71, -10.25, 10.88),
            (42.83, -24.43, 10.04),
            (42.16, -53.11, 9.29),
            (36.45, -76.72, 5.43),
            (52.17, -76.81, 5.78),
        ]:
            slab(x, z, 8.32, l, 0.833, WALK, 0.152, "#8da06a")
            mat(x - 0.345, 0.169, z, 1.247, l, "#cabca5")
            for s in (-1, 1):
                tree(x + 2.39 * s, z + 1.9 * s, R(4.13, 6.47), 0.143)
                tree(x + 2.97 * s, z - 1.15 * s, R(3.33, 4.38), 0.143)
                for j in [-1, 1]:
                    blob(
                        x + 2.309 * s,
                        0.519,
                        z + j * min(3.273, l * 0.245),
                        1.42,
                        0.674,
                        1.19,
                        C(["#65885a", "#6f954d"]),
                        7,
                    )
        # Canopied paths and shade trees in the wider gaps on the near-vertical view.
        for x, z, w, d in [(39.39, -17.36, 3.26, 6.44), (44.91, -54.06, 2.72, 4.05)]:
            for t in [-1, 1]:
                for v in [-1, 1]:
                    b(x + t * w * 0.418, 0.982, z + v * d * 0.426, 0.114, 1.774, 0.114, "#d8d4bc")
            b(x, 1.89, z, w, 0.103, d, SILL)
            for j in range(6):
                mat(x + (0.5 + j) * w / 6 - w * 0.5, 1.948, z, w / 6 - 0.044, d - 0.137, "#698e99")
        for x, z in [
            (38.83, 19.61),
            (46.46, 15.72),
            (38.63, -6.84),
            (46.6, -13.99),
            (39.53, -25.96),
            (45.95, -28.6),
            (38.98, -50.74),
            (45.32, -57.76),
            (32.46, -77.04),
            (45.89, -76.53),
            (55.38, -77.53),
            (-37.73, 10.27),
            (-47.21, 8.25),
            (-50.82, 14.34),
            (-41.41, -46.7),
            (-41.84, -64.94),
        ]:
            tree(x, z, R(4.57, 6.74))
        for z in [-75.34, -60.92, -48.23, -34.25, -17.77, -2.99, 10.18, 24.57]:
            for x in [32.24, 50.79, 55.81]:
                tree(x + R(-0.427, 0.281), z + R(-0.283, 0.226), R(3.63, 5.11))
        for z in [-76.53, -59.28, -46.63, -33.47, -20.69, -7.64, 4.27, 12.83]:
            mat(-44.29, 0.105, z, 18.31, 0.868, "#cfc2a6")
            for x in [-36.85, -47.48]:
                if z in (-59.28, 12.83) and x < -44:
                    continue
                tree(x, z + 1.083, R(3.94, 5.86))


def west_and_rear():
    m.group("District - West terraces")
    for i, (z, segments) in enumerate(WEST_ROWS):
        for j, (x, w, d, n, offset, roof) in enumerate(segments):
            terrace(x, z + offset, w, d, n, roof, i * 3 + j)
    terrace(-39.31, 6.52, 6.31, 3.42, 3, 0, 1)
    terrace(-47.54, -57.33, 11.66, 3.84, 2, 0, 4)
    # The north-west building turns the corner around a small paved court.
    terrace(-46.23, -66.87, 7.69, 12.71, 7, 2, 2, True)
    terrace(-38.55, -70.69, 7.48, 6.19, 7, 0, 4, True)
    terrace(-52.13, -71.22, 3.91, 4.62, 3, 1, 3)
    for x0, x1, z, material in [
        (-51.24, -46.12, -20.69, "#8099a0"),
        (-43.04, -40.29, -26.57, "#aeb0a8"),
        (-52.4, -49.32, -34.29, "#818882"),
        (-39.35, -35.07, -58.12, "#b9b19b"),
    ]:
        # Short yard roofs between the blocks.
        d = 2.72
        for x in [x0 + 0.16, x1 - 0.16]:
            for t in (-1, 1):
                b(x, 0.872, z + t * d * 0.447, 0.073, 1.554, 0.073, "#a2a99f")
        b((x0 + x1) / 2, 1.673, z, x1 - x0, 0.11, d, material)
    # Doors, recesses and rain covers on the exposed west-lane gables.
    for x, z, w in [
        (-35.295, -1.5, 3.18),
        (-35.21, -13.74, 2.84),
        (-34.76, -26.02, 3.56),
        (-35.43, -38.51, 3.46),
        (-34.77, -70.72, 3.63),
    ]:
        with m.at(x, WALK, z, pi / 2):
            window(0.2, 0.765, 0.078, w * 0.56, 1.44, True, SHADE)
            ledge(0.08, 1.61, 0.027, w * 0.792, 0.501, 0.096, "#a2947c")
            b(-w * 0.58, 4.59, 0.076, 0.087, 9.11, 0.119, "#9d998b")
    # Two separate street walls stop short of the road opposite Chunjiang.
    m.group("District - Far street")
    for i, (x, w, z, d, n, roof) in enumerate(
        [
            (-47.14, 12.67, -90.41, 5.29, 7, 2),
            (-37.91, 5.44, -90.56, 5.27, 6, 0),
            (-15.11, 9.85, -90.8, 5.24, 8, 0),
            (-5.06, 9.91, -91.04, 4.91, 8, 2),
            (6.31, 12.28, -90.36, 5.33, 8, 0),
            (21.95, 10.73, -91.11, 4.72, 8, 0),
            (33.23, 11.38, -90.61, 5.65, 8, 2),
            (44.61, 10.73, -90.14, 5.33, 8, 0),
            (54.14, 6.13, -91.33, 4.34, 6, 1),
        ]
    ):
        # Matched rooftop displacement is roughly twice that of the centre
        # row, on both sides of the opening and again around X=33.
        levels = {0: 18, 1: 17, 5: 17, 6: 18, 7: 17}.get(i)
        terrace(x, z, w, d, levels or n, roof, i, former_levels=n if levels else None)
    mat(-28.58, 0.098, -90.56, 5.74, 6.24, "#9d9f98")
    for i in [0, 1, 3, 4, 5, 7, 8]:
        parked(-35.24, 23.67 + i * 1.39, WALK, pi / 2)
    for z in [-44.21, -41.23, -35.77, -32.5, -28.22, -23.1, -16.5, 2, 5]:
        parked(-34.22, z, WALK, 0)


def residences():
    m.group("District - Street arcade")
    b(43.55, 1.184, 31.395, 26.82, 2.18, 8.92, "#b5ac9a")
    b(43.55, 2.308, 31.89, 27.02, 0.187, 10.24, "#dfdfd0")
    for j in range(13):
        x = 31.18 + j * 2.06
        b(x - 1, 1.184, 36.88, 0.211, 2.177, 0.259, MILK)
        window(x, 1.012, 35.874, 1.887, 1.698, True)
        paint = ["#81594d", "#8a5d51", "#6c877d", "#647482", "#a58960", "#996255"][j % 6]
        wall(x, 1.952, 35.897, 1.907, 0.329, paint)
        if j in (0, 1, 4, 7, 8, 9, 11):
            ledge(x, 1.727, 35.921, 1.897, 0.727, 0.103, paint)
        if j in (2, 5, 10):
            for i in range(9):
                wall(x, 0.271 + 0.167 * i, 35.939, 1.79, 0.151, "#8d9b99")
    for x in [32.10, 39.66, 45.81, 53.76]:
        b(x, 2.666, 36.67, 3.564, 0.524, 0.133, "#dbd5bf")
        b(x, 2.984, 36.67, 3.679, 0.134, 0.228, MILK)
    for x in [39.66, 45.81]:
        for j in [-1, 0, 1]:
            blob(x + j * 0.94, 2.945, 36.14, 0.724, 0.422, 0.422, "#698254", 7)
    b(56.9, 1.184, 36.88, 0.203, 2.178, 0.24, MILK)
    # The street has a common one-storey podium. Keep the central houses
    # back from its edge and count the podium as the first storey.
    colors = [
        "#ad6556",
        "#c78a72",
        "#b5745e",
        "#d2a889",
        "#b8866f",
        "#b37462",
        "#cdab89",
        "#b27b65",
    ]
    for i, (z, w, e, t, style, front) in enumerate(EAST_ROWS):
        base = 2.4015 if front else WALK
        fill = colors[i]
        with part("District - East wings"):
            residence(
                w,
                z,
                6.06 if t else 7.54,
                4.73 if front else 5.51,
                8 - int(front),
                base,
                style,
                fill,
                1,
            )
            residence(
                e,
                z + 0.14 if front else z - 0.48 * (i % 2),
                7.8 if t else 8.85,
                4.64 if front else 5.69,
                8 - int(front),
                base,
                style,
                tint(fill, 1.032),
                -1,
            )
        if t:
            with part("District - East highrise %02d" % (i + 1)):
                residence(
                    t[0],
                    t[1],
                    9.79 if not front else 9.29,
                    5.94 if not front else 4.18,
                    (14 if i < 3 else 18) - int(front),
                    base,
                    style,
                    tint(fill, 0.975),
                    1 if i < 3 else -1,
                )
    courts()


def chunjiang():
    # Concave corner with a round end visible from both roads. Two wings
    # touch the drum only inside the shafts, avoiding false semicircular gaps.
    m.group("District - Chunjiang corner")
    with m.at(-42.13, WALK, 28.31):
        h = 20.98
        r = 5.35
        plaster = "#dfd5bb"
        post(0, 0, r, h, plaster, 0, 44)
        for k in range(13):
            y = k * h / 13
            for j in range(13):
                a = -0.646 + j * 0.174
                with m.at(ang=a):
                    with part(GLASS):
                        wall(
                            0,
                            y + 0.929,
                            r + 0.007,
                            0.817,
                            0.926,
                            C(["#437381", "#568696", "#356f88", "#739099"]),
                        )
                    wall(0.148, y + 0.929, r + 0.019, 0.042, 0.938, SILL)
            ring(r + 0.152, r + 0.152, y + 0.146, y + 0.306, 0.24, SILL, (-0.716, 1.534), 0, 18)
        with m.at(ang=0.809):
            with part(GLASS):
                b(0, h * 0.53, r + 0.177, 0.911, h * 0.935, 0.294, "#227389")
            for sign in [-1, 1]:
                b(sign * 0.485, h * 0.53, r + 0.24, 0.079, h * 0.941, 0.246, MILK)
            for k in range(1, 13):
                wall(0, k * h / 13, r + 0.33, 0.931, 0.043, "#94b9bc")
        for angle, w, d in [(0, 6.94, 12.87), (pi / 2, 6.73, 10.98)]:
            with m.at(ang=angle):
                v = 4.28
                b(0, h / 2, -(d + v) / 2, w, h, d - v, plaster)
                b(0, h + 0.045, -(d + v) / 2, w + 0.27, 0.144, d - v + 0.28, SILL)
                mat(0, h + 0.122, -(d + v) / 2, w - 0.3, d - v - 0.19, ROOF)
                for i in [-1, 0, 1]:
                    with m.at(0, 0, -(d + v) / 2, i * pi / 2 if i else pi):
                        edge = w / 2 if i else (d - v) / 2
                        width = d - v if i else w
                        for k in range(13):
                            y = k * h / 13
                            b(0, y + 0.211, edge + 0.083, width + 0.117, 0.156, 0.199, SILL)
                            for j in range(5):
                                with part(GLASS):
                                    wall(
                                        (j - 2) * width * 0.187,
                                        y + 0.963,
                                        edge + 0.019,
                                        width * 0.142,
                                        0.964,
                                        C(PANES),
                                    )
                        b(0, h + 0.237, edge, width + 0.11, 0.378, 0.149, SILL)
        for t in [-0.73, 1.55]:
            with m.at(ang=t):
                b(0, h * 0.5, r + 0.076, 0.304, h, 0.253, "#b3a790")
        for i in [0, 1]:
            ring(
                r + 0.16 - 0.32 * i,
                r + 0.16 - 0.32 * i,
                h - 0.05,
                h + 0.421 + i * 0.13,
                0.17,
                SILL,
                (-pi, pi),
                0,
                44,
            )
        disc(0, h + 0.11, 0, 5.05, 5.05, ROOF, 44)
        with m.at(ang=pi * 0.25):
            b(0, h + 0.961, 0, 5.74, 1.711, 3.36, "#c4a991")
            b(0, h + 1.84, 0, 5.88, 0.13, 3.52, "#e8d4bd")
            mat(0, h + 1.913, 0, 5.47, 3.16, "#af8e75")
            for i in [-1, 1]:
                b(i * 1.22, h + 2.034, 0, 1.84, 0.23, 2.66, "#947969")
            b(0, 2.26, r + 0.6, 4.7, 0.16, 1.92, SILL)
            for i in [-1, 1]:
                post(1.96 * i, r + 1.23, 0.112, 2.24, SILL, 0, 8)

    for i in [0, 1, 3, 4, 6, 7, 9, 10]:
        parked(31.35 + 2.35 * i, 37.98, WALK, -pi / 2)
    for x in [
        -48,
        -44.76,
        -38,
        -30.94,
        -27.58,
        -24.09,
        -13.02,
        11.33,
        15.04,
        24.3,
        31.11,
        35.13,
        41.26,
    ]:
        parked(x, 65.34, 0.035, pi / 2)
    # Kerbside aisle in the west half of the block, clear of crossings.
    for x in [-50.41, -47.44, -44.75, -40.55]:
        parked(x, 37.5, WALK, -pi / 2)


def build():
    streets()
    landscape()
    chunjiang()
    west_and_rear()
    residences()
