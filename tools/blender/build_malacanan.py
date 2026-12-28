"""Arena: the palace forecourt at night. The fight happens along x at z = 0; the facade stands behind it."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from street import *
start(); S = Street(); K, G = S.solid, S.glow; WH, MI, MD, ST = '#eee9dc', '#a9c9ba', '#7fa899', '#c9c4b6'
def arch(x, z, w, y0, y1):
    """one bay of the veranda: slim post, a pointed lace arch and a hanging pendant"""
    K.box(x - w / 2, (y0 + y1) / 2, z, .16, y1 - y0, .16, WH); K.box(x - w / 2, y0 + .25, z, .3, .5, .3, WH); K.box(x - w / 2, y1 - 1.2, z, .26, .12, .26, WH); n = 9; top = y1 - .1
    f = lambda t: top - .15 - .95 * (abs(2 * t - 1) ** 1.7)
    for i in range(n):
        a, b = i / n, (i + 1) / n; X0, X1 = x - w / 2 + a * w, x - w / 2 + b * w; K.face(((X0, f(a), z + .04), (X1, f(b), z + .04), (X1, top, z + .04), (X0, top, z + .04)), lin(WH)); K.face(((X1, f(b), z - .04), (X0, f(a), z - .04), (X0, top, z - .04), (X1, top, z - .04)), lin(WH, .7)); K.ball((X0 + X1) / 2, f((a + b) / 2) - .02, z + .04, .055, WH, n=6, m=4)
    K.ball(x, top - .3, z + .07, .1, MD, n=8, m=5)
    for i in range(int(w / .2)): K.box(x - w / 2 + (i + .5) * .2, y0 + .52, z, .035, .75, .035, WH)
    K.box(x, y0 + .92, z, w, .07, .1, WH); K.box(x, y0 + .15, z, w, .05, .06, WH)
def window(x, y, z, w=1.15, h=2.0):
    K.box(x, y, z + .04, w + .4, h + .4, .12, WH); G.box(x, y, z + .08, w, h, .08, '#ffcf8a', k=.8, grad=.45); [K.box(x - w / 2 + i * w / 3, y, z + .15, .05, h, .04, WH) for i in range(4)]; [K.box(x, y - h / 2 + i * h / 4, z + .15, w, .045, .04, WH) for i in range(5)]; K.box(x, y + h / 2 + .32, z + .12, w + .6, .14, .3, MI); K.box(x, y - h / 2 - .45, z + .08, w + .3, .5, .1, MD)
Z = -15; W_ = 46
K.box(0, 2.6, Z - 5, W_, 5.2, 10, '#e2dccb', grad=.3); K.box(0, 7.4, Z - 5, W_ + .6, 4.8, 10.6, MI, grad=.2); K.box(0, .3, Z + 2, W_, .6, 4.4, ST); K.box(0, 5.15, Z + 2, W_ + .8, .35, 4.8, WH, grad=0); K.box(0, 9.95, Z - 4.6, W_ + 2.4, .35, 12.6, WH, grad=0)
K.box(0, 10.7, Z - 5, W_ + 1, 1.3, 9, '#7a5148', taper=(.93, .35))
for i in range(int(W_ / 1.15)): K.box(-W_ / 2 + (i + .5) * 1.15, 9.5, Z + .55, .16, .5, .9, WH)
bays = 12; bw = W_ / bays
for i in range(bays):
    x = -W_ / 2 + (i + .5) * bw; arch(x, Z + 4.0, bw, .6, 5.0); window(x - bw * .24, 7.5, Z + .3); window(x + bw * .24, 7.5, Z + .3); K.box(x - bw / 2, 7.5, Z + .4, .22, 4.6, .25, WH)
    K.box(x, 2.2, Z + .06, 1.9, 3.3, .16, WH); K.box(x, 2.1, Z + .12, 1.55, 3.0, .14, '#3a2219'); [K.box(x + s * .4, 1.5 + j * 1.25, Z + .2, .55, .95, .06, '#5a3626') for s in (-1, 1) for j in (0, 1)]; G.box(x + bw * .36, 3.1, Z + .3, .2, .4, .2, '#ffc070', k=2.2); K.box(x + bw * .36, 3.36, Z + .3, .28, .08, .28, '#1c1c1e')
# the middle block steps forward under a pediment, with two flags
K.box(0, 7.5, Z + 2.1, 8.6, 4.7, 4.2, MI, grad=.2); [window(x, 7.4, Z + 4.2, 1.3, 2.2) for x in (-2.7, 0, 2.7)]; [K.box(x, 7.5, Z + 4.3, .26, 4.7, .26, WH) for x in (-4.3, -1.35, 1.35, 4.3)]; K.box(0, 10.0, Z + 2.2, 9.6, .4, 5.4, WH, grad=0)
P = ((-4.8, 10.2, Z + 4.85), (4.8, 10.2, Z + 4.85), (0, 12.3, Z + 4.85)); K.face(P, lin(WH)); K.face(tuple((x * .72, 10.45 + (y - 10.2) * .7, z + .04) for x, y, z in P), lin(MD))
for s in (-1, 1): K.face(((s * 4.9, 10.2, Z + 4.9), (0, 12.4, Z + 4.9), (0, 12.4, Z - 1), (s * 4.9, 10.2, Z - 1))[::s], lin('#7a5148')); K.face(((s * 4.9, 10.2, Z + 4.9), (0, 12.4, Z + 4.9), (0, 12.4, Z - 1), (s * 4.9, 10.2, Z - 1))[::-s], lin('#4a302a'))
for s in (-1, 1):
    x = s * 2.2; K.cyl(x, 13.4, Z + 4.4, .06, .04, 5, '#d8d4c8', n=6); n = 8
    for i in range(n):
        a, b = i / n, (i + 1) / n; y = lambda t: 15.6 + .16 * math.sin(t * 6); X = lambda t: x + .05 + t * 2.4; zz = lambda t: Z + 4.4 + .22 * math.sin(t * 7)
        for y0, y1, c in ((.62, 1.24, '#2a4fae'), (0, .62, '#c2262e')):
            q = ((X(a), y(a) - 1.24 + y0, zz(a)), (X(b), y(b) - 1.24 + y0, zz(b)), (X(b), y(b) - 1.24 + y1, zz(b)), (X(a), y(a) - 1.24 + y1, zz(a))); K.face(q, lin(c)); K.face(q[::-1], lin(c, .7))
    K.face(((x + .05, 14.4, Z + 4.46), (x + .95, 15.0, Z + 4.62), (x + .05, 15.62, Z + 4.46)), lin('#f2efe6')); K.ball(x + .3, 15.0, Z + 4.54, .11, '#f0b428', n=8, m=5)
[K.box(0, .15 + i * .15, Z + 5.4 - i * .35, 9 - i * .4, .16, .8, ST) for i in range(4)]
# fountain
with at(-8.5, 0, -7):
    for r, h, c in ((2.5, .55, '#6f746c'), (2.2, .65, '#7f857b')): K.cyl(0, h / 2, 0, r, r * .97, h, c, n=16)
    G.cyl(0, .62, 0, 2.02, 2.02, .06, '#6fd0d8', n=16, k=.42); K.cyl(0, 1.0, 0, .34, .26, 1.0, '#5f645d', n=10); K.cyl(0, 1.62, 0, .3, 1.15, .34, '#6f746c', n=16); K.cyl(0, 1.95, 0, .18, .15, .5, '#5f645d', n=8); K.cyl(0, 2.3, 0, .15, .6, .22, '#6f746c', n=14); K.ball(0, 2.5, 0, .14, '#7f857b', n=8, m=5)
    for i in range(8): a = i * math.tau / 8; K.cyl(math.cos(a) * 2.35, .35, math.sin(a) * 2.35, .32, .32, .14, '#565b54', rx=math.pi / 2, ry=-a + math.pi / 2, n=12)
# gardens, hedges, lamps, palms and the side walls
for s in (-1, 1):
    K.box(s * 14.5, .15, -8.6, 9, .3, 4.4, '#8f8a7c'); K.box(s * 14.5, .33, -8.6, 8.6, .12, 4.0, '#3f6a42'); [K.ball(s * (10.8 + i * 1.05), .62, -6.9, .55, '#2f5a3c', n=7, m=4, sy=.85) for i in range(8)]
    for i in range(14): K.ball(s * (11 + R.random() * 7), .5, -8.6 + R.uniform(-1.4, 1.2), .13, R.choice(['#d8443a', '#f0b03c', '#e87fa0']), n=5, m=3)
    K.box(s * 25, 2.2, -4, .6, 4.4, 26, '#e2dccb', grad=.4); K.box(s * 25, 4.5, -4, .9, .25, 26.4, WH); [K.box(s * 24.6, 2.2, -14 + i * 4, .2, 4.4, .5, WH) for i in range(6)]
    for z in (-6.2, 3.5): 
        x = s * 6.6 if z < 0 else s * 12; K.cyl(x, 1.6, z, .1, .07, 3.2, '#20262a', n=8); G.ball(x, 3.4, z, .2, '#ffe0a8', n=8, m=6, k=2.2); K.cyl(x, .2, z, .22, .16, .4, '#20262a', n=8)
    S.tree(s * 20, -9, 9, 3.2); S.tree(s * 22, 0, 7.5, 2.8); S.tree(s * 28, -10, 11, 3.6)
export(sys.argv[-1], [K, G])
