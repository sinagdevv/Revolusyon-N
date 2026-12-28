"""Stand-ins for the fighters Revolusyon-U doesn't have yet: a finished fighter with other hair, clothes, build and props.
Same bones and clips as the real one, so a finished model can replace a stand-in without touching the game.
Works on rest-pose mesh data in Blender axes: x to the fighter's left, -y forward, z up, metres."""
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector, Matrix
BASE = {'TomasTagay': 'BoyBakal', 'Hoardencia': 'Marites', 'MayorBulsa': 'BoyBakal'}
mx = 'mixamorig:'
def ob(n): return next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.split('_', 1)[1] == n)
def drop(*names):
    for n in names:
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.split('_', 1)[1] == n]: bpy.data.objects.remove(o)
def srgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def material(name, img):
    m = bpy.data.materials.new('XX_' + name); m.use_nodes = True; m['img'] = img.name; return m
def dye(o, name, colour, tex, keep=1.0, faces=None):
    """repaints a part: the old painting's light and dark, in a new colour. keep 0..1 is how much of it survives"""
    src = bpy.data.images.load(tex, check_existing=True); w, h = src.size; a = np.empty(w * h * 4, np.float32); src.pixels.foreach_get(a); a = a.reshape(-1, 4); L = a[:, :3] @ np.array([.3, .59, .11]); used = L[L > .03]; L = np.clip(L / max(.05, np.median(used)), .35, 1.7) ** keep
    a[:, :3] = np.clip(srgb(colour)[None] * L[:, None], 0, 1); a[:, 3] = 1; im = bpy.data.images.new('T_' + name, w, h); im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(bpy.app.tempdir, name + '.png'); im.file_format = 'PNG'; im.save(); im.pack(); m = material(name, im); put(o, m, faces); return m
def put(o, m, faces=None):
    if faces is None: o.data.materials.clear(); o.data.materials.append(m); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); return
    o.data.materials.append(m); k = len(o.data.materials) - 1
    for f in o.data.polygons:
        if faces(f): f.material_index = k
def bone_of(o):
    """each vertex's strongest bone"""
    names = {g.index: g.name.replace(mx, '') for g in o.vertex_groups}; return [names[max(v.groups, key=lambda g: g.weight).group] if v.groups else '' for v in o.data.vertices]
def warp(o, fn):
    """moves every vertex, and every face shape with it"""
    for b in (o.data.shape_keys.key_blocks if o.data.shape_keys else [o.data]):
        for p in (b.data if o.data.shape_keys else o.data.vertices): p.co = fn(p.co.copy())
    if o.data.shape_keys:
        for v, p in zip(o.data.vertices, o.data.shape_keys.key_blocks[0].data): v.co = p.co
    o.data.update()
def swell(o, d, where=lambda v: True):
    N = [v.normal.copy() for v in o.data.vertices]; W = [where(v) for v in o.data.vertices]
    for v, n, w in zip(o.data.vertices, N, W): v.co += n * d * float(w)
    o.data.update()
def cut(o, gone):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if gone(f.calc_center_median())], context='FACES'); bm.to_mesh(o.data); bm.free(); o.data.update()
def slice_z(o, z, above):
    """a clean straight hem: keeps what is above (or below) height z"""
    bm = bmesh.new(); bm.from_mesh(o.data); g = bm.verts[:] + bm.edges[:] + bm.faces[:]; bmesh.ops.bisect_plane(bm, geom=g, plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_inner=above, clear_outer=not above); bm.to_mesh(o.data); bm.free(); o.data.update()
def follow(o, skin):
    """each loose bead takes the bone weights of the cloth right under its centre, so it moves with it and keeps its shape"""
    from mathutils.kdtree import KDTree
    k = KDTree(len(skin.data.vertices)); [k.insert(v.co, v.index) for v in skin.data.vertices]; k.balance(); names = {g.index: g.name for g in skin.vertex_groups}; o.vertex_groups.clear()
    bm = bmesh.new(); bm.from_mesh(o.data); left = set(bm.verts)
    while left:
        todo = [left.pop()]; bead = []
        while todo:
            v = todo.pop(); bead.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in left: left.discard(w); todo.append(w)
        c = sum((v.co for v in bead), Vector()) / len(bead)
        for g in skin.data.vertices[k.find(c)[1]].groups: (o.vertex_groups.get(names[g.group]) or o.vertex_groups.new(name=names[g.group])).add([v.index for v in bead], g.weight, 'REPLACE')
    bm.free()
