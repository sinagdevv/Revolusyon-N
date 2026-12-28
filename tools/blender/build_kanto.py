"""Arena: Kanto ni Mang Romy, a street corner at dusk. The fight happens along x at z = 0; the game parks jeepneys and tricycles in the gaps."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from street import *
start(); S = Street(); K, G, W = S.solid, S.glow, S.wires
def slab(x0, z0, x1, z1): K.box((x0 + x1) / 2, .09, (z0 + z1) / 2, abs(x1 - x0), .18, abs(z1 - z0), '#8b8c88')
# right: Mang Romy's building on the corner, green, half finished on top, with its banner over the grill
slab(6.5, -40, 30, -6.2); slab(-30, -40, -5.5, -7.2)
with at(13.2, 0, -8.4): S.building(12, 9, 9.2, lit=.75, wall='#3f9a80', signs=False)
with at(7.18, 0, -13, -math.pi / 2): S.building(9, 5, 9.2, lit=.6, wall='#3f9a80')
with at(13.2, 9.2, -8.4): [K.box(-5 + i * 2, .8, -.2 - (i % 2) * .3, .35, 1.6 + (i % 3) * .5, .35, '#8d8f8c') for i in range(6)]
K.box(10.2, 5.5, -7.7, 6.7, 3.45, .16, '#1a2028'); S.sheetH.quad(10.2, 5.5, -7.6, 6.5, 3.25, cellH(18)); [G.box(8 + i * 2.2, 7.45, -7.2, .5, .12, .25, '#ffe9c4', k=1.6) for i in range(3)]
for i in range(16): K.box(7.4 + i * .5, 3.35, -6.9, .5, .06, 2.6, '#c8382e' if i % 2 else '#f0e6d2', rx=.24, grad=0)
for x in (7.4, 11.2, 15): K.cyl(x, 1.55, -5.7, .05, .05, 3.1, '#5a636a', n=6)
with at(9.6, 0, -6.0): K.box(0, .8, 0, 2.6, .12, .8, '#39332f'); [K.box(s * 1.15, .4, 0, .08, .8, .6, '#39332f') for s in (-1, 1)]; G.box(0, .87, 0, 2.4, .05, .62, '#ff6a24', k=1.5); [K.box(-1.05 + i * .14, .95, 0, .035, .04, .85, '#a34a22') for i in range(16)]
[S.solid.cyl(12.4 + i * 1.3, .24, -5.6, .2, .15, .48, CLOTH[i % 6], n=10) for i in range(4)]
# left: pawnshop block and the low shops running into the distance
with at(-12.6, 0, -9.4): S.building(13, 9, 7.6, lit=.7, wall='#8fb8ad')
with at(-6.28, 0, -14.4, math.pi / 2): S.building(9, 5, 7.6, lit=.6, wall='#8fb8ad')
S.sheetH.quad(-9.2, 6.0, -9.1, 5.2, 2.6, cellH(3))
for i in range(4):
    z = -21 - i * 9.5
    with at(8.2, 0, z, -math.pi / 2): S.building(9.2, 8, R.uniform(6.5, 12), lit=.55)
    with at(-7.2, 0, z, math.pi / 2): S.building(9.2, 8, R.uniform(6.5, 12), lit=.55)
with at(0, 0, -58): S.building(26, 6, 13, lit=.6)
for s in (-1, 1):
    for i in range(2):
        with at(s * (24 + i * 1.2), 0, -4 + i * 10, -s * math.pi / 2): S.building(9.6, 7, 8 + i * 2, lit=.6)
# poles and far too many wires
A = S.pole(6.0, -6.6, 9.5); B = S.pole(-5.3, -7.6, 9.2); C = S.pole(-19, -6.8, 9.2); D = S.pole(20, -5.8, 9.4); prevA, prevB = A, B
S.tangle(A, B, 1.0); S.tangle(B, C, 1.2); S.tangle(A, D, 1.2); S.tangle(A, B, 1.6); S.tangle(C, D, 2.0)
for i in range(4): a, b = S.pole(6.6, -16 - i * 10, 9), S.pole(-5.7, -17 - i * 10, 9); S.tangle(prevA, a, .9); S.tangle(prevB, b, .9); prevA, prevB = a, b; S.bunting((6.6, 7, -13 - i * 10), (-5.7, 7, -14 - i * 10), 1.2)
S.lamp(-8.2, -7.4, 0); S.lamp(16.8, -6.2, 0); S.stall(-15.5, -6.6, .1); S.stall(-11.4, -6.9, -.15); S.tree(-18, -8, 6.5, 2.2); S.tree(19.2, -8, 6, 2)
S.bunting((6, 7.6, -6.4), (-5.3, 7.4, -7.3), 1.1, 26)
with at(4.6, 0, -8.8, -.4): K.box(0, .55, 0, .06, 1.1, .5, '#e0b030'); S.sheetH.quad(.05, .78, 0, .9, .45, cellH(31), ry=math.pi / 2, both=True)
export(sys.argv[-1], S.kits)
