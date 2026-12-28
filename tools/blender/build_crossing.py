"""The main page's crossing: a wedge building between two roads, seen from above at dusk. blender -b -P build_crossing.py -- out.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from street import *
start(); S = Street(); K, G = S.solid, S.glow; H = .8660254
def off(p, d, n, k): return (p[0] + d[0] * k + n[0] * 0, p[1] + d[1] * k)
def meet(p, d, q, e):    # where two lines cross
    D = d[0] * e[1] - d[1] * e[0]; t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / D; return (p[0] + d[0] * t, p[1] + d[1] * t)
def spot(c, d, along, n, back=0): return at(c[0] + d[0] * along - n[0] * back, 0, c[1] + d[1] * along - n[1] * back, math.atan2(n[0], n[1]))
WALK = 2.6; FAR = 78
# --- kerbs
for sx in (-1, 1):
    cx = sx * 17.5; d = (sx * .5, -H); far = (cx + d[0] * FAR, -6.5 + d[1] * FAR); P = [(cx, -6.5), (sx * 95, -6.5), (sx * 95, far[1]), far]; K.prism(P if sx > 0 else P[::-1], 0, .18, '#8b8c88', '#a09a8c')
A, B = (-8, -12), (8, -12); K.prism([A, B, (8 + .5 * FAR, -12 - H * FAR), (-8 - .5 * FAR, -12 - H * FAR)][::-1], 0, .18, '#8b8c88', '#a09a8c'); K.prism([(-95, 15), (-95, 60), (95, 60), (95, 15)], 0, .18, '#8b8c88', '#a09a8c')

# --- the wedge: title, neon sign and shutter
hW = 23; dL, dR, nL, nR = (-.5, -H), (.5, -H), (-H, .5), (H, .5); zf = -12 - WALK
a = meet((A[0] - nL[0] * WALK, A[1] - nL[1] * WALK), dL, (0, zf), (1, 0)); b = (-a[0], zf); W = b[0] - a[0]; D = 14
K.prism([a, b, (b[0] + .5 * D, zf - H * D), (a[0] - .5 * D, zf - H * D)][::-1], 0, hW, '#5c6f7c', '#6a6f74')
with at(0, 0, zf):
    K.box(0, 7.6, .1, W + .5, 6.8, .4, '#1b2029', grad=0); K.box(0, 11.1, .3, W + .9, .3, .9, '#39424c'); K.box(0, 4.35, .35, W + .9, .3, 1, '#39424c')
    for sx in (-1, 1):       # side bays round the shutter
        K.box(sx * (W / 2 - 1), 2.1, .15, 2, 4.2, .5, '#3c4652'); S.sheetV.quad(sx * (W / 2 - 1), 2.2, .42, .95, 3.8, S.nextV())
    G.box(0, 2, -.25, W - 4.2, 4, .1, '#ffb060', k=.8, grad=.3)
    for i in (-1, 0, 1): K.box(i * 2.4, 5, .9, .1, .1, 1.3, '#20262e'); G.box(i * 2.4, 4.95, 1.5, .5, .14, .3, '#ff6a50')
    K.box(0, 15.6, .2, W + .2, 8.1, .5, '#14181e', grad=0); K.box(0, 20.6, .1, W + .4, .4, .8, '#39424c')
shut = Kit('shutter')
for i in range(21): shut.box(0, 4.15 - i * .2, zf + .12, W - 4.2, .16, .12, '#7a5552', grad=.35)
neon = Kit('sign_start'); neon.text('HUSS IT OUT', 0, 6.05, zf + .55, 2.35, 0, '#ffffff', tube=.05, spacing=1.12, res=3)
title = Kit('title'); title.text('REVOLUSYON', 0, 9.2, zf + .55, 3.1, .5, '#fff1d6', side='#8a2a20', spacing=1.05)
scr = Kit('screen'); scr.quad(0, 15.6, zf + .5, W - .5, 7.5, (0, 0, 1, 1))
tw = (S.building, )
with at((a[0]) + 0, 0, zf): pass
for c, d, n in ((a, dL, nL), (b, dR, nR)):
    with spot(c, d, D / 2, n, -.02): S.facade(D, hW, '#5c6f7c', '#39424c', lit=.7)
with at(0, 0, zf - 1): S.roof(W, 10, hW, big=False)
# streets running away on both sides of the wedge, then the two outer blocks
def row(c, d, n, first, last, hmin, hmax, lit=.55):
    p = first
    while p < last:
        w = R.choice([6, 7, 8, 9.5, 11]); 
        with spot(c, d, p + w / 2, n): S.building(w - .15, 9, R.uniform(hmin, hmax), lit=lit)
        p += w
row(a, dL, nL, D, FAR - 6, 9, 19); row(b, dR, nR, D, FAR - 6, 9, 19)
for sx in (-1, 1):
    c0 = (sx * 17.5, -6.5); d = (sx * .5, -H); n = (-sx * H, -.5); c = meet((c0[0] - n[0] * WALK, c0[1] - n[1] * WALK), d, (0, -6.5 - WALK), (1, 0)); wF, dS, hC = 15, 12, 21 if sx < 0 else 19
    P = [c, (c[0] + sx * wF, c[1]), (c[0] + sx * wF, c[1] - H * dS), (c[0] + d[0] * dS, c[1] + d[1] * dS)]; K.prism(P if sx > 0 else P[::-1], 0, hC, '#7f9a94' if sx < 0 else '#b08a6a', '#6a6f74')
    # the left corner carries the OPTIONS letters on a dark band
    keep = (lambda x, y: 9 < y < 16.5) if sx < 0 else (lambda x, y: 10 < y < 17)
    with at(c[0] + sx * wF / 2, 0, c[1]):
        S.facade(wF, hC, '', '#46606a', keep=keep, signs=sx > 0)
        K.box(0, 12.7, .12, wF - .3, 6.4 if sx < 0 else 6.6, .3, '#1b2029', grad=0)
        if sx > 0: S.sheetH.quad(0, 13.4, .32, 12, 6, cellH(0))
    with spot(c, d, dS / 2, n, -.02): S.facade(dS, hC, '', '#46606a')
    with at(c[0] + sx * wF / 2, 0, c[1]): S.roof(wF - 2, 9, hC, big=False)
    if sx < 0:
        opt = Kit('sign_options'); ox = c[0] - wF / 2
        for i, ch in enumerate('OPTIONS'):
            x = ox - 3.0 + i * 1.62; y = 11.6 + (.18 if i % 2 else -.08); opt.box(x, y, c[1] + .5, 1.42, 2.1, .4, '#ff8a80', grad=.12, jitter=.03); opt.text(ch, x, y, c[1] + .74, 2.1, .04, '#22080a')
        opt.box(ox + 1.9, 14.55, c[1] + .5, 2.5, 2.3, .4, '#ff8a80', grad=.12)
        for gx, gy, r in ((-.32, .12, .62), (.62, -.55, .36)):     # two cogs
            for j in range(8): t = j / 8 * math.tau; opt.box(ox + 1.9 + gx + math.cos(t) * r, 14.55 + gy + math.sin(t) * r, c[1] + .73, r * .42, r * .42, .05, '#22080a', rz=t)
            opt.cyl(ox + 1.9 + gx, 14.55 + gy, c[1] + .73, r * .95, r * .95, .05, '#22080a', rx=math.pi / 2, n=14); opt.cyl(ox + 1.9 + gx, 14.55 + gy, c[1] + .77, r * .42, r * .42, .05, '#ff8a80', rx=math.pi / 2, n=10)
    row((c[0] + sx * wF, c[1]), (sx, 0), (0, 1), 0, 50, 9, 17); row(c, d, n, dS, FAR - 6, 9, 20)
# far skyline
for i in range(34): x = -100 + i * 6 + R.uniform(-2, 2); K.box(x, 0, -98 - R.uniform(0, 25), R.uniform(7, 13), R.uniform(30, 90), 8, R.choice(['#3f5a68', '#4a5c70', '#5b5f78', '#39505c'])); [G.box(x + R.uniform(-4, 4), R.uniform(8, 38), -92.8, .7, .5, .1, R.choice(LIT), k=.6) for _ in range(5)]
# elevated railway across both roads
for x in range(-90, 91, 12):
    r = abs(x) - 26; 
    if not (-9 < r < 9): K.box(x, 4.4, -50, 1.5, 8.8, 1.5, '#7d8486')
    K.box(x, 8.9, -50, 2.4, .8, 7, '#8d9496')
K.box(0, 9.7, -50, 190, 1, 6.6, '#8d9496'); K.box(0, 10.6, -46.8, 190, .9, .2, '#a5acae'); K.box(0, 10.6, -53.2, 190, .9, .2, '#a5acae')
train = Kit('train')
for i in range(4):
    x = (i - 1.5) * 13.2; train.box(x, 12, -50, 12.8, 2.9, 2.7, '#d9dcd6'); train.box(x, 11.2, -48.63, 12.8, .45, .05, '#d8443a')
    for j in range(8): train.box(x - 5.6 + j * 1.6, 12.4, -48.62, 1.15, 1, .06, '#ffe6b0', grad=0, jitter=0)
# poles, wires, lamps, signals, trees, stalls, bunting
for sx in (-1, 1):
    d = (sx * .5, -H); prev = None
    for i in range(6): t = 5 + i * 12; q = S.pole(sx * 17.1 + d[0] * t + sx * .9, -6.5 + d[1] * t - .4); prev and S.tangle(prev, q); prev = q
    prev = None
    for i in range(4): q = S.pole(sx * (20 + i * 13), -7.2); prev and S.tangle(prev, q); prev = q
    for i in range(5): t = 7 + i * 13; S.lamp(sx * 8 + d[0] * t - sx * .7, -12 + d[1] * t, math.atan2(sx * H, .5)); 
    S.signal(sx * 16.6, -7, 0); S.signal(sx * 7.3, -12.6, 0); S.signal(sx * 14, 15.6, math.pi)
    for i in range(4): S.stall(sx * (23 + i * 9.5), -7.9, R.uniform(-.2, .2)); S.tree(sx * (27.5 + i * 11), -7.5, R.uniform(4.5, 6))
    for i in range(3): t = 9 + i * 17; S.tree(sx * 17.5 + d[0] * t + sx * 1, -6.5 + d[1] * t, R.uniform(4, 5.5), 1.5); S.stall(sx * 8 + d[0] * (t + 5) - sx * 1.2, -12 + d[1] * (t + 5), sx * 1)
    for i in range(6): t = 6 + i * 7; p = (sx * 8 + d[0] * t, 7.6, -12 + d[1] * t); q = (sx * 17.5 + d[0] * (t + 2), 7.9, -6.5 + d[1] * (t + 2)); S.bunting(p, q)
S.tangle([(-18, 8, -7.2)] * 5, [(-8.4, 9.5, zf - 1)] * 5); S.tangle([(18, 8, -7.2)] * 5, [(8.4, 9.5, zf - 1)] * 5); S.tangle([(-18, 7.6, -7.2)] * 3, [(18, 7.6, -7.2)] * 3, 1.6)
export(sys.argv[-1], [*S.kits, shut, neon, title, scr, opt, train])
