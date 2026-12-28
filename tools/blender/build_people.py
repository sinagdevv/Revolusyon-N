"""Four passers-by with real proportions (1.7 m, seven and a half heads), facing +z.
The game colours and poses them: vertex red = body region / 8, green = shade, uv.x = limb / 8."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import bmesh
TOP, LOW, SKIN, HAIR, BAG, SHOE = 1, 2, 3, 4, 5, 6
def loft(k, rings, region, limb=0, n=8, caps=(True, True)):
    """rings: (y, x, z, half width, half depth[, shade]) from the top down; region: number or function of y"""
    reg = region if callable(region) else lambda y: region
    P = [[(x + math.cos(i / n * math.tau) * a, y, z + math.sin(i / n * math.tau) * b) for i in range(n)] for y, x, z, a, b, *_ in rings]; uv = [(limb / 8, 0)]
    for j in range(len(rings) - 1):
        ya, yb = rings[j][0], rings[j + 1][0]; r = reg((ya + yb) / 2) / 8; sa = rings[j][5] if len(rings[j]) > 5 else 1; sb = rings[j + 1][5] if len(rings[j + 1]) > 5 else 1
        for i in range(n): q = (i + 1) % n; k.face((P[j][i], P[j][q], P[j + 1][q], P[j + 1][i]), [(r, sa, 0)] * 2 + [(r, sb, 0)] * 2, uv * 4)
    if caps[0]: k.face(P[0][::-1], (reg(rings[0][0]) / 8, 1, 0), uv * n)
    if caps[1]: k.face(P[-1], (reg(rings[-1][0]) / 8, .8, 0), uv * n)
def slab(k, x, y, z, w, h, d, region, limb=0, shade=1, rx=0):
    a = len(k.c); u = len(k.uv); k.box(x, y, z, w, h, d, (region / 8, shade, 0), grad=0, rx=rx, bottom=True); k.c[a:] = [(region / 8, shade, 0)] * (len(k.c) - a); k.uv[u:] = [(limb / 8, 0)] * (len(k.uv) - u)
def person(name, woman=False, hem=.1, skirt=False, sleeve=1.2, hair='short', bag=None):
    k = Kit(name); w = .92 if woman else 1; hip = 1.06 if woman else 1
    loft(k, [(1.475, 0, -.01, .062, .055), (1.445, 0, -.012, .135 * w, .075), (1.385, 0, -.005, .185 * w, .1), (1.26, 0, .008, .172 * w, .118 if woman else .112), (1.08, 0, .004, .138 * w, .098, .92), (.965, 0, 0, .158 * hip, .11, .82)], TOP)
    loft(k, [(.985, 0, 0, .15 * hip, .104), (.9, 0, -.008, .168 * hip, .118), (.82, 0, -.005, .15, .1, .8)], LOW)
    loft(k, [(1.53, 0, .012, .05, .052), (1.45, 0, -.005, .058, .056, .8)], SKIN, n=7, caps=(False, False))
    loft(k, [(1.725, 0, .0, .03, .035), (1.7, 0, .0, .062, .075), (1.65, 0, .004, .078, .097), (1.59, 0, .012, .073, .093), (1.54, 0, .026, .052, .07, .9), (1.505, 0, .036, .028, .04, .8)], SKIN)
    slab(k, 0, 1.597, .108, .022, .045, .03, SKIN, shade=1.0, rx=-.3)
    for s in (-1, 1): slab(k, s * .031, 1.625, .098, .026, .011, .012, HAIR); slab(k, s * .078, 1.605, .005, .014, .045, .03, SKIN, shade=.85)
    H = [(1.75, 0, -.012, .035, .045), (1.722, 0, -.012, .072, .09), (1.67, 0, -.016, .089, .1), (1.615, 0, -.036, .088, .082, .85)]
    if hair == 'short': loft(k, H + [(1.56, 0, -.048, .07, .055, .7)], HAIR)
    if hair == 'long': loft(k, H + [(1.5, 0, -.052, .092, .06, .85), (1.38, 0, -.082, .098, .045, .8), (1.27, 0, -.1, .06, .025, .6)], HAIR)
    if hair == 'bun': loft(k, H + [(1.56, 0, -.05, .065, .05, .7)], HAIR); loft(k, [(1.76, 0, -.075, .02, .02), (1.735, 0, -.08, .045, .045), (1.69, 0, -.085, .04, .04, .7)], HAIR, n=6)
    if hair == 'cap': loft(k, H + [(1.57, 0, -.048, .068, .05, .7)], lambda y: BAG if y > 1.64 else HAIR); slab(k, 0, 1.672, .125, .13, .014, .1, BAG, rx=.12)
    for i, s in enumerate((-1, 1)):
        x = s * .088 * hip; f = 1.0 if hem < .4 else .92
        loft(k, [(.93, x * .95, -.004, .086, .1), (.8, x, .002, .086 * f, .094 * f), (.66, x, .006, .073 * f, .08 * f), (.55, x, .008, .06, .066, .95), (.49, x, .01, .056, .062, .9), (.43, x, .002, .054, .06, .92), (.33, x, -.008, .053 if hem > .3 else .057, .058, .95), (.2, x, -.006, .04 if hem > .15 else .052, .044 if hem > .15 else .055), (hem if hem < .15 else .1, x, -.004, .032 if hem > .15 else .052, .036 if hem > .15 else .058, .85)], lambda y: LOW if y > hem and not skirt else SKIN, 1 + i, n=7)
        loft(k, [(.115, x, -.008, .036, .046), (.075, x, .02, .043, .085), (.035, x, .045, .048, .125), (.0, x, .045, .048, .128, .7)], SHOE, 1 + i, n=7)
        X = s * .195 * w
        loft(k, [(1.44, X * .9, -.008, .035, .04), (1.405, X * 1.02, -.008, .056, .058), (1.3, X * 1.1, -.008, .05, .054), (1.19, X * 1.14, -.01, .044 if sleeve < 1.25 else .037, .046 if sleeve < 1.25 else .04), (1.14, X * 1.16, -.01, .036, .039, .92), (1.07, X * 1.18, -.004, .036, .039), (.9, X * 1.2, .004, .024, .028), (.86, X * 1.2, .008, .026, .038), (.76, X * 1.19, .016, .017, .03, .85)], lambda y: TOP if y > sleeve else SKIN, 3 + i, n=6)
    if skirt: loft(k, [(.98, 0, 0, .152 * hip, .108), (.86, 0, -.004, .182, .13), (.68, 0, 0, .2, .15, .9), (.46, 0, .002, .222, .172, .75)], LOW, caps=(False, True))
    if bag == 'back': slab(k, 0, 1.24, -.175, .27, .38, .14, BAG); slab(k, 0, 1.16, -.255, .2, .19, .05, BAG, shade=.8); [slab(k, s * .105, 1.32, .108, .035, .26, .02, BAG, shade=.7) for s in (-1, 1)]
    if bag == 'tote': slab(k, -.275, .84, 0, .09, .28, .3, BAG); slab(k, -.215, 1.18, .03, .022, .44, .025, BAG, shade=.7)
    o = k.build(); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0004); b.normal_update(); b.to_mesh(o.data); b.free()
    for p in o.data.polygons: p.use_smooth = True
    # normals must point outwards whatever the ring direction was
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
start()
person('walker_0', hem=.1, hair='short')
person('walker_1', hem=.52, hair='cap', bag='back')
person('walker_2', woman=True, hem=.1, hair='long', sleeve=1.27, bag='tote')
person('walker_3', woman=True, hem=.5, skirt=True, hair='bun', sleeve=1.3)
u = Kit('umbrella'); u.cyl(.23, 1.68, .33, .012, .012, .9, '#c9cdc8', n=5); u.cyl(.15, 2.12, .16, .56, .04, .24, '#ffffff', n=10); u.build()
export(sys.argv[-1], [])