def crown(m, head, colour, lift=0, name='Crown', back=0):
    """the top of a skull that a helmet used to hide"""
    P = [v.co for v in head.data.vertices]; top = max(p.z for p in P); rim = [p for p in P if p.z > top - .03]; cx = 0; ys = [p.y for p in rim]; cy = (max(ys) + min(ys)) / 2; rx = max(abs(p.x) for p in rim) + lift; ry = (max(ys) - min(ys)) / 2 + lift
    m.begin(name, 'Head'); m.ball((cx, cy + back, top - .022), (rx, ry, .062 + lift), colour, n=24); m.end(); return top, cy, rx, ry
def borrow(fighter, names, art):
    """takes parts from another fighter's file, bound to this one's bones"""
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); before = set(bpy.data.objects); acts = set(bpy.data.actions); mats = set(bpy.data.materials)
    bpy.ops.import_scene.fbx(filepath=f'{art}/{fighter}/{fighter}.fbx'); got = []
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.type == 'MESH' and o.name.split('.')[0].split('_', 1)[1] in names:
            for m in o.modifiers:
                if m.type == 'ARMATURE': m.object = arm
            o.parent = arm; o.matrix_parent_inverse = Matrix(); got.append(o)
        else: bpy.data.objects.remove(o)
    for a in [a for a in bpy.data.actions if a not in acts]: bpy.data.actions.remove(a)
    return got
