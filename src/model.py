"""聿初 | 天山北路 18 号。Y 向上，相对单位，+Z 指向旧正门。"""

from geometry import *
import sports
import sitework
import district
import geometry

SOUTH = (-pi / 2, pi / 2)
NORTH = (pi / 2, 1.5 * pi)
BLUE = "#509ec6"
TEAL = "#357d7c"
PAPER = "#f5f6f0"
Z_GATE = 36
LETTERS = "教育要面向现代化面向世界面向未来"


def mass():
    CZ = 6.45
    X_TOWER = 14.3
    Z_TOWER = 27.1
    # A small diagnostic model. It uses the same axes, setbacks and floor levels.
    slab(0, -6, 74, 106, 3.8, 0, Y, "#b5cc93", "#819b9f")
    with m.at(y=Y):
        mat(2.25, -0 + 0.05, -9, 63.5, 94, "#d9d9cf")
        mat(-33, 0.06, -6, 4.5, 99, "#86969c")
        mat(0, 0.07, 43, 70, 5.5, "#86969c")
        for s in (-1, 1):
            b(s * 22.2, F / 2, 19.55, 8.35, F, 26.2, I)
            b(s * X_TOWER, 8, Z_TOWER, 3.2, 16, 4.6, BLUE)
            b(s * 16.8, F / 2, Z_TOWER, 2.2, F, 4.2, W)
            post(s * X_TOWER, Z_TOWER + 2.14, 1.37, F, "#3a606c", n=18)
            b(s * 14.7, 7.5, CZ, 3.35, 15, 4, BLUE)
            b(s * 17.2, 7, CZ, 2.1, 14, 4, I)
            for x in [4.1, 5.8, 7.5, 9.2]:
                b(x * s, 2.825, Z_GATE, 0.42, 5.65, 1.1, W)
        b(0, 3.55, Z_GATE, 18.6, 1.3, 0.93, "#8dbdd0")
        b(0, 5.22, Z_GATE, 6.46, 0.59, 0.14, RED)
        for arc, h in [(NORTH, F), (SOUTH, 5 * H)]:
            ring(23.65, 12.6, 2, h, 6.2, W, arc, n=36)
        for x in [-18, -10.6, 10.6, 18]:
            b(x, 7, -3 if abs(x) > 12 else -5, 6, 14, 4, I)
        b(0, 2.15, -6.65, 7.8, 4.3, 4.3, V)
        for x, w, k in [(-14.4, 26.7, 3), (14.47, 28.75, 5)]:
            b(x, H * k / 2, -50.6, w, H * k, 7.5, I)
        for x in (-16.4, 0, 16.4):
            mat(x, 0.15, -15.7, 15.4, 8.4, "#409893")
        with m.at(-4, 0.09, -33):
            sports.build(m, study=True)
        mat(23, 0.14, -32, 9, 14, TEAL)
        b(0, 1.58, 17.3, 6, 3.16, 0.2, W)
        orb(0, 2, 19.7, 1, S, 12, 8)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("font", nargs="?", help="Chinese TTF, OTF or TTC")
    ap.add_argument("--index", type=int, help="TTC subfont index, auto if omitted")
    ap.add_argument("--mass", action="store_true", help="Render only the planning volumes")
    ap.add_argument(
        "--globe-z", type=float, default=20.1, help="Adjustable depth, toward the road is positive"
    )
    ap.add_argument("-o", "--output", type=Path)
    args = ap.parse_args()
    target = args.output or root / ("inspection/mass.glb" if args.mass else "yuhuai.glb")
    target.parent.mkdir(exist_ok=True, parents=True)
    if not args.mass and not 19.45 <= args.globe_z <= 21.25:
        ap.error("Keep --globe-z in [19.45,21.25] to avoid the hall wall or forecourt planters.")
    if args.mass:
        mass()
    else:
        setup_letters(args.font, args.index)
        campus(args.globe_z)
        geometry.ft.close()
    m.dump(target)


# Survey revision. Mass study above retains the original draft site depth.
CZ = 9.65
INNER = (13.35, 5.26)
X_TOWER = 10.76
Z_TOWER = 26.08


def gate():
    m.group("Gate - Six piers and outer returns")
    with m.at(0, 0, Z_GATE):
        # Inner edges carry the name on an open truss, the outer pair turn into the wall.
        b(0, 3.01, 0, 17.76, 1.17, 1.06, PAPER)
        for k in range(4):
            b(0, 2.565 + k * 0.242, 0.568, 17.57, 0.122, 0.11, "#85bad2")
            b(0, 2.512 + k * 0.242, 0.508, 17.58, 0.04, 0.16, "#5687a2")
        for k in range(7):
            b(0, 3.596 + k * 0.181, -0.12, 17.51, 0.042, 0.07, "#afbab9")
        for s in (-1, 1):
            for j, x in enumerate((3.806, 5.468, 7.13, 8.792)):
                b(s * x, 2.608, 0, 0.397, 5.124, 1.34, W)
                b(s * x, 0.176, 0, 0.427, 0.23, 1.37, "#d0c6b6")
                if j == 3:
                    b(s * x, 1.05, 0.08, 0.67, 2, 0.89, V)
            # White side lodges, horizontal stripes and small vents.
            for x in (6.32, 7.975):
                b(s * x, 1.23, -0.07, 1.39, 2.32, 1.11, "#f4eedf")
                for k in range(3):
                    b(s * x, 1.77 + k * 0.126, 0.51, 1.38, 0.054, 0.08, "#88b7d2")
                for dx in (-0.38, 0, 0.38):
                    wall(s * (x + dx), 1.053, 0.494, 0.17, 0.137, N)
            # White steel leaves with bracing, circular ornaments and spear tips.
            start = 1.409
            for k in range(30):
                x = s * (start + k * 0.134)
                b(x, 0.65, 0.195, 0.028, 1.13, 0.046, W)
                ln((x, 1.18, 0.195), (x, 1.33, 0.195), 0.037, "#e1c183", 4, 0.005)
                if k % 2 == 0:
                    for i in range(8):

                        def vv(t, r):
                            return (x + r * cos(t * D / 8), 0.339 + r * sin(t * D / 8), 0.242)

                        q(vv(i, 0.116), vv(i + 1, 0.116), vv(i + 1, 0.093), vv(i, 0.093), I)
            for y in (0.123, 0.214, 0.476, 1.045, 1.14):
                b(3.353 * s, y, 0.187, 3.94, 0.037, 0.067, W)
            for x in (start, 3.364, 5.295):
                b(s * x, 0.668, 0.201, 0.061, 1.16, 0.093, I)
        for x in (-3.04, -2, -1, 0, 1, 2, 3):
            b(x, 4.34, 0.07, 0.039, 1.64, 0.064, "#69706a")
        for y in (3.79, 4.245, 4.596, 4.949):
            b(0, y, 0.081, 6.72, 0.039, 0.069, "#808987")
        m.group("Gate - Yuhuai lettering and seal")
        letters(
            "聿怀初级中学", 0, 4.933, 0.38, 0.883, "#ce2027", step=1.181, width=1.045, relief=0.022
        )
        letters(
            "YUHUAI JUNIOR MIDDLE SCHOOL", 0, 4.055, 0.327, 0.31, "#195948", step=0.74, width=0.686
        )
        crest(0, 3.034, 0.637, 0.385)


