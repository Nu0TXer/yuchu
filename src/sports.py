"""Stylized athletics ground. The origin is on the base of the model, Y up."""

from math import acos, cos, sin, pi


def build(m, study=False):
    """Draw the school track, its grass pitch, and the boundary lines."""
    chalk = "#FFF3D9"
    white = "#FFF9E8"
    stone = "#E2DBBE"
    steel = "#55797D"
    bright = "#9DBFC0"
    post = "#FBF2D8"
    # Four half-straights and the two semicircles make one 100-unit lap.
    radius = 7.45 if study else 7.985
    lane = 0.49 if study else 0.445
    z0, straight = 0, (100 - 2 * pi * radius) / 4
    outer = radius + lane * 6

    def turf(x, z, w, d, y, color):
        a, b, c, e = x - w * 0.5, x + w * 0.5, z0 + z - d * 0.5, z0 + z + d * 0.5
        m.quad((a, y, c), (a, y, e), (b, y, e), (b, y, c), color)

    divisions = 18 if study else 28

    def loop(r, y):
        pts = []
        for k in (1, -1):
            for i in range(divisions + 1):
                angle = (0.5 - i / divisions) * pi
                pts.append((k * (straight + r * cos(angle)), y, z0 + k * r * sin(angle)))
        return pts

    def connect(a, b, color):
        for i in range(len(a)):
            m.quad(a[i - 1], a[i], b[i], b[i - 1], color)

    connect(loop(outer + 0.35, 0.01), loop(outer + 0.35, 0.146), "#AEA887")
    connect(loop(outer + 0.35, 0.146), loop(outer + 0.21, 0.178), stone)
    connect(loop(outer + 0.21, 0.178), loop(outer + 0.03, 0.178), "#4F9690")
    connect(
        loop(outer + 0.03, 0.178), loop(radius - 0.03, 0.178), "#dc744d" if study else "#c75b46"
    )
    connect(loop(radius - 0.03, 0.178), loop(radius - 0.17, 0.178), "#4D9D75")
    # Continuous striping around both semicircles and both straights.
    for n in range(7):
        r = radius + n * lane
        half = 0.031 if n in (0, 6) else 0.019
        connect(loop(r + half, 0.195), loop(r - half, 0.195), chalk)
    for side in (1, -1):
        x = 9.2 * side
        turf(x, side * (radius + 3 * lane), 0.084, 6 * lane, 0.204, white)
        for i in range(6):
            z = side * (radius + (i + 0.5) * lane)
            turf(x - side * (0.23 + i * 0.59), z, 0.075, 0.39, 0.211, white)
            turf(-side * (6.8 - i * 0.76), z, 0.09, 0.33, 0.209, "#F6BB58")

    grass = loop(radius - 0.17, 0.178)
    for i, p in enumerate(grass):
        m.tri((0, 0.178, z0), grass[i - 1], p, "#65AD6B")

    # Pitch layout in the same plane as the ground, offset a little for the paint.
    X, Z = 14.44, 6.92
    for i in range(14):
        turf(
            X * ((2 * i + 1) / 14 - 1),
            0,
            2 * X / 14,
            2 * Z,
            0.201,
            (("#80BC68", "#73B364") if study else ("#659f59", "#569352"))[i % 2],
        )

    def line(x, z, w, d):
        turf(x, z, w, d, 0.225, white)

    def arc(x, z, r, start, end, n, width=0.065):
        def pt(i, radius):
            a = start + (end - start) * i / n
            return x + radius * cos(a), 0.231, z0 + z + radius * sin(a)

        for i in range(n):
            m.quad(pt(i, r), pt(i + 1, r), pt(i + 1, r - width), pt(i, r - width), white)

    line(0, 0, 0.07, 2 * Z)
    arc(0, 0, 2.11, 0, 2 * pi, 32)
    turf(0, 0, 0.18, 0.18, 0.239, white)
    for s in (-1, 1):
        line(0, s * Z, 2 * X, 0.075)
        line(s * X, 0, 0.075, 2 * Z - 0.075)
        for depth, half in ((3.80, 4.45), (1.28, 2.04)):
            line(s * (X - depth), 0, 0.072, half * 2)
            for k in (-1, 1):
                line(s * (X - 0.5 * depth), k * half, depth - 0.074, 0.072)
        a = acos((3.8 - 2.51) / 2.11)
        mid = 0 if s < 0 else pi
        arc(s * (X - 2.51), 0, 2.11, mid - a, mid + a, 12)
        turf(s * (X - 2.51), 0, 0.16, 0.16, 0.237, white)
        for k in (-1, 1):
            mid = pi * (0.5 if s == 1 else 0) if k == -1 else pi * (1.0 if s == 1 else 1.5)
            arc(s * X, k * Z, 0.38, mid, mid + 0.5 * pi, 6)
        # Small white goal with a slanted back and cream woven net lines.
        for k in (-1, 1):
            z = z0 + k * 0.91
            m.box(s * X, 0.608, z, 0.07, 0.849, 0.07, white)
            m.beam((s * X, 1.014, z), (s * (X + 0.60), 0.25, z), 0.024, white, n=4)
            m.box(s * (X + 0.3), 0.255, z, 0.60, 0.038, 0.038, white)
        m.box(s * X, 1.027, z0, 0.07, 0.067, 1.88, white)
        m.box(s * (X + 0.61), 0.244, z0, 0.055, 0.052, 1.86, white)
        for j in range(1, 9):
            z = z0 - 0.91 + j * 1.82 / 9
            m.beam((s * X, 1.014, z), (s * (X + 0.60), 0.25, z), 0.009, stone, n=3)
        for j in (1, 2, 3):
            m.box(s * (X + 0.15 * j), 1.014 - 0.191 * j, z0, 0.016, 0.017, 1.8, stone)