class Model:
    """simple solids in flat colours, each fixed to one bone"""
    def __init__(s): s.sw = []
    def swatch(s, c):
        if c not in s.sw: s.sw.append(c)
        return ((s.sw.index(c) % 8 + .5) / 8, (s.sw.index(c) // 8 + .5) / 8)
    def begin(s, name, bone): s.name, s.bone, s.bm = name, bone, bmesh.new(); s.uv = s.bm.loops.layers.uv.new('UVMap'); s.at = Matrix()
    def _done(s, geom, col, M, smooth):
        u = s.swatch(col); fs = {f for v in geom for f in v.link_faces}
        for v in geom: v.co = s.at @ (M @ v.co)
        for f in fs:
            f.smooth = smooth
            for l in f.loops: l[s.uv].uv = u
    def box(s, p, size, col, rot=(0, 0, 0), bevel=0):
        g = bmesh.ops.create_cube(s.bm, size=1)['verts']; M = Matrix.Translation(p) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((*size, 1)); s._done(g, col, M, False)
    def ball(s, p, r, col, rot=(0, 0, 0), n=14):
        r = r if isinstance(r, tuple) else (r, r, r); g = bmesh.ops.create_uvsphere(s.bm, u_segments=n, v_segments=max(6, n * 2 // 3), radius=1)['verts']; s._done(g, col, Matrix.Translation(p) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((*r, 1)), True)
    def cyl(s, p, q, r0, r1, col, n=14):
        p, q = Vector(p), Vector(q); d = q - p; g = bmesh.ops.create_cone(s.bm, cap_ends=True, segments=n, radius1=r0, radius2=r1, depth=d.length)['verts']; s._done(g, col, Matrix.Translation((p + q) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), True)
    def ring(s, p, R, r, col, rot=(0, 0, 0), n=22, m=8, squash=1):
        M = Matrix.Translation(p) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X'); V = [[s.bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * squash * math.sin(b))) for b in (j / m * math.tau for j in range(m))] for a in (i / n * math.tau for i in range(n))]
        for i in range(n):
            for j in range(m): s.bm.faces.new((V[i][j], V[(i + 1) % n][j], V[(i + 1) % n][(j + 1) % m], V[i][(j + 1) % m]))
        s._done([v for r_ in V for v in r_], col, M, True)
    def end(s):
        arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces[:]); s.bm.normal_update(); me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free(); o = bpy.data.objects.new('XX_' + s.name, me); bpy.context.scene.collection.objects.link(o); o.parent = arm
        o.vertex_groups.new(name=mx + s.bone).add(range(len(me.vertices)), 1, 'REPLACE'); o.modifiers.new('Armature', 'ARMATURE').object = arm; me.materials.append(bpy.data.materials.get('XX_Paint') or bpy.data.materials.new('XX_Paint')); return o
    def paint(s):
        a = np.ones((64, 64, 4), np.float32) * .5
        for i, c in enumerate(s.sw): a[i // 8 * 8:i // 8 * 8 + 8, i % 8 * 8:i % 8 * 8 + 8, :3] = srgb(c)
        im = bpy.data.images.new('T_Paint', 64, 64); im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(bpy.app.tempdir, 'Paint.png'); im.file_format = 'PNG'; im.save(); im.pack(); bpy.data.materials['XX_Paint']['img'] = im.name
def outline(names, d=.0035):
    """the inked edge: the same part turned inside out and a little bigger"""
    ink = next(m for m in bpy.data.materials if m.name.split('_', 1)[-1].split('.')[0] == 'Ink')
    for n in names:
        o = ob(n); c = o.copy(); c.data = o.data.copy(); c.name = 'XX_Ink_' + n; bpy.context.scene.collection.objects.link(c); swell(c, d); c.data.flip_normals(); c.data.materials.clear(); c.data.materials.append(ink); c.data.polygons.foreach_set('material_index', [0] * len(c.data.polygons))
def grip():
    """where the base fighter's weapon is held, and which way it points"""
    P = np.array([v.co for v in ob('Prop_Pipe').data.vertices]); c = P.mean(0); d = np.linalg.svd(P - c, full_matrices=False)[2][0]; h = Vector(bpy.data.objects[next(o.name for o in bpy.data.objects if o.type == 'ARMATURE')].data.bones[mx + 'RightHand'].tail_local); d = Vector(d); far = max(P, key=lambda p: (Vector(p) - h).length); d = d if d.dot(Vector(far) - h) > 0 else -d; return Vector(c) + d * (h - Vector(c)).dot(d), d
def face_things(head):
    """front of the face, from the head mesh: (nose tip, eye height)"""
    P = [v.co for v in head.data.vertices]; e = [v.co for v in ob('Eyes').data.vertices]; z = sum(v.z for v in e) / len(e); y = min(v.y for v in e); nose = min((p for p in P if abs(p.x) < .02 and z - .07 < p.z < z), key=lambda p: p.y); return nose.copy(), z, y
def scalp(name, head, colour, line, d=.012):
    """close-cropped hair: the top and back of the head, lifted"""
    c = head.copy(); c.data = head.data.copy(); c.name = 'XX_' + name; bpy.context.scene.collection.objects.link(c)
    if c.data.shape_keys: c.shape_key_clear()
    cut(c, lambda p: not line(p)); swell(c, d); return c

def tomas(art):
    T = f'{art}/BoyBakal/Textures/T_'; g, d = grip(); drop('Helmet', 'Bandana', 'Hair', 'Rope', 'Rosary', 'Prop_Pipe', 'Prop_Cigarette', 'Prop_CigPack', 'Prop_Bottle', *[o.name.split('_', 1)[1] for o in list(bpy.data.objects) if '_Ink_' in o.name and 'Head' not in o.name and 'Body' not in o.name])
    for n in ('Vest', 'Tank'): dye(ob(n), 'Jersey', '#8e2338', T + 'Cloth.png', .12)
    dye(ob('Pants'), 'Jeans', '#42607f', T + 'Cloth.png', .8)
    for n in ('Gloves', 'Cuffs'): dye(ob(n), 'Hands', '#a5673f', T + 'Gear.png', .08)
    for n in ('Boots', 'Soles'): dye(ob(n), 'Shoes', '#d9cfb8', T + 'Gear.png', .35)
    swell(ob('Body'), .012); [swell(ob(n), .016) for n in ('Vest', 'Tank', 'Gloves', 'Cuffs')]; swell(ob('Pants'), .01)
    m = Model(); nose, ez, ey = face_things(ob('Head')); hy = nose.y; crown(m, ob('Head'), '#6b4029')
    m.begin('Moustache', 'Head')
    for s in (-1, 1):
        for i in range(5): t = i / 4; m.ball((s * (.006 + .036 * t), hy + .012 + .016 * t * t, nose.z - .016 - .024 * t * t), (.012, .009, .0105 - .003 * t), '#17120f', n=8)
    m.end()
    towel = borrow('Marites', ['Towel'], art)[0]; towel.name = 'XX_Towel'; k = 1.12; c = Vector((-.12, 0, 1.33)); warp(towel, lambda p: Vector(((p.x + .10) * k - .130, p.y * 1.42 + .004, (p.z - 1.30) * 1.02 + 1.380))); dye(towel, 'Towel', '#cfe0d0', f'{art}/Marites/Textures/T_Cloth.png', .3)
    # the green plastic chair, held by its back where the pipe was
    m.begin('Prop_Pipe', 'RightHand'); X = d.normalized(); Y = Vector((0, 0, 1)).cross(X).normalized(); Z = X.cross(Y); m.at = Matrix((( *[a for a in (Y.x, Z.x, X.x)], g.x), (Y.y, Z.y, X.y, g.y), (Y.z, Z.z, X.z, g.z), (0, 0, 0, 1))); C = '#2fa08a'; D = '#268472'
    m.box((0, 0, -.01), (.40, .035, .06), C)
    for i in range(5): m.box((-.14 + i * .07, .004, .17), (.036, .018, .34), C)
    for s in (-1, 1): m.box((s * .2, .0, .18), (.045, .04, .42), D); m.box((s * .225, .17, .23), (.04, .34, .035), C); m.box((s * .225, .33, .40), (.045, .045, .38), D); m.box((s * .205, .02, .58), (.045, .045, .44), D); m.box((s * .205, .36, .62), (.045, .045, .40), D)
    m.box((0, .18, .40), (.43, .40, .04), C); m.end()
    g2 = Vector(next(o for o in bpy.data.objects if o.type == 'ARMATURE').data.bones[mx + 'LeftHand'].tail_local); m.begin('Prop_Bottle', 'LeftHand'); A = '#5a2a10'; up = Vector((0, -1, .25)).normalized(); p = g2 + Vector((0, -.02, -.02)); m.cyl(p - up * .09, p + up * .05, .031, .031, A); m.cyl(p + up * .05, p + up * .09, .031, .012, A); m.cyl(p + up * .09, p + up * .15, .012, .011, A); m.cyl(p - up * .06, p + up * .02, .0325, .0325, '#d8b04a'); m.end(); m.paint()
    outline(['Vest', 'Pants', 'Gloves', 'Boots', 'Towel', 'Prop_Pipe', 'Prop_Bottle']); drop('Ink_Body'); outline(['Body'])

def mayor(art):
    T = f'{art}/BoyBakal/Textures/T_'; g, d = grip(); drop('Helmet', 'Bandana', 'Hair', 'Rope', 'Rosary', 'Prop_Pipe', 'Prop_Cigarette', 'Prop_CigPack', 'Prop_Bottle', *[o.name.split('_', 1)[1] for o in list(bpy.data.objects) if '_Ink_' in o.name and 'Head' not in o.name])
    # the belly: everything round the waist grows outwards, mostly forwards
    def belly(p, k=1):
        b = math.exp(-((p.z - 1.06) / (.2 if p.z > 1.06 else .17)) ** 2) * k; side = 1 if abs(p.x) < .24 else max(0, 1 - (abs(p.x) - .24) / .08); b *= side; fy = 1 + b * (1.45 if p.y < .02 else .5); return Vector((p.x * (1 + b * .68), .02 + (p.y - .02) * fy, p.z - (.02 * b if p.y < 0 else 0)))
    B = ob('Body'); lim = {i for i, n in enumerate(bone_of(B)) if 'Arm' in n or 'Hand' in n}
    for n in ('Vest', 'Tank', 'Pants'): warp(ob(n), belly); swell(ob(n), .02 if n != 'Pants' else .016)
    for i, v in enumerate(B.data.vertices):
        if i not in lim: v.co = belly(v.co.copy(), .9)
    B.data.update(); swell(B, .022)
    for n in ('Gloves', 'Cuffs'): swell(ob(n), .012)
    hd = ob('Head'); nz, ez, ey = face_things(hd)
    def chub(p): w = max(0, 1 - max(0, p.z - (ez - .035)) / .09); return Vector((p.x * (1.10 + .24 * w), p.y - (.012 * w if p.y < .0 else 0), p.z - .01 * w * (p.z < ez - .06)))
    for o in ('Head', 'Ink_Head', 'Eyes', 'Teeth'):
        if o in ('Eyes', 'Teeth'): warp(ob(o), lambda p: Vector((p.x * 1.10, p.y - .004, p.z)))
        else: warp(ob(o), chub)
    for n in ('Vest', 'Tank'): dye(ob(n), 'Barong', '#e4d3ae', T + 'Cloth.png', .1)
    dye(ob('Pants'), 'Slacks', '#1f3a2c', T + 'Cloth.png', .7); w = bone_of(B); dye(B, 'Barong', '#e4d3ae', T + 'Skin.png', .12, faces=lambda f: all('Arm' in w[i] or 'Shoulder' in w[i] or 'Spine' in w[i] for i in f.vertices))
    for n in ('Gloves', 'Cuffs'): dye(ob(n), 'Hands', '#b87848', T + 'Gear.png', .08)
    for n in ('Boots', 'Soles'): dye(ob(n), 'Shoes', '#4a1a18', T + 'Gear.png', .5)
    h = scalp('Hair', hd, '#1d1a1c', lambda p: p.y > nz.y + .075 and p.z > ez - .02 + max(0, .11 - (p.y - nz.y)) * 1.4, .012); dye(h, 'Hair', '#2a2628', T + 'Skin.png', .3)
    m = Model(); nose, ez, ey = face_things(hd); crown(m, hd, '#a5673f', name='Brow'); crown(m, hd, '#2a2628', .012, back=.030); tx = lambda z: max(abs(v.co.x) for v in hd.data.vertices if abs(v.co.z - z) < .012 and v.co.y > nose.y + .05 and v.co.y < nose.y + .11)
    m.begin('Moustache', 'Head')
    for s in (-1, 1):
        for i in range(5): t = i / 4; m.ball((s * (.004 + .046 * t), nose.y + .012 + .02 * t * t, nose.z - .017 - .008 * math.sin(t * 3)), (.012, .007, .0065 - .003 * t), '#17120f', n=8)
        m.ball((s * (tx(ez + .05) + .004), nose.y + .10, ez + .045), (.011, .032, .03), '#8b8683', n=10)
        m.ring((s * .039, ey - .017, ez - .012), .026, .0022, '#c79a3c', rot=(math.pi / 2, 0, 0), n=18, m=5, squash=1)
    m.box((0, ey - .02, ez - .008), (.028, .004, .004), '#c79a3c'); m.end()
    m.begin('Embroidery', 'Spine2'); V = ob('Tank'); front = lambda z: min((v.co.y for v in V.data.vertices if abs(v.co.x) < .05 and abs(v.co.z - z) < .03), default=-.3)
    for i in range(9):
        z = 1.33 - i * .05; y = front(z)
        for s in (-1, 1): m.ball((s * .05, y - .001, z), (.013, .003, .019), '#b8862e', n=8); m.ball((s * .072, y + .006, z - .025), (.007, .003, .010), '#cfa04a', n=8)
        m.ball((0, y - .004, z), .0065, '#f4ead0', n=8)
    follow(m.end(), V); N = next(o for o in bpy.data.objects if o.type == 'ARMATURE').data.bones[mx + 'Neck'].head_local; m.begin('Collar', 'Spine2'); m.ring(N + Vector((0, -.012, .012)), .088, .02, '#e4d3ae', rot=(.38, 0, 0), squash=1.5); m.end()
    m.begin('Prop_Pipe', 'RightHand'); a = d.normalized(); W = '#6a1c1a'; G = '#b8862e'; m.ball(g - a * .15, (.06, .06, .06), W); m.cyl(g - a * .12, g + a * .10, .034, .034, W); m.cyl(g + a * .10, g + a * .20, .034, .075, W); m.cyl(g + a * .20, g + a * .27, .09, .09, G); m.cyl(g + a * .27, g + a * .33, .15, .16, G); m.cyl(g + a * .33, g + a * .37, .165, .165, '#c8281e'); m.end()
    A = next(o for o in bpy.data.objects if o.type == 'ARMATURE').data.bones; m.begin('Watch', 'LeftForeArm'); p, q = A[mx + 'LeftForeArm'].tail_local, A[mx + 'LeftForeArm'].head_local; v = (Vector(p) - Vector(q)).normalized(); p = Vector(p) - v * .03; m.cyl(p - v * .012, p + v * .012, .05, .05, '#d0a040'); m.end(); m.paint()
    outline(['Pants', 'Gloves', 'Boots', 'Prop_Pipe'])

def hoardencia(art):
    T = f'{art}/Marites/Textures/T_'; P = np.array([v.co for v in ob('Prop_Washboard').data.vertices]); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE').data.bones; hand = Vector(arm[mx + 'RightHand'].tail_local)
    drop('Clip', 'Glasses', 'Hair', 'Roller', 'Towel', 'Prop_Fan', 'Prop_Washboard', 'Prop_Whip', 'Straps', *[o.name.split('_', 1)[1] for o in list(bpy.data.objects) if '_Ink_' in o.name and 'Head' not in o.name])
    # the top of the dress becomes a T-shirt; it narrows below the waist instead of flaring
    D = ob('Dress'); hips = D.copy(); hips.data = D.data.copy(); hips.name = 'XX_Hips'; bpy.context.scene.collection.objects.link(hips); slice_z(hips, .86, False); slice_z(hips, .64, True); warp(hips, lambda p: Vector((p.x * (.80 - .10 * max(0, (.80 - p.z) / .16)), .02 + (p.y - .02) * .80, p.z))); dye(hips, 'Hips', '#26242b', T + 'Cloth.png', .06); slice_z(D, .715, True)
    def shirt(p): t = max(0, min(1, (1.02 - p.z) / .26)); return Vector((p.x * (1 - .07 * t), .02 + (p.y - .02) * (1 - .10 * t), p.z))
    warp(D, shirt); swell(D, .006); dye(D, 'Shirt', '#7a2836', T + 'Cloth.png', .06)
    B = ob('Body'); w = bone_of(B); el = Vector(arm[mx + 'RightForeArm'].head_local); sh = Vector(arm[mx + 'RightArm'].head_local); mid = sh.z + (el.z - sh.z) * .62
    S = B.copy(); S.data = B.data.copy(); S.name = 'XX_Sleeves'; bpy.context.scene.collection.objects.link(S); cut(S, lambda p: p.z > 1.375); slice_z(S, mid, True); swell(S, .011); dye(S, 'Shirt2', '#7a2836', T + 'Skin.png', .1)
    L = ob('Legs'); wl = bone_of(L); foot = lambda f: all('Foot' in wl[i] or 'Toe' in wl[i] for i in f.vertices); swell(L, .006); dye(L, 'Leggings', '#26242b', T + 'Skin.png', .5); dye(L, 'Trainers', '#dcd8ce', T + 'Skin.png', .35, faces=foot); feet = {i for i, n in enumerate(wl) if 'Foot' in n or 'Toe' in n}; swell(L, .011, lambda v: v.index in feet); dye(ob('Soles'), 'Trainers2', '#f1eee6', T + 'Gear.png', .1); swell(ob('Soles'), .008)
    hair = borrow('SugaRoll', ['Hair'], art)[0]; hair.name = 'XX_Hair'; H = ob('Head'); a = [v.co for v in H.data.vertices]; b = [v.co for v in hair.data.vertices]; top = max(p.z for p in a); wa = max(p.x for p in a if p.z > top - .12) - min(p.x for p in a if p.z > top - .12); wb = max(p.x for p in b) - min(p.x for p in b); k = 1.30 * wa / wb; cb = Vector(((max(p.x for p in b) + min(p.x for p in b)) / 2, (max(p.y for p in b) + min(p.y for p in b)) / 2, max(p.z for p in b))); ya = [p.y for p in a if p.z > top - .12]; ca = Vector((0, (max(ya) + min(ya)) / 2 + .004, top + .035)); warp(hair, lambda p: ca + (p - cb) * k); dye(hair, 'Hair', '#1a171c', f'{art}/SugaRoll/Textures/T_Hair.png', .8)
    # the cooler bag with a cake in its dome, hanging from the hand the washboard was in
    m = Model(); m.begin('Prop_Washboard', 'RightHand'); c = hand + Vector((-.02, 0, -.30)); N = '#262c4c'
    m.box(c, (.15, .30, .22), N); m.box(c + Vector((0, 0, .105)), (.16, .31, .03), '#39406a')
    for s in (-1, 1): m.cyl(c + Vector((s * .06, -.09, .1)), hand + Vector((-.02 + s * .01, -.03, .0)), .009, .009, N, n=8); m.cyl(c + Vector((s * .06, .09, .1)), hand + Vector((-.02 + s * .01, .03, .0)), .009, .009, N, n=8)
    m.ring(c + Vector((0, 0, .135)), .062, .038, '#c9812e', squash=.95); m.ball(c + Vector((0, 0, .1)), (.07, .13, .02), '#e8e4da')
    for i in range(9): t = i * 2.4; m.ball(c + Vector((math.cos(t) * .06, math.sin(t) * .06, .172)), .007, '#3a1c10', n=6)
    m.end(); m.begin('Pin', 'Head'); xs = max(p.x for p in a if p.z > top - .1); m.box((xs * .92, ca.y - .055, top - .045), (.008, .034, .006), '#c8281e', rot=(.3, 0, .2)); m.end(); m.paint()
    outline(['Dress', 'Sleeves', 'Body', 'Legs', 'Soles', 'Prop_Washboard'])
MAKE = {'TomasTagay': tomas, 'Hoardencia': hoardencia, 'MayorBulsa': mayor}
