"""Character select: a barangay lane at night round an ihawan. The grill is at the origin, the camera looks from +z."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from street import *
start(); S = Street(); K, G, W = S.solid, S.glow, S.wires; TIN = ['#8a4a3a', '#5a7480', '#7d8488', '#a0603c', '#4f7a70', '#6b5a58']
def tin(x, y, z, w, d, col, rx=.22, ry=0):
    """a corrugated roof sheet, tilted, with rust and a tyre or stones holding it down"""
    with at(x, y, z, ry, rx):
        n = int(w / .32)
        for i in range(n): K.box(-w / 2 + (i + .5) * w / n, 0, 0, w / n * .96, .07 if i % 2 else .03, d, col if R.random() < .82 else R.choice(['#8a5038', '#6a4434', '#9aa0a2']), grad=.1, jitter=.1)
        K.cyl(R.uniform(-.3, .3) * w, .1, R.uniform(-.2, .2) * d, .3, .3, .16, '#17181c', n=10)
def lit(x, y, w, h, z=.03, on=True, bars=True):
    K.box(x, y, z, w + .16, h + .16, .08, R.choice(TRIM)); (G if on else K).box(x, y, z + .03, w, h, .08, R.choice(LIT) if on else '#16202c', k=.55 if on else 1, grad=.5)
    if bars:
        for i in range(int(h / .16)): K.box(x, y - h / 2 + .08 + i * .16, z + .09, w, .035, .03, '#2b2c30')
def house(x, z, w, h, d=4, ry=0, wall=None, two=False, door=True):
    wall = wall or R.choice(WALLS); 
    with at(x, 0, z, ry):
        K.box(0, h / 2, -d / 2, w, h, d, wall, grad=.45)
        for j in range(int(1.2 / .2)):                                # bare hollow blocks along the bottom
            for i in range(int(w / .42)):
                if R.random() < .75: K.box(-w / 2 + (i + .5 + (j % 2) * .5) * .42, .1 + j * .2, .02, .39, .17, .05, '#7d7f7c', jitter=.14)
        for i in range(3): K.box(R.uniform(-.4, .4) * w, h * R.uniform(.45, .9), .025, R.uniform(.7, 1.6), R.uniform(.5, 1.1), .04, R.choice(['#8a6a48', '#9c7a52', '#5a6d70', '#a89a80']), rz=R.uniform(-.06, .06))
        dx = R.choice([-.28, .28]) * w
        if door: K.box(dx, 1.05, .04, 1.05, 2.15, .1, '#4a3526'); G.box(dx + .1, 1.05, .07, .55, 2.0, .06, '#ffb566', k=.5, grad=.6) if R.random() < .5 else K.box(dx, 1.05, .08, .85, 1.95, .06, R.choice(['#6a4a34', '#3f6a70', '#8a3f36']))
        lit(-dx, 1.65, min(1.5, w * .3), .95, on=R.random() < .8)
        if two: lit(-w * .24, h - .95, 1.1, .9, on=R.random() < .7); lit(w * .24, h - .95, 1.1, .9, on=R.random() < .6)
        tin(0, h + .28, -d * .42, w + .9, d + 1.4, R.choice(TIN)); tin(dx, 2.55, .55, 2.3, 1.5, R.choice(TIN), rx=.3)
        if R.random() < .6:
            y = h * .62 if two else 2.3; W.wire((-w / 2, y + .4, .7), (w / 2, y + .4, .7), .15, r=.012)
            for i in range(int(w / .55)): K.box(-w / 2 + .4 + i * .55, y + .05 - .1 * math.sin(i / max(1, w / .55) * 3.1), .7, .4, R.uniform(.45, .75), .025, R.choice(CLOTH), grad=.35, rz=R.uniform(-.05, .05))
def crate(x, z, ry=0, col='#a8322a', n=1):
    for k in range(n):
        with at(x, k * .3, z, ry + k * .1): K.box(0, .15, 0, .5, .28, .36, col); [K.box(0, .08 + i * .1, .185, .44, .035, .02, '#f0d9a0' if i == 1 else '#7a221c') for i in range(3)]; [K.cyl(-.17 + i % 4 * .115, .33, -.1 + i // 4 * .1, .035, .03, .12, '#4a2410', n=6) for i in range(12) if k == n - 1]
def monobloc(x, z, ry=0, c='#e6e2d8'):
    with at(x, 0, z, ry):
        K.box(0, .43, 0, .46, .045, .46, c); [K.box(a * .2, .21, b * .2, .05, .42, .05, c, rz=a * .06) for a in (-1, 1) for b in (-1, 1)]; K.box(0, .86, -.24, .44, .1, .04, c); [K.box(-.16 + i * .08, .65, -.23, .04, .4, .03, c) for i in range(5)]
        for a in (-1, 1): K.box(a * .23, .66, 0, .05, .035, .46, c); K.box(a * .23, .54, .2, .05, .24, .05, c)
def stool(x, z, c): K.cyl(x, .22, z, .2, .15, .44, c, n=12); K.cyl(x, .45, z, .17, .17, .04, c, n=12, k=1.2)
def bottle(x, y, z, c='#4a2410', h=.24): K.cyl(x, y + h * .35, z, .034, .034, h * .7, c, n=7); K.cyl(x, y + h * .85, z, .03, .012, h * .3, c, n=7)
def palm(x, z, h, lean=.1):
    P = [(x + lean * t * t * h, t * h, z) for t in (i / 6 for i in range(7))]
    for p, q in zip(P, P[1:]): K.cyl((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z, .15, .12, h / 6 + .05, '#54463a', n=6, rz=-math.atan2(q[0] - p[0], q[1] - p[1]))
    for i in range(11):
        a = i * .571; L = R.uniform(2, 2.7); prev = P[-1]
        for j in range(4):
            t = (j + 1) / 4; q = (P[-1][0] + math.cos(a) * L * t, P[-1][1] + .55 * math.sin(t * 2.4) - 1.2 * t * t, z + math.sin(a) * L * t); wd = .34 * (1 - t * .7); nx, nz = -math.sin(a) * wd, math.cos(a) * wd; c = lin(['#2f5a48', '#3f7052', '#264a40'][i % 3])
            K.face(((prev[0] - nx, prev[1] - .1, prev[2] - nz), (prev[0], prev[1], prev[2]), (q[0], q[1], q[2]), (q[0] - nx, q[1] - .1, q[2] - nz)), c); K.face(((prev[0], prev[1], prev[2]), (prev[0] + nx, prev[1] - .1, prev[2] + nz), (q[0] + nx, q[1] - .1, q[2] + nz), (q[0], q[1], q[2])), c); prev = q
def banana(x, z, h=2.2):
    K.cyl(x, h * .35, z, .12, .08, h * .7, '#5f7a4a', n=6)
    for i in range(7): a = i * .9; c = lin(['#3f7a4a', '#5a9050', '#2f6044'][i % 3]); dx, dz = math.cos(a), math.sin(a); p = (x, h * .7, z); m = (x + dx * .6, h * 1.05, z + dz * .6); q = (x + dx * 1.3, h * .75, z + dz * 1.3); [K.face(((p[0], p[1], p[2]), (m[0] - dz * s * .22, m[1], m[2] + dx * s * .22), q, (m[0], m[1] - .06, m[2]))[::s], c) for s in (1, -1)]
# --- the grill: half an oil drum on legs, skewers on top, coals inside (the fire itself is drawn by the game)
with at(0, 0, .35):
    for i in range(9): a = math.pi * (1 + i / 8); K.box(math.cos(a) * .27, .62 + math.sin(a) * .27, 0, .11, .03, 1.15, '#2a2422', rz=a + math.pi / 2)
    for s in (-1, 1): K.box(0, .5, s * .57, .5, .26, .03, '#2a2422'); [K.box(a * .2, .22, s * .48, .035, .46, .035, '#3a3532', rz=a * .12) for a in (-1, 1)]
    G.box(0, .55, 0, .44, .06, 1.08, '#ff6a24', k=1.4, grad=0)
    for i in range(14): K.box(0, .66, -.52 + i * .08, .62, .012, .012, '#8d8a84')
    for i in range(9):
        z = -.44 + i * .11; K.box(.12, .69, z, .72, .012, .012, '#c9a468'); [K.box(-.12 + j * .1, .7, z, .075, .05, .06, R.choice(['#8a3a1e', '#a34a22', '#c0641f'])) for j in range(3)]
K.box(.95, .3, .75, .55, .04, .38, '#5a4a38'); [K.box(.95 + a * .22, .15, .75 + b * .14, .04, .3, .04, '#5a4a38') for a in (-1, 1) for b in (-1, 1)]; K.cyl(.85, .37, .75, .12, .1, .1, '#d8d4c8'); K.cyl(1.1, .36, .72, .09, .08, .08, '#c23a2e'); bottle(1.05, .32, .88, '#7a1f18', .2)
for i in range(16): K.cyl(-1.0 + R.uniform(-.25, .25), .05 + i * .009, 1.15 + R.uniform(-.14, .14), .035, .03, .36, '#1d1a1a', rx=math.pi / 2, ry=R.uniform(-.6, .6), n=5)     # charcoal
# --- seats, in the order the game puts the fighters on them
stool(-4.7, .25, '#3f8fc4'); monobloc(-3.85, -1.0, .8); crate(-1.75, -1.45, .5, n=1); K.box(-1.75, .37, -1.45, .5, .05, .36, '#b89a6a', ry=.5); crate(.95, -1.75, -.3, '#2f6f58', 1); K.box(.95, .37, -1.75, .52, .05, .38, '#b89a6a', ry=-.3); monobloc(2.75, -.55, -.95, '#2fa08a')
# table with bottles, pulutan and glasses
K.cyl(-.55, .68, -1.15, .48, .48, .04, '#3f6fae', n=16); K.cyl(-.55, .34, -1.15, .06, .2, .66, '#345c92', n=8); [bottle(-.55 + math.cos(i * 1.3) * .28, .7, -1.15 + math.sin(i * 1.3) * .28) for i in range(5)]; K.cyl(-.55, .73, -1.15, .14, .1, .06, '#e6e2d8', n=10); K.ball(-.55, .76, -1.15, .1, '#b8702e', n=7, m=4, sy=.5)
# --- left: a blue tarpaulin lean-to over a videoke machine
for x, z, h in ((-6.6, -3.2, 3.5), (-3.2, -3.6, 3.7), (-6.9, .6, 2.6), (-4.3, .1, 2.75)): K.cyl(x, h / 2, z, .05, .045, h, '#7a5f40', n=6)
n = 8
def lona(u, v): return (-6.9 + 3.7 * u + (.2 if v > .5 else 0) * u, 3.55 + .15 * u - .95 * v - .34 * math.sin(u * math.pi) * (.4 + v * .8), -3.4 - .2 * u + (3.95 - .4 * u) * v)
for i in range(n):
    for j in range(n):
        q = [lona((i + a) / n, (j + b) / n) for a, b in ((0, 0), (0, 1), (1, 1), (1, 0))]; c = lin('#2f6a9a', .85 + .3 * ((i * 3 + j) % 4) / 4); K.face(q, c); K.face(q[::-1], tuple(v * .8 for v in c))
with at(-5.35, 0, -2.75, .35):
    K.box(0, .95, 0, 1.0, 1.9, .6, '#7a2230'); G.box(0, 1.35, .31, .78, .55, .04, '#5fb8ff', k=1.3, grad=.55); K.box(0, .86, .36, .86, .08, .22, '#1c1c22'); [G.box(-.3 + i * .15, .91, .4, .07, .03, .07, c, k=1.6) for i, c in enumerate(['#ff4a3a', '#ffd23c', '#5fe06a', '#5fb8ff', '#ff7ae0'])]; [K.cyl(s * .24, .42, .31, .2, .2, .05, '#17171b', rx=math.pi / 2, n=14) for s in (-1, 1)]; G.box(0, 1.79, .31, .86, .14, .03, '#ff6a50', k=1.5)
K.cyl(-6.45, .45, -.4, .3, .3, .9, '#2f5f9a', n=12); K.cyl(-6.45, .9, -.4, .27, .27, .02, '#16242f', n=12); [K.cyl(-6.2 + i * .3, .2, .35 + i * .1, .13, .13, .4, '#8fc4de', n=9) for i in range(3)]
# --- the sari-sari store, straight behind the fire
with at(-1.6, 0, -6.4, .12):
    K.box(0, 1.6, -1.6, 5.4, 3.2, 3.2, '#4f8c86', grad=.4); G.box(-.2, 1.75, .02, 3.5, 1.5, .06, '#ffc878', k=.95, grad=.4); K.box(-.2, .9, .3, 3.9, .16, .7, '#8a5f3a'); K.box(-.2, .45, .1, 3.8, .85, .3, '#c9a24a')
    for i in range(24): K.box(-1.75 + i % 8 * .45, 1.25 + i // 8 * .42, .1, .26, .24, .1, R.choice(CLOTH))
    for i in range(15): K.box(-1.85 + i * .235, 2.28 - (i % 2) * .05, .2, .15, .36, .03, R.choice(CLOTH))
    for i in range(17): K.box(-1.95 + i * .22, 1.75, .28, .018, 1.55, .018, '#2a2c30')
    K.box(2.25, 1.1, .05, .8, 2.2, .1, '#5a3a28'); tin(0, 3.35, -.9, 6.3, 5.0, '#8a4a3a', rx=.16); S.sheetH.quad(-.2, 2.98, 1.42, 3.9, .95, cellH(1)); G.box(-1.4, 2.42, .75, .5, .06, .08, '#eaf6ff', k=2.4); G.box(1.0, 2.42, .75, .5, .06, .08, '#eaf6ff', k=2.4); K.box(-1.95, 1.55, .36, .38, .5, .02, '#e8e2d0'); monobloc(1.7, 1.4, 2.6, '#c8483e')
# --- the lane: houses either side and stacked up the slope behind
house(-7.6, -5.6, 5.0, 4.6, ry=.62, two=True, wall='#7fa3ad'); house(4.4, -7.0, 5.0, 5.2, ry=-.10, two=True, wall='#c98a78'); house(9.4, -4.4, 5.2, 3.0, ry=-.78, wall='#a7b98c'); house(-11.2, -.6, 5, 3.2, ry=1.25); house(12.2, 1.2, 5, 4.4, ry=-1.3, two=True)
for i in range(26):
    row = i // 9; x = (i % 9 - 4) * 5.0 + R.uniform(-1.2, 1.2) + row * 1.7; z = -13.5 - row * 5.5 + R.uniform(-1, 1); y = 1.6 + row * 2.7
    with at(0, y, 0): house(x, z, R.uniform(3.6, 5.2), R.uniform(2.8, 4.8), ry=R.uniform(-.25, .25), two=R.random() < .6, door=False)
    K.box(x, y / 2 - .3, z - 2, 6.4, y + .5, 5, '#3f4a44')
for x, z, h, l in ((-9.6, -9, 8.6, .08), (8.0, -9.8, 9.6, -.07), (12.8, -8, 7.8, .09), (-14.5, -10, 9.5, .06), (1.6, -11, 8.8, .05)): palm(x, z, h, l)
for x, z in ((6.8, -4.6), (7.5, -5.1), (-8.7, -2.9), (-9.4, -2.2), (10.2, -1.7)): banana(x, z, R.uniform(1.9, 2.7))
# basketball hoop on a post, right of the fire
K.box(6.9, 1.9, -2.9, .14, 3.8, .14, '#6a5238'); K.box(6.72, 3.6, -2.7, 1.5, 1.0, .06, '#e8e2d2', ry=-.5); K.box(6.68, 3.45, -2.64, .55, .4, .02, '#c8382e', ry=-.5); [K.box(6.55 + math.cos(i * .63) * .23, 3.22, -2.3 + math.sin(i * .63) * .23, .15, .03, .03, '#e0622a', ry=-i * .63 + math.pi / 2) for i in range(10)]
# odds and ends in front, where the reference has its blankets and jugs
for i in range(10): K.box(1.7 + i * .16, .012, 2.55, .15, .02, 1.05, ['#b8894a', '#8a3a30', '#d8b878', '#3f6a5a'][i % 4], grad=0)      # banig
crate(4.75, -.15, -.4, n=2); crate(5.3, -.3, .2, '#2f6f58'); K.cyl(5.7, .35, .6, .26, .3, .7, '#4a78a8', n=12); [bottle(4.6 + i * .13, 0, .35 + (i % 2) * .12) for i in range(4)]; bottle(1.95, .04, 2.2); K.cyl(-4.6, .13, 1.9, .33, .33, .26, '#17181c', n=14); K.cyl(-4.6, .28, 1.9, .16, .16, .03, '#3a3d42', n=12); [K.box(-2.35 + i * .16, .025, 2.1 + i * .05, .1, .035, .26, '#c8483e', ry=.3 + i * .2) for i in range(2)]
with at(-2.6, 0, 2.85, .4):      # a cat asleep
    c = '#c98238'; K.ball(0, .1, 0, .17, c, n=9, m=6, sy=.6); K.ball(.17, .11, .07, .085, c, n=8, m=5); [K.box(.17 + s * .04, .19, .07, .03, .05, .02, c, taper=(.2, 1)) for s in (-1, 1)]; [K.ball(-.17 - .06 * math.sin(i * .62), .05, -.12 + i * .055, .032, '#8a5424' if i % 2 else c, n=6, m=4) for i in range(6)]
# poles, wires, string lights and fiesta bunting over the lane
A = S.pole(-5.0, -4.9, 7.5); B = S.pole(6.0, -5.2, 7.8); C = S.pole(-10, 2, 7.5); D = S.pole(10.5, 1.6, 7.5); S.tangle(A, B, .9); S.tangle(C, A, .8); S.tangle(B, D, .9)
def bulbs(a, b, sag, n=17):
    W.wire(a, b, sag, r=.012)
    for i in range(n): t = (i + .5) / n; G.ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - .09, a[2] + (b[2] - a[2]) * t, .055, ['#ffcf7a', '#ffb050', '#ffe0a8', '#ff8a5a'][i % 4], n=6, m=4, k=2.2)
bulbs((-5, 5.0, -4.8), (6, 5.1, -5.1), .8, 22); bulbs((-6.9, 3.6, -3.3), (6.9, 4.1, -2.9), .75, 26); bulbs((-3.2, 3.8, -3.6), (4.4, 4.7, -6.4), .5, 16); S.bunting((-7.5, 5.6, -4), (7.5, 5.9, -4.4), 1.0, 30); S.bunting((-5, 6.2, -5), (9, 5.2, -3), .9, 28)
export(sys.argv[-1], S.kits)
