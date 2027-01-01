"""수학박사 master — Blender 공용 도구: 재질, 기본 도형, 조명, 렌더 설정"""
import bpy, math, os
from mathutils import Vector

FONT = next((p for p in (r"C:\Windows\Fonts\ARLRDBD.TTF", r"C:\Windows\Fonts\malgunbd.ttf") if os.path.exists(p)), None)

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (1,)

PAL = dict(navy='#1b2c5c', ink='#141d3a', sky='#38a9f0', blue='#1f6fe5', yellow='#ffc62e', coral='#ff6250', green='#22b07d', mint='#8fe3c4',
           purple='#7a5af0', orange='#ff9130', white='#f7f5f0', cream='#ffe9c4', grey='#a9b0bd', skin='#ffcfa8', hair='#5a2f18', pink='#ff9d9d',
           wood='#d8a263', woodd='#a66f38', lilac='#cbbcff', red='#e8402f', lens='#ffffff', stone='#8fa0b8')

_m = {}
def mat(name, rough=.42, coat=.25, emit=0, metal=0, alpha=1):
    key = (name, rough, coat, emit, metal, alpha)
    if key in _m: return _m[key]
    m = bpy.data.materials.new(str(key)); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF'); col = srgb(PAL.get(name, name))
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .25; b.inputs['Metallic'].default_value = metal
    b.inputs['Alpha'].default_value = alpha
    if name in ('skin', 'pink'): b.inputs['Subsurface Weight'].default_value = .15; b.inputs['Subsurface Radius'].default_value = (.3, .12, .08)
    if emit: b.inputs['Emission Color'].default_value = col; b.inputs['Emission Strength'].default_value = emit
    _m[key] = m; return m

def wood(dark=False):
    key = ('wood', dark)
    if key in _m: return _m[key]
    m = bpy.data.materials.new(str(key)); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.1, 9, 9)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 6; nz.inputs['Distortion'].default_value = .5
    cr = nt.nodes.new('ShaderNodeValToRGB'); a, c = ('#8d5a2b', '#b67d44') if dark else ('#c98f52', '#efc48c')
    cr.color_ramp.elements[0].position = .32; cr.color_ramp.elements[1].position = .72
    cr.color_ramp.elements[0].color = srgb(a); cr.color_ramp.elements[1].color = srgb(c)
    nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs[0]); nt.links.new(nz.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .5; b.inputs['Coat Weight'].default_value = .15
    _m[key] = m; return m

def M(x, **k): return x if isinstance(x, bpy.types.Material) else (wood() if x == 'wood' else wood(True) if x == 'woodd' else mat(x, **k))

def _fin(o, m, bev=0, seg=5, smooth=True):
    if m is not None: o.data.materials.clear(); o.data.materials.append(M(m))
    if bev:
        d = o.modifiers.new('b', 'BEVEL'); d.width = bev; d.segments = seg; d.limit_method = 'ANGLE'; d.angle_limit = math.radians(40)
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
    return o

def box(size, loc, m, bev=.06, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _fin(o, m, min(bev, min(size) * .49))

def ball(r, loc, m, scale=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r, location=loc, rotation=rot); o = bpy.context.object; o.scale = scale; return _fin(o, m)

def cyl(r, d, loc, m, bev=.04, rot=(0, 0, 0), v=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=loc, rotation=rot, vertices=v); return _fin(bpy.context.object, m, min(bev, d * .49))

def cone(r1, r2, d, loc, m, bev=.03, rot=(0, 0, 0), v=96):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=d, location=loc, rotation=rot, vertices=v); return _fin(bpy.context.object, m, bev)

def torus(R, r, loc, m, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=96, minor_segments=24); o = bpy.context.object; o.scale = scale; return _fin(o, m)

def tube(pts, r, m, cyclic=False, smooth=True):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True; c.resolution_u = 24
    s = c.splines.new('BEZIER' if smooth else 'POLY')
    if smooth:
        s.bezier_points.add(len(pts) - 1)
        for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    else:
        s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_cyclic_u = cyclic
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); c.materials.append(M(m))
    if not cyclic:
        for q in (pts[0], pts[-1]): ball(r, q, m)
    return o

def text(s, size, loc, m, depth=.08, rot=(math.pi / 2, 0, 0), bev=.015, align='CENTER'):
    c = bpy.data.curves.new('x', 'FONT'); c.body = s; c.size = size; c.extrude = depth; c.bevel_depth = bev; c.bevel_resolution = 4
    c.align_x = align; c.align_y = 'CENTER'
    if FONT: c.font = bpy.data.fonts.load(FONT, check_existing=True)
    o = bpy.data.objects.new('x', c); o.location = loc; o.rotation_euler = rot; bpy.context.collection.objects.link(o); c.materials.append(M(m)); return o

def plus(s, loc, m, d=.3, rot=(0, 0, 0)):
    a = box((s, d, s * .34), loc, m, .07, rot); b = box((s * .34, d, s), loc, m, .07, rot); return [a, b]

def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = bpy.data.objects.new('g', None); bpy.context.collection.objects.link(e)
    for o in objs:
        if o.parent is None: o.parent = e
    e.location = loc; e.rotation_euler = rot; e.scale = (scale,) * 3; return e

def track():
    """with 블록처럼: before=set(objects) → 새로 생긴 것만 반환"""
    before = set(bpy.data.objects); return lambda: [o for o in bpy.data.objects if o not in before]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear()

def area(loc, tgt, size, power, col=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = col; o = bpy.data.objects.new('a', l); o.location = loc
    o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)

def stage(cam, tgt, ortho=None, lens=60, floor=None, res=(480, 480), samples=64, power=1.0):
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.80, .88, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    t = Vector(tgt)
    area(t + Vector((-5, -6, 8)), tgt, 5, 900 * power, (1, .95, .87)); area(t + Vector((7, -4, 3)), tgt, 6, 260 * power, (.82, .9, 1)); area(t + Vector((2, 7, 6)), tgt, 4, 480 * power, (1, .97, .92))
    if floor is not None:
        bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, floor)); bpy.context.object.is_shadow_catcher = True
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = cam
    o.rotation_euler = (t - Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = o
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    else: c.lens = lens
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = res; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
            try:
                pr.compute_device_type = kind; pr.get_devices(); ds = [d for d in pr.devices if d.type == kind]
                if ds:
                    for d in pr.devices: d.use = d.type == kind
                    sc.cycles.device = 'GPU'; break
            except Exception: pass
    except Exception as e: print('gpu?', e)

def render(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True); print('RENDERED', path, bpy.context.scene.cycles.device)
