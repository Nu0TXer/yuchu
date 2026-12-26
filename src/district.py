"""天山北路与春江路周边。只保留图上能与旧校园对应的一圈街坊。
邻楼的檐高、开间、绿化和车辆均为尺度参照，不代表实测或具体住户。
"""

from geometry import *
from sitework import ROAD, WALK, BACK, LANE, PAVER, CURB, EDGE, strip, panel, apron

SILL = "#e2dfd4"
WARM = "#c7b3a0"
ROOF = "#aaa99c"
PANES = ["#62747a", "#78888a", "#73888d", "#9babad", "#556e73"]
GLASS = "District - Windows"


def streets():
    m.group("Stone - Streets and courts")
    # Three sides of the block. The far sidewalk drops at the service lane.
    apron(-25.56, 27.79, -80, -76, 0.068, BACK, PAVER)
    apron(-54, 51, -93.8, -86, WALK, WALK, "#c9bdad")
    for x0, x1 in [(-54, -33.84), (27.79, 51)]:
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
    for x0, x1 in [(-54, -31.6), (-25.56, 27.79), (29.92, 51)]:
        wall((x0 + x1) / 2, 0.015, -80, x1 - x0, 0.106, CURB)
    wall(-1.5, 0.03, -86, 105, 0.128, CURB)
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
    for x0, x1 in [(-54, -19.8), (-19.8, -16.6), (-16.6, 51)]:
        c = PAVER if x0 == -19.8 else "#999c98"
        apron(x0, x1, 62.54, 63.9, WALK, 0.035, c)
        apron(x0, x1, 63.9, 65.98, 0.035, 0.035, c)
        apron(x0, x1, 65.98, 67.17, 0.035, WALK, c)
        apron(x0, x1, 67.17, 68.89, WALK, WALK, "#87a469" if c != PAVER else c)
    for a, c in [(-53.36, -19.89), (-16.51, -3.47), (3.47, 50.29)]:
        mat((a + c) / 2, 0.099, 67.19, c - a, 0.16, CURB)
    m.group("Stone - Street markings")
    for i in range(26):
        x = -52.7 + 4 * i
        if abs(x + 28.6) > 4.6:
            mat(x, 0.017, -83, 1.87, 0.069, "#e5d9af")
    for i in range(5):
        mat(-52.74 + i * 4, 0.017, -52, 1.68, 0.064, "#eee1c5")
    # Painted parking bays beside Chunjiang Road.
    for i in range(10):
        mat(-35.29, 0.1, 22.98 + 1.39 * i, 2.66, 0.037, EDGE)
    for i in range(9):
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
        for a, c in [(-53.5, -35.95), (29.68, 50.47)]:
            for z in [41.22, 51, 61.85]:
                if z != 51:
                    slab((a + c) / 2, z, c - a, 0.95, 0.34, 0.076, 0.167, CURB)
                    mat((a + c) / 2, 0.172, z, c - a - 0.34, 0.786, "#7e9a51")
                for j in range(4 if c - a < 18 else 5):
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
        ]:
            tree(x, 67.93, R(3.4, 5.2) if abs(x) < 9 else R(4.33, 6.88))
        for x in [
            -48.52,
            -43.94,
            -39.4,
            -34.91,
            -25.4,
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
        ]:
            tree(x, -87.13, R(3.3, 5.12))
        for z in [-75.82, -59.14, -47.85, -33.18, -18.23, -3.42, 11.47, 25.67]:
            for x in [32.11, 39.68, 48.16]:
                tree(x + R(-0.63, 0.54), z + R(-0.4, 0.35), R(4.48, 5.76))
        for z in [-75.1, -58.93, -46.97, -33.59, -21.74, -9.15, 7.17, 11.9]:
            for x in [-37.18, -46.58]:
                if z in (7.17, -58.93) and x < -40:
                    continue
                tree(x, z, R(4.71, 6.12))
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


