"""Small modelling kit for Revolusyon's sets. Works in the game's axes: x right, y up, z towards the camera, metres.
Everything is painted with vertex colours; the game's paint shader adds the brush strokes."""
import bpy, math, random, os
HERE = os.path.dirname(os.path.abspath(__file__))
R = random.Random(7)
def lin(h, k=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(min(1, (x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) * k) for x in c)
def mul(a, b): return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
def trs(x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
    cy, sy, cx, sx, cz, sz = math.cos(ry), math.sin(ry), math.cos(rx), math.sin(rx), math.cos(rz), math.sin(rz)
    Y = [[cy, 0, sy, 0], [0, 1, 0, 0], [-sy, 0, cy, 0], [0, 0, 0, 1]]; X = [[1, 0, 0, 0], [0, cx, -sx, 0], [0, sx, cx, 0], [0, 0, 0, 1]]; Z = [[cz, -sz, 0, 0], [sz, cz, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
    M = mul(mul(Y, X), Z)
    for i in range(3):
        for j in range(3): M[i][j] *= s
    M[0][3], M[1][3], M[2][3] = x, y, z
    return M
class Frame:
    """with k.at(x, y, z, ry): everything inside is placed in that local space (shared by every kit)"""
    M = trs()
    def __init__(s, *a, **kw): s.m = trs(*a, **kw)
    def __enter__(s): s.old = Frame.M; Frame.M = mul(Frame.M, s.m)
    def __exit__(s, *_): Frame.M = s.old
at = Frame
class Kit:
    def __init__(s, name): s.name, s.v, s.f, s.c, s.uv = name, [], [], [], []
    def face(s, pts, col, uv=None):
        i = len(s.v); M = Frame.M
        for p in pts: s.v.append(tuple(M[r][0] * p[0] + M[r][1] * p[1] + M[r][2] * p[2] + M[r][3] for r in range(3)))
        s.f.append(tuple(range(i, i + len(pts)))); s.c += col if isinstance(col, list) else [col] * len(pts); s.uv += uv or [(0, 0)] * len(pts)
    def box(s, x, y, z, w, h, d, col, k=1, ry=0, rx=0, rz=0, grad=.25, bottom=False, jitter=.06, taper=(1, 1)):
        c = lin(col, k * R.uniform(1 - jitter, 1 + jitter)) if isinstance(col, str) else col
        lo = tuple(q * (1 - grad) for q in c); hi = c; top = tuple(min(1, q * 1.12) for q in c); X, Y, Z = w / 2, h / 2, d / 2; tx, tz = X * taper[0], Z * taper[1]
        with at(x, y, z, ry, rx, rz):
            a, b, e, g = (-X, -Y, Z), (X, -Y, Z), (tx, Y, tz), (-tx, Y, tz); A, B, E, G = (-X, -Y, -Z), (X, -Y, -Z), (tx, Y, -tz), (-tx, Y, -tz)
            for q in ((a, b, e, g), (b, B, E, e), (B, A, G, E), (A, a, g, G)): s.face(q, [lo, lo, hi, hi])
            s.face((g, e, E, G), top)
            if bottom: s.face((A, B, b, a), lo)
    def cyl(s, x, y, z, r0, r1, h, col, n=8, k=1, rx=0, rz=0, ry=0, caps=True, grad=.2):
        c = lin(col, k); lo = tuple(q * (1 - grad) for q in c); P = [(math.cos(i / n * math.tau), math.sin(i / n * math.tau)) for i in range(n)]
        with at(x, y, z, ry, rx, rz):
            for i in range(n):
                (a, b), (e, g) = P[i], P[(i + 1) % n]; s.face(((a * r0, -h / 2, b * r0), (a * r1, h / 2, b * r1), (e * r1, h / 2, g * r1), (e * r0, -h / 2, g * r0)), [lo, c, c, lo])
            if caps: s.face([(a * r1, h / 2, b * r1) for a, b in reversed(P)], c); s.face([(a * r0, -h / 2, b * r0) for a, b in P], lo)
    def ball(s, x, y, z, r, col, n=8, m=5, k=1, sy=1):
        c = lin(col, k); q = lambda i, j: (x + r * math.sin(j / m * math.pi) * math.cos(i / n * math.tau), y + sy * r * math.cos(j / m * math.pi), z + r * math.sin(j / m * math.pi) * math.sin(i / n * math.tau))
        for i in range(n):
            for j in range(m):
                P = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)]; P = P[1:] if j == 0 else P[:3] if j == m - 1 else P; s.face(P, tuple(v * (1 - .3 * j / m) for v in c))
    def prism(s, pts, y0, y1, col, top=None):
        """upright walls round a floor plan (x, z), clockwise seen from above, and a lid"""
        c = lin(col); n = len(pts)
        for i in range(n): (a, b), (e, g) = pts[i], pts[(i + 1) % n]; s.face(((a, y0, b), (e, y0, g), (e, y1, g), (a, y1, b)), [tuple(q * .7 for q in c)] * 2 + [c] * 2)
        s.face([(a, y1, b) for a, b in pts], lin(top or col))
    def wire(s, a, b, sag, r=.03, col='#0b0d14', n=8):
        """a hanging cable: a thin three-sided tube"""
        c = lin(col); P = [tuple(a[i] + (b[i] - a[i]) * t / n - (sag * 4 * (t / n) * (1 - t / n) if i == 1 else 0) for i in range(3)) for t in range(n + 1)]
        L = math.hypot(b[0] - a[0], b[2] - a[2]) or 1; nx, nz = -(b[2] - a[2]) / L * r, (b[0] - a[0]) / L * r
        for p, q in zip(P, P[1:]):
            T = [((o[0] + nx, o[1], o[2] + nz), (o[0] - nx, o[1], o[2] - nz), (o[0], o[1] + r * 1.7, o[2])) for o in (p, q)]
            for i, j in ((0, 1), (1, 2), (2, 0)): s.face((T[0][i], T[1][i], T[1][j], T[0][j]), c)
    def quad(s, x, y, z, w, h, cell, ry=0, rx=0, rz=0, col=(1, 1, 1), both=False):
        """a picture from a sign sheet; cell = (u0, v0, u1, v1)"""
        u0, v0, u1, v1 = cell
        with at(x, y, z, ry, rx, rz):
            s.face(((-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)), col, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            if both: s.face(((w / 2, -h / 2, -.02), (-w / 2, -h / 2, -.02), (-w / 2, h / 2, -.02), (w / 2, h / 2, -.02)), col, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    def text(s, body, x, y, z, size, depth, col, font='BebasNeue-Regular', tube=0, ry=0, spacing=1, res=4, side=None):
        """extruded letters, or hollow neon tubing when tube > 0. Returns the width"""
        cu = bpy.data.curves.new('t', 'FONT'); cu.font = bpy.data.fonts.load(f'{HERE}/fonts/{font}.ttf', check_existing=True); cu.body = body; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.space_character = spacing; cu.resolution_u = res
        if tube: cu.fill_mode = 'NONE'; cu.bevel_depth = tube; cu.bevel_resolution = 1
        else: cu.extrude = depth / 2; cu.fill_mode = 'BOTH'
        o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); c = lin(col); sc = lin(side) if side else c
        X = [v.co.x for v in me.vertices]
        with at(x, y, z, ry):
            for p in me.polygons: s.face([tuple(me.vertices[i].co) for i in p.vertices], c if tube or p.normal.z > .5 else sc)
        bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return max(X) - min(X)
    def build(s, origin=None):
        """origin: move the pivot there, so the game can place or measure the object"""
        o = origin or (0, 0, 0); me = bpy.data.meshes.new(s.name); me.from_pydata([(x - o[0], -(z - o[2]), y - o[1]) for x, y, z in s.v], [], s.f)
        a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', [q for c in s.c for q in (*c, 1)]); u = me.uv_layers.new(name='UV'); u.data.foreach_set('uv', [q for c in s.uv for q in c]); me.validate(); me.update()
        ob = bpy.data.objects.new(s.name, me); bpy.context.collection.objects.link(ob); ob.location = (o[0], -o[2], o[1]); return ob
def export(path, kits):
    for k in kits:
        if isinstance(k, Kit) and k.v: k.build()
    m = bpy.data.materials.new('paint'); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; nt.links.new(v.outputs[0], b.inputs['Base Color'])
    for o in bpy.data.objects:
        if o.type == 'MESH': o.data.materials.append(m)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_texcoords=True, export_normals=True)
    print('OK', path, round(os.path.getsize(path) / 1e6, 2), 'MB', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces')
def start(): bpy.ops.wm.read_factory_settings(use_empty=True)
