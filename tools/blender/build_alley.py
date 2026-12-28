"""The eskinita between the main page and the barangay. The camera flies in from +z, stops before two lit street signs at z = 0, and leaves towards the glow at -z."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from street import *
start(); S = Street(); K, G, W = S.solid, S.glow, S.wires; HALF = 3.0; TIN = ['#8a4a3a', '#5a7480', '#7d8488', '#a0603c', '#4f7a70']
def plant(x, y, z, k=1):
    K.cyl(x, y + .13 * k, z, .12 * k, .16 * k, .26 * k, R.choice(['#a8543a', '#d8d2c0', '#3f6fae']), n=8); [K.ball(x + R.uniform(-.14, .14) * k, y + (.36 + R.random() * .2) * k, z + R.uniform(-.14, .14) * k, .15 * k, R.choice(['#2f6a48', '#4a8a52', '#275a44']), n=6, m=4) for _ in range(5)]
def wash(a, b, n):
    W.wire(a, b, .22, r=.012); 
    for i in range(n): t = (i + .7) / (n + .4); h = R.uniform(.5, .85); K.box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - .88 * t * (1 - t) - h / 2, a[2] + (b[2] - a[2]) * t, .46, h, .03, R.choice(CLOTH), grad=.35, rz=R.uniform(-.05, .05))
def front(s, z, w, h):
    """one house along the alley: s = -1 left, 1 right. Local +z points into the alley"""
    with at(s * HALF, 0, z, -s * math.pi / 2):
        clear = z - w / 2 < 5.2 and z + w / 2 > -1.2      # nothing may stick out in front of the street signs
        wall = R.choice(WALLS); trim = R.choice(TRIM); K.box(0, h / 2, -1.5, w, h, 3, wall, grad=.45)
        for j in range(5):
            for i in range(int(w / .42)):
                if R.random() < .6: K.box(-w / 2 + (i + .5 + (j % 2) * .5) * .42, .1 + j * .2, .02, .39, .17, .05, '#7d7f7c', jitter=.14)
        d = R.choice([-.26, .26]) * w; K.box(d, 1.05, .04, 1.05, 2.15, .1, '#3a2a20'); (G if R.random() < .4 else K).box(d, 1.05, .08, .85, 1.95, .06, R.choice(['#ffb566'] if R.random() < .4 else ['#6a4a34', '#3f6a70', '#8a3f36']), k=.5, grad=.5)
        for f in range(int((h - .4) / 2.7)):
            for q in (-.26, .26):
                if f == 0 and q * w == d: continue
                on = R.random() < .6; y = 1.6 + f * 2.75; S.window(q * w, y, 1.05, 1.0, on, trim); [K.box(q * w, y - .45 + i * .15, .16, 1.05, .03, .03, '#2b2c30') for i in range(7)]
            if f and not clear and R.random() < .8: K.box(0, 2.75 * f + .35, .45, w * .92, .1, .9, trim); [K.box(-w * .45 + i * w * .9 / 9, 2.75 * f + .75, .86, .035, .75, .035, '#39424c') for i in range(10)]; K.box(0, 2.75 * f + 1.14, .86, w * .92, .05, .05, '#39424c'); plant(R.uniform(-.3, .3) * w, 2.75 * f + .4, .6)
        for i in range(0 if clear else int(w / .3)): K.box(-w / 2 + (i + .5) * .3, 2.62, .5, .28, .05 if i % 2 else .03, 1.15, TIN[int(abs(z)) % 5], rx=.3)
        if R.random() < .7 and not clear: x = R.uniform(-.35, .35) * w; K.box(x, 3.5, .25, .75, .5, .5, '#c9cdc8'); K.box(x, 3.5, .51, .5, .38, .03, '#59626a')
        K.cyl(w * .46, h / 2, .1, .05, .05, h, '#8d8f8c', n=6); [K.box(R.uniform(-.4, .4) * w, h * R.uniform(.45, .9), .025, R.uniform(.6, 1.3), R.uniform(.5, 1.1), .04, R.choice(['#8a6a48', '#5a6d70', '#a89a80']), rz=R.uniform(-.06, .06)) for _ in range(2)]
    return h
z = 27
while z > -17:
    w = R.uniform(4, 5.4)
    for s in (-1, 1): front(s, z - w / 2, w - .05, R.choice([5.8, 6.4, 8.6, 9.0]))
    z -= w
for i in range(9): zz = 21 - i * 4.4; wash((-HALF + .3, 4.7 + R.random(), zz), (HALF - .3, 4.8 + R.random(), zz - R.uniform(-.8, .8)), 6)
A = None
for i in range(4): q = S.pole((-1) ** i * (HALF - .35), 20 - i * 11.5, 7.2); A and S.tangle(A, q, .8); A = q
for i in range(5): a = (-HALF, 3.9 + i % 2 * .4, 18 - i * 7); b = (HALF, 4.2, 15 - i * 7); W.wire(a, b, .5, r=.012); [G.ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 2 * t * (1 - t) - .08, a[2] + (b[2] - a[2]) * t, .05, '#ffcf7a', n=6, m=4, k=2.2) for t in [(k + .5) / 9 for k in range(9)]]
# lamps on brackets
for s, zz in ((-1, 14), (1, 7.5), (-1, -5), (1, -10)): K.box(s * (HALF - .4), 4.0, zz, .8, .05, .05, '#2b323a'); K.cyl(s * (HALF - .8), 3.92, zz, .2, .08, .14, '#2b323a', n=10); G.ball(s * (HALF - .8), 3.82, zz, .1, '#ffe0a8', n=8, m=5, k=2.6)
# things left along the walls
for s, zz in ((-1, 17), (1, 12), (-1, 9.2), (1, 4), (-1, -3.4), (1, -5.5), (-1, -9), (1, -12)): [plant(s * (HALF - .35), 0, zz + k * .42, R.uniform(.9, 1.5)) for k in range(R.randint(2, 3))]
K.cyl(HALF - .5, .45, 1.6, .3, .3, .9, '#2f5f9a', n=12); K.cyl(-HALF + .45, .2, 2.6, .15, .19, .4, '#c8483e', n=10); K.box(-HALF + .55, .3, 5.6, .7, .6, .5, '#a8322a'); K.box(HALF - .45, .95, 9.4, .6, 1.9, .7, '#3f6fae'); G.box(HALF - .77, 1.4, 9.4, .04, .5, .5, '#5fe0ff', k=1.2); S.sheetH.quad(HALF - .06, 3.1, 12.6, 2.2, 1.1, cellH(5), ry=-math.pi / 2); S.sheetH.quad(-HALF + .06, 3.2, 6.6, 2.2, 1.1, cellH(24), ry=math.pi / 2)
with at(-HALF + .55, 0, 11.6, .12):   # a bicycle against the wall
    for q in (-.5, .5):
        for i in range(12): t = i / 12 * math.tau; K.box(0, .33 + math.sin(t) * .31, q + math.cos(t) * .31, .035, .17, .035, '#17181c', rx=t)
    K.box(0, .62, 0, .04, .04, .8, '#c8372c', rx=.12); K.box(0, .45, -.2, .04, .5, .04, '#c8372c', rx=.5); K.box(0, .78, -.3, .12, .06, .24, '#1c1c1e'); K.box(0, .88, .42, .5, .035, .035, '#c9cdd0')
# where it opens into the barangay: warm light, a tin arch and bunting
G.box(0, 2.6, -19, 9, 6.4, .1, '#ff8a3c', k=.55, grad=.85); K.box(0, 4.4, -16.6, 7, .5, .2, '#8a4a3a'); S.sheetH.quad(0, 4.45, -16.45, 4.2, 1.05, cellH(30)); [S.bunting((-HALF, 4.4 - i * .1, -11 - i * 2), (HALF, 4.5, -11.4 - i * 2), .6, 14) for i in range(3)]
# --- the two street signs, like the ones on any Manila corner: a green plate with white letters in a grey pipe frame, held off a round post
GREEN, WHITE, PIPE = '#0f9a68', '#f4f3ea', '#b9c0c0'
def pipe(k, a, b, r, col=PIPE, n=10):
    """a straight tube along x, y or z, shaded by hand because the plates are drawn without lights"""
    ax = max(range(3), key=lambda i: abs(b[i] - a[i])); m = [(p + q) / 2 for p, q in zip(a, b)]; L = abs(b[ax] - a[ax]) / 2; u, v = ((1, 2), (0, 2), (0, 1))[ax]; c = lin(col)
    def pt(t, e): q = list(m); q[ax] += e * L; q[u] += math.cos(t) * r; q[v] += math.sin(t) * r; return tuple(q)
    def shade(t): d = [0, 0, 0]; d[u], d[v] = math.cos(t), math.sin(t); return tuple(q * (.42 + .62 * max(0, d[0] * .25 + d[1] * .62 + d[2] * .62)) for q in c)
    for i in range(n):
        t, w = i / n * math.tau, (i + 1) / n * math.tau; q = [pt(t, -1), pt(w, -1), pt(w, 1), pt(t, 1)]; o = [shade(t), shade(w), shade(w), shade(t)]; k.face(*((q[::-1], o[::-1]) if ax == 1 else (q, o)))
    for e in (-1, 1): q = [pt(i / n * math.tau, e) for i in range(n)]; k.face(q if (e > 0) != (ax == 1) else q[::-1], tuple(v * .7 for v in c))
def sign(k, x, y, w, h, body, size, r=.045, arm=0, spacing=1.06):
    """plate, letters and frame; arm: which side reaches for the post (-1 left, 1 right, 0 none)"""
    X, Y = w / 2 + r, h / 2 + r; g = lin(GREEN); lo = tuple(v * .8 for v in g); z = .02
    k.face(((x - w / 2 - r, y - h / 2 - r, z), (x + w / 2 + r, y - h / 2 - r, z), (x + w / 2 + r, y + h / 2 + r, z), (x - w / 2 - r, y + h / 2 + r, z)), [lo, lo, g, g]); k.box(x, y, -.01, w, h, .04, '#5d6a68', grad=0, jitter=0)
    k.text(body, x, y, z + .012, size, .012, WHITE, spacing=spacing)
    for e in (-1, 1): pipe(k, (x - X - (r if arm >= 0 else .36), y + e * Y, 0), (x + X + (r if arm <= 0 else .36), y + e * Y, 0), r); pipe(k, (x + e * X, y - Y, 0), (x + e * X, y + Y, 0), r * .92)
    for a, b in ((-1, -1), (1, 1), (1, -1)): k.box(x + a * X, y + b * (Y - r * 1.6), r * .8, r * .9, r * .7, r * .5, '#8a4a2c', grad=0)      # rust at the welds
signs = []
for n, tip, big, side in (('sign_bot', -1, 'VS BOT', 'ESKINITA 8'), ('sign_pvp', 1, 'PVP', 'ESKINITA 9')):
    k = Kit(n); sign(k, tip * 1.37, 2.62, 1.86, .78, big, .84, arm=tip); signs.append(k)
    px = tip * 2.66; pipe(K, (px, 0, -.0), (px, 3.42, 0), .088, '#a4adad', 14); K.cyl(px, 3.44, 0, .094, .06, .05, '#a4adad', n=14); K.cyl(px, .1, 0, .2, .12, .2, '#7d7f7c', n=8)
    [K.cyl(px, 2.62 + e * .435, 0, .104, .104, .09, '#7f8989', n=14) for e in (-1, 1)]      # clamps
    with at(px, 2.5, .66, -tip * math.pi / 2): sign(K, 0, 0, .98, .38, side, .235, r=.032)
for i, (n, t) in enumerate((('lv_easy', 'EASY'), ('lv_normal', 'NORMAL'), ('lv_hard', 'HARD'))):
    k = Kit(n); y = 1.84 - i * .50; sign(k, -1.37, y, 1.36, .31, t, .36, r=.03); [pipe(k, (-1.37 + s * .55, y + .2, 0), (-1.37 + s * .55, y + .34, 0), .016) for s in (-1, 1)]; signs.append(k)
export(sys.argv[-1], [*S.kits, *signs])
