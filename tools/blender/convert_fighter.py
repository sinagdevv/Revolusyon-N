"""Turns one Unity fighter FBX into a plain GLB for the web. Reads the Unity repo, never writes to it.
blender -b --factory-startup -P convert_fighter.py -- <fighter.fbx> <textures folder> <out.glb> [stand-in name]
With a stand-in name the model is first turned into that character (see standins.py).
Meshes that share a material are joined (props stay separate so a locked weapon can be dimmed)."""
import bpy, sys, os
src, tex, out, *standin = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
if standin:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import standins; arm.data.pose_position = 'REST'; standins.MAKE[standin[0]](os.path.dirname(os.path.dirname(src))); arm.data.pose_position = 'POSE'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import mend; who = os.path.splitext(os.path.basename(src))[0]; mend.MEND.get(who, lambda: None)()
meshes = [o for o in bpy.data.objects if o.type == 'MESH']

# materials: the painted colour map, plus Vince's bump map (T_X_N) and metal/shine mask (T_X_Mask) when they exist.
# Unity packs the mask as R = metallic, A = smoothness; glTF wants G = roughness (1 - smoothness), B = metallic, so it is repacked here.
import numpy as np
def load(p, srgb):
    img = bpy.data.images.load(p); img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; return img
for m in bpy.data.materials:
    kind = m.name.split('_', 1)[-1].split('.')[0]
    kind = {'PhoneScreen': 'Screen'}.get(kind, kind)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], o.inputs[0])
    b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 1
    m.use_backface_culling = not kind.endswith('Glass'); m.name = kind
    path = os.path.join(tex, f'T_{kind}.png'); own = bpy.data.images.get(m.get('img', ''))
    if kind == 'Ink': b.inputs['Base Color'].default_value = (.01, .008, .012, 1); continue
    if own: t = nt.nodes.new('ShaderNodeTexImage'); t.image = own; nt.links.new(t.outputs[0], b.inputs['Base Color']); continue
    if not os.path.exists(path): print('MISSING TEXTURE', kind); continue
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); mend.touch_up(who, kind, t.image); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if kind.endswith('Glass'): nt.links.new(t.outputs[1], b.inputs['Alpha'])
    if kind.endswith('Glass') or kind in ('Glow', 'Screen'): continue
    n_path = os.path.join(tex, f'T_{kind}_N.png'); k_path = os.path.join(tex, f'T_{kind}_Mask.png')
    if os.path.exists(n_path):
        ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = load(n_path, False); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
        nt.links.new(ti.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    else: print('NO NORMAL MAP', kind)
    if os.path.exists(k_path):
        mk = load(k_path, False); w, h = mk.size; px = np.empty(w * h * 4, dtype=np.float32); mk.pixels.foreach_get(px); px = px.reshape(-1, 4)
        o4 = np.ones_like(px); o4[:, 1] = 1.0 - px[:, 3]; o4[:, 2] = px[:, 0]
        mr = bpy.data.images.new('MR_' + kind, w, h, alpha=False); mr.colorspace_settings.name = 'Non-Color'; mr.pixels.foreach_set(o4.ravel()); mr.pack()
        tm = nt.nodes.new('ShaderNodeTexImage'); tm.image = mr; sp = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(tm.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs['Green'], b.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], b.inputs['Metallic'])
    else: print('NO MASK MAP', kind)

# join by material, except props and anything with face shapes
groups = {}
for o in meshes:
    if o.data.shape_keys: continue
    n = o.name.split('_', 1)[1]
    key = o.data.materials[0].name if 'Prop_' not in n else n
    if key == 'Ink' and any(p.name.split('_', 1)[1] == n.replace('Ink_', 'Prop_') for p in meshes): key = n    # outline of a prop
    groups.setdefault(key, []).append(o)
for key, objs in groups.items():
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = key; objs[0].data.name = key
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.data.shape_keys: o.name = o.name.split('_', 1)[1]

# one NLA track per clip, on the rig and on each face; tracks with the same name become one animation
def tracks(owner, prefix):
    ad = owner.animation_data or owner.animation_data_create(); ad.action = None
    for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
    for a in sorted(bpy.data.actions, key=lambda a: a.name):
        if a.name.startswith(prefix + '|'):
            t = ad.nla_tracks.new(); t.name = a.name.split('|')[-1]; s = t.strips.new(t.name, 0, a)
            if hasattr(s, 'action_slot') and s.action_slot is None and len(a.slots): s.action_slot = a.slots[0]
tracks(arm, arm.name)
for k in list(bpy.data.shape_keys): tracks(k, k.name)
arm.name = 'Rig'
bpy.context.scene.render.fps = 60
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS', export_frame_step=1,
    export_force_sampling=True, export_optimize_animation_size=True, export_morph=True, export_morph_normal=False, export_skins=True,
    export_def_bones=False, export_tangents=False, export_yup=True, export_image_format='AUTO')
print('OK', out, round(os.path.getsize(out) / 1e6, 1), 'MB')
