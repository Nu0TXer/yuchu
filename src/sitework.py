"""天山北路 18 号的场地剖面和接缝。以底座上缘 Y 为局部零点，单位为模型单位。"""

from geometry import *

ROAD, WALK, PORCH, SIDE, COURT, BACK = 0.006, 0.094, 0.094, 0.054, 0.028, 0.073
# z / height.  Neither the optical images nor the video provide a survey datum.
PROFILE = [
    (-76, BACK),
    (-58, BACK),
    (-55, COURT),
    (-17, COURT),
    (-14, SIDE),
    (-10, SIDE),
    (-6, PORCH),
    (36, PORCH),
]
# The return near the canteen begins farther back on the east side.
EAST_PROFILE = [({-55: -62.25, -58: -65.25}.get(z, z), y) for z, y in PROFILE]
WEST, EAST = -23.56, 25.77
CURB, LANE, PAVER, FLAG, EDGE = "#c7c8bc", "#75838b", "#cb9884", "#e3d9c7", "#f2edda"


def grade(z, *, east=False):
    profile = EAST_PROFILE if east else PROFILE
    for (a, u), (b0, v) in zip(profile, profile[1:]):
        if a <= z <= b0:
            return u + (v - u) * (z - a) / (b0 - a)
    return BACK if z < -76 else PORCH


def panel(x0, x1, z0, z1, u, v, col, du=0, dv=0):
    # Adjacent sections share the same vertices, including where the curb drops.
    q((x0, u, z0), (x0, v, z1), (x1, v + dv, z1), (x1, u + du, z0), col)


def apron(x0, x1, z0, z1, u, v, col):
    panel(x0, x1, z0, z1, u, v, col)
    for x in [x0, x1]:
        q((x, -0.04, z0), (x, u, z0), (x, v, z1), (x, -0.04, z1), CURB)


