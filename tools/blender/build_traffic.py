"""Vehicles, facing +z, wheels on the ground. Each comes in up to three parts:
<name>_paint is tinted per copy by the game, <name>_rest keeps its colours, <name>_glow is lamps."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
start(); ALL = []
def parts(n): q = [Kit(f'{n}_{p}') for p in ('paint', 'rest', 'glow')]; ALL.extend(q); return q
def wheels(k, xs, zs, r=.42, w=.26):
    for x in xs:
        for z in zs: k.cyl(x, r, z, r, r, w, '#15171c', rz=math.pi / 2, n=12); k.cyl(x + (.02 if x > 0 else -.02), r, z, r * .5, r * .5, w + .03, '#a9adb0', rz=math.pi / 2, n=8)
W = '#ffffff'; CH = '#cfd3d4'; GL = '#26384a'
# jeepney
p, r, g = parts('jeep')
p.box(0, 1.15, -.75, 2.05, .95, 5.0, W, bottom=True); p.box(0, 1.1, 2.35, 1.5, .75, 1.5, W, taper=(.86, .95)); p.box(0, 2.58, -.7, 2.1, .16, 5.3, W); p.box(0, 2.32, 1.72, 1.9, .42, .3, W)
r.box(0, 1.66, -.75, 2.09, .12, 5.02, CH); r.box(0, .86, -.75, 2.1, .1, 5.02, CH); r.box(0, 1.05, 3.12, 1.25, .75, .1, CH)
for i in range(6): r.box(-.5 + i * .2, 1.05, 3.18, .07, .65, .05, '#4a5058')
r.box(0, .62, 3.2, 1.95, .22, .25, CH)
for s in (-1, 1): r.box(s * .92, .82, 2.3, .4, .5, 1.3, CH, taper=(1, .7)); r.cyl(s * .55, 1.62, 2.5, .05, .02, .25, CH, n=5)
r.box(0, 1.95, 1.62, 1.8, .6, .06, GL); r.box(0, 1.5, -.75, 1.9, .1, 4.9, '#3a2c28')
for s in (-1, 1):
    for i in range(6): r.box(s * 1.0, 2.1, -3.1 + i * .92, .06, .85, .08, CH)
    for i, c in enumerate(('#f0b03c', '#3f8fc4', '#d8443a', '#6fb36a', '#f3ead9')): r.box(s * 1.035, 1.27, -2.8 + i * 1.02, .03, .42, .75, c, grad=0)
    for i in range(4): r.box(s * .62, 1.85, -2.5 + i * .95, .42, .7, .45, R.choice(['#7a4a3a', '#3a4a6a', '#a06a4a', '#4a6a4a'])); r.ball(s * .62, 2.3, -2.5 + i * .95, .14, '#8a5a3c', n=6, m=4)
for x in (-.9, .9): r.box(x, 2.86, -.9, .05, .05, 4.4, CH)
for i in range(5): r.box(0, 2.86, -2.9 + i, 1.8, .05, .05, CH)
r.box(-.3, 3.05, -1.5, .9, .4, 1.1, '#8a6a42'); r.box(.45, 3, -.2, .6, .32, .8, '#3a6ea5')
for i, c in enumerate(('#d8443a', '#f0b03c', '#3f8fc4')): r.box(0, 2.72 + .0, 1.9 + i * .02, 1.7 - i * .4, .3 + i * .1, .05, c, grad=0)
wheels(r, (-.92, .92), (-2.3, 2.3), .44)
for s in (-1, 1): g.box(s * .72, 1.12, 3.2, .26, .26, .08, '#fff0c8', grad=0); g.box(s * .85, 1.05, -3.28, .22, .2, .06, '#ff3020', grad=0)
g.box(0, 2.42, 1.9, 1.3, .22, .05, '#ffc46a', grad=0); g.box(0, 2.45, -.75, .25, .05, 3.6, '#9fe0ff', grad=0)
# tricycle
p, r, g = parts('trike')
p.box(.72, .95, -.05, 1.1, .8, 1.7, W, bottom=True, taper=(1, .9)); p.box(.72, 1.95, -.2, 1.2, .1, 1.6, W); p.box(0, .85, .25, .32, .3, .7, W); r.box(.72, 1.62, .55, .95, .55, .05, GL, rx=-.15)
for x in (.2, 1.24): r.box(x, 1.6, -.85, .05, .7, .05, CH); r.box(x, 1.6, .55, .05, .7, .05, CH)
r.box(0, 1.0, -.4, .3, .14, .9, '#1c1e24'); r.cyl(0, 1.1, .78, .03, .03, .8, CH, rx=-.35, n=5); r.box(0, 1.42, .66, .7, .05, .05, '#20242a')
r.box(0, 1.35, -.2, .42, .62, .3, '#c9503a'); r.ball(0, 1.85, -.15, .16, '#2b2f38', n=8, m=5); r.box(-.12, .85, .1, .15, .2, .55, '#2f3f5f'); r.box(.12, .85, .1, .15, .2, .55, '#2f3f5f'); r.box(.75, 1.35, -.35, .4, .55, .3, '#6a8f5a'); r.ball(.75, 1.78, -.35, .14, '#7a4e34', n=6, m=4)
wheels(r, (0,), (-.75, .95), .34, .12); wheels(r, (1.32,), (-.1,), .3, .12); g.ball(0, 1.12, 1.0, .12, '#fff0c8', n=6, m=4); g.box(.72, .85, .82, .5, .08, .04, '#ffb43c', grad=0); g.box(.72, .9, -.92, .7, .1, .04, '#ff3020', grad=0)
# bus
p, r, g = parts('bus')
p.box(0, 1.75, 0, 2.5, 2.7, 10.5, W, bottom=True); r.box(0, 2.25, .1, 2.54, 1.0, 9.6, GL); r.box(0, 1.35, 0, 2.55, .22, 10.52, '#d8443a', grad=0); r.box(0, 2.1, 5.23, 2.2, 1.4, .08, GL); r.box(0, 3.2, 0, 1.6, .25, 5, '#aab0b2')
for s in (-1, 1):
    for i in range(7): r.box(s * 1.28, 2.25, -4.1 + i * 1.4, .04, 1.05, .1, '#d9dcd6'); g.box(s * 1.285, 2.2, -3.4 + i * 1.4, .02, .7, 1.0, '#ffd9a0', k=.45, grad=.3)
    g.box(s * .95, .85, 5.27, .35, .22, .06, '#fff0c8', grad=0); g.box(s * 1.0, 1.0, -5.27, .25, .4, .05, '#ff3020', grad=0)
g.box(0, 2.98, 5.27, 1.7, .26, .05, '#ffa53c', grad=0); wheels(r, (-1.12, 1.12), (-3.2, 3.4), .5)
# car
p, r, g = parts('car')
p.box(0, .72, 0, 1.75, .6, 4.1, W, bottom=True, taper=(.95, .97)); p.box(0, 1.5, -.25, 1.4, .06, 1.7, W); r.box(0, 1.22, -.25, 1.62, .55, 2.4, GL, taper=(.82, .7)); r.box(0, .5, 0, 1.78, .14, 4.14, '#1c2026')
wheels(r, (-.8, .8), (-1.3, 1.3), .33, .22)
for s in (-1, 1): g.box(s * .6, .78, 2.06, .4, .15, .05, '#fff0c8', grad=0); g.box(s * .62, .82, -2.06, .38, .14, .05, '#ff3020', grad=0)
# motorcycle and rider
p, r, g = parts('moto')
p.box(0, .82, .2, .34, .34, 1.0, W); p.box(0, 1.28, -.15, .46, .64, .32, W); r.box(0, .95, -.45, .3, .14, .7, '#1c1e24'); r.box(0, 1.28, .6, .66, .05, .05, '#20242a'); r.cyl(0, .9, .72, .03, .03, .8, CH, rx=-.35, n=5); r.box(0, 1.25, -.75, .55, .5, .5, '#e0603a')
for s in (-1, 1): r.box(s * .16, .85, .1, .16, .2, .6, '#2f3f5f'); r.box(s * .26, 1.32, .2, .1, .1, .7, '#8a5a3c', rx=.1)
r.ball(0, 1.78, -.1, .17, '#e8dcc2', n=8, m=5); wheels(r, (0,), (-.65, .8), .31, .12); g.ball(0, 1.08, .92, .1, '#fff0c8', n=6, m=4); g.box(0, .95, -1.02, .3, .08, .04, '#ff3020', grad=0)
export(sys.argv[-1], ALL)