def stairs(s, front):
    # Glazed half-round D/C landing, open dogleg flights, recessed B/A landings.
    label = ("D" if s < 0 else "C") if front else ("B" if s < 0 else "A")
    m.group("Stair - " + label)
    X, Z, top = (X_TOWER, Z_TOWER, 17.06) if front else (11.24, CZ, 16.72)
    with m.at(X * s, 0, Z):
        b(-s * 1.391, top / 2, 0, 0.34, top, 4.4, BLUE)
        b(0, top / 2, -2.158, 3.02, top, 0.166, "#4597be")
        b(0, (F + top) / 2, 0, 3.12, top - F, 4.41, BLUE)
        b(0, top + 0.04, 0, 3.16, 0.08, 4.47, "#82c5dc")
        b(0, top + 0.087, 0, 2.89, 0.024, 4.13, "#bdcbcb")
        for k in range(7):
            y = k * H
            b(0.04 * s, y + 0.131, -1.732, 2.82, 0.156, 0.968, "#bbc6c4")
            b(0.03 * s, y + H / 2 + 0.125, 1.55, 2.9, 0.14, 1.23, "#bdc8c7")
            for r in (-1, 1):
                for j in range(7):
                    zz = r * (-1.105 + 0.32 * j)
                    b(
                        s * r * 0.625,
                        y + 0.202 + (j + 1) * H / 14 + (H / 2 if r < 0 else 0),
                        zz,
                        1.16,
                        0.178,
                        0.332,
                        "#c0cfce",
                    )
                ln(
                    (s * r * 0.088, y + 0.695 + (H / 2 if r < 0 else 0), -1.27 * r),
                    (s * r * 0.088, y + 1.722 + (H / 2 if r < 0 else 0), 1.02 * r),
                    0.036,
                    TEAL,
                    5,
                )
            # bridge to inside balcony of each wing
            span = 14.19 - X - 1.24
            mid = s * (1.24 + span / 2)
            b(mid, y + 0.113, 0, span, 0.19, 4.19, I)
            if k:
                for side in (-1, 1):
                    b(mid, y + 0.393, side * 2.058, span, 0.476, 0.17, PAPER)
                    b(mid, y + 0.704, side * 2.058, span, 0.065, 0.14, TEAL)
            b(1.42 * s, y + 1, 0, 0.2, 2.16, 0.24, I)
        b(s * ((14.19 - X + 1.22) / 2), F + 0.085, 0, 14.19 - X - 1.22, 0.18, 4.32, I)
        if front:
            with m.at(-s * 1.579, 0, 0, -s * pi / 2):
                wall(0, 7.253, 0.015, 3.377, 0.659, "#e0d0a6")
                inscription = (
                    ["办学理念", "崇尚理性", "追求和谐", "崇尚科学", "追求创新"]
                    if s > 0
                    else ["办学方略", "依法治校", "民主办校", "服务立校", "质量兴校"]
                )
                for j, text in enumerate(inscription):
                    letters(
                        text,
                        0,
                        7.262 - j * 0.941,
                        0.041,
                        0.546 if j == 0 else 0.669,
                        N if j == 0 else "#f0ce82",
                        step=1.31,
                    )
            arc = (-1.54, 1.54)
            cZ = 2.061
            for k in range(7):
                y = k * H
                with part("Window - Tower " + label):
                    for j in range(14):
                        a0 = arc[0] + j * 0.22

                        def point(a, h):
                            return 1.305 * sin(a), y + h, cZ + 1.305 * cos(a)

                        q(
                            point(a0, 0.107),
                            point(a0 + 0.22, 0.107),
                            point(a0 + 0.22, H + 0.03),
                            point(a0, H + 0.03),
                            C(["#355562", "#42646c", "#365a68", "#426771"]),
                        )
                for j in (1.077, 1.643):
                    ring(1.327, 1.327, y + j, y + j + 0.034, 0, "#c0d6d2", arc, cZ, 14)
            for k in range(8):
                y = k * H
                ring(1.451, 1.451, y + 0.012, y + 0.154, 1.45, I, arc, cZ, 20)
                ring(1.423, 1.423, y + 0.154, y + 0.211, 0.105, "#d2dedb", arc, cZ, 20)
                ring(1.457, 1.457, y + 0.033, y + 0.064, 0, "#8ca7ae", arc, cZ, 20)
            for j in range(15):
                a = arc[0] + j * 0.22
                b(1.312 * sin(a), F / 2, cZ + 1.312 * cos(a), 0.037, F, 0.049, "#d7e7e5")
            for j in range(7):
                b(-s * 1.586, j * H + 1.057, -1.51, 0.031, 1.11, 0.166, N)
        else:
            b(0.01, top / 2, 2.14, 3.11, top, 0.25, BLUE)
            for k in range(1, 7):
                pane(0, k * H + 1.18, -2.247, 1.55, 1.13, role="Stair " + label)
            # Curved white open ends project toward the atrium.
            for k in range(1, 8):
                arc = (-pi * 0.49, pi * 0.49)
                ring(1.86, 1.85, k * H + 0.05, k * H + 0.598, 0.128, W, arc, 1.89, 14, -s * 2.031)
                ring(1.88, 1.87, k * H + 0.031, k * H + 0.165, 1.866, W, arc, 1.89, 14, -s * 2.031)
            for x in (1.26, 2.98):
                b(-s * x, F / 2, 1.91, 0.18, F, 0.19, V)
            b(-s * 1.942, F / 2, 0.172, 3.79, F, 1.16, "#45616b")
            b(-s * 1.942, F + 0.194, 0.172, 3.83, 0.396, 1.16, BLUE)


def west_front():
    # In the July 2024 high-angle view the two top rows sit in tall shared
    # recesses. Below them, horizontal sun ledges run across the facade.
    for x in [-9.94, 9.94]:
        b(x, F / 2, 3.61, 1.14, F, 0.24, PAPER)
    for j in range(11):
        x = (j - 5) * 1.679
        for k in range(7):
            y = k * H
            if k >= 5:
                pane(x, y + 1.007, 3.519, 1.284, 1.81, role="Wing exterior")
                b(x, y + 0.066, 3.581, 1.37, 0.233, 0.177, "#7a8c8d")
            else:
                pane(x, y + 1.15, 3.52, 1.492, 1.097, role="Wing exterior")
                if (j + 2 * k) % 4 == 1:
                    b(x + 0.33, y + 0.333, 3.591, 0.685, 0.401, 0.338, S)
                    wall(x + 0.33, y + 0.331, 3.775, 0.489, 0.238, "#7e898b")
    for j in range(12):
        x = (j - 5.5) * 1.679
        b(x, 12.294, 3.755, 0.327, 4.563, 0.574, W)
        b(x, 5.11, 3.664, 0.138, 10.22, 0.354, W)
    for y in [9.988, 14.364]:
        b(0, y, 3.762, 18.953, 0.544, 0.588, W)
    for k in range(5):
        for y in [1.08, 1.416, 1.76]:
            b(0, k * H + y, 3.723, 18.55, 0.062, 0.384, "#c6d4d6")
        b(0, k * H + 0.522, 3.682, 18.55, 0.177, 0.397, "#e4eae9")
    for dx in [-1, 1]:
        b(dx * 9.547, F / 2, 3.774, 0.342, F, 0.587, W)
        for k in range(7):
            with part("Window - Wing exterior"):
                wall(dx * 9.931, k * H + 1.193, 3.752, 0.349, 1.28, "#465f67")


def west_end():
    b(0, F / 2, 0.093, 7.16, F, 0.261, I)
    # Broad recess looking into the end gallery and a much narrower outboard slit.
    for a, c in [(-3.55, -2.751), (-2.212, 0.621), (2.754, 3.55)]:
        b((a + c) / 2, F / 2, 0.693, c - a, F, 1.142, W)
    for a, c in [(-2.751, -2.212), (0.621, 2.754)]:
        for k in range(7):
            y = k * H
            with part("Window - Wing ends"):
                wall((a + c) / 2, y + 1.131, 0.241, c - a, 1.643, "#475966")
            b((a + c) / 2, y + 0.24, 0.723, c - a, 0.447, 1.037, "#dce5e9")
            b((a + c) / 2, y + 0.498, 0.78, c - a, 0.083, 1.14, W)
            b((a + c) / 2, y + 0.672, 1.165, c - a, 0.041, 0.051, N)
            if c > 0:
                b(c - 0.38, y + 1.161, 0.337, 0.186, 1.46, 0.171, "#95a6a8")
    b(0, F + 0.092, 0.688, 7.154, 0.56, 1.17, W)