def building(x, z, w, d, levels, col, face=0, kind="flat", start=WALK, roof=ROOF):
    """Small perimeter blocks. The nearest two elevations have relief and sash bars."""
    high = kind == "residence"
    fh = 1.663 if high else 1.592
    h = levels * fh
    with m.at(x, start, z, face):
        b(0, h / 2, 0, w, h, d, col)
        b(0, h + 0.057, 0, w + 0.14, 0.117, d + 0.14, SILL)
        mat(0, h + 0.119, 0, w - 0.38, d - 0.38, roof)
        for side in range(4):
            with m.at(ang=side * pi / 2):
                a, v = (d, w / 2) if side % 2 else (w, d / 2)
                b(0, h + 0.234, v, a + 0.09, 0.248, 0.126, SILL)
                large = side % 2 == 0
                count = max(2, round(a / (2.32 if large else 2.72)))
                bay = a / count
                if high and not large:
                    wall(-a * 0.247, h * 0.5, v + 0.013, a * 0.29, h - 0.18, "#af7964")
                for k in range(levels):
                    y = k * fh
                    if large:
                        b(0, y + fh - 0.08, v + 0.043, a + 0.074, 0.119, 0.175, SILL)
                    elif high:
                        wall(0, y + fh - 0.08, v + 0.019, a, 0.092, SILL)
                    for j in range(count):
                        u = -a / 2 + bay * (j + 0.5)
                        size = bay * (0.634 if large else 0.47)
                        if not large and j == 0 and high:
                            size = 0.637
                        with part(GLASS):
                            wall(u, y + 0.89, v + 0.032, size, 0.858, C(PANES))
                        if large:
                            wall(u - 0.11, y + 0.895, v + 0.046, 0.058, 0.87, SILL)
                        if large and high and side == 0 and j in [0, count - 1]:
                            b(u, y + 0.274, v + 0.266, bay - 0.094, 0.379, 0.531, "#d8d6c7")
                            wall(u, y + 0.365, v + 0.54, bay - 0.215, 0.16, "#a4aca8")
                            wall(u, y + 0.079, v + 0.548, bay - 0.1, 0.071, SILL)
                        elif large and (j + k) % 5 == 1 and side == 0:
                            b(u + 0.29, y + 0.309, v + 0.144, 0.466, 0.293, 0.288, "#cccfc5")
                if high and large:
                    for sign in [-1, 1]:
                        b(sign * (a * 0.5 - bay + 0.029), h / 2, v + 0.095, 0.165, h, 0.239, SILL)
        # The shaft steps out beyond the rear wall of the apartment rows.
        # Roof caps vary by group, as seen on the oblique survey.
        if high:
            u = -w * 0.118
            b(u, h * 0.5, -d * 0.5 - 0.445, 2.398, h, 0.918, tint(col, 0.943))
            b(u, h + 0.094, -d * 0.5 - 0.445, 2.57, 0.206, 1.071, SILL)
            for k in range(levels):
                with part(GLASS):
                    wall(u, k * fh + 0.975, -d * 0.5 - 0.932, 0.664, 0.781, "#586e73")
                wall(u, k * fh + 0.174, -d * 0.5 - 0.946, 2.409, 0.119, SILL)
                for dx in [-0.839, 0.839]:
                    wall(u + dx, k * fh + 0.887, -d * 0.5 - 0.936, 0.089, 1.411, SILL)
            if levels >= 9:
                for dx in [-1, 1]:
                    b(dx * w * 0.328, h + 0.611, d * 0.236, 1.528, 1.103, 1.484, tint(col, 1.073))
                    b(dx * w * 0.328, h + 1.195, d * 0.236, 1.733, 0.13, 1.63, SILL)
        u = w * 0.206
        b(u, h + 0.715, -0.37, min(2.54, w * 0.41), 1.221, d * 0.38, "#c0b6a8")
        b(u, h + 1.36, -0.37, min(2.67, w * 0.43), 0.093, d * 0.38 + 0.131, SILL)
        for v in [-0.689, 0.689]:
            post(-w * 0.245, v, 0.433, h + 0.853, "#98a5a4", h + 0.114, 10)
            post(-w * 0.245, v, 0.449, h + 0.898, "#c8d2ca", h + 0.851, 10)
        if high:
            b(-0.17, h + 0.321, d * 0.354, w * 0.315, 0.307, 0.517, "#c7c5b9")
            for j in range(6):
                mat(
                    -0.17 + (j - 2.5) * w * 0.052, h + 0.479, d * 0.354, w * 0.048, 0.453, "#75949f"
                )


