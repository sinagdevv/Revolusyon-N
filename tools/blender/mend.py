"""Small repairs to a fighter on the way to the web. The Unity repo keeps its own copy as it is."""
import bpy, bmesh, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
bare = lambda n: n.split(':')[-1]


def pieces(o):
    """the loose pieces of a mesh, biggest first; points in the same place count as one"""
    m = o.data; up = list(range(len(m.vertices))); at = {}
    def top(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for v in m.vertices: up[top(v.index)] = top(at.setdefault(tuple(round(c, 5) for c in v.co), v.index))
    for e in m.edges: up[top(e.vertices[0])] = top(e.vertices[1])
    out = {}
    for v in m.vertices: out.setdefault(top(v.index), []).append(v.index)
    return sorted(out.values(), key=len, reverse=True)


def sew(o, body, sleeve, reach):
    """Makes the open top of a sleeve follow the shirt it goes into, less and less over `reach` metres, so no gap opens when the arm moves."""
    m = o.data; W = o.matrix_world; P = [W @ v.co for v in m.vertices]; key = lambda i: tuple(round(c, 5) for c in m.vertices[i].co); own = set(sleeve); sides = {}
    for f in m.polygons:
        if f.vertices[0] in own:
            for a, b in f.edge_keys: k = frozenset((key(a), key(b))); sides.setdefault(k, []).append(a); sides[k].append(b)
    rim = {i for v in sides.values() if len(v) == 2 for i in v}; near = min(abs(P[i].x) for i in rim); rim = [i for i in rim if abs(P[i].x) < near + .22]    # the shoulder end, not the cuff
    def tree(ix):
        t = KDTree(len(ix)); [t.insert(P[i], i) for i in ix]; t.balance(); return t
    R, B = tree(rim), tree(body); old = {i: {g.group: g.weight for g in m.vertices[i].groups} for i in [*body, *sleeve]}
    for i in sleeve:
        t = max(0, 1 - R.find(P[i])[2] / reach); t = t * t * (3 - 2 * t)
        if not t: continue
        hits = [(j, 1 / (d + .004)) for _, j, d in B.find_n(P[i], 4)]; s = sum(w for _, w in hits); mix = {g: w * (1 - t) for g, w in old[i].items()}
        for j, w in hits:
            for g, q in old[j].items(): mix[g] = mix.get(g, 0) + q * t * w / s
        best = sorted(mix.items(), key=lambda q: -q[1])[:4]; n = sum(w for _, w in best); keep = dict(best)
        for g in {*old[i], *mix}: o.vertex_groups[g].add([i], keep[g] / n, 'REPLACE') if g in keep else o.vertex_groups[g].remove([i])
    return len(rim)


def plug(o, body, sleeve, deep=.55, tuck=.012):
    """The light model lost the cloth hidden under the shoulder. Closes the sleeve's open top with a ring that runs on into the shirt and follows it."""
    m = o.data; W = o.matrix_world; inv = W.inverted(); own, shirt = set(sleeve), set(body); P = [W @ v.co for v in m.vertices]
    skin = BVHTree.FromPolygons(P, [list(f.vertices) for f in m.polygons if f.vertices[0] in shirt]); T = KDTree(len(body)); [T.insert(P[i], i) for i in body]; T.balance()
    held = {i: {g.group: g.weight for g in m.vertices[i].groups} for i in body}
    bm = bmesh.new(); bm.from_mesh(m); bm.verts.ensure_lookup_table(); D = bm.verts.layers.deform.active; U = bm.loops.layers.uv.active; at = lambda v: tuple(round(c, 5) for c in v.co)
    edges = {}
    for f in bm.faces:
        if f.verts[0].index in own:
            for l in f.loops: edges.setdefault(frozenset((at(l.vert), at(l.link_loop_next.vert))), []).append(l)
    open_ = [v[0] for v in edges.values() if len(v) == 1]; next_to = {}
    for l in open_: a, b = at(l.vert), at(l.link_loop_next.vert); next_to.setdefault(a, set()).add(b); next_to.setdefault(b, set()).add(a)
    seen, rings = set(), []
    for k in next_to:
        todo, ring = [k], []
        while todo:
            q = todo.pop()
            if q not in seen: seen.add(q); ring.append(q); todo += next_to[q]
        if ring: rings.append(ring)
    big = [r for r in rings if len(r) > 20]; mean = lambda r: sum((W @ Vector(k) for k in r), Vector()) / len(r); big.sort(key=lambda r: abs(mean(r).x)); inner, rim = big[0], big[1]; mid = mean(inner); new = {}; on = set(rim)
    def weigh(v, p):
        hits = [(j, 1 / (d + .004)) for _, j, d in T.find_n(p, 4)]; n = sum(w for _, w in hits); mix = {}
        for j, w in hits:
            for g, q in held[j].items(): mix[g] = mix.get(g, 0) + q * w / n
        v[D].clear(); best = sorted(mix.items(), key=lambda q: -q[1])[:4]; n = sum(w for _, w in best)
        for g, w in best: v[D][g] = w / n
    start = {v.index: at(v) for v in bm.verts}
    for v in bm.verts:    # the edge itself goes just under the shirt
        if v.index in own and at(v) in on:
            p = W @ v.co; hit, n, _, _ = skin.find_nearest(p); out = (p - hit).dot(n); new[at(v)] = None
            if out > -tuck: v.co = inv @ (p - n * (out + tuck))
            weigh(v, W @ v.co)
    faces = 0
    for l in open_:
        a, b = l.vert, l.link_loop_next.vert
        ka, kb = start[a.index], start[b.index]
        if ka not in on or kb not in on: continue
        pair = []
        for v, k in ((a, ka), (b, kb)):
            if new[k] is None: p = (W @ v.co).lerp(mid, deep); q = bm.verts.new(inv @ p); q.normal = v.normal; weigh(q, p); new[k] = q
            pair.append(new[k])
        f = bm.faces.new((b, a, pair[0], pair[1])); f.material_index = l.face.material_index; f.smooth = True; ua, ub = l[U].uv.copy(), l.link_loop_next[U].uv.copy(); faces += 1
        for c, uv in zip(f.loops, (ub, ua, ua, ub)): c[U].uv = uv
    bm.to_mesh(m); bm.free(); m.update(); return faces


def bare_cloth(o, body, sleeve, near=.09):
    """Where a sleeve used to hide the shirt, the picture holds deep brown shade. Marks those spots so `touch_up` can give them the colour of the cloth."""
    m = o.data; W = o.matrix_world; P = [W @ v.co for v in m.vertices]; shirt, own = set(body), set(sleeve); T = BVHTree.FromPolygons(P, [list(f.vertices) for f in m.polygons if f.vertices[0] in own]); uv = m.uv_layers.active.data; out = []
    for f in m.polygons:
        if f.vertices[0] in shirt and T.find_nearest(W @ f.center)[3] < (near if abs((W @ f.center).x) < .26 else .3):    # the sides, away from the embroidery, were shaded by the hands too
            c = [tuple(uv[l].uv) for l in f.loop_indices]; out += [(c[0], c[k], c[k + 1]) for k in range(1, len(c) - 1)]
    return out


def lift(a, tris):
    """evens out the shade inside the marked triangles of a picture (rows from the bottom up)"""
    h, w = a.shape[:2]; mask = np.zeros((h, w), bool)
    for t in tris:
        q = np.array(t) * (w, h); x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 2, 0); x1, y1 = np.ceil(q.max(0)).astype(int) + 3; X, Y = np.meshgrid(np.arange(x0, min(x1, w)) + .5, np.arange(y0, min(y1, h)) + .5); (ax, ay), (bx, by), (cx, cy) = q; d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-9: continue
        u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / d; v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / d; e = 2 / max(1, abs(d) ** .5); mask[y0:y1, x0:x1] |= (u > -e) & (v > -e) & (u + v < 1 + e)
    c = a[mask][:, :3]; light = c.mean(1); goal = np.median(c[light > np.percentile(light, 60)], axis=0); k = np.clip(1 - light / goal.mean(), 0, 1) * 1.6; k = np.clip(k, 0, .92)[:, None]
    a[mask, :3] = c * (1 - k) + goal * (.96 + .04 * light[:, None]) * k; return int(mask.sum())