def wing(s):
    # External classrooms, deep gallery on the forecourt, vertical end fins.
    m.group(("West" if s < 0 else "East") + " - Teaching wing")
    with m.at(s * 17.08, 0, 20.24):
        b(s * 0.672, F / 2, 0, 5.65, F, 21.19, PAPER)
        b(0, 0.149, 0, 7.26, 0.185, 21.3, S)
        for face in (-1, 1):
            with m.at(0, 0, 0, s * face * pi / 2):
                outside = face == 1
                if outside and s < 0:
                    west_front()
                    continue
                for j in range(-3, 4):
                    b(3.464 * j, F / 2, 3.557 if outside else 3.526, 0.187, F, 0.227, W)
                for k in range(7):
                    y = k * H
                    b(0, y + 1.875, 3.514, 21.1, 0.141, 0.578, W)
                    if not outside:
                        b(0, y + 0.096, 2.834, 21.15, 0.173, 1.711, V)
                        if k:
                            b(0, y + 0.371, 3.585, 21.12, 0.465, 0.126, W)
                            b(0, y + 0.733, 3.588, 21.21, 0.059, 0.09, "#708786")
                            for i in range(31):
                                wall(20.96 * (i / 30 - 0.5), y + 0.667, 3.586, 0.027, 0.143, N)
                    for j in range(-3, 3):
                        xx = (j + 0.5) * 3.464
                        if outside:
                            pane(xx, y + 1.202, 3.517, 2.89, 1.055, role="Wing exterior")
                            b(xx, y + 0.638, 3.655, 2.96, 0.101, 0.364, "#d7e0de")
                            if (j + k + s) % 3 == 0:
                                b(xx + 0.837, y + 0.361, 3.696, 0.609, 0.388, 0.326, S)
                                wall(xx + 0.837, y + 0.361, 3.867, 0.448, 0.241, "#819093")
                        else:
                            pane(xx + 0.365, y + 1.236, 2.168, 2.166, 0.925, role="Wing gallery")
                            wall(xx - 1.119, y + 0.862, 2.175, 0.711, 1.407, N)
                            wall(xx - 1.119, y + 1.245, 2.186, 0.526, 0.469, J)
        with m.at(0, 0, 10.495):
            if s < 0:
                west_end()
            else:
                b(0, F / 2, 0.031, 7.12, F, 0.181, V)
                b(-s * 0.13, F * 0.506, 0.267, 3.478, F * 0.924, 0.277, "#e3e6e4")
                for dx in (-2.92, 2.92):
                    b(dx, (F + 0.382) / 2, 0.49, 1.148, F + 0.382, 1.043, W)
                    b(dx + s * 0.273, F / 2, 1.035, 0.167, F, 0.126, "#d9e4df")
                # Unbroken white end wall, recessed vertical slots with narrow ledges.
                for side in (-1, 1):
                    b(side * 2.03, F / 2, 0.194, 0.692, F - 0.46, 0.097, "#566f7d")
                    b(side * 1.551, F / 2, 0.487, 0.281, F - 0.311, 0.573, PAPER)
                    for k in range(7):
                        y = k * H
                        b(side * 2.06, y + 0.309, 0.487, 0.69, 0.54, 0.717, W)
                        b(side * 2.06, y + 1.843, 0.555, 0.718, 0.068, 0.72, I)
                        with part("Window - Wing ends"):
                            wall(side * 2.028, y + 1.154, 0.256, 0.542, 1.12, "#395264")
                b(-s * 0.036, F * 0.5, 0.818, 2.878, F - 0.4, 0.723, W)
                b(0, F + 0.09, 0.65, 6.8, 0.707, 1.121, W)
        b(0, F + 0.084, 0, 7.524, 0.201, 21.55, I)
        b(0, F + 0.212, 0, 7.16, 0.068, 21.06, "#c49477")
        for j in range(-5, 6):
            mat(0, F + 0.255, 1.806 * j, 6.96, 0.045, "#af846d")
        for t in (-1, 1):
            b(t * 3.615, F + 0.323, 0, 0.137, 0.471, 21.65, W)
            b(t * 3.615, F + 0.595, 0, 0.195, 0.078, 21.7, "#b4c4bd")
            b(0, F + 0.313, t * 10.681, 7.14, 0.42, 0.116, W)
        for j in (-1, 1):
            b(2.75 * s, F + 0.361, j * 6.24, 1.11, 0.46, 2.17, "#cecec2")
            for zz in (-0.52, 0.52):
                post(2.75 * s, j * 6.24 + zz, 0.37, F + 0.628, N, F + 0.596)


def curved_strip(inner, outer, y, yy, arc, col, n=36, cap=True):
    # The radial offsets can differ independently on each axis.
    def edge(r, t, h):
        return r[0] * sin(t), h, CZ + r[1] * cos(t)

    for j in range(n):
        u = arc[0] + j * (arc[1] - arc[0]) / n
        v = arc[0] + (j + 1) * (arc[1] - arc[0]) / n
        A, E, D0, C0 = [edge(r, t, y) for r, t in ((inner, u), (inner, v), (outer, v), (outer, u))]
        aa, ee, dd, cc = [(x, yy, z) for x, _, z in (A, E, D0, C0)]
        q(C0, D0, dd, cc, col)
        q(E, A, aa, ee, col)
        if cap:
            q(aa, cc, dd, ee, col)
            q(E, D0, C0, A, col)
            if j == 0:
                q(A, C0, cc, aa, col)
            if j == n - 1:
                q(D0, E, ee, dd, col)


def ribbon(rx, rz, y, yy, gap, col, arc, n=36):
    ring(rx, rz, y, yy, gap, col, arc, CZ, n=n)


def atrium(back):
    side = "Back" if back else "Front"
    arc = NORTH if back else SOUTH
    outer = (20.66, 11.28) if back else (15.03, 9.64)
    levels = [0, H, 2 * H, 3 * H, 4 * H, 5 * H, 6 * H, F] if back else [0, 3.58, 5.57, 7.46, 9.39]
    m.group("Atrium - " + side + " galleries")
    for i, y in enumerate(levels):
        last = i == len(levels) - 1
        curved_strip(INNER, outer, y + 0.021, y + 0.19, arc, W, 40)
        if i:
            ribbon(13.54, 5.45, y + 0.167, y + 0.557, 0.165, PAPER, arc, 40)
            ribbon(13.547, 5.457, y + 0.555, y + 0.596, 0.172, "#85b9c9", arc, 40)
            ribbon(13.52, 5.43, y + 0.683, y + 0.729, 0.129, "#739294", arc, 40)
            for j in range(33):
                t = arc[0] + pi * j / 32
                b(13.45 * sin(t), y + 0.637, CZ + 5.356 * cos(t), 0.047, 0.153, 0.05, N)
        if last:
            curved_strip(
                (13.63, 5.58),
                (outer[0] - 0.18, outer[1] - 0.18),
                y + 0.193,
                y + 0.223,
                arc,
                "#bebbb0" if back else "#688fb2",
            )
            continue
        high = levels[i + 1]
        # Keep a through passage at grade. Recessed walls back the open balconies.
        if i:
            if back:
                # Actual recessed openings on either side of the central emblem.
                for seg in ((pi / 2, pi - 0.267), (pi + 0.267, pi * 1.5)):
                    curved_strip(
                        (14.79, 6.72), (20.34, 10.923), y + 0.173, high + 0.025, seg, V, n=22
                    )
            else:
                curved_strip((14.69, 6.65), (15.014, 9.53), y + 0.182, high + 0.025, arc, V, 40)
            for j in range(-7, 8):
                if back and abs(j) < 2:
                    continue
                t = (pi if back else 0) + j * pi / 17.1
                ax, az = (14.79, 6.72) if back else (14.69, 6.65)
                w = hypot(ax * cos(t), az * sin(t)) * 0.152
                with m.at(
                    (ax - 0.124) * sin(t),
                    y,
                    CZ + (az - 0.124) * cos(t),
                    pi + atan2(az * sin(t), ax * cos(t)),
                ):
                    pane(w * 0.089, 1.219, 0, w * 0.718, 0.858, role="Inner gallery")
                    wall(-w * 0.411, 0.835, 0.022, w * 0.224, 1.317, "#385d66")
                    wall(-w * 0.411, 1.239, 0.031, w * 0.174, 0.418, "#a1bbc0")
        for j in range(-8, 9):
            if i == 0 and not back and abs(j) < 2:
                continue
            t = (pi if back else 0) + j * pi / 18
            with m.at(
                13.529 * sin(t), y, CZ + 5.416 * cos(t), atan2(5.416 * sin(t), 13.529 * cos(t))
            ):
                b(0, (high - y) * 0.5, 0, 0.186, high - y, 0.212, W)
                b(0, high - y - 0.069, 0, 0.298, 0.174, 0.481, I)
        if back and i:
            # Water dispenser position shown on the 2019 map, repeated at each landing.
            b(-2.12, y + 0.523, 3.709, 1.43, 0.731, 0.453, "#498b9a")
            b(-2.12, y + 0.964, 3.681, 1.46, 0.142, 0.498, S)
            for dx in (-0.45, 0, 0.45):
                wall(-2.12 + dx, y + 0.776, 3.949, 0.081, 0.171, "#e5eff3")
    if back:
        m.group("Crown - Blue pergola")
        for r in (13.55, 14.21, 14.88):
            ribbon(r, r - 8.116, F + 1.477, F + 1.653, 0.131, BLUE, NORTH, 40)
        for j in range(-16, 17):
            t = pi + j * pi / 33
            if j % 2 == 0:
                b(13.47 * sin(t), F + 0.884, CZ + 5.36 * cos(t), 0.126, 1.412, 0.148, BLUE)
            ln(
                (13.48 * sin(t), F + 1.529, CZ + 5.36 * cos(t)),
                (14.99 * sin(t), F + 1.529, CZ + 6.884 * cos(t)),
                0.068,
                BLUE,
                4,
            )
    else:
        m.group("Front arc - Tiled piers and parapet")
        for j in range(-6, 7):
            if j == 0:
                continue
            t = j * 0.233
            with m.at(
                14.761 * sin(t), 0, CZ + 9.275 * cos(t), atan2(9.28 * sin(t), 14.76 * cos(t))
            ):
                b(0, 1.841, 0, 0.44, 3.59, 0.52, PAPER)
                b(0, 1.522, 0, 0.457, 1.908, 0.542, "#aca784")
        ribbon(15.175, 9.74, 9.572, 9.927, 0.144, "#357e74", SOUTH, 40)
        ribbon(15.207, 9.778, 9.915, 9.973, 0.218, "#275657", SOUTH, 40)
        for j in range(-14, 15):
            t = j * pi / 29
            b(15.11 * sin(t), 9.751, CZ + 9.701 * cos(t), 0.057, 0.387, 0.062, N)
        m.group("Crown - Verified roof inscription")
        for i, ch in enumerate(LETTERS):
            t = (
                (i - 7.5) * 1.046 + (0.36 if i >= 8 else 0) + (0.31 if i >= 12 else 0) - 0.335
            ) / 15.12
            with m.at(
                15.251 * sin(t), 9.775, CZ + 9.914 * cos(t), atan2(9.713 * sin(t), 15.128 * cos(t))
            ):
                b(0, 0.404, 0, 0.049, 1.047, 0.051, "#667479")
                letters(ch, 0, 0.737, 0.054, 0.855, "#cb1725", width=1.01, relief=0.018)