def chunjiang():
    # Concave corner with a round end visible from both roads. Two wings
    # touch the drum only inside the shafts, avoiding false semicircular gaps.
    m.group("District - Chunjiang corner")
    with m.at(-42.13, WALK, 28.31):
        h = 18.84
        r = 5.35
        plaster = "#dad6c7"
        post(0, 0, r, h, plaster, 0, 44)
        for k in range(11):
            y = k * h / 11
            for j in range(13):
                a = -0.646 + j * 0.174
                with m.at(ang=a):
                    with part(GLASS):
                        wall(0, y + 0.929, r + 0.007, 0.779, 0.926, C(PANES))
                    wall(0.148, y + 0.929, r + 0.019, 0.042, 0.938, SILL)
            ring(r + 0.152, r + 0.152, y + 0.146, y + 0.306, 0.24, SILL, (-0.716, 1.534), 0, 18)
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
                        for k in range(11):
                            y = k * h / 11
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
    m.group("District - West terraces")
    for j, z in enumerate([-1.11, -14.53, -27.34, -40.13, -66.71]):
        for i, x in enumerate([-48.48, -39.28]):
            roof = ("#b88c74", "#9caeb1", "#869ba2", "#b69a87", "#a09d8e")[(j * 3 + i * 2) % 5]
            building(
                x,
                z + (0.78 if j % 2 and i else 0),
                8.86,
                6.94 if j != 4 else 9.64,
                [7, 8, 6, 7, 6][j] - i,
                C(["#d9d5c9", "#d5c6b4", "#c7c4b9"]),
                roof=roof,
            )
    building(-47.46, 7.69, 9.14, 4.08, 3, "#d3c9b6", roof="#a38169")
    building(-47.21, -57.33, 12, 3.75, 2, "#d4caba")
    for i in [0, 1, 3, 4, 5, 7, 8]:
        parked(-35.24, 23.67 + i * 1.39, WALK, pi / 2 + 0.014 * sin(i))
    for z in [-44.21, -40.26, -37.33, -32.5, -28.22, -23.1, -16.5, 2, 5]:
        parked(-34.58, z, WALK, 0)


def residences():
    # White floor lines and terracotta end bays in the 2024 view. Narrow
    # passage along the east wall, then two staggered rows of residential wings.
    m.group("District - Street arcade")
    b(40.41, 1.184, 32.18, 20.46, 2.18, 7.44, "#b8b7aa")
    b(40.41, 2.308, 32.94, 20.68, 0.187, 9.06, "#e5e5dc")
    for j in range(10):
        x = 31.18 + j * 2.051
        b(x - 1, 1.183, 37.03, 0.18, 2.179, 0.24, SILL)
        with part(GLASS):
            wall(x, 1.024, 35.913, 1.856, 1.58, "#5c737a")
        wall(x, 1.99, 35.929, 1.856, 0.219, C(["#8f6351", "#507f86", "#ad8c65"]))
    m.group("District - East residences")
    for i, x in enumerate([34.45, 46.06]):
        building(
            x,
            32.27 if i == 0 else 32.06,
            8.1,
            7.07,
            7,
            "#b37b69" if not i else "#c4907a",
            kind="residence",
            start=2.401,
        )
        for j, z in enumerate([18.59, 4.05, -10.43, -25.53, -40.8, -67.68]):
            building(
                x + (i - 0.5) * 0.32,
                z + (0.83 if i else 0),
                8.36 if i == 0 else 8.92,
                6.94,
                [8, 9, 10, 10, 11, 10][j] + i,
                ["#d2b59f", "#d8cab9", "#c3ac94", "#d6b29b", "#d9c4ad", "#d1beab"][j],
                kind="residence",
            )
    building(45.9, -53.21, 8.05, 5.74, 6, "#c9baa5", kind="residence")
    # The taller rows frame short garden paths leading back to the lane.
    with part("District - Stone gardens"):
        for z in [-74.22, -59.53, -47.32, -32.74, -18.08, -3.17, 11.42, 25.72]:
            mat(40.45, 0.107, z, 21.04, 1.23, "#d1c8b6")
            for j in range(8):
                mat(30.58 + j * 2.63, 0.111, z, 0.027, 1.21, "#aaa795")
            for x in [34.39, 46.05]:
                mat(x, 0.103, z - 1.58, 1.16, 3.16, "#d4c9b6")
                for side in [-1, 1]:
                    x0 = x + side * 2.18
                    slab(x0, z - 1.879, 2.96, 2.261, 0.412, 0.092, 0.16, "#8b9e69")
                    blob(x0, 0.395, z - 1.75, 1.232, 0.495, 0.724, C(["#669653", "#648354"]), 7)
        for z in [-74.85, -59.86, -46.42, -33.71, -21.17, -8.14, 4.24, 12.41]:
            mat(-44.72, 0.102, z, 18.12, 0.847, "#cec2ae")
    m.group("District - Far street")
    for i, x in enumerate([-45.41, -31.4, -16.38, -2.21, 12.33, 27.26, 42.12]):
        building(x, -90.98, 13.64, 4.25, 5 + i % 3, "#d1c9b8", roof="#b3ad9c")
    for i in [0, 1, 3, 4, 6, 7]:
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
    residences()
