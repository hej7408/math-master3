"""사용법: blender -b -P make.py -- <출력폴더> [이름 …]   (이름을 생략하면 전부)"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from doctor import doctor
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; ONLY = A[1:]
R = math.radians; FRONT = (math.pi / 2, 0, 0); S = {}
def asset(f): S[f.__name__] = f; return f

ICON = dict(cam=(6.2, -9, 6.6), tgt=(0, 0, .95), ortho=4.0)
def icon(**k): stage(**{**ICON, **k})

# ---------- 캐릭터 ----------
def _doc(pose): doctor(pose, rot=8); stage((2.2, -14, 4.2), (0.05, 0, 1.78), ortho=4.15, res=(760, 860))
@asset
def doctor_wave(): _doc('wave')
@asset
def doctor_think(): _doc('think')
@asset
def doctor_cheer(): _doc('cheer')
@asset
def doctor_point(): doctor('point', rot=6); stage((2.2, -14, 4.2), (.25, 0, 1.78), ortho=4.4, res=(820, 860))

def digit_card(d, col, loc, rot=0, w=.62):
    n = track(); box((w, .10, w * 1.32), (0, 0, w * .66), col, .05); text(d, w * 1.05, (0, -.055, w * .66), 'ink', .012, FRONT, .004)
    return group([o for o in n() if o.parent is None], loc, (0, 0, R(rot)))

def cubes(n, loc, s=.26, col='yellow'):
    for i in range(n): box((s, s, s), (loc[0] + (i % 3) * (s + .03), loc[1] + (i // 3) * (s + .03), loc[2] + s / 2), col, .03)
def rod(loc, s=.2, col='green', n=10, axis='z'):
    for i in range(n):
        p = list(loc); p['xyz'.index(axis)] += i * s; p[2] += s / 2 if axis != 'z' else s / 2; box((s * .985,) * 3, p, col, s * .12)

def pizza(r, loc, cut=.25, rot=(0, 0, 0), t=.16):
    n = track(); seg = 8
    import bmesh
    for k in range(seg):
        if k < round(cut * seg): off = Vector((math.cos((k + .5) / seg * math.tau), math.sin((k + .5) / seg * math.tau), 0)) * .28
        else: off = Vector((0, 0, 0))
        for rad, h, z, col in ((r, t, 0, '#e8a24c'), (r * .86, .05, t / 2 + .02, '#ffd257')):
            me = bpy.data.meshes.new('w'); bm = bmesh.new(); a0, a1 = [(k + e) / seg * math.tau for e in (.015, .985)]
            ring = [(0, 0)] + [(rad * math.cos(a0 + (a1 - a0) * i / 12), rad * math.sin(a0 + (a1 - a0) * i / 12)) for i in range(13)]
            vs = [bm.verts.new((x, y, z - h / 2)) for x, y in ring]; f = bm.faces.new(vs); e = bmesh.ops.extrude_face_region(bm, geom=[f])
            bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
            o = bpy.data.objects.new('w', me); bpy.context.collection.objects.link(o); o.location = off; me.materials.append(M(col)); b = o.modifiers.new('b', 'BEVEL'); b.width = .025; b.segments = 3
        a = (k + .5) / seg * math.tau
        for q, da in ((.58, 0), (.34, .1)): cyl(.105 * r, .05, (off.x + r * q * math.cos(a + da), off.y + r * q * math.sin(a + da), t / 2 + .05), 'coral', .015)
        ball(.045 * r, (off.x + r * .72 * math.cos(a + .22), off.y + r * .72 * math.sin(a + .22), t / 2 + .05), 'green')
    return group([o for o in n() if o.parent is None], loc, rot)

def die(s, loc, rot):
    n = track(); box((s,) * 3, (0, 0, 0), 'white', s * .16); q = s / 2 + .001; d = s * .25
    def pips(ax, pts):
        for u, v in pts:
            p = {'x': (q, u * d, v * d), 'y': (u * d, -q, v * d), 'z': (u * d, v * d, q)}[ax]; sc = {'x': (.25, 1, 1), 'y': (1, .25, 1), 'z': (1, 1, .25)}[ax]; ball(s * .095, p, 'coral' if ax == 'z' else 'navy', sc)
    pips('z', [(0, 0)]); pips('y', [(-1, 1), (0, 0), (1, -1)]); pips('x', [(-1, -1), (-1, 1), (1, -1), (1, 1), (0, 0)])
    return group([o for o in n() if o.parent is None], loc, rot)

def house(lv, loc, col='coral', s=1):
    n = track()
    if lv == 1: box((1, 1, .8), (0, 0, .4), 'cream', .04); r = cone(.88, .02, .7, (0, 0, 1.13), col, .02, (0, 0, R(45)), 4); box((.26, .06, .44), (0, -.5, .24), 'woodd', .03); box((.2, .06, .2), (.3, -.5, .52), 'sky', .02)
    if lv == 2:
        box((1.05, 1, 1.9), (0, 0, .95), col, .05); box((1.2, 1.15, .13), (0, 0, 1.93), 'white', .04)
        for i in range(3):
            for x in (-.27, .27): box((.26, .06, .28), (x, -.5, .55 + i * .5), 'cream', .02); box((.06, .26, .28), (.525, x, .55 + i * .5), 'cream', .02)
    if lv == 3:
        box((1.3, 1.1, 1), (0, 0, .5), 'lilac', .04)
        for x, y in ((-.62, -.5), (.62, -.5), (-.62, .5), (.62, .5)): cyl(.27, 1.55, (x, y, .78), 'lilac', .03); cone(.38, .01, .62, (x, y, 1.85), col, .015)
        cyl(.36, 1.0, (0, 0, 1.4), 'white', .03); cone(.5, .01, .8, (0, 0, 2.28), col, .015); box((.4, .07, .6), (0, -.56, .3), 'woodd', .06); tube([(0, 0, 2.65), (0, 0, 3.0)], .02, 'ink'); box((.3, .02, .18), (.16, 0, 2.92), 'yellow', .005)
    return group([o for o in n() if o.parent is None], loc, (0, 0, 0), s)

# ---------- 메뉴 아이콘 ----------
@asset
def ic_board():   # 연산판: 세워진 나무 틀 + 화이트보드 + 그림자석
    box((2.5, 1.5, .16), (0, -.35, .08), 'wood', .05); box((2.5, .16, 1.75), (0, .42, 1.0), 'wood', .05, (R(-9), 0, 0)); box((2.2, .05, 1.45), (0, .33, 1.02), 'white', .03, (R(-9), 0, 0))
    for x, c, d in ((-.62, 'coral', '7'), (.62, 'sky', '9')): cyl(.36, .09, (x, .27, 1.18), c, .03, (R(81), 0, 0)); text(d, .5, (x, .21, 1.18), 'white', .015, (R(81), 0, 0), .004)
    plus(.34, (0, .26, 1.17), 'yellow', .1, (R(-9), 0, 0)); box((2.1, 1.2, .04), (0, -.38, .18), 'white', .02); tube([(-.8, -.5, .28), (.2, -.5, .28)], .07, 'navy'); icon()
@asset
def ic_place():   # 조작판: 자릿값 숫자카드
    box((2.4, .9, .3), (0, .1, .15), 'wood', .06); box((2.3, .14, 2.0), (0, .28, 1.2), 'white', .05, (R(-10), 0, 0))
    for i, (c, a, b) in enumerate((('orange', '1', '0'), ('green', '2', '8'), ('yellow', '7', '9'))):
        x = -.66 + i * .66
        for d, z, y in ((a, 1.58, .16), (b, .86, .29)): 
            y = .28 - .10 - (z - 1.2) * -.176; box((.54, .09, .62), (x, y, z), c, .04, (R(-10), 0, 0)); text(d, .56, (x, y - .055, z), 'ink', .012, (R(80), 0, 0), .003)
    icon(tgt=(0, 0, 1.05))
@asset
def ic_lab():     # 놀이터: 분수피자 + 수모형 + 시계
    pizza(.92, (-.45, -.35, .1), .25); rod((.75, .35, 0), .19, 'green', 10); rod((1.02, .5, 0), .19, 'sky', 7); cubes(3, (.45, -.95, 0), .27, 'coral')
    cyl(.52, .16, (-.55, .95, .62), 'navy', .05, FRONT); cyl(.44, .17, (-.55, .94, .62), 'white', .02, FRONT); tube([(-.55, .84, .62), (-.55, .84, .92)], .03, 'coral'); tube([(-.55, .84, .62), (-.33, .84, .62)], .035, 'navy'); icon(tgt=(0, 0, .75))
@asset
def ic_code():    # 블록코딩: 끼워지는 블록 (엔트리풍 색)
    for i, (c, w, x) in enumerate((('green', 2.1, 0), ('sky', 1.75, -.18), ('yellow', 2.25, .07), ('coral', 1.6, -.25))):
        z = 1.95 - i * .5; box((w, .55, .44), (x, 0, z), c, .07); box((.34, .5, .12), (-.72, 0, z - .24), c, .03)
        if i == 0: ball(.17, (-.72, -.27, z), 'white', (1, .3, 1)); cone(.09, .001, .10, (-.70, -.33, z), 'green', .004, (0, R(90), 0), 3)
        for k in range(2 if i % 2 else 1): cyl(.13, .04, (x + w * .18 + k * .34, -.285, z), 'white', .015, FRONT)
    icon(cam=(3.4, -10, 4.2), tgt=(0, 0, 1.2), ortho=2.9)
@asset
def ic_coach():   # AI 코치: 펜 든 로봇
    box((1.35, .95, 1.05), (0, 0, 1.55), 'white', .28); box((1.05, .08, .62), (0, -.47, 1.58), 'ink', .13)
    for s in (-1, 1): ball(.11, (s * .25, -.52, 1.6), mat('#6fe7ff', emit=2.2), (1, .3, 1.25)); cyl(.15, .16, (s * .73, 0, 1.55), 'sky', .04, (0, R(90), 0)); tube([(s * .45, 0, .75), (s * .85, -.2, .62), (s * .95, -.5, .92)], .095, 'sky'); ball(.14, (s * .95, -.5, .92), 'white')
    tube([(0, 0, 2.05), (0, 0, 2.35)], .035, 'grey'); ball(.12, (0, 0, 2.42), 'yellow'); cyl(.42, .72, (0, 0, .55), 'white', .16); ball(.13, (0, -.41, .62), 'coral', (1, .3, 1)); cyl(.30, .16, (0, 0, .1), 'sky', .05)
    tube([(.80, -.62, .55), (1.12, -.62, 1.55)], .075, 'yellow'); cone(.075, .005, .2, (.77, -.62, .44), 'navy', .005, (R(180), R(18), 0)); icon(tgt=(0, 0, 1.2), ortho=3.7)
@asset
def ic_quest():   # 모험: 보물상자 + 깃발 섬
    cyl(1.35, .32, (0, 0, .16), 'green', .12); cyl(1.18, .3, (0, 0, -.02), 'woodd', .1); box((1.15, .75, .5), (-.1, -.25, .58), 'wood', .05); cyl(.375, 1.15, (-.1, .06, 1.02), 'woodd', .05, (R(-28), R(90), 0))
    for x in (-.5, .3): box((.12, .79, .54), (x, -.25, .58), 'yellow', .02)
    random.seed(4)
    for i in range(16): cyl(.13, .05, (-.1 + random.uniform(-.42, .42), -.27 + random.uniform(-.22, .22), .84 + random.uniform(0, .13)), mat('yellow', .25, .5), .015, (random.uniform(-.5, .5), random.uniform(-.5, .5), 0))
    tube([(.95, .35, .3), (.95, .35, 2.05)], .045, 'white'); box((.72, .04, .46), (.60, .35, 1.78), 'coral', .02); icon(tgt=(0, 0, .85))
@asset
def ic_arcade():  # 미니게임: 조이스틱
    box((1.9, 1.4, .55), (0, 0, .28), 'purple', .16); cyl(.42, .12, (-.38, 0, .60), 'ink', .04); tube([(-.38, 0, .62), (-.24, -.04, 1.42)], .075, 'white'); ball(.31, (-.22, -.05, 1.60), 'coral')
    for x, y, c in ((.35, -.28, 'yellow'), (.66, .08, 'mint'), (.30, .32, 'sky')): cyl(.17, .16, (x, y, .62), c, .05)
    icon(tgt=(0, 0, .8), ortho=3.3)
@asset
def ic_marble():  # 수학 마블: 도시
    box((2.6, 2.6, .18), (0, 0, .09), 'wood', .06); cs = ['coral', 'yellow', 'sky', 'mint', 'lilac']
    for i in range(5):
        for x, y in ((-1.04 + i * .52, -1.04), (1.04, -1.04 + i * .52), (1.04 - i * .52, 1.04), (-1.04, 1.04 - i * .52))[:4 if i < 4 else 0]: box((.47, .47, .08), (x, y, .2), cs[(i + int(x > 1) * 2 + int(y > 1)) % 5], .03)
    house(1, (-.42, -.42, .18), 'coral', .55); house(2, (.42, -.12, .18), 'sky', .55); house(3, (-.25, .52, .18), 'purple', .5); icon(tgt=(0, 0, .6), ortho=4.1)
@asset
def ic_game():    # 주사위
    die(1.05, (-.3, -.1, .53), (0, 0, R(18))); die(.8, (.85, .35, .41), (R(90), 0, R(50))); icon(tgt=(.12, 0, .55), ortho=3.1)
@asset
def ic_sheet():   # 활동지
    for i, (r, c) in enumerate(((-9, 'cream'), (5, 'white'))):
        n = track(); box((1.5, 2.0, .05), (0, 0, 0), c, .02)
        if i: 
            for k in range(3): box((.22, .22, .03), (-.5, .62 - k * .55, .035), ('coral', 'yellow', 'green')[k], .02); box((.72, .07, .02), (.12, .68 - k * .55, .03), 'grey', .01); box((.5, .07, .02), (.01, .54 - k * .55, .03), 'grey', .01)
        group([o for o in n() if o.parent is None], (0, 0, .1 + i * .08), (0, 0, R(r)))
    tube([(.55, -.95, .3), (1.05, .35, .62)], .09, 'yellow'); cone(.09, .008, .24, (.505, -1.065, .272), 'navy', .005, (R(104), 0, R(-21))); icon(tgt=(.05, -.1, .15), ortho=3.0, cam=(3.5, -7, 9))
@asset
def ic_std():     # 성취기준: 책
    for i, (c, r) in enumerate((('blue', 4), ('coral', -8), ('yellow', 7))):
        n = track(); box((1.7, 1.2, .34), (0, 0, 0), 'white', .02); 
        for z in (-.19, .19): box((1.82, 1.32, .06), (0, 0, z), c, .025)
        box((.07, 1.32, .44), (-.9, 0, 0), c, .03); group([o for o in n() if o.parent is None], (0, 0, .23 + i * .45), (0, 0, R(r)))
    cyl(.4, .1, (0, 0, 1.55), 'navy', .03); box((.95, .95, .07), (0, 0, 1.65), 'navy', .02, (0, 0, R(30))); tube([(0, 0, 1.7), (.4, -.2, 1.7), (.5, -.3, 1.45)], .022, 'yellow'); icon(tgt=(0, 0, .85), ortho=3.1)
@asset
def ic_diagnose(): # 진단: 돋보기 + 막대
    for i, (c, z) in enumerate((('coral', .5), ('yellow', .85), ('sky', 1.2), ('green', 1.6))): box((.36, .36, z), (-.95 + i * .47, .3, z / 2), c, .05)
    torus(.52, .09, (.35, -.6, 1.0), 'navy', (R(80), 0, R(12))); cyl(.48, .04, (.35, -.6, 1.0), mat('#bfe8ff', .05, 1, alpha=.45), .01, (R(80), 0, R(12))); tube([(.72, -.68, .62), (1.15, -.78, .16)], .10, 'orange'); icon(tgt=(0, 0, .75), ortho=3.2)
@asset
def ic_about():   # 연구 소개: 트로피
    cyl(.6, .24, (0, 0, .12), 'navy', .05); cyl(.42, .16, (0, 0, .32), 'woodd', .04); cone(.12, .2, .4, (0, 0, .6), mat('yellow', .22, .6), .02); g = mat('yellow', .22, .6)
    ball(.62, (0, 0, 1.28), g, (1, 1, .95)); cyl(.66, .5, (0, 0, 1.52), g, .03); cyl(.56, .06, (0, 0, 1.77), 'orange', .02)
    for s in (-1, 1): torus(.30, .065, (s * .74, 0, 1.45), g, FRONT)
    text('1', .62, (0, -.68, 1.42), 'white', .04); icon(tgt=(0, 0, .98), ortho=3.0)

# ---------- 게임 소품 ----------
def small(**k): stage(**{**dict(cam=(4.4, -9, 5.2), tgt=(0, 0, .75), ortho=2.6, res=(360, 360), samples=48), **k})
@asset
def house1(): house(1, (0, 0, 0), 'coral'); small()
@asset
def house2(): house(2, (0, 0, 0), 'sky'); small(tgt=(0, 0, .95), ortho=2.9)
@asset
def house3(): house(3, (0, 0, 0), 'purple'); small(tgt=(0, 0, 1.4), ortho=3.9)
@asset
def unit(): box((1, 1, 1), (0, 0, .5), 'yellow', .1); small(tgt=(0, 0, .5), ortho=2.0, res=(200, 200))
@asset
def ten(): rod((-1.8, 0, 0), .4, 'green', 10, 'x'); small(cam=(3, -9, 5.2), tgt=(0, 0, .2), ortho=4.4, res=(520, 200))
@asset
def hundred():
    for i in range(10):
        for j in range(10): box((.197, .197, .2), (-.9 + i * .2, -.9 + j * .2, .1), 'orange', .025)
    small(tgt=(0, 0, .1), ortho=3.0, res=(300, 300))
@asset
def pizza_top():
    pizza(1.0, (0, 0, .1), 0); stage((0, 0, 12), (0, 0, 0), ortho=2.12, res=(640, 640), floor=None)
@asset
def ufo():        # 별똥별 대신: 부드러운 별
    import bmesh
    me = bpy.data.meshes.new('s'); bm = bmesh.new(); vs = [bm.verts.new(((.95 if i % 2 == 0 else .48) * math.sin(i * math.pi / 5), 0, (.95 if i % 2 == 0 else .48) * math.cos(i * math.pi / 5))) for i in range(10)]
    f = bm.faces.new(vs); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, .38, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o); me.materials.append(mat('yellow', .3, .5)); b = o.modifiers.new('b', 'BEVEL'); b.width = .14; b.segments = 6
    for p in me.polygons: p.use_smooth = True
    for s in (-1, 1): ball(.075, (s * .2, -.14, .08), 'ink', (1, .4, 1.3)); ball(.09, (s * .36, -.12, -.1), 'pink', (1, .3, .7))
    tube([(-.1, -.14, -.12), (0, -.15, -.18), (.1, -.14, -.12)], .025, 'ink'); stage((1.2, -10, 1.2), (0, .1, 0), ortho=2.3, res=(320, 320), floor=None)

def eyes(y, z, s=.22, r=.15, angry=True):
    for k in (-1, 1):
        ball(r, (k * s, y, z), 'white', (1, .5, 1.1)); ball(r * .5, (k * s * .92, y - r * .42, z), 'ink', (1, .5, 1.1))
        if angry: tube([(k * (s + r), y - .08, z + r * 1.5), (k * (s - r * .8), y - .1, z + r * .85)], .035, 'ink')
@asset
def boss_num():   # 숫자 드래곤
    ball(.95, (0, 0, .9), 'coral', (1, .9, .95)); ball(.6, (0, -.45, .75), 'cream', (1, .75, 1)); ball(.62, (0, -.35, 1.85), 'coral', (1.1, .95, .85)); ball(.36, (0, -.85, 1.68), 'coral', (1.1, .8, .7)); eyes(-.80, 2.05)
    for s in (-1, 1): cone(.13, .01, .5, (s * .36, -.15, 2.45), 'yellow', .01, (0, R(s * 18), 0)); ball(.22, (s * .5, -.6, .16), 'coral', (1, 1.3, .7)); box((.75, .08, .6), (s * 1.12, .3, 1.35), 'orange', .04, (0, R(-s * 28), R(s * 18))); ball(.045, (s * .12, -1.12, 1.76), 'ink')
    text('123', .42, (0, -.93, .78), 'ink', .02); stage((3.2, -11, 4.4), (0, 0, 1.25), ortho=3.7, res=(560, 560))
@asset
def boss_rel():   # 규칙 문어
    ball(.95, (0, 0, 1.45), 'purple', (1, .95, 1.05)); eyes(-.82, 1.55, .3, .2)
    for i in range(8):
        a = i / 8 * math.tau + .2; tube([(.55 * math.cos(a), .55 * math.sin(a), .85), (1.05 * math.cos(a), 1.05 * math.sin(a), .35), (1.45 * math.cos(a + .25), 1.45 * math.sin(a + .25), .2)], .18, 'purple'); ball(.09, (1.05 * math.cos(a), 1.05 * math.sin(a), .52), 'lilac')
    tube([(-.16, -.90, 1.12), (0, -.93, 1.2), (.16, -.90, 1.12)], .035, 'ink')
    for i, c in enumerate(('yellow', 'mint', 'yellow')): ball(.14, (-.38 + i * .38, -.32, 2.28 + (i == 1) * .1), c)
    stage((3.2, -11, 4.8), (0, 0, 1.15), ortho=3.9, res=(560, 560))
@asset
def boss_geo():   # 도형 골렘
    box((1.45, 1.0, 1.25), (0, 0, 1.15), 'stone', .14); box((1.0, .85, .72), (0, -.05, 2.15), 'stone', .12); eyes(-.50, 2.2, .23, .13)
    for s in (-1, 1): box((.45, .5, .55), (s * .4, 0, .28), 'stone', .1); cone(.36, .02, .6, (s * 1.02, 0, 1.75), 'coral', .02, (0, 0, R(45)), 4); cyl(.26, .8, (s * 1.08, -.1, 1.05), 'sky', .06); ball(.3, (s * 1.12, -.16, .52), 'yellow')
    box((.34, .08, .34), (0, -.5, 1.2), 'mint', .03, (0, R(45), 0)); box((.5, .06, .07), (0, -.48, 1.93), 'ink', .02); stage((3.2, -11, 4.4), (0, 0, 1.25), ortho=3.7, res=(560, 560))
@asset
def boss_data():  # 막대 공룡
    ball(.9, (0, .1, .95), 'green', (1, 1.05, .95)); ball(.52, (0, -.5, .78), 'cream', (1, .7, 1.05)); ball(.6, (0, -.45, 1.85), 'green', (1, 1.05, .85)); ball(.4, (0, -.92, 1.68), 'green', (1.05, .8, .65)); eyes(-.92, 2.06, .24, .15); tube([(0, .8, .7), (0, 1.4, .5), (.35, 1.75, .8)], .26, 'green')
    for s in (-1, 1): ball(.3, (s * .5, -.35, .2), 'green', (.9, 1.35, .7)); tube([(s * .55, -.55, 1.2), (s * .62, -.95, 1.1)], .11, 'green'); ball(.04, (s * .12, -1.24, 1.76), 'ink')
    for i, (c, hh) in enumerate((('coral', .4), ('yellow', .62), ('sky', .85), ('purple', .55))): box((.2, .24, hh), (0, -.2 + i * .33, 2.35 - i * .22 + hh / 2 - .15), c, .03)
    stage((5.6, -10, 4.6), (0, .15, 1.3), ortho=3.8, res=(560, 560))

# ---------- 대표 장면 ----------
@asset
def hero():
    cyl(3.3, .34, (0, .2, -.17), 'wood', .1); cyl(3.0, .06, (0, .2, .02), 'cream', .02); doctor('point', (-.95, .25, .05), 10, .98)
    box((2.0, .16, 2.35), (1.45, .95, 1.35), 'wood', .06, (R(-7), 0, R(-9))); box((1.75, .06, 2.05), (1.44, .845, 1.36), 'white', .04, (R(-7), 0, R(-9)))
    ry = R(-9)
    for d, x, z, c in (('2', -.05, 2.02, 'green'), ('7', .55, 2.02, 'yellow'), ('8', -.05, 1.36, 'green'), ('9', .55, 1.36, 'yellow')):
        xx = 1.28 + x; yy = .78 - (xx - 1.44) * .158 + (z - 1.36) * .122; box((.50, .07, .58), (xx, yy, z), c, .04, (R(-7), 0, ry)); text(d, .52, (xx - .006, yy - .05, z), 'ink', .012, (R(83), 0, ry), .003)
    for o in plus(.34, (.74, .80, 1.36), 'coral', .08): o.rotation_euler = (R(-7), 0, ry)
    box((1.5, .05, .07), (1.44, .69, .93), 'blue', .02, (R(-7), 0, ry))
    pizza(.62, (.55, -1.75, .13), .25, (0, 0, R(20)), .13); rod((2.55, -.35, .05), .17, 'green', 10); rod((2.78, -.2, .05), .17, 'sky', 8); cubes(5, (1.55, -1.35, .05), .25, 'yellow'); die(.5, (-2.2, -1.15, .31), (0, 0, R(24)))
    house(1, (-2.35, .75, .05), 'coral', .62); house(2, (-2.75, .05, .05), 'sky', .42)
    for i, c in enumerate(('green', 'sky', 'coral')): box((.85, .3, .23), (-1.05 + .06 * i, -1.95 + i * 0, .17 + (2 - i) * .25), c, .05, (0, 0, R(-6)))
    stage((4.6, -12, 6.4), (.05, 0, 1.32), ortho=7.0, res=(1500, 1240), samples=110)

for n, f in S.items():
    if ONLY and n not in ONLY: continue
    reset(); f(); render(os.path.join(OUT, n + '.png'))