def field_facade():
    # Classroom projections follow chords of the outer arc. The inner gallery
    # remains continuous behind them. The central wall is flanked by open bays.
    m.group("Field side - Stepped bays")
    for sign in (-1, 1):
        for j, (x, z, w, d, angle) in enumerate(
            [
                (7.57, -1.1, 4.81, 6.1, 0.205),
                (11.98, 0.3, 4.06, 4.9, 0.374),
                (16.02, 2.24, 4.29, 5.29, 0.586),
                (18.98, 5.82, 3.15, 5.04, 0.915),
            ]
        ):
            with m.at(sign * x, 0, z, pi - sign * angle):
                h = F + 0.5 - (0.46 if j % 2 else 0)
                b(0, (h + 1.89) * 0.5, 0, w, h - 1.89, d, PAPER)
                b(0, h + 0.053, 0, w + 0.131, 0.106, d + 0.131, I)
                b(0, h + 0.116, 0, w - 0.241, 0.048, d - 0.273, "#be967b")
                for dx in (-1, 1):
                    b(dx * (w * 0.5 - 0.18), h * 0.5, d * 0.5, 0.391, h, 0.48, W)
                    b(dx * (w * 0.5 - 0.073), h + 0.21, 0, 0.12, 0.27, d, I)
                    for k in range(1, 7):
                        y = k * H
                        pane(
                            dx * w * 0.21,
                            y + 1.143,
                            d / 2 + 0.026,
                            w * 0.352,
                            1.371,
                            role="Field side",
                        )
                        b(dx * w * 0.21, y + 1.594, d / 2 + 0.135, w * 0.373, 0.052, 0.263, W)
                for k in range(1, 7):
                    b(0, k * H + 1.833, d / 2 + 0.138, w - 0.41, 0.119, 0.328, W)
                    if j % 2 == 0:
                        with m.at(sign * (w / 2 + 0.014), k * H, 1.413, sign * pi / 2):
                            pane(0.06, 1.144, 0, 1.867, 1.154, role="Field returns")
                            b(0.06, 1.817, 0.098, 1.924, 0.066, 0.288, I)
                b(0, h * 0.52, d / 2 + 0.056, 0.193, h * 0.96, 0.197, W)
                b(0, 1, -0.3, 0.382, 2.03, 0.421, I)
        post(sign * 11.18, -0.53, 1.219, F + 1.02, W, F - 0.04, 24)
        post(sign * 11.18, -0.53, 1.108, F + 1.041, "#b9bfb8", F + 1.025, 24)
        b(sign * 5.176, F / 2, -2.073, 0.28, F, 0.263, I)
        for k in range(1, 8):
            b(sign * 3.77, k * H + 0.111, -1.635, 2.52, 0.21, 1.27, I)
            b(sign * 3.77, k * H + 0.444, -2.215, 2.54, 0.477, 0.14, PAPER)
            b(sign * 3.77, k * H + 0.72, -2.205, 2.54, 0.061, 0.142, N)
    m.group("Field side - Crest wall")
    b(0, 8.307, -2.428, 5.125, 12.405, 0.401, W)
    with m.at(0, 0, -2.658, pi):
        crest(0, 12.373, 0, 0.871)
    for z in (-2.57, -1.83, -1.09):
        b(0, F + 1.53, z, 12.215, 0.168, 0.137, BLUE)
        b(0, F + 0.193, z, 12.215, 0.168, 0.137, BLUE)
    for j in range(-4, 5):
        b(j * 1.481, F + 0.896, -2.556, 0.154, 1.392, 0.158, BLUE)
        b(j * 1.481, F + 1.516, -1.655, 0.118, 0.136, 1.965, BLUE)
    m.group("Field side - Colonnade and platform")
    for j in range(-10, 11):
        b(j * 1.324, 1.925, -4.266, 0.208, 3.785, 0.31, BLUE)
    for k in (0.94, 1.504, 1.839):
        b(0, k * 2, -4.286, 26.7, 0.247, 0.32, BLUE)
    with m.at(0, 0, -4.34, pi):
        b(0, 4.211, 0, 8.67, 3.61, 4.124, W)
        for j in range(-2, 3):
            pane(j * 1.55, 4.403, 2.093, 1.286, 1.453, role="Podium")
        for j in range(-1, 2):
            b(0, 4.42 + j * 0.443, 2.148, 8.22, 0.087, 0.186, I)
        b(0, 6.05, 0, 8.975, 0.168, 4.39, V)
        for k in (0, 1):
            b(0, 6.191 + k * 0.451, 1.702, 7.78, 0.124, 0.227, B)
        for j in (-3, -1, 1, 3):
            b(j * 1.256, 6.437, 1.704, 0.132, 0.548, 0.24, B)
        b(0, 0.222, 2.135, 8.9, 0.383, 3.353, "#b9afa0")
        for j in range(4):
            b(0, 0.274 - 0.064 * j, 3.797 + 0.224 * j, 5.46, 0.145, 0.239, "#d9d1bd")
        post(0, 3.221, 0.05, 9.588, "#c8cdcc", 0.339)
        for i in range(16):

            def pt(j, h):
                return (
                    j * 0.124,
                    9.41 - h * 1.21 + 0.046 * sin(j * 0.537),
                    3.23 + 0.153 * sin(j * 0.581),
                )

            q(
                pt(i, 0),
                pt(i, 1),
                pt(i + 1, 1),
                pt(i + 1, 0),
                tint("#ce1827", 0.97 + 0.11 * cos(i * 0.61)),
            )

        def star(x, y, r):
            def point(i):
                rr = r if i % 2 == 0 else r * 0.384
                t = i * pi / 5
                u = x + rr * sin(t)
                return (
                    u,
                    9.41 - y + rr * cos(t) + 0.046 * sin(u * 0.537 / 0.124),
                    3.254 + 0.153 * sin(u * 0.581 / 0.124),
                )

            for i in range(10):
                tri(
                    point(i),
                    point(i + 1),
                    (
                        x,
                        9.41 - y + 0.046 * sin(x * 0.537 / 0.124),
                        3.254 + 0.153 * sin(x * 0.581 / 0.124),
                    ),
                    GOLD,
                )

        star(0.309, 0.303, 0.175)
        for x, y in [(0.633, 0.093), (0.763, 0.236), (0.76, 0.424), (0.605, 0.539)]:
            star(x, y, 0.058)