def mayor():
    o = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.endswith('_Cloth')); body, *rest = pieces(o); names = {g.index: bare(g.name) for g in o.vertex_groups}
    share = lambda p, side: sum(g.weight for i in p for g in o.data.vertices[i].groups if names[g.group].startswith((side + 'Arm', side + 'ForeArm'))) / len(p)
    for side in ('Left', 'Right'): p = next(p for p in rest if len(p) > 500 and share(p, side) > .6); SHADE.setdefault(('MayorCashiano', 'Cloth'), []).extend(bare_cloth(o, body, p)); print('SEWN', side, sew(o, body, p, .2), plug(o, body, p))


MEND = {'MayorCashiano': mayor}
SHADE = {}    # filled by the menders above
# dark marks painted by mistake: (left, top, right, bottom) of the picture, 0 to 1
SPOTS = {('TomasTagay', 'Skin'): [(.0518, .8696, .0843, .9075)]}


def touch_up(who, kind, im):
    """paints over the marks with the colours around them, and lifts shade that no longer has anything above it"""
    if (who, kind) in SHADE:
        w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4); n = lift(a, SHADE[who, kind]); im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(bpy.app.tempdir, f'{who}_{kind}.png'); im.file_format = 'PNG'; im.save(); print('TOUCHED', who, kind, n)
    for x0, y0, x1, y1 in SPOTS.get((who, kind), []):
        w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4); box = a[int((1 - y1) * h):int((1 - y0) * h), int(x0 * w):int(x1 * w), :3]
        light = box.mean(2); bad = light < np.median(light) * .8; grow = bad.copy()
        for _ in range(3): g = grow.copy(); g[1:] |= grow[:-1]; g[:-1] |= grow[1:]; g[:, 1:] |= grow[:, :-1]; g[:, :-1] |= grow[:, 1:]; grow = g
        box[grow] = np.median(box[~grow], axis=0)
        for _ in range(600): q = np.pad(box, ((1, 1), (1, 1), (0, 0)), 'edge'); box[grow] = ((q[2:, 1:-1] + q[:-2, 1:-1] + q[1:-1, 2:] + q[1:-1, :-2]) / 4)[grow]
        im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(bpy.app.tempdir, f'{who}_{kind}.png'); im.file_format = 'PNG'; im.save(); print('TOUCHED', who, kind, int(bad.sum()))
