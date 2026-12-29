"""The front of a small coffee shop at night, between the eskinita and the barangay. The camera comes in from +z and stops before the shop front at z = 0. The two neon signs in its windows are the menu; it leaves by turning right and walking down the street, towards +x."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from street import *
start(); S = Street(); K, G, W = S.solid, S.glow, S.wires
WOOD, DARK, CREAM, GREEN, BRASS, FRAME = '#8a5432', '#3a2519', '#e9d9b8', '#2c5a4c', '#c8923e', '#16211f'
def plant(x, y, z, k=1, pot=None):
    K.cyl(x, y + .16 * k, z, .15 * k, .2 * k, .32 * k, pot or R.choice(['#a8543a', '#d8d2c0', '#3b5f58']), n=10)
    for i in range(7): a = i * 2.4; K.box(x + math.cos(a) * .13 * k, y + (.62 + (i % 3) * .1) * k, z + math.sin(a) * .13 * k, .1 * k, .62 * k, .03 * k, R.choice(['#2f6a48', '#4a8a52', '#275a44', '#6f9a4a']), ry=-a, rx=.45, rz=.2, taper=(.15, 1))
def lampshade(x, y, z, r=.2, drop=1.0): W.wire((x, y + drop, z), (x, y, z), 0, r=.012, n=2); K.cyl(x, y, z, r, r * .35, r * .8, '#23312e', n=14); G.ball(x, y - r * .42, z, r * .42, '#ffd9a0', n=10, m=6, k=2.4)
def cup(x, y, z, k=1): K.cyl(x, y + .035 * k, z, .038 * k, .05 * k, .07 * k, '#f3ead9', n=12); K.cyl(x, y + .004, z, .075 * k, .075 * k, .008, '#e2d6c0', n=14); K.cyl(x, y + .071 * k, z, .044 * k, .044 * k, .004, '#4a2414', n=12, caps=True)
def chair(x, z, ry, c=WOOD):
    with at(x, 0, z, ry):
        K.box(0, .46, 0, .42, .045, .42, c); [K.box(a * .18, .23, b * .18, .04, .46, .04, '#1c1e20', rx=b * .05, rz=-a * .05) for a in (-1, 1) for b in (-1, 1)]; [K.box(a * .18, .72, -.2, .04, .52, .035, '#1c1e20', rx=-.1) for a in (-1, 1)]; [K.box(0, .74 + i * .13, -.22 - i * .012, .38, .07, .03, c, rx=-.1) for i in range(2)]
def table(x, z, r=.36):
    K.cyl(x, .74, z, r, r, .045, WOOD, n=20); K.cyl(x, .37, z, .03, .03, .72, '#1c1e20', n=8); K.cyl(x, .02, z, .24, .2, .035, '#1c1e20', n=16)
# --- the building: two storeys, dark green shop front below, warm plaster above
WID, TOP = 9.6, 7.4
K.box(0, 5.55, -1.6, WID, 3.7, 3.2, '#c98a62', grad=.32); K.box(0, 3.62, .06, WID + .2, .2, .36, CREAM, grad=0); K.box(0, 7.42, .08, WID + .4, .24, .6, CREAM, grad=0); K.box(0, 7.75, -.1, WID + .1, .5, .3, '#b0714e')
for s in (-1, 1): K.box(s * (WID / 2 - .16), 1.8, .02, .34, 3.6, .5, GREEN, grad=.3); K.box(s * (WID / 2 - .16), .2, .06, .42, .4, .6, '#1f4238')
# upstairs: capiz windows, a balcony full of plants, washing
for x in (-3.3, 0, 3.3):
    S.window(x, 5.55, 1.5, 1.75, x != 0, '#5a3524'); [K.box(x - .75 + i * .3, 5.55, .13, .035, 1.75, .04, '#5a3524') for i in range(6)]; [K.box(x, 4.95 + i * .4, .13, 1.5, .03, .04, '#5a3524') for i in range(4)]
    for s in (-1, 1): K.box(x + s * 1.0, 5.55, .1, .42, 1.8, .06, GREEN, ry=s * .22); [K.box(x + s * 1.0, 4.85 + i * .17, .14, .34, .04, .05, '#234a3e', ry=s * .22, rx=.4) for i in range(9)]
K.box(0, 4.18, .55, 8.4, .12, 1.0, CREAM); K.box(0, 5.0, 1.0, 8.4, .06, .06, FRAME); [K.box(-4.15 + i * .2, 4.6, 1.0, .025, .8, .025, FRAME) for i in range(43)]
for x in (-3.7, -2.4, -1.3, 1.2, 2.6, 3.8): plant(x, 4.24, .72, R.uniform(.7, 1.05))
# --- the shop front: glass left and right of an open double door, everything inside lit
Z = -.12; IN = -3.1
K.box(0, .06, -1.6, 9, .12, 3.2, '#6b4a35', grad=0); K.box(0, 3.5, -1.6, 9, .1, 3.2, '#4a3428', bottom=True, grad=0); [K.box(s * 4.45, 1.8, -1.6, .1, 3.5, 3.0, '#a5674a') for s in (-1, 1)]
G.box(0, 1.8, IN, 9, 3.6, .1, '#e0935a', k=.62, grad=.45); [K.box(-4.4 + i * .3, .62, IN + .08, .27, 1.05, .05, '#5a3a28', grad=.2) for i in range(30)]
# back wall: shelves of jars and cups, a big menu board, the bar with its machine and grinder
for s in (-1, 1):
    for r in range(3):
        y = 1.62 + r * .52; K.box(s * 3.0, y, IN + .24, 2.3, .05, .32, WOOD)
        for i in range(9):
            x = s * 3.0 - 1.02 + i * .255
            if (i + r) % 3 == 0: cup(x, y + .03, IN + .26, 1.4)
            elif (i + r) % 3 == 1: K.cyl(x, y + .16, IN + .24, .075, .075, .26, R.choice(['#7a4a2a', '#c8a070', '#3f6a58', '#b8503a']), n=10); K.cyl(x, y + .305, IN + .24, .06, .06, .035, BRASS, n=10)
            else: K.box(x, y + .15, IN + .24, .15, .24, .12, R.choice(['#b8503a', '#e0b060', '#3f6a58', '#e9d9b8']))
K.box(0, 2.45, IN + .1, 2.5, 1.35, .06, '#141a18'); K.box(0, 2.45, IN + .06, 2.66, 1.5, .06, WOOD); K.text('KAPE', -.62, 2.88, IN + .15, .34, .01, CREAM)
for i in range(5): y = 2.62 - i * .17; K.box(-.72, y, IN + .14, .8, .035, .01, '#cfc6b0', grad=0); K.box(.72, y + .16, IN + .14, .75, .035, .01, '#cfc6b0', grad=0); K.box(1.12, y + .16, IN + .145, .14, .035, .01, BRASS, grad=0)
K.box(0, .62, -2.25, 6.6, 1.12, .6, GREEN, grad=.35); K.box(0, 1.2, -2.2, 6.8, .07, .76, WOOD); [K.box(-3.1 + i * .62, .62, -1.94, .5, .86, .03, '#3a7060', grad=.25) for i in range(11)]
with at(1.75, 1.24, -2.25): # espresso machine
    K.box(0, .3, 0, 1.0, .46, .5, '#c9cdc8'); K.box(0, .56, 0, 1.04, .07, .54, '#b8503a'); K.box(0, .1, .06, .95, .06, .46, '#3a4044'); [K.cyl(a, .06 + .13, .2, .05, .05, .1, '#23272a', n=8) for a in (-.25, .25)]; [K.box(a, .15, .33, .035, .035, .22, '#23272a') for a in (-.25, .25)]; [cup(a, .12, .2, 1) for a in (-.25, .25)]; [cup(-.38 + i * .15, .6, 0, 1.1) for i in range(6)]
with at(2.75, 1.24, -2.25): K.box(0, .16, 0, .24, .32, .28, '#23272a'); K.cyl(0, .46, 0, .1, .17, .28, '#a5673a', n=12)
with at(-1.6, 1.24, -2.15): # cake counter
    G.box(0, .3, -.02, 1.35, .5, .36, '#ffe0a8', k=.4); K.box(0, .57, 0, 1.45, .04, .46, BRASS); K.box(0, .02, 0, 1.45, .05, .46, BRASS); [K.box(-.48 + i * .24, .15, .18, .17, .13, .05, R.choice(['#8a4a26', '#e0a860', '#c8505a', '#f0dcb8'])) for i in range(5)]; [K.box(-.48 + i * .24, .4, .18, .17, .1, .05, R.choice(['#8a4a26', '#e0a860', '#6a8a4a'])) for i in range(5)]
for x in (-3.4, -2.3, -.9, .9, 2.3, 3.4): lampshade(x, 2.72, -1.5, .19, .75)
for x, z in ((-3.35, -1.05), (3.35, -1.05)): table(x, z, .33); chair(x - .55, z, math.pi / 2, '#b8503a'); chair(x + .55, z, -math.pi / 2, '#b8503a'); cup(x - .1, .765, z)
# frames, kick plates, the lintel with the name, and the awning
for s in (-1, 1):
    x = s * 2.78; K.box(x, .34, Z + .02, 3.36, .56, .16, GREEN, grad=.3); [K.box(x - 1.12 + i * .75, .34, Z + .11, .6, .36, .02, '#3a7060', grad=.2) for i in range(4)]; K.box(x, .64, Z + .06, 3.4, .06, .3, WOOD)
    [K.box(x + a * 1.66, 1.75, Z, .09, 2.4, .13, FRAME) for a in (-1, 1)]; K.box(x, 2.95, Z, 3.4, .09, .13, FRAME); [K.box(x - 1.24 + i * .83, 3.1, Z, .06, .3, .1, FRAME) for i in range(4)]; K.box(x, 3.24, Z, 3.4, .07, .13, FRAME)
    with at(s * .98, 0, Z, s * -1.15): K.box(s * -.45, 1.42, 0, .09, 2.8, .07, GREEN); K.box(s * .42, 1.42, 0, .09, 2.8, .07, GREEN); K.box(0, .4, 0, .9, .75, .06, GREEN); K.box(0, 2.78, 0, .95, .1, .07, GREEN); K.cyl(s * -.34, 1.35, .07, .02, .02, .5, BRASS, n=8)
K.box(0, 3.42, .1, WID - .3, .36, .24, GREEN, grad=.15); K.text('KAPIHAN SA KANTO', 0, 3.48, .235, .36, .03, '#f6d9a0', spacing=1.12)
for i in range(30): K.box(-WID / 2 + .3 + (i + .5) * .3, 3.12, .62, .3, .03, 1.0, CREAM if i % 2 else '#b8402e', rx=.42, grad=0); K.box(-WID / 2 + .3 + (i + .5) * .3, 2.86, 1.08, .3, .17, .02, CREAM if i % 2 else '#b8402e', grad=.1)
# --- outside: two tables on the pavement, a chalkboard, crates, a scooter, plants, bulbs on a wire
K.box(0, .0, 1.5, 16, .16, 3.4, '#6f726e', grad=0); K.box(0, .0, 3.24, 16, .2, .12, '#9a9c94', grad=0)
for s in (-1, 1): table(s * 3.1, 1.75); chair(s * 3.1 - .62, 1.8, math.pi / 2); chair(s * 3.1 + .62, 1.72, -math.pi / 2); cup(s * 3.1 - .13, .765, 1.8, 1.15); cup(s * 3.1 + .14, .765, 1.7, 1.15); G.ball(s * 3.1, .83, 1.62, .035, '#ffcf7a', n=8, m=5, k=2.4)
for x, z, k in ((-4.75, .55, 1.6), (4.75, .55, 1.7), (-1.28, .42, 1.0), (1.28, .42, 1.0), (-5.4, 1.3, 1.1), (5.5, 1.2, 1.15)): plant(x, .08, z, k)
with at(-1.55, .08, 1.35, .3): K.box(0, .5, .12, .62, 1.0, .04, WOOD, rx=-.16); K.box(0, .52, .145, .5, .8, .035, '#141a18', rx=-.16); K.box(0, .5, -.12, .62, 1.0, .04, WOOD, rx=.16); [K.box(-.02, .74 - i * .13, .2 - i * .02 + .02, .34 - (i % 2) * .1, .03, .012, CREAM, rx=-.16, grad=0) for i in range(4)]
with at(5.9, .08, 2.0, -.7): # scooter
    for q in (-.55, .6): K.cyl(0, .24, q, .24, .24, .13, '#15171a', n=16, rz=math.pi / 2); K.cyl(0, .24, q, .12, .12, .14, '#c9cdc8', n=12, rz=math.pi / 2)
    K.box(0, .38, 0, .34, .12, .75, '#d8b04a'); K.box(0, .62, -.42, .36, .4, .62, '#d8b04a', taper=(.8, .8)); K.box(0, .86, -.38, .32, .1, .68, '#2a1c16'); K.box(0, .72, .5, .38, .78, .1, '#d8b04a', rx=-.28); K.box(0, 1.12, .43, .62, .05, .06, '#23272a'); G.ball(0, 1.02, .52, .09, '#fff0c8', n=10, m=6, k=1.2)
# neighbours either side, poles, wires, bulbs
for s in (-1, 1):
    with at(s * 8.6, 0, -.7): S.building(6.6, 6, 9.4 + s, lit=.4)
    with at(s * 15, 0, -1.2): S.building(6, 6, 12, lit=.4)
with at(0, 0, -9): S.building(13, 6, 14, lit=.5, shops=False)
A = S.pole(-6.1, 3.0, 8.6); B = S.pole(6.6, 3.0, 8.6); S.tangle(A, B, .7); C = S.pole(-15, 3.4, 8.6); S.tangle(C, A, .8)
for (a, b, n) in (((-6.1, 5.0, 3.0), (0, 4.0, 1.05), 12), ((0, 4.0, 1.05), (6.6, 5.0, 3.0), 12)):
    W.wire(a, b, .45, r=.012); [G.ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 1.8 * t * (1 - t) - .09, a[2] + (b[2] - a[2]) * t, .055, '#ffcf7a', n=8, m=5, k=2.3) for t in [(k + .5) / n for k in range(n)]]
S.bunting((-6.1, 7.0, 3.0), (6.6, 7.0, 3.0), .8, 20)
# --- the street to the right: the camera turns and walks along it, so it needs both sides and an end
K.box(24, .0, 1.2, 32, .16, 3.4, '#6f726e', grad=0); K.box(24, .0, 2.94, 32, .2, .12, '#9a9c94', grad=0); K.box(25, .0, 12.2, 32, .16, 2.4, '#6f726e', grad=0); K.box(25, .0, 11.0, 32, .2, .12, '#9a9c94', grad=0)
for x, w, h in ((21.6, 6.6, 9), (28.6, 6.8, 12), (35.8, 7, 10)):
    with at(x, 0, -1.0): S.building(w, 6, h, lit=.6)
for x, w, h in ((12.5, 7, 10), (19.8, 7, 12.5), (27, 6.8, 9), (34.4, 7.4, 11)):
    with at(x, 0, 13.2, math.pi): S.building(w, 6, h, lit=.6)
with at(43, 0, 6.5, -math.pi / 2): S.building(16, 6, 12, lit=.75)
S.stall(13.2, 2.0, .15); S.stall(20.5, 2.1, -.1); S.stall(17, 11.7, math.pi); S.stall(27.5, 2.1, .1); S.tree(24.2, 2.2, 5, 1.7); S.tree(11.2, 12, 5, 1.7)
D = S.pole(16.5, 2.8, 8.6); F = S.pole(26.5, 2.8, 8.6); S.tangle(B, D, .8); S.tangle(D, F, .8); S.lamp(22.6, 11.6, math.pi); S.lamp(31.5, 2.6)
for x in (11.5, 17.5, 23.5, 30): S.bunting((x, 6.6, -.6), (x + 1.2, 6.9, 12.8), .75, 22)
# --- the two signs: neon tubing on a dark board hung in each window
def blunt(k, word, x, y, z, size, tube, spacing, res):
    """bent tubing runs to long spikes at sharp corners (the A, the N): pull those points back to the line of the letter"""
    cu = bpy.data.curves.new('o', 'FONT'); cu.font = bpy.data.fonts.load(f'{HERE}/fonts/BebasNeue-Regular.ttf', check_existing=True); cu.body = word; cu.size = size; cu.align_x = cu.align_y = 'CENTER'; cu.space_character = spacing; cu.resolution_u = res; cu.fill_mode = 'NONE'
    o = bpy.data.objects.new('o', cu); bpy.context.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); E = [(me.vertices[e.vertices[0]].co.copy(), me.vertices[e.vertices[1]].co.copy()) for e in me.edges]; bpy.data.objects.remove(o); assert E
    for i, (vx, vy, vz) in enumerate(k.v):
        px, py = vx - x, vy - y; best = None
        for a, b in E:
            dx, dy = b.x - a.x, b.y - a.y; t = max(0, min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy or 1))); qx, qy = a.x + dx * t, a.y + dy * t; d = math.hypot(px - qx, py - qy)
            if best is None or d < best[0]: best = (d, qx, qy)
        d, qx, qy = best
        if d > tube * 1.4: f = tube * 1.4 / d; k.v[i] = (x + qx + (px - qx) * f, y + qy + (py - qy) * f, vz)
def neon(name, x, word, col, w):
    k = Kit(name); k.text(word, x, 1.86, .2, .82, 0, col, tube=.026, spacing=1.08, res=5); blunt(k, word, x, 1.86, .2, .82, .026, 1.08, 5); y = 1.86; X, Y = w / 2, .5
    for a, b in (((-X, -Y), (X, -Y)), ((X, -Y), (X, Y)), ((X, Y), (-X, Y)), ((-X, Y), (-X, -Y))):   # the frame is one more tube, bevelled so it stays sharp
        dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy); k.box(x + (a[0] + b[0]) / 2, y + (a[1] + b[1]) / 2, .2, (L if dx else .034), (L if dy else .034), .034, col, grad=0, jitter=0)
    K.box(x, y, .1, w + .16, 1.16, .05, '#0b0f12', grad=0); [K.box(x + a * w * .36, 2.72, .1, .018, .75, .018, '#0b0d14') for a in (-1, 1)]; return k
signs = [neon('sign_hintayan', -2.78, 'HINTAYAN', '#6fe6d2', 2.72), neon('sign_suntukan', 2.78, 'SUNTUKAN', '#ff5a48', 2.72)]
export(sys.argv[-1], [*S.kits, *signs])