def sculpture(z):
    # The wall belongs to the hall, so moving the sculpture never moves the hall.
    festival_screen()
    with m.at(0, 0, z):
        m.group("Book - Plinth and leaves")
        slab(0, 0, 3.238, 1.675, 0.194, 0.094, 0.443, "#9e5332", "#8f3d21")
        b(0, 0.524, 0, 2.746, 0.174, 1.263, "#9e502b")
        for s in (-1, 1):
            # Raised spine, subtly concave covers and visible stepped page edges.
            def leaf(i, j, t):
                u = i / 16
                return (
                    s * (0.022 + 1.623 * u),
                    0.791 + 0.156 * sin(u * pi * 1.624) - 0.109 * u + 0.086 * u**6 + t + 0.087 * j,
                    j * -0.724,
                )

            for i in range(16):
                for h, c in [(-0.097, "#4d3c33"), (0.175, "#b78254")]:
                    for j in (-1, 0):
                        q(
                            leaf(i, j, h),
                            leaf(i, j + 1, h),
                            leaf(i + 1, j + 1, h),
                            leaf(i + 1, j, h),
                            c,
                        )
                for j in (-1, 1):
                    for l, h, c in [
                        (-0.097, -0.041, "#514944"),
                        (-0.041, 0.141, "#955937"),
                        (0.141, 0.157, "#b39a7b"),
                        (0.157, 0.175, "#50423b"),
                    ]:
                        q(leaf(i, j, l), leaf(i + 1, j, l), leaf(i + 1, j, h), leaf(i, j, h), c)
            q(
                leaf(16, -1, -0.097),
                leaf(16, 1, -0.097),
                leaf(16, 1, 0.175),
                leaf(16, -1, 0.175),
                "#53433e",
            )
            for i in range(1, 6):
                ln(leaf(0, 0.07 * i, 0.182), leaf(3, 0.07 * i, 0.182), 0.008, "#625747", 4)
        ln((0, 0.746, 0.794), (0, 0.969, -0.751), 0.074, "#473733", 8)
        post(0, 0, 0.111, 1.229, "#776656", 0.916)
        m.group("Metal - Globe and relief")
        cy = 2.023
        r = 0.897
        orb(0, cy, 0, r, "#b2bfc6", 44, 26)

        def sphere(a, t, radius=0.912):
            return radius * sin(a) * cos(t), cy + radius * sin(t), radius * cos(a) * cos(t)

        # Simplified continent outlines in longitude / latitude, registered on Asia.
        outlines = [
            [
                (-16, 36),
                (-8, 44),
                (9, 44),
                (4, 54),
                (14, 58),
                (20, 70),
                (33, 68),
                (43, 62),
                (63, 68),
                (73, 72),
                (94, 75),
                (107, 71),
                (127, 73),
                (149, 70),
                (169, 66),
                (179, 62),
                (159, 53),
                (152, 60),
                (141, 51),
                (143, 46),
                (132, 42),
                (126, 34),
                (125, 40),
                (119, 36),
                (122, 31),
                (115, 23),
                (108, 21),
                (106, 10),
                (101, 12),
                (104, 1),
                (97, 8),
                (95, 22),
                (88, 24),
                (79, 8),
                (73, 15),
                (68, 24),
                (56, 27),
                (51, 29),
                (54, 21),
                (43, 12),
                (33, 30),
                (24, 36),
                (27, 42),
                (16, 37),
                (14, 42),
                (5, 39),
                (-7, 36),
            ],
            [
                (-18, 15),
                (-11, 30),
                (1, 37),
                (12, 34),
                (23, 33),
                (33, 31),
                (43, 13),
                (51, 12),
                (42, 0),
                (37, -17),
                (33, -27),
                (19, -35),
                (13, -26),
                (11, -12),
                (8, 4),
                (-5, 5),
                (-15, 11),
            ],
            [
                (112, -22),
                (121, -19),
                (130, -13),
                (136, -17),
                (143, -12),
                (153, -26),
                (149, -38),
                (138, -35),
                (128, -32),
                (116, -36),
            ],
            [
                (-166, 70),
                (-145, 71),
                (-139, 66),
                (-100, 75),
                (-65, 59),
                (-53, 49),
                (-80, 32),
                (-81, 24),
                (-94, 28),
                (-90, 17),
                (-81, 9),
                (-92, 14),
                (-105, 21),
                (-119, 35),
                (-134, 55),
                (-161, 56),
            ],
            [
                (-80, 9),
                (-69, 12),
                (-51, 4),
                (-35, -6),
                (-49, -28),
                (-66, -55),
                (-75, -52),
                (-71, -30),
                (-80, -8),
            ],
            [(-52, 59), (-61, 79), (-34, 82), (-20, 73), (-35, 66)],
            [(96, 5), (109, -5), (117, -7), (112, -8), (103, -5)],
            [(108, 1), (116, 7), (119, -4), (112, -4)],
            [(131, -1), (145, -3), (151, -10), (138, -7)],
            [(45, -14), (50, -12), (47, -25), (43, -23)],
            [(130, 31), (141, 42), (146, 45), (142, 37), (136, 34)],
            [(121, 18), (125, 14), (124, 7), (120, 13)],
        ]

        def patch(a, b0, c):
            if max(math.dist(a, b0), math.dist(b0, c), math.dist(c, a)) > 12:

                def half(u, v):
                    return ((u[0] + v[0]) * 0.5, (u[1] + v[1]) * 0.5)

                a, b0, c = max(
                    ((a, b0, c), (b0, c, a), (c, a, b0)), key=lambda t: math.dist(t[0], t[1])
                )
                mid = half(a, b0)
                patch(a, mid, c)
                patch(mid, b0, c)
                return
            tri(
                *[sphere(math.radians(x - 85), math.radians(t), 0.911) for x, t in (a, b0, c)],
                "#d2ab5a",
            )

        for points in outlines:
            ix = earcut.triangulate_float64(
                np.asarray(points, dtype=float), np.array([len(points)], dtype=np.uint32)
            )
            for face in ix.reshape(-1, 3):
                patch(*[points[j] for j in face])
        m.group("Metal - Graticule and orbits")
        for j in range(-2, 3):
            t = j * pi / 6
            for i in range(36):
                u = i * D / 36
                v = u + D / 36
                q(
                    sphere(u, t - 0.006),
                    sphere(v, t - 0.006),
                    sphere(v, t + 0.006),
                    sphere(u, t + 0.006),
                    "#627079",
                )
        for j in range(12):
            a = j * pi / 6
            for i in range(21):
                t = pi * (i / 21 - 0.5)
                v = t + pi / 21
                q(
                    sphere(a - 0.006, t),
                    sphere(a + 0.006, t),
                    sphere(a + 0.006, v),
                    sphere(a - 0.006, v),
                    "#627079",
                )
        # Two different orbit planes around the sphere, neither etched into it.
        for sign in (-1, 1):

            def track(t):
                u = 1.226 * cos(t)
                return (
                    0.7 * u + 0.201 * sin(t),
                    cy + sign * (0.714 * u - 0.197 * sin(t)),
                    1.193 * sin(t),
                )

            for j in range(42):
                ln(track(D * j / 42), track(D * (j + 1) / 42), 0.023, "#596467", 6)
        ln((-0.721, 0.967, 0), (0.887, 3.831, 0), 0.029, "#7a7164", 7)
        orb(0.883, 3.835, 0, 0.166, "#d9ac4e", 14, 8)
        m.group("Foliage - Flower bowls")
        for s in (-1, 1):
            for j in range(4):
                x = s * (0.457 + j * 0.926)
                ln((x, 0.095, 1.019), (x, 0.361, 1.019), 0.229, "#29766c", 9, 0.298)
                post(x, 1.019, 0.322, 0.387, "#36746c", 0.342, 10)
                for i in range(6):
                    blob(
                        x + 0.205 * sin(i * 1.05),
                        0.446,
                        1.019 + 0.193 * cos(i * 1.05),
                        0.23,
                        0.18,
                        0.218,
                        C(["#a91a2f", "#d92927", "#c32b3b", "#a72422"]),
                        5,
                    )
            x = s * 3.423
            ln((x, 0.105, 0.011), (x, 0.714, 0.011), 0.218, "#b3a895", 9, 0.319)
            ln((x, 0.641, 0.011), (x, 0.899, 0.011), 0.297, PAPER, 12, 0.618)
            for j in range(7):
                blob(
                    x + 0.271 * sin(j * 0.903),
                    0.99,
                    0.294 * cos(0.903 * j),
                    0.352,
                    0.286,
                    0.312,
                    C(["#ab2930", "#a71824", "#d43b3a"]),
                    6,
                )
        for s in (-1, 1):
            for j in range(6):
                x = s * (0.86 + j * 0.443)
                blob(x, 0.865, -1.139, 0.516, 0.783, 0.443, C(["#477a48", "#45673c", "#568c3c"]))
                for i in range(11):
                    a = i * 2.42
                    r = R(0.32, 0.67)
                    h = R(1.19, 1.899)
                    tip = (x + r * cos(a), h - 0.212, -1.17 + r * sin(a))
                    mid = (x + 0.385 * r * cos(a), h, -1.17 + 0.385 * r * sin(a))
                    q(
                        (x, 0.357, -1.174),
                        mid,
                        tip,
                        (mid[0] + 0.144 * sin(a), mid[1] - 0.11, mid[2] - 0.144 * cos(a)),
                        C(["#56833a", "#7b9b46", "#275d3f"]),
                    )


