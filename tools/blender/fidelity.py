"""Renders a model in its rest pose from the front and from three-quarters with Blender's workbench (texture colour, smooth studio light),
so Vince's original FBX and our converted GLB can be compared from the same camera.
blender -b --factory-startup -P fidelity.py -- <model.fbx|.glb> <out prefix> [crop]   ('crop' = zoom to the head and shoulders)"""
import bpy, sys, math
from mathutils import Vector
src, out, *opt = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
(bpy.ops.import_scene.fbx if src.lower().endswith('.fbx') else bpy.ops.import_scene.gltf)(filepath=src)
for o in bpy.data.objects:
    if o.type == 'ARMATURE': o.data.pose_position = 'REST'
for o in bpy.data.objects:
    if o.type == 'MESH' and any(k in o.name for k in ('Prop', 'Ink', 'Old')): o.hide_render = True; o.hide_viewport = True
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_get()]
lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
for o in meshes:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
mid = (lo + hi) / 2; h = max(hi.z - lo.z, hi.y - lo.y)   # glTF imports are Y-up converted to Z-up by Blender; FBX is already Z-up here
up = 'z'
if hi.y - lo.y > hi.z - lo.z * 1.5: up = 'y'
H = (hi.z - lo.z) if up == 'z' else (hi.y - lo.y); cz = mid.z if up == 'z' else mid.y
scn = bpy.context.scene; scn.render.engine = 'BLENDER_WORKBENCH'; scn.render.resolution_x = 900; scn.render.resolution_y = 1100; scn.render.film_transparent = False
sh = scn.display.shading; sh.light = 'STUDIO'; sh.color_type = 'SINGLE'; sh.single_color = (.72, .7, .68); sh.show_cavity = False; sh.show_object_outline = False; sh.studio_light = 'studio.sl'
scn.world = bpy.data.worlds.new('w'); scn.world.color = (.18, .19, .22)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; scn.collection.objects.link(cam); scn.camera = cam
zoom = len(opt) > 0
cam.data.ortho_scale = H * (.42 if zoom else 1.15)
for name, ang in (('front', 0), ('three', 40)):
    r = H * 4; a = math.radians(ang)
    if up == 'z': cam.location = (mid.x + math.sin(a) * r, mid.y - math.cos(a) * r, (lo.z + H * .86) if zoom else mid.z); aim = Vector((mid.x, mid.y, (lo.z + H * .86) if zoom else mid.z))
    else: cam.location = (mid.x + math.sin(a) * r, (lo.y + H * .86) if zoom else mid.y, mid.z + math.cos(a) * r); aim = Vector((mid.x, (lo.y + H * .86) if zoom else mid.y, mid.z))
    cam.rotation_euler = (aim - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scn.render.filepath = f'{out}-{name}{"-head" if zoom else ""}.png'; bpy.ops.render.render(write_still=True)
print('OK', out)