def court(m):
    ivory = "#FFF8DF"
    line_width = 0.088

    def patch(x, z, w, d, h=0.26, color=ivory):
        l, r, a, b = x - w / 2, x + w / 2, z - d / 2, z + d / 2
        m.quad((l, h, a), (l, h, b), (r, h, b), (r, h, a), color)

    def arc(x, radius, start, end, segments, color=ivory, y=0.268, width=line_width):
        def point(i, r):
            angle = start + (end - start) * i / segments
            return (x + r * cos(angle), y, r * sin(angle))

        for i in range(segments):
            m.quad(
                point(i, radius),
                point(i, radius - width),
                point(i + 1, radius - width),
                point(i + 1, radius),
                color,
            )

    patch(0, 0, 20.2, 13.31, 0.191, "#82968c")
    patch(0, 0, 17.86, 12.28, 0.210, "#96aca2")
    patch(0, 0, line_width, 12.24)
    arc(0, 1.20, 0, 2 * pi, 20)
    for s in (-1, 1):
        patch(0, s * 6.12, 17.9, line_width)
        # Work in a local frame extending toward the right-hand basket.
        with m.at(0, 0, 0, 0 if s > 0 else pi):
            patch(8.93, 0, line_width, 12.16)
            patch(7.09, 0, 3.68, 3.45, 0.235, "#c08c76")
            patch(5.25, 0, line_width, 3.52)
            for k in (-1, 1):
                patch(7.09, k * 1.715, 3.60, line_width)
                patch(8.39, k * 4.35, 1.00, line_width)
            arc(5.25, 1.18, 0, 2 * pi, 16)
            arc(7.88, 4.39, pi / 2, 3 * pi / 2, 20)
            # White cantilever, translucent-looking board and burnt-orange hoop.
            m.box(9.71, 0.326, 0, 0.62, 0.30, 0.77, "#305857")
            m.box(9.77, 1.30, 0, 0.139, 1.89, 0.145, "#488fbb")
            m.beam((9.77, 1.63, 0), (8.42, 2.54, 0), 0.069, "#428bb5", 4)
            m.box(9.00, 2.49, 0, 1.63, 0.115, 0.125, "#59acd2")
            m.box(8.21, 2.62, 0, 0.097, 0.83, 1.29, "#FEF8E6")
            m.box(8.143, 2.56, 0, 0.047, 0.40, 0.54, "#CE6E47")
            m.box(8.114, 2.56, 0, 0.021, 0.294, 0.445, ivory)
            arc(7.91, 0.256, 0, 2 * pi, 10, "#CE5337", 2.392, 0.065)