def grounds():
    sitework.civil()
    with m.at(y=Y):
        m.group("Stone - Streets and courts")
        # Courtyard paving and the two light strips visible through the opening.
        ring(13.45, 5.31, 0.089, 0.181, 0, "#a09987", z=CZ, n=64)
        disc(0, 0.181, CZ, 13.45, 5.31, "#9ba58c", 64)
        disc(0, 0.187, CZ, 12.975, 4.882, "#c4bbaa", 64)
        path(0, CZ, 8.4, 9.1, "#759367", 0.194)
        for s in (-1, 1):
            path(s * 4.869, CZ, 1.112, 9.31, "#ede5d3", 0.202)
            path(s * 8.71, CZ, 6.42, 1.46, "#e4dac4", 0.202)
        path(0, CZ, 10, 1.16, "#e6dcc4", 0.205)
        for hand in [-1, 1]:
            sitework.apron(
                4.17 * hand - 0.64, 4.17 * hand + 0.64, 14.48, 16.08, 0.206, 0.097, "#ddcfb5"
            )


def campus(z):
    grounds()
    with m.at(y=Y):
        # The four ribs seen from above have a narrower spread than in v2.
        # Match the gate photograph without distorting the circular seal.
        gate()
        faces = m.groups["Gate - Six piers and outer returns"]

        def pier(p):
            return (p[0] * 0.866, p[1], p[2])

        for j, (a, b0, c, col) in enumerate(faces):
            faces[j] = (pier(a), pier(b0), pier(c), col)
        for s in [-1, 1]:
            marks = {name: len(l) for name, l in m.groups.items()}
            wing(s)

            # Maintain the gallery joint at X=13.35 while pulling in the outer face.
            def align(p):
                x, y, z = p
                return (s * 13.35 + (x - s * 13.35) * 0.868, y, 9.65 + (z - 9.65) * 0.972)

            for name, items in m.groups.items():
                for k in range(marks.get(name, 0), len(items)):
                    a, b0, c, col = items[k]
                    items[k] = (align(a), align(b0), align(c), col)
            stairs(s, True)
            stairs(s, False)
        atrium(1)
        atrium(0)
        field_facade()
        sculpture(z)
        outdoors()
        district.build()


def tree(x, z, h, palm=False):
    m.group("Foliage - Palms" if palm else "Foliage - Banyan avenue")
    if not palm:
        c = C(["#49895d", "#5f9948", "#59a15d", "#558447", "#548144", "#398564", "#548d48"])
        ln((x, -0.048, z), (x, h * 0.62, z), h * 0.041, "#766044", 6, h * 0.022)
        blob(x, h * 0.729, z, h * 0.326, h * 0.308, h * 0.322, c, 8, 0.177, 0.61)
        for i in range(5):
            a = 1.257 * i + R(-0.335, 0.335)
            ln(
                (x, h * 0.342, z),
                (x + h * 0.195 * sin(a), h * 0.632, z + h * 0.195 * cos(a)),
                0.051,
                "#735a42",
                4,
                0.027,
            )
            blob(
                x + h * 0.21 * sin(a),
                h * (0.552 + R(-0.047, 0.14)),
                z + h * 0.21 * cos(a),
                h * 0.211,
                h * 0.239,
                h * 0.208,
                tint(c, R(0.911, 1.09)),
                6,
                0.15,
                0.65,
            )
            if (35 < z < 42 or abs(x) < 1) and h > 4.1:
                for j in range(5):
                    u = a + 0.54 * sin(4.11 * j + i)
                    blob(
                        x + h * 0.325 * sin(u),
                        h * (0.584 + 0.172 * cos(2.27 * j + i)),
                        z + h * 0.325 * cos(u),
                        h * 0.127,
                        h * 0.141,
                        h * 0.125,
                        tint(c, 1.011 + 0.095 * sin(i * 3.3 + j)),
                        5,
                        0.207,
                        0.69,
                    )
    else:
        ln((x, -0.048, z), (x + 0.22, h * 0.861, z), 0.131, "#927359", 7, 0.101)
        for j in range(14):
            t = j * 2.4
            r = h * R(0.21, 0.44)
            top = h * R(0.047, 0.176)
            c = C(["#589954", "#45965a", "#7db554"])

            def p(k, l):
                return (
                    x + 0.22 + r * cos(t) * k - 0.23 * sin(t) * l,
                    h * 0.86 + top * (2.47 * k - k * k * 2.25) - h * 0.126 * k**3 - 0.08 * abs(l),
                    z + r * sin(t) * k + 0.23 * cos(t) * l,
                )

            for s in (-1, 1):
                tri(p(0, 0), p(0.53, s), p(0.53, 0), c)
                tri(p(0.53, 0), p(0.53, s), p(1, 0), tint(c, 0.82))


def rear():
    # Both footprints share the Z=-65.5 joint. Only the exposed fourth and
    # fifth floors have glazing above the west return. Storeys are estimates.
    x0, joint, x1 = -18.85, -0.65, 15.95
    for low, a, c, z0, z1, levels, n in [
        (False, -16.32, x1, -71.55, -65.5, 5, 10),
        (True, x0, joint, -65.5, -57.92, 3, 5),
    ]:
        m.group("Rear - West return" if low else "Rear - Long block")
        h = levels * H
        x, z, w, d = (a + c) / 2, (z0 + z1) / 2, c - a, z1 - z0
        with m.at(x, 0, z):
            b(0, (h + 0.04) / 2, 0, w, h - 0.04, d, I)
            b(0, h + 0.028, 0, w + 0.04, 0.102, d, "#9c9d91")
            for j in range(1, n * 2):
                mat(w * (j / (n * 2) - 0.5), h + 0.084, 0, 0.024, d - 0.19, "#828983")
            for hand in [-1, 1]:
                with m.at(0, 0, 0, hand * pi / 2):
                    b(0, h + 0.214, w * 0.5, d, 0.38, 0.138, W)
                    for k in range(levels):
                        for dx in [-1, 1]:
                            pane(
                                d * 0.253 * dx,
                                H * k + 1.13,
                                w / 2 + 0.03,
                                d * 0.327,
                                1.09,
                                role="Rear ends",
                            )
                    for j in range(1, levels):
                        b(0, H * j, w / 2 + 0.026, d, 0.104, 0.17, "#cfdadb")
            for hand in [-1, 1]:
                if low and hand < 0:
                    # The low leg extends past the back row at the NW corner.
                    b(-w / 2 + 1.265, h + 0.214, -d / 2, 2.53, 0.38, 0.14, W)
                    b(-w / 2 + 1.265, h + 0.422, -d / 2, 2.58, 0.063, 0.19, T)
                    with m.at(-w / 2 + 1.265, 0, -d / 2, pi):
                        for k in range(levels):
                            pane(0, H * k + 1.13, 0.04, 1.64, 1.09, role="Rear ends")
                    continue
                with m.at(0, 0, 0, 0 if hand > 0 else pi):
                    edge = d * 0.5
                    b(0, h + 0.205, edge, w, 0.387, 0.14, W)
                    b(0, h + 0.422, edge, w + 0.17, 0.063, 0.191, T)
                    for k in range(levels):
                        start = joint - x if hand == 1 and not low and k < 3 else -w / 2
                        length = w / 2 - start
                        cnt = 5 if start > -w / 2 else n
                        y = k * H
                        for j in range(cnt):
                            u = start + (j + 0.5) * length / cnt
                            pane(
                                u, y + 1.132, edge + 0.04, length / cnt - 0.462, 1.107, role="Rear"
                            )
                        for j in range(cnt + 1):
                            b(start + j * length / cnt, y + H / 2, edge + 0.128, 0.16, H, 0.274, W)
                        b(
                            start + length / 2,
                            y + 0.468,
                            edge + 0.103,
                            length,
                            0.202,
                            0.221,
                            "#76b5c8",
                        )
                        b(start + length / 2, y + 1.81, edge + 0.131, length, 0.098, 0.384, W)
            # Roof service rooms follow the staggered outline, away from the joint.
            for u in [-6.92, 6.77] if low else [-13.36, 1.67, 13.87]:
                b(u, h + 0.405, 0, 2.94, 0.672, 2.41, "#c5c7bd")
                b(u, h + 0.768, 0, 3.033, 0.071, 2.5, "#e8e6da")
                for i in [-1, 1]:
                    post(u + i * 0.65, 0, 0.445, h + 0.873, "#879898", h + 0.79, 12)
        start = a if low else joint + 0.06
        length = c - start
        mid = (start + c) / 2
        b(mid, 1.923, z1 + 0.63, length, 0.148, 1.26, "#60a4c4")
        b(mid, 2.012, z1 + 1.213, length, 0.058, 0.088, I)
        b(mid, 0.116, z1 + 0.719, length, 0.183, 1.438, "#beb9a9")
        for j in range(6):
            u = start + 0.127 + (length - 0.254) * j / 5
            b(u, 1.022, z1 + 1.069, 0.156, 1.715, 0.162, W)
        for j in range(2):
            b(
                mid - (1.175 if low else 0),
                0.118 - j * 0.047,
                z1 + 1.565 + j * 0.254,
                length - (2.35 if low else 0),
                0.09,
                0.26,
                "#d7d1c3",
            )
        # Level entrance at the end bay, continuous ramp down to the apron.
        if low:
            sitework.apron(
                c - 2.35, c, z1 + 1.438, z1 + 3.52, 0.209, sitework.grade(z1 + 3.52), "#dccdb4"
            )
        else:
            # The fence behind the goal leaves a lateral approach at the east end.
            sitework.panel(c, c + 3.3, -65.17, -63.95, 0.208, 0.208, "#dbcdb8", -0.1362, -0.1545)
            for zz, ramp_height in [(-65.17, 0.0718), (-63.95, 0.0535)]:
                q(
                    (c, 0.039, zz),
                    (c, 0.208, zz),
                    (c + 3.3, ramp_height, zz),
                    (c + 3.3, 0.02, zz),
                    "#c7b79b",
                )
        u = c - 3.21
        b(u, h * 0.5 + 0.21, z1 + 0.31, 1.97, h + 0.4, 0.635, "#5ca6c5")
        for j in range(levels):
            with part("Window - Rear stairs"):
                wall(u, j * H + 1.14, z1 + 0.637, 0.57, 1.24, N)
        b(start + 1.61, 1.01, z1 + 0.166, 2.42, 1.69, 0.28, "#597981")
        for dx in [-1, 1]:
            wall(start + 1.61 + dx * 0.539, 1.073, z1 + 0.32, 0.979, 1.376, "#364f59")
        b(start + 1.61, 1.75, z1 + 0.334, 2.29, 0.048, 0.046, V)
        # Connect the two covered porches to the lower apron, with a
        # coping and short guard along the outer side of the grade change.
        for dx in [a + 0.152, c - 0.152]:
            post(dx, z0 - 0.12, 0.058, h + 0.255, "#b1bfbe", 0.071, 7)
        if low:
            for dx in [c - 0.139, c - 2.211]:
                ln((dx, 0.734, z1 + 1.444), (dx, 0.566, z1 + 3.471), 0.032, S, 6)
                for j in range(3):
                    post(
                        dx,
                        z1 + 1.444 + j * 1.0135,
                        0.027,
                        0.734 - j * 0.084,
                        S,
                        0.198 - j * 0.09,
                        6,
                    )
            # West end service landing on the step between the two roofs.
            b(-17.578, 0.141, -65.983, 2.527, 0.141, 0.973, "#bebbb2")
            b(-17.578, 1.939, -66.115, 2.471, 0.155, 1.229, "#739eb0")
            b(-17.578, 1.005, -65.56, 1.599, 1.64, 0.113, "#5a7379")
            for dx in [-18.27, -16.89]:
                post(dx, -66.532, 0.051, 1.88, I, 0.069, 6)
        else:
            for zz in [-65.081, -64.011]:
                ln((c, 0.741, zz), (c + 3.24, 0.596, zz), 0.032, S, 6)
                for j in range(4):
                    post(c + j * 1.08, zz, 0.028, 0.74 - j * 0.048, S, 0.201 - j * 0.051, 6)


