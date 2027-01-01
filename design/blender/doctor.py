"""3D 수학박사 — 원작 마스코트(학사모·동그란 안경·갈색 머리·회색 스웨터)를 입체로"""
import math, bpy
from kit import *

def arc(cx, cy, cz, r, a0, a1, n=9, flat=1.0):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))), cy, cz + flat * r * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n)]

def doctor(pose='wave', loc=(0, 0, 0), rot=0, scale=1, prop=None):
    new = track()
    # 몸
    for s in (-1, 1):
        cyl(.21, .62, (s * .27, 0, .38), 'sky', .08); ball(.27, (s * .29, -.09, .13), 'navy', (1, 1.35, .62))
    ball(.66, (0, 0, 1.05), 'grey', (1, .8, .98)); torus(.36, .085, (0, 0, 1.60), 'white', scale=(1, .85, 1))
    # 스웨터 앞 리본(원작의 노란 명찰)
    box((.82, .10, .30), (0, -.53, 1.02), 'yellow', .05, (math.radians(-6), 0, 0)); text('+  -', .24, (0, -.595, 1.02), 'navy', .012, (math.radians(84), 0, 0), .004)
    P = {'wave': ([(-.56, 0, 1.35), (-.95, -.05, 1.55), (-1.12, -.12, 2.02)], [(.56, 0, 1.35), (.86, -.12, 1.08), (.70, -.42, .84)]),
         'think': ([(-.56, 0, 1.35), (-.84, -.22, 1.02), (-.36, -.62, .94)], [(.56, 0, 1.35), (.92, -.38, 1.12), (.42, -.86, 1.56)]),
         'cheer': ([(-.56, 0, 1.35), (-1.0, 0, 1.70), (-1.10, -.08, 2.28)], [(.56, 0, 1.35), (1.0, 0, 1.70), (1.10, -.08, 2.28)]),
         'point': ([(-.56, 0, 1.35), (-.84, -.12, 1.05), (-.66, -.42, .84)], [(.56, 0, 1.35), (1.02, -.08, 1.42), (1.46, -.18, 1.72)])}[pose]
    for a in P: tube(a, .155, 'grey'); ball(.185, a[-1], 'skin')
    if pose == 'point': tube([(1.50, -.19, 1.75), (1.66, -.22, 1.88)], .055, 'skin')
    if pose == 'think': tube([(.40, -.90, 1.62), (.34, -.93, 1.78)], .055, 'skin')
    # 머리
    H = Vector((0, 0, 2.42)); z = H.z
    ball(.92, H, 'skin', (1, .92, .92))
    for s in (-1, 1): ball(.17, (s * .91, .02, z - .08), 'skin', (.6, .9, 1.1)); ball(.15, (s * .50, -.72, z - .30), 'pink', (1.1, .35, .7))
    # 머리카락: 뒤통수 껍질 + 앞머리
    hr = ball(.955, (0, .03, z + .02), 'hair', (1, .95, .97)); bpy.context.view_layer.objects.active = hr
    import bmesh
    bm = bmesh.new(); bm.from_mesh(hr.data); kill = [v for v in bm.verts if (v.co.y < .10 and v.co.z < .36) or v.co.z < -.55]
    bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(hr.data); bm.free()
    so = hr.modifiers.new('s', 'SOLIDIFY'); so.thickness = .07; so.offset = 0
    for x, dz, r, tilt in ((-.62, .30, .27, .55), (-.32, .47, .29, .35), (.02, .53, .29, .1), (.36, .47, .29, -.3), (.64, .30, .27, -.55)):
        ball(r, (x, -.66 + abs(x) * .42, z + dz), 'hair', (1.05, .55, .72), (0, tilt, 0))
    for s in (-1, 1): ball(.2, (s * .86, -.16, z + .10), 'hair', (.42, .8, 1.25))
    # 안경·표정
    for s in (-1, 1):
        cyl(.285, .03, (s * .345, -.86, z - .04), mat('lens', .15, .6), .01, (math.pi / 2, 0, 0)); torus(.29, .036, (s * .345, -.87, z - .04), 'ink', (math.pi / 2, 0, 0))
        tube([(s * .63, -.82, z), (s * .88, -.35, z + .03)], .028, 'ink')
        if pose == 'think': ball(.075, (s * .345 + .05, -.90, z + .03), 'ink', (1, .4, 1.2))
        else: tube(arc(s * .345, -.905, z - .10, .125, 25, 155), .03, 'ink')
        tube(arc(s * .345, -.86, z + .16, .30, 62, 118, 5), .028, 'hair')
    tube([(-.06, -.885, z), (.06, -.885, z)], .03, 'ink'); ball(.065, (0, -.93, z - .17), mat('#ffb98a'), (1, .8, .8))
    if pose == 'think': tube([(-.10, -.83, z - .43), (.12, -.83, z - .40)], .028, 'red')
    else:
        m = ball(.20, (0, -.80, z - .40), 'red', (1, .32, .95)); bm = bmesh.new(); bm.from_mesh(m.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .02), plane_no=(0, 0, 1), clear_outer=True); bmesh.ops.holes_fill(bm, edges=bm.edges[:]); bm.to_mesh(m.data); bm.free()
        ball(.11, (0, -.845, z - .50), 'pink', (1, .3, .45))
    # 학사모
    cap = track(); cyl(.80, .36, (0, .04, z + .72), 'navy', .06); box((1.75, 1.75, .11), (0, .04, z + .93), 'navy', .035, (0, 0, math.radians(45))); cyl(.09, .08, (0, .04, z + 1.01), 'yellow', .03)
    tube([(0, .04, z + 1.03), (.50, -.38, z + 1.04), (.86, -.66, z + .96), (.93, -.72, z + .62)], .028, 'yellow'); cone(.13, .05, .30, (.93, -.72, z + .46), 'yellow', .02); ball(.075, (.93, -.72, z + .63), 'yellow')
    g = bpy.data.objects.new('cap', None); bpy.context.collection.objects.link(g); g.location = (0, 0, z + .7)
    bpy.context.view_layer.update()
    for o in cap():
        if o is not g and o.parent is None: o.parent = g; o.matrix_parent_inverse = g.matrix_world.inverted()
    g.rotation_euler = (math.radians(-7), math.radians(5), 0)
    objs = [o for o in new() if o.parent is None]
    return group(objs, loc, (0, 0, math.radians(rot)), scale)
