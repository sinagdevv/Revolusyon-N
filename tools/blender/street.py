"""Pieces of a Filipino street, shared by every set: facades, stalls, poles, wires, trees, bunting."""
import math
from kit import *
WALLS = ['#8fb8ad', '#d9c49a', '#c98a78', '#7fa3ad', '#b9b4a4', '#a7b98c', '#d6a873', '#8c93ab', '#caa0a0', '#6f8f8c']
TRIM = ['#e8dcc2', '#5a6470', '#93553f', '#46606a', '#c9b48a']; ROOF = ['#9a4a38', '#4f6d7a', '#7a7f84', '#a8653f', '#5f7f6a']
CLOTH = ['#d8443a', '#f0b03c', '#3f8fc4', '#6fb36a', '#e87fa0', '#f3ead9']; LIT = ['#ffc070', '#ffd9a0', '#ffad58', '#bfe6ff', '#ffe6c0']
def cellH(i): c, r = i % 4, i // 4; return (c / 4, 1 - (r + 1) / 8, (c + 1) / 4, 1 - r / 8)
def cellV(i): c, r = i % 8, i // 8; return (c / 8, 1 - (r + 1) / 2, (c + 1) / 8, 1 - r / 2)

class Street:
    def __init__(s): s.solid, s.glow, s.sheetH, s.sheetV, s.wires = Kit('city'), Kit('glow'), Kit('signsH'), Kit('signsV'), Kit('wires'); s.h = R.randrange(32); s.v = R.randrange(16)
    kits = property(lambda s: [s.solid, s.glow, s.sheetH, s.sheetV, s.wires])
    def nextH(s): s.h += 1; return cellH(s.h % 32)
    def nextV(s): s.v += 1; return cellV(s.v % 16)
    def window(s, x, y, w, h, lit, trim):
        s.solid.box(x, y, .03, w + .22, h + .22, .12, trim, grad=.1)
        k = s.glow if lit else s.solid; col = R.choice(LIT) if lit else R.choice(['#1c2a3a', '#22303c', '#151d2b']); k.box(x, y, .06, w, h, .1, col, k=R.uniform(.35, .85) if lit else 1, grad=.5 if lit else 0)
        s.solid.box(x, y, .13, .06, h, .05, trim); 
        if R.random() < .5: s.solid.box(x, y + h * .12, .13, w, .06, .05, trim)
    def shop(s, x, w, h=3.3):
        """an open shopfront: glowing inside, awning, counter and goods, a sign over it"""
        s.glow.box(x, h / 2, .02, w - .3, h - .3, .06, R.choice(LIT), k=.75, grad=.55); a = R.choice(CLOTH)
        for i in range(4): s.solid.box(x - w / 2 + (i + .5) * w / 4, 1.5 + R.uniform(0, .5), .12, w / 4 - .15, .08, .12, '#4a3526')
        for i in range(int(w * 3)): s.solid.box(x + R.uniform(-w / 2 + .3, w / 2 - .3), R.choice([.95, 1.75, 2.2]), .2, .16, .22, .12, R.choice(CLOTH))
        s.solid.box(x, .45, .45, w - .5, .9, .5, R.choice(WALLS)); n = int(w / .5)
        for i in range(n): s.solid.box(x - w / 2 + (i + .5) * w / n, h + .02, .75, w / n, .06, 1.7, a if i % 2 else '#f0e6d2', rx=.32, grad=0)
        s.sheetH.quad(x, h + .95, .16, w * .94, min(1.3, w * .47), s.nextH(), col=(1, 1, 1))
    def shutter(s, x, w, h=3):
        c = R.choice(['#6d7680', '#8a6a5a', '#5f7f86'])
        for i in range(int(h / .2)): s.solid.box(x, .1 + i * .2, .05, w - .3, .15, .1, c)
    def facade(s, w, h, wall, trim, lit=.55, shops=True, signs=True, keep=None):
        """decorates a wall standing on the ground at z=0 and facing +z. keep(x, y) -> True leaves that spot bare"""
        keep = keep or (lambda x, y: False); K = s.solid; fl = 3.1; base = 4.3; n = max(1, int((h - base) / fl)); m = max(1, int(w / 2.3)); step = w / m
        style = R.random()
        if shops:
            q = max(1, round(w / 4.2))
            for i in range(q):
                x = -w / 2 + (i + .5) * w / q
                if keep(x, 2): continue
                s.shop(x, w / q) if R.random() < .75 else s.shutter(x, w / q)
        K.box(0, base - .1, .15, w, .25, .4, trim, grad=0)
        for f in range(n):
            y = base + f * fl + 1.65; K.box(0, base + (f + 1) * fl - .05, .06, w + .1, .18, .22, trim, grad=0)
            for i in range(m):
                x = -w / 2 + (i + .5) * step
                if keep(x, y): continue
                ww = step * .62; s.window(x, y, ww, 1.55, R.random() < lit, trim)
                if style < .45 and R.random() < .8:      # balcony with washing
                    K.box(x, y - 1.05, .5, step * .92, .12, .9, trim); 
                    for j in range(5): K.box(x - step * .42 + j * step * .21, y - .62, .92, .04, .8, .04, '#39424c')
                    K.box(x, y - .22, .92, step * .9, .05, .06, '#39424c')
                    if R.random() < .5:
                        for j in range(3): K.box(x + (j - 1) * .45, y - .45, .97, .36, R.uniform(.5, .8), .03, R.choice(CLOTH), grad=.3)
                elif R.random() < .35: K.box(x + ww * .2, y - 1.02, .3, .75, .5, .5, '#c9cdc8'); K.box(x + ww * .2, y - 1.02, .56, .5, .38, .03, '#59626a')
        if signs:
            for i in range(max(1, int(w / 7))):
                x = -w / 2 + R.uniform(.5, w - .5); H = min(h - base - .6, R.uniform(4, 7))
                if H > 3 and not keep(x, base + 1 + H / 2):
                    y = base + .7 + H / 2; c = s.nextV(); K.box(x, y, .85, .22, H + .2, H / 4 + .25, '#1a2028'); 
                    s.sheetV.quad(x + .125, y, .85, H / 4, H, c, ry=math.pi / 2); s.sheetV.quad(x - .125, y, .85, H / 4, H, c, ry=-math.pi / 2)
    def roof(s, w, d, y, big=True):
        """on top of a building whose front is at z=0: parapet, tank, sheds, aerials, sometimes a tarpaulin billboard"""
        K = s.solid; c = R.choice(ROOF)
        for a, b, e, g in ((0, 0, w, .25), (0, -d, w, .25), (-w / 2, -d / 2, .25, d), (w / 2, -d / 2, .25, d)): K.box(a, y + .4, b, e, .8, g, '#8c8f90')
        K.box(R.uniform(-.2, .2) * w, y + 1.2, -d * .6, w * .45, 2.4, d * .4, R.choice(WALLS)); K.box(R.uniform(-.2, .2) * w, y + 2.55, -d * .6, w * .52, .15, d * .5, c, rx=.08)
        for i in range(R.randint(1, 2)): x = R.uniform(-.38, .38) * w; K.cyl(x, y + 1.9, -d * .25, .75, .75, 1.7, R.choice(['#3a6ea5', '#c9cdc8', '#2e3a46']), n=10); K.box(x, y + .55, -d * .25, 1.3, 1.1, 1.3, '#4a4f55')
        for i in range(2): x = R.uniform(-.4, .4) * w; K.cyl(x, y + 2, -d * .4, .03, .03, 4, '#20262e', n=3); [K.box(x, y + 3 + j * .3, -d * .4, 1.2 - j * .25, .04, .04, '#20262e') for j in range(3)]
        if big and w > 7 and R.random() < .6:
            W = min(w * .85, 10); K.box(0, y + 3.4, -.6, W + .3, W / 2 + .3, .2, '#20262e'); s.sheetH.quad(0, y + 3.4, -.48, W, W / 2, s.nextH())
            for i in (-1, 1): K.box(i * W * .4, y + 1.2, -.9, .18, 3, .18, '#2b323a'); s.glow.box(i * W * .3, y + 3.5 + W / 4 + .3, .3, .5, .12, .25, '#ffe9c4')
    def building(s, w, d, h, **o):
        wall = o.pop('wall', None) or R.choice(WALLS); trim = R.choice(TRIM); s.solid.box(0, h / 2, -d / 2, w, h, d, wall, grad=.35); s.facade(w, h, wall, trim, **o); s.roof(w, d, h)
    def pole(s, x, z, h=8.5):
        """a power pole with a transformer; returns the points wires hang from"""
        K = s.solid; K.cyl(x, h / 2, z, .16, .11, h, '#5b554c', n=6); K.box(x, h - .7, z, 2.2, .12, .12, '#4a4238'); K.box(x, h - 1.5, z, 1.6, .1, .1, '#4a4238')
        if R.random() < .5: K.cyl(x + .4, h - 2.4, z, .3, .3, .8, '#8a9296', n=8)
        for i in range(3): s.wires.ball(x + R.uniform(-.3, .3), h - 2.1 + R.uniform(-.4, .4), z + .15, R.uniform(.2, .4), '#0b0d14', n=5, m=3)
        return [(x + a, h - b, z) for a, b in ((-1, .6), (-.4, .6), (.4, .6), (1, .6), (-.7, 1.4), (0, 1.5), (.7, 1.4), (.1, 2.1))]
    def tangle(s, A, B, sag=1.1):
        for a, b in zip(A, B):
            for _ in range(2): s.wires.wire(a, (b[0] + R.uniform(-.3, .3), b[1] + R.uniform(-.2, .2), b[2]), sag * R.uniform(.5, 1.6), r=R.uniform(.02, .035))
    def lamp(s, x, z, ry=0, h=7):
        with at(x, 0, z, ry): s.solid.cyl(0, h / 2, 0, .1, .07, h, '#3a434c', n=6); s.solid.box(0, h, .8, .08, .08, 1.7, '#3a434c'); s.glow.box(0, h - .08, 1.5, .28, .1, .6, '#ffd9a0')
    def signal(s, x, z, ry=0):
        with at(x, 0, z, ry): s.solid.cyl(0, 2.4, 0, .08, .08, 4.8, '#2b323a', n=6); s.solid.box(0, 4.6, 0, .4, 1.2, .35, '#14181e')
    def tree(s, x, z, h=5, r=1.8):
        s.solid.cyl(x, h * .3, z, .2, .13, h * .6, '#4b3a2c', n=6)
        for i in range(9): a = i * 2.4; q = r * R.uniform(.35, .6); s.solid.ball(x + math.cos(a) * r * .55, h * .72 + R.uniform(-.5, .9), z + math.sin(a) * r * .55, q * 1.3, R.choice(['#3f6b48', '#54804a', '#2f5846', '#6f8f4a']), n=7, m=4, sy=.8)
    def bunting(s, a, b, sag=1.2, n=22):
        s.wires.wire(a, b, sag, r=.015); L = math.atan2(b[2] - a[2], b[0] - a[0])
        for i in range(n):
            t = (i + .5) / n; x, y, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t
            dx, dz = math.cos(L) * .22, math.sin(L) * .22; c = lin(CLOTH[i % 6]); s.solid.face(((x - dx, y, z - dz), (x, y - .55, z), (x + dx, y, z + dz)), c); s.solid.face(((x + dx, y, z + dz), (x, y - .55, z), (x - dx, y, z - dz)), c)
    def stall(s, x, z, ry=0):
        """a street-food cart under an umbrella"""
        c = R.choice(CLOTH)
        with at(x, 0, z, ry):
            s.solid.box(0, .75, 0, 1.7, .7, .9, R.choice(WALLS)); s.solid.box(0, 1.14, 0, 1.8, .08, 1, '#c9cdc8'); s.solid.cyl(0, 1.6, 0, .04, .04, 3.2, '#e8dcc2', n=5); s.solid.cyl(0, 2.6, 0, 1.6, .05, .65, c, n=8); s.glow.ball(.4, 2.1, 0, .12, '#ffd9a0', n=6, m=4)
            for i in (-1, 1): s.solid.cyl(i * .65, .3, .5, .3, .3, .08, '#1a1c22', rx=math.pi / 2, n=9)
            for i in range(5): s.solid.box(-.6 + i * .3, 1.25, .1, .2, .16, .3, R.choice(['#c9702e', '#e0a040', '#8a3a24']))