def outdoors():
    rear()
    m.group("Stone - Athletics")
    with m.at(13.15, -0.118, -38.78, pi / 2):
        sports.build(m)
    m.group("Stone - Basketball and badminton")
    # Line markings and fixture counts remain estimates.
    b(-10.924, 0.029, -41.07, 16.55, 0.049, 16.47, "#bf9f86")
    for dz in (-3.97, 3.97):
        with m.at(-10.924, 0, -41.07 + dz):
            start = len(m.items)
            sports.court(m)

            def scale(p):
                return (
                    -10.924 + (p[0] + 10.924) * 0.78,
                    Y + 0.055 + (p[1] - Y - 0.191) * 0.713,
                    -41.07 + dz + (p[2] + 41.07 - dz) * 0.591,
                )

            for k in range(start, len(m.items)):
                a, c, d, col = m.items[k]
                m.items[k] = (scale(a), scale(c), scale(d), col)
    for z in (-30.26, -26.06):
        with m.at(-14.35, -0.048, z):
            mat(0, 0.084, 0, 7.65, 3.78, "#acb7aa")
            for s in (-1, 1):
                mat(0, 0.091, 1.65 * s, 7.02, 0.043, W)
                for f in (1.037, 3.111, 3.492):
                    mat(f * s, 0.092, 0, 0.047, 3.3, W)
                mat(s * 2.284, 0.091, 0, 2.427, 0.052, W)
                post(0, 1.763 * s, 0.031, 0.912, U, 0.081, 6)
            b(0, 0.9, 0, 0.039, 0.048, 3.577, I)
            for i in range(6):
                b(0, 0.612 + 0.047 * i, 0, 0.016, 0.014, 3.44, S)
            for j in range(20):
                b(0, 0.74, j * 0.176 - 1.67, 0.013, 0.294, 0.015, N)
    m.group("Canopy - West touchline")

    # Survey plan shows a long court-side shelter, then an angled link to
    # the outside of the teaching arc. The side-gate path crosses underneath.
    def shelter(x, z, xx, zz, width, n, level, bench=False):
        length = hypot(xx - x, zz - z)
        with m.at(x, 0, z, atan2(xx - x, zz - z)):
            half = width / 2
            for side in [-1, 1]:
                edge = side * half
                q(
                    (0, level + 0.23, 0),
                    (0, level + 0.23, length),
                    (edge, level + 0.08, length),
                    (edge, level + 0.08, 0),
                    "#e2e6df",
                )
                b(edge, level + 0.048, length / 2, 0.084, 0.129, length, "#c1d3d5")
                for t in [0, length]:
                    tri((0, level + 0.23, t), (edge, level + 0.08, t), (0, level + 0.08, t), I)
                for j in range(n * 2):
                    t = (j + 0.5) * length / (n * 2)
                    ln((0, level + 0.23, t), (edge, level + 0.08, t), 0.021, "#acbdc2", 4)
            b(0, level + 0.023, length / 2, width, 0.113, length, "#c5d9de")
            b(0, level + 0.238, length / 2, 0.124, 0.043, length, W)
            for j in range(n):
                t = (j + 0.5) * length / n
                pos = z + (zz - z) * t / length
                if -14.12 < pos < -9.96:
                    continue
                floor = sitework.grade(pos)
                u = -half + 0.23
                b(u, (level + floor) / 2, t, 0.131, level - floor + 0.03, 0.138, W)
                ln((u, level - 0.62, t), (half - 0.18, level - 0.032, t), 0.052, S, 5)
                b(0, level - 0.042, t, width - 0.11, 0.098, 0.105, I)
                if j % 3 == 0:
                    post(u - 0.085, t + 0.114, 0.039, level - 0.04, S, floor, 6)
                if bench and j not in [0, 5, 11]:
                    for k in range(3):
                        top = 0.42 - k * 0.118
                        b(
                            -0.75 + k * 0.472,
                            (top + floor) / 2,
                            t,
                            0.473,
                            top - floor + 0.008,
                            length / n - 0.055,
                            "#c4c4b9",
                        )
                        b(
                            -0.75 + k * 0.472,
                            top + 0.011,
                            t,
                            0.473,
                            0.038,
                            length / n - 0.055,
                            "#dfdccb",
                        )

    shelter(-21.03, -55.42, -21.03, -24.79, 2.73, 12, 2.39, True)
    shelter(-21.03, -24.79, -21.03, -8.12, 1.72, 7, 2.39)
    shelter(-21.03, -8.12, -13.72, -4.88, 1.72, 3, 2.39)
    # The outer point at the bend shares a corner cap with both eaves.
    post(-21.03, -8.12, 0.887, 2.632, "#d0dcd9", 2.349, 14)
    # Approach from the court has no high edge or steps across the gate.
    m.group("Stone - West approach")
    for z0, z1 in [(-55, -17), (-17, -14), (-14, -13.9), (-10.2, -10), (-10, -8.12)]:
        sitework.panel(
            -20.69,
            -19.77,
            z0,
            z1,
            sitework.grade(z0) + 0.006,
            sitework.grade(z1) + 0.006,
            "#d8cbb2",
        )
    for x, z, xx, zz in [(-21.03, -8.12, -16.247, -6), (-16.247, -6, -13.72, -4.88)]:
        q(
            (x, sitework.grade(z) + 0.005, z + 0.86),
            (xx, sitework.grade(zz) + 0.005, zz + 0.86),
            (xx, sitework.grade(zz) + 0.005, zz - 0.86),
            (x, sitework.grade(z) + 0.005, z - 0.86),
            "#d8cbb2",
        )
    # Light perimeter mesh behind the goals.
    m.group("Railings - Perimeter and nets")
    for z in (-15.29, -62.28):
        for j in range(-4, 5):
            b(13.15 + 1.41 * j, 1.603, z, 0.061, 3.18, 0.061, TEAL)
        for j in range(17):
            wall(13.15, 0.23 + j * 0.182, z, 11.32, 0.018, TEAL)
        for j in range(-27, 28):
            wall(13.15 + j * 0.2, 1.67, z, 0.016, 2.95, TEAL)

    def fence(x, z, L, angle=0):
        with m.at(x, 0, z, angle):
            b(0, 0.204, 0, L, 0.456, 0.233, "#b1b7aa")
            b(0, 1.191, 0, L, 0.069, 0.127, "#679a97")
            n = round(L / 2.83)
            for j in range(n + 1):
                u = (j / n - 0.5) * L
                b(u, 0.701, 0, 0.214, 1.431, 0.235, W)
                b(u, 1.441, 0, 0.28, 0.083, 0.319, BLUE)
            for j in range(8 * n):
                wall(((j + 0.5) / (8 * n) - 0.5) * L, 0.813, 0.04, 0.044, 0.812, N)

    fence(-23.56, 13.18, 45.64, pi / 2)
    fence(-23.56, -45.245, 61.51, pi / 2)
    fence(25.77, -20, 112, pi / 2)
    fence(1.105, -76, 49.33)
    for s in (-1, 1):
        end = 25.77 if s == 1 else 23.56
        fence(s * (7.61 + end) / 2, 36, end - 7.61)
        b(-23.56, 1.155, -12.05 + s * 2.441, 0.688, 2.175, 0.643, W)
        b(-23.56, 2.276, -12.05 + s * 2.441, 0.819, 0.168, 0.742, B)
    b(-23.56, 2.491, -12.05, 0.803, 0.299, 5.781, V)
    # Sliding gate leaves stacked at either side of a clear central opening.
    for s in [-1, 1]:
        for i in range(9):
            b(-23.54, 0.735, -12.05 + s * (1.19 + i * 0.115), 0.09, 1.331, 0.046, I)
        for y in [0.155, 0.38, 1.242, 1.364]:
            b(-23.54, y, -12.05 + s * 1.63, 0.108, 0.049, 1.003, W)
        b(-23.54, 0.764, -12.05 + s * 1.147, 0.123, 1.402, 0.091, V)
    sitework.greenery(tree)
    for z in [-53.6, -50.36, -47.23, -43.2, -39.6, -36.3, -32.57, -28.15, -24.96, -21.31, -18.42]:
        tree(R(-0.18, 0.18), z, R(5.34, 6.74))
    for i in range(15):
        tree(26.72, -72.8 + i * 7.424, R(3.8, 5.19), i % 4 == 1)
    for i in range(11):
        tree(-19.19 + i * 4, -76.552, R(3.8, 5.13))
    for i in range(5):
        tree(-17.87 + i * 3.675, -52.31, R(3.73, 4.698))
    for s in (-1, 1):
        for i in range(3):
            tree(s * (5.68 + i * 1.65), -6.24, R(5.56, 7.289), True)
        for j in range(3):
            tree(
                s * (12.36 + j * 3.467),
                -4.188 if s > 0 else (-3.62 if j == 0 else -3.54),
                R(4.23, 5.1),
            )
        for j in range(3):
            if s > 0 or j == 0:
                tree(s * 22.413, 5.138 + j * 10.027, R(4.41, 5.1), True)
        for i in range(3):
            b(s * 8.44, 0.367, 23.66 + i * 2.29, 1.05, 0.537, 1.05, "#908574")
            blob(s * 8.44, 1.11, 23.66 + i * 2.29, 0.662, 0.792, 0.631, "#457844", 8)
        for j in range(2):
            x = s * (7.705 + 2.27 * j)
            b(x, 0.356, CZ - 1.666, 1.728, 0.124, 0.473, "#916b54")
            for dx in (-0.66, 0.66):
                b(x + dx, 0.266, CZ - 1.666, 0.12, 0.179, 0.361, N)
        for z in (-2.1, 2.1):
            for j in range(4):
                blob(
                    s * (6.414 + j * 1.268),
                    0.643,
                    CZ + z,
                    0.815,
                    0.654,
                    0.726,
                    C(["#63974d", "#438451", "#387450"]),
                    6,
                )
        tree(s * 9.173, CZ + 2.02, 3.46, True)
    m.group("Furniture - Street lighting")
    for x in (-22.4, 24.7):
        for z in (-57.26, -35.21, -19.1, -6.11, 4.75, 17.7, 28.5, 34.848):
            # Keep the fixtures level. Extend shallow feet just under the
            # paving, including the downhill edge of the seven-sided base.
            base = min(0.063, sitework.grade(z, east=x > 0) - 0.004)
            post(x, z, 0.059, 2.971, "#506164", base, 7)
            with part("Lamp - Opal"):
                orb(x, 3.082, z, 0.168, "#ffed9b", 8, 4)
    for s in (-1, 1):
        for i in range(3):
            x = s * (10.94 + i * 5.083)
            post(x, 41.487, 0.061, 3.836, N, 0.064, 8)
            b(x, 3.847, 41.855, 0.106, 0.093, 0.913, N)
            with part("Lamp - Opal"):
                b(x, 3.767, 42.181, 0.239, 0.116, 0.559, "#fff2a9")
    for x in (1.891, 24.71):
        for z in (-55.41, -24.05):
            post(x, z, 0.092, 5.665, "#bdbeb4", 0.019, 8)
            b(x, 5.746, z, 0.121, 0.618, 1.543, N)
            for k in (-1, 0, 1):
                with part("Lamp - Sports"):
                    b(
                        x + (0.103 if x < 4 else -0.103),
                        5.746,
                        z + 0.469 * k,
                        0.084,
                        0.486,
                        0.402,
                        "#fff5a7",
                    )