def strip(x0, x1, z0, z1, y, col):
    mat((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, z1 - z0, col)


def pavement():
    m.group("Stone - Streets and courts")
    # The far turn and the west return overlap in Z but not in X. Keep the
    # athletic pad level, then rise separately to each leg of the L.
    for i, ((z0, u), (z1, v)) in enumerate(zip(PROFILE, PROFILE[1:])):
        e0, e1 = EAST_PROFILE[i][0], EAST_PROFILE[i + 1][0]
        col = "#d2cfc0" if z0 < -14 else "#d9d5c8"
        panel(WEST, -0.23, z0, z1, u, v, col)
        panel(2.02, EAST, e0, e1, u, v, col)
        q((-0.23, u, z0), (-0.23, v, z1), (2.02, v, e1), (2.02, u, e0), col)
        for x, a, c in [(WEST, z0, z1), (EAST, e0, e1)]:
            q((x, -0.04, a), (x, u, a), (x, v, c), (x, -0.04, c), CURB)
        for x, a, c in [(-22.8, z0, z1), (23.92, e0, e1)]:
            panel(x, x + 0.15, a, c, u + 0.006, v + 0.006, "#a49f92")
    wall((WEST + EAST) / 2, 0.018, -76, EAST - WEST, 0.112, CURB)
    b(26.78, 0.006, -20, 2.02, 0.167, 112, "#96b47a")
    # A continuous return strip beside the western wall with a flush gate sill.
    for a, c in [(-76, -15.17), (-8.93, 34.95)]:
        b(-24.56, 0.019, (a + c) / 2, 2, 0.098, c - a, PAVER)
        b(-25.46, 0.016, (a + c) / 2, 0.2, 0.12, c - a, CURB)
        strip(-24.8, -24.56, a, c, 0.073, "#dcb468")
    for a, c, h0, h1, d0, d1 in [
        (-15.17, -14.12, 0.068, ROAD, 0, SIDE - ROAD),
        (-9.98, -8.93, ROAD, 0.068, SIDE - ROAD, 0),
        (34.95, 36, 0.068, WALK, 0, 0),
    ]:
        panel(-25.56, WEST, a, c, h0, h1, PAVER, d0, d1)
        q((-25.56, -0.04, a), (-25.56, h0, a), (-25.56, h1, c), (-25.56, -0.04, c), CURB)
        panel(
            -24.8,
            -24.56,
            a,
            c,
            h0 + 0.38 * d0 + 0.005,
            h1 + 0.38 * d1 + 0.005,
            "#dcb468",
            0.12 * d0,
            0.12 * d1,
        )
    with m.at(-23.56, 0, -12.05, -pi / 2):
        apron(-2.07, 2.07, 0, 2, SIDE, ROAD, FLAG)
        for x in [-1.9, 1.9]:
            panel(x - 0.06, x + 0.06, 0, 2, SIDE + 0.004, ROAD + 0.004, "#aca599")
        b(0, 0.051, 0.018, 4.14, 0.029, 0.123, "#827e70")
    # The drive runs through the opening between the piles of the side gate.
    strip(WEST, -5.2, -13.89, -10.21, SIDE + 0.004, FLAG)
    for z in [-13.89, -10.21]:
        strip(WEST, -5.2, z - 0.05, z + 0.05, SIDE + 0.008, "#b8a492")
    for j in range(13):
        strip(WEST + 1.42 * j, WEST + 1.42 * j + 0.023, -13.84, -10.26, SIDE + 0.008, "#c8bfae")
    # Apron in front of the entrance to the hall.
    strip(-12.9, 12.9, 18.1, 36, 0.098, "#d5cbba")
    for j in range(-10, 11):
        mat(1.184 * j, 0.104, 27.05, 0.018, 17.88, "#bab3a5")
    for j in range(15):
        mat(0, 0.105, 18.53 + j * 1.182, 25.28, 0.018, "#bdb6a8")
    for s in (-1, 1):
        mat(10.277 * s, 0.109, 27.65, 0.231, 16.7, "#bc9f86")
    # Tiled margins and a darker line at the entrance. No step across the drive.
    mat(0, 0.106, 35.41, 15.23, 0.134, "#918780")
    # Young trees separate the two courts. Leave the cross route free.
    for a, c in [(-54.6, -45.6), (-44.25, -31.2), (-29.45, -17.4)]:
        slab(-0.02, (a + c) / 2, 1.36, c - a, 0.4, COURT - 0.01, COURT + 0.103, CURB)
        slab(-0.02, (a + c) / 2, 1.16, c - a - 0.19, 0.34, COURT + 0.102, COURT + 0.112, "#7f975a")
    for x in [-2.0, 1.63]:
        strip(x - 0.074, x + 0.074, -54.9, -17.25, 0.035, "#a29d8e")
    for lo, hi in [(-54.67, -52.6), (-32.5, -31.4), (-23.61, -22.53)]:
        for z in (lo, hi):
            strip(-19.63, -2.04, z - 0.025, z + 0.025, 0.034, "#bcb8a8")
    # Expansion joints on the unpainted area between courts and side gate.
    for i in range(11):
        x = -19.89 + i * 1.71
        strip(x, x + 0.017, -23.45, -17.3, 0.033, "#b9b7aa")
    for i in range(4):
        mat(-10.96, 0.034, -22.82 + i * 1.71, 17.88, 0.019, "#bcbaaf")
    # At the change of slope, set a narrow concrete channel with inset gratings.
    m.group("Stone - Drainage")
    for z in [-16.93, -55.05]:
        for x0, x1 in [(-20.1, -1.35), (2.1, 3.1)]:
            mat((x0 + x1) * 0.5, grade(z) + 0.006, z, x1 - x0, 0.132, "#78796c")
            for j in range(int((x1 - x0) / 0.31)):
                mat(x0 + 0.16 + j * 0.31, grade(z) + 0.011, z, 0.044, 0.128, "#b2b0a1")


def crossing():
    m.group("Stone - Street markings")
    # Both crossings are already present in the December 2018 image.
    for a, c in [(42, 49.69), (52.31, 60)]:
        strip(-19.65, -16.75, a, c, ROAD + 0.006, "#bc8b7a")
        for j in range(14):
            mat(-18.2, ROAD + 0.012, a + 0.26 + 0.548 * j, 2.86, 0.228, EDGE)
    strip(-31.6, -25.56, 36.86, 38.66, ROAD + 0.006, "#bc8b7a")
    for j in range(12):
        mat(-31.35 + j * 0.504, ROAD + 0.012, 37.76, 0.223, 1.78, EDGE)
    # Break the lane lines at the crossings and through the mouth of the T.
    for z in [43.925, 45.85, 47.775, 54.225, 56.15, 58.075]:
        x0 = -15.76
        for j in range(19):
            if z < 50 and -7.2 < x0 + 4 * j < 5.4:
                continue
            strip(x0 + j * 4, x0 + 1.82 + j * 4, z - 0.04, z + 0.04, 0.018, EDGE)
        for j in range(8):
            x = -51.88 + j * 4
            if x < -33.8 or z > 47:
                mat(x, 0.018, z, 1.86, 0.078, EDGE)
    for a, c in [(-54, -20.39), (-15.94, 58)]:
        for z in [49.5, 52.5, 59.81]:
            mat((a + c) / 2, 0.017, z, c - a, 0.075, EDGE)
    for a, c in [(-54, -33.8), (-21.98, -20.3), (-15.9, -5.6), (5.6, 58)]:
        strip(a, c, 42.16, 42.235, 0.017, EDGE)
    for x, z in [(-15.75, 45.85), (-20.62, 56.15)]:
        mat(x, 0.017, z, 0.176, 7.45, EDGE)
    for i in range(29):
        mat(-28.64, 0.017, -78 + i * 4, 0.073, 1.79, "#ead6a2")
    for x in [-31.39, -25.78]:
        for a, c in [(-79.3, -55.61), (-48.39, -14.37), (-9.58, 36.65)]:
            strip(x - 0.031, x + 0.031, a, c, 0.017, EDGE)
    # Box junction in front of the gate. Diagonals are clipped to the box.
    for z in [42.31, 49.13]:
        mat(0, 0.023, z, 10.82, 0.084, "#c3af75")
    for s in [-1, 1]:
        mat(5.38 * s, 0.023, 45.72, 0.086, 6.9, "#c3af75")
        for j in range(-6, 7):
            lo = max(-5.38, j * 1.32 - 3.41)
            hi = min(5.38, j * 1.32 + 3.41)
            z0 = 45.72 + s * (lo - j * 1.32)
            z1 = 45.72 + s * (hi - j * 1.32)
            q(
                (lo, 0.022, z0 - 0.04),
                (lo, 0.022, z0 + 0.04),
                (hi, 0.022, z1 + 0.04),
                (hi, 0.022, z1 - 0.04),
                "#b6a878",
            )


def corner():
    # Curved junction and fillet. Surface triangles in the corner share the
    # same edge as the curb and meet both road rectangles on the road plane.
    x, z, r = -22.36, 38.8, 3.2
    for j in range(16):

        def p(i, d, h):
            t = i * pi / 32
            return (x - d * cos(t), h, z + d * sin(t))

        tri((x, WALK, z), p(j, r - 0.18, WALK), p(j + 1, r - 0.18, WALK), PAVER)
        q(p(j, r - 0.18, WALK), p(j + 1, r - 0.18, WALK), p(j + 1, r, WALK), p(j, r, WALK), CURB)
        q(p(j, r, ROAD), p(j, r, WALK), p(j + 1, r, WALK), p(j + 1, r, ROAD), CURB)
        tri((-25.56, ROAD, 42), p(j + 1, r, ROAD), p(j, r, ROAD), LANE)
    apron(-25.56, -22.36, 36, 38.8, WALK, WALK, PAVER)
    # Matching ramps at either end of the short crossing.
    with m.at(-25.56, 0, 37.775, pi / 2):
        # A short lip at the school end of the crossing.
        apron(-1.025, 1.025, -1, 0, ROAD, WALK, "#d5b097")


def sidewalks():
    m.group("Stone - Sidewalks")
    # Crossfall and dropped kerbs, on both sides of Tianshan North Road.
    for side in [1, -1]:
        end = -22.36 if side == 1 else -54
        xlist = [end, -20.15, -19.65, -16.75, -16.25]
        if side == 1:
            xlist += [-6.2, -5.4, 5.4, 6.2]
        xlist += [58]

        def edge(x):
            return ROAD if (-19.65 <= x <= -16.75 or side == 1 and -5.4 <= x <= 5.4) else WALK

        z = 42 if side == 1 else 60
        y0, y1 = (36, 40.28) if side == 1 else (61.38, 62.54)
        for a, c in zip(xlist, xlist[1:]):
            drive = side == 1 and abs((a + c) / 2) < 5.4
            col = "#d4c9b5" if drive else PAVER
            strip(a, c, y0, y1, WALK, col)
            za, zb = (40.28, 42) if side == 1 else (60, 61.38)
            u, v = (WALK, edge(a)) if side == 1 else (edge(a), WALK)
            panel(
                a,
                c,
                za,
                zb,
                u,
                v,
                col,
                0 if side == 1 else edge(c) - edge(a),
                edge(c) - edge(a) if side == 1 else 0,
            )
            q((a, -0.04, z), (c, -0.04, z), (c, edge(c), z), (a, edge(a), z), CURB)
            if edge(a) == edge(c) == WALK:
                mat((a + c) / 2, WALK + 0.006, z - side * 0.1, c - a, 0.2, CURB)
            if side < 0:
                wall((a + c) / 2, 0.026, 62.54, c - a, 0.136, CURB)
            for x in [a, c]:
                q((x, -0.04, y0), (x, -0.04, y1), (x, WALK, y1), (x, WALK, y0), PAVER)
                q(
                    (x, -0.04, za),
                    (x, u if x == a else (WALK if side > 0 else edge(c)), za),
                    (x, v if x == a else (edge(c) if side > 0 else WALK), zb),
                    (x, -0.04, zb),
                    PAVER,
                )
        for x in [-19.44, -18.81, -17.59, -16.96]:
            post(x, z - side * 0.11, 0.042, 0.481, I, 0.009, 7)
            post(x, z - side * 0.11, 0.046, 0.397, "#bb674a", 0.321, 7)
    # End at the same X as the first paving tile in the walking extension.
    for a, c in [(-22.36, -5.4), (5.4, 58)]:
        mat((a + c) / 2, 0.101, 39.01, c - a, 0.275, "#e1b35c")
        for j in range(int((c - a) / 0.5)):
            mat(a + 0.25 + j * 0.5, 0.099, 38.13, 0.018, 4.22, "#b38778")
        for j in range(8):
            mat((a + c) / 2, 0.098, 36.23 + j * 0.51, c - a, 0.017, "#b38778")
    mat(-18.2, 0.102, 38.14, 0.295, 4.28, "#deb365")
    panel(-18.35, -18.05, 40.28, 42, 0.101, 0.013, "#deb365")
    for i in range(-4, 5):
        mat(i * 1.15, 0.1, 38.17, 0.018, 4.21, "#b7ad9c")
    for j in range(4):
        mat(0, 0.1, 36.41 + 1.12 * j, 10.79, 0.018, "#b7ad9c")
    for a, c in [(-80, -56.45), (-47.55, 36.75), (38.8, 40.26)]:
        b(-32.72, 0.026, (a + c) / 2, 2.24, 0.136, c - a, PAVER)
    with m.at(-31.6, 0, 37.775, pi / 2):
        apron(-1.025, 1.025, -2.24, 0, WALK, ROAD, PAVER)
    # Rounding at the far corner. A turning radius is estimated, as is the
    # position of the dropped lip on the school side.
    x, z, r = -33.34, 40.26, 1.74
    apron(-33.84, x, z, 42, WALK, WALK, PAVER)
    for j in range(10):

        def pos(i, h):
            t = i * pi / 20
            return x + r * cos(t), h, z + r * sin(t)

        tri((x, WALK, z), pos(j + 1, WALK), pos(j, WALK), PAVER)
        q(pos(j, ROAD), pos(j, WALK), pos(j + 1, WALK), pos(j + 1, ROAD), CURB)
        tri((-31.6, ROAD, 42), pos(j, ROAD), pos(j + 1, ROAD), LANE)
    corner()


def median():
    m.group("Stone - Median")
    for a, c in [(-54, -19.84), (-16.56, 58)]:
        for side in (-1, 1):
            z = 51 + side * 1.31
            q(
                (a, ROAD, z),
                (a, 0.212, z - 0.19 * side),
                (c, 0.212, z - 0.19 * side),
                (c, ROAD, z),
                "#c7bda8",
            )
            strip(
                a,
                c,
                min(z - 0.19 * side, z - 0.31 * side),
                max(z - 0.19 * side, z - 0.31 * side),
                0.212,
                CURB,
            )
        for x in (a, c):
            q((x, ROAD, 49.69), (x, ROAD, 52.31), (x, 0.212, 52.12), (x, 0.212, 49.88), CURB)
        strip(a, c, 50, 52, 0.212, "#77985b")
        with part("Foliage - Median hedges"):
            original = None
            for j in range(int((c - a) / 0.83)):
                x = a + 0.43 + j * 0.83
                if x > 51 and original is None:
                    original = random.getstate()
                h = R(0.15, 0.24) if abs(x) < 6 else R(0.27, 0.4)
                for s in [-1, 1]:
                    blob(
                        x,
                        0.2 + h * 0.44,
                        51 + s * 0.54,
                        0.62,
                        h * 0.8,
                        0.48,
                        C(["#57813e", "#6b9143", "#789b50", "#628841"]),
                        5,
                        0.141,
                        0.69,
                    )
            if original is not None:
                # Keep the campus planting seed independent of the extra eastern median.
                random.setstate(original)
    for x in [-19.38, -18.8, -17.6, -17.02]:
        for z in [49.9, 52.1]:
            post(x, z, 0.055, 0.494, "#5d665f", 0.006, 7)
            post(x, z, 0.058, 0.397, "#f2e6c4", 0.328, 7)


def civil():
    m.group("Stone - Street island")
    slab(2, -12.5, 113, 164, 3.45, 0, 0.39, "#517a80")
    slab(2, -12.5, 114, 165, 3.86, 0.39, 1.365, "#b8c6b9", "#95adae")
    slab(2, -12.5, 114, 165, 3.86, 1.365, Y - 0.04, "#a0ba76", "#e9d9b7")
    with m.at(y=Y):
        m.group("Stone - Asphalt")
        # Shared elevations at the T, west lane and cross street behind the school.
        strip(-31.6, -25.56, -80, 42, ROAD, LANE)
        apron(-54, 58, 42, 60, ROAD, ROAD, LANE)
        strip(-54, -31.6, -55, -49, ROAD, LANE)
        strip(-54, 58, -86, -80, ROAD, LANE)
        for z, a, c in [
            (-86, -54, 58),
            (42, -54, -31.6),
            (42, -22.36, 58),
            (60, -54, 58),
        ]:
            wall((a + c) / 2, -0.017, z, c - a, 0.046, LANE)
        pavement()
        sidewalks()
        crossing()
        median()


def greenery(tree):
    # No planting in the sight line between the curb crossing and opposite path.
    for x in [-31.6, -27.58, -23.72, -14.52, -10.29, -6.94, 7.37, 11.65, 15.9, 20.2, 24.61, 27.65]:
        with m.at(y=0.167):
            tree(x, 51, R(2.22, 3.48))
    for a, c in [(-16.04, -5.82), (6.19, 26.93)]:
        m.group("Stone - Tree pits")
        slab((a + c) / 2, 41.14, c - a, 1.16, 0.42, WALK - 0.02, 0.186, CURB)
        slab((a + c) / 2, 41.14, c - a - 0.19, 0.965, 0.34, 0.185, 0.195, "#82a65c")
        with part("Foliage - Roadside"):
            for j in range(int((c - a) / 0.72)):
                blob(a + 0.45 + j * 0.72, 0.325, 41.15, 0.445, 0.246, 0.426, "#679549", 5, 0.12)
        for j in range(round((c - a) / 3.65)):
            tree(a + 1.73 + j * 3.68, 41.12, R(3.6, 4.72))
    for x in [-21.14, -15.3, -11.48, -8.44, 8.94, 12.26, 15.3, 19.15, 23.63]:
        m.group("Stone - Tree pits")
        slab(x, 36.9, 1.51, 1.19, 0.23, 0.087, 0.17, CURB)
        mat(x, 0.177, 36.9, 1.3, 0.996, "#83985b")
        tree(x, 36.92, R(4.77, 6.21))
    for z in (33.76, 30.98, 28.17, 25.19, 22.06, 18.92):
        tree(-21.72, z, R(6.55, 8.06), True)
    for i in range(17):
        z = -71.2 + i * 6.38
        if abs(z + 12.05) > 3.4 and abs(z + 52) > 4.1:
            tree(-32.27, z, R(4.91, 6.5))
    for i in range(14):
        z = -73.2 + i * 7.76
        if abs(z + 12.05) > 3.51:
            m.group("Stone - Tree pits")
            slab(-25.12, z, 0.659, 1.41, 0.19, 0.059, 0.14, CURB)
            mat(-25.12, 0.146, z, 0.57, 1.27, "#8f9962")
            tree(-25.12, z, R(3.82, 5.54), i % 3 == 1)

    # South pavement in the foreground of the elevated reference. A clear
    # centreline preserves the real sightline across the centre reservation.
    for a, c in [(-31.91, -20.04), (-16.34, -5.84), (6.14, 27.3)]:
        m.group("Stone - Tree pits")
        slab((a + c) / 2, 61.95, c - a, 0.944, 0.36, 0.072, 0.171, CURB)
        mat((a + c) / 2, 0.177, 61.95, c - a - 0.51, 0.784, "#81a359")
        with part("Foliage - Roadside"):
            for j in range(int((c - a) / 0.81)):
                blob(a + 0.49 + j * 0.81, 0.364, 61.96, 0.56, 0.364, 0.454, "#5e8d45", 6, 0.116)
        for j in range(round((c - a) / 4.6)):
            tree(a + 2.27 + j * 4.61, 61.9, R(3.65, 4.37))
    for z in [4, 12.97, 17.11, 21.27, 26.42, 31.09]:
        tree(-22.71, z, R(4.89, 6.25))