def festival_screen():
    # Dated 2018 art festival view: bronze fins above the portal, inscription
    # high on either side of the round seal. Omit the temporary LED message.
    m.group("Hall - Bronze fins 2018")
    arc = (-1.142, 1.142)
    ribbon(15.392, 10.015, 3.476, 9.964, 0.113, "#58463c", arc, 64)
    for j in range(-150, 151):
        t = arc[1] * j / 150
        with m.at(
            15.423 * sin(t), 0, CZ + 10.046 * cos(t), atan2(10.046 * sin(t), 15.423 * cos(t))
        ):
            b(0, 6.747, 0, 0.045, 6.556, 0.107, C(["#896a52", "#805f4c", "#8b6f59", "#936f55"]))
    for y in (3.509, 5.477, 7.238, 9.913):
        ribbon(15.451, 10.077, y, y + 0.04, 0.071, "#6d5848", arc, 56)
    # Unlit message board, no invented event text.
    b(0, 5.514, 19.776, 7.021, 1.092, 0.319, "#3e322f")
    wall(0, 5.514, 19.948, 6.876, 0.936, "#291e20")
    for j in range(11):
        wall(0, 5.13 + j * 0.077, 19.954, 6.716, 0.012, "#412726")
    crest(0, 8.384, 19.816, 0.775)
    m.group("Hall - Duan Yi Cheng Ai")
    for i, c in enumerate("端毅诚爱"):
        t = (i - 1.5) * 0.225
        with m.at(
            15.59 * sin(t), 8.388, CZ + 10.208 * cos(t), atan2(10.208 * sin(t), 15.59 * cos(t))
        ):
            letters(c, 0, 0, 0.033, 1.125, "#ffd577", step=1, relief=0.032)
    m.group("Hall - Vertical stone panels")
    b(0, 1.842, 17.942, 6.35, 3.57, 0.334, "#f3f2eb")
    for j in range(-4, 5):
        x = j * 0.621
        b(x, 1.716, 18.201, 0.578, 2.91, 0.169, "#434b4b")
        for dx in (-0.237, 0.237):
            wall(x + dx, 1.72, 18.294, 0.029, 2.759, "#989283")
        for dx in (-0.1, 0.1):
            wall(x + dx, 1.72, 18.293, 0.033, 2.547, "#686f69")
    # Outward pole at the crown is also present in the frontal photograph.
    post(0, 19.468, 0.032, 13.016, "#bdc8c7", 9.828, 7)
    for j in range(9):

        def fp(k, h):
            return (
                0.033 + 0.043 * k,
                12.936 - h * 0.739 - 0.055 * k,
                19.46 + 0.076 * k + 0.04 * sin(k * 0.877),
            )

        q(fp(j, 0), fp(j, 1), fp(j + 1, 1), fp(j + 1, 0), "#b41e23")


if __name__ == "__main__":
    main()
