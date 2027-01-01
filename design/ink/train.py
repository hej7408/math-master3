"""연산판 글자 인식 신경망 학습 (숫자 0~9, + − × ÷ =, 글자 아님)
학생 글씨 자료를 쓰지 않고, 손으로 쓰는 획 모양을 코드로 만들어 찌그러뜨린 가상 글씨로만 학습해요.
사용: python design/ink/train.py  →  js/inknet.js"""
import os
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import numpy as np, math, base64, json, sys, time, os
from multiprocessing import Pool
CL = list('0123456789+-x/=') + ['?']          # x:곱하기 /:나누기 ?:글자 아님
S = 28; BOX = 20.0; PEN = 1.15
R = np.random.default_rng

def arc(cx, cy, rx, ry, a0, a1, n=14):
    t = np.radians(np.linspace(a0, a1, n)); return [(cx + rx*math.cos(a), cy + ry*math.sin(a)) for a in t]
def L(*p): return list(p)
def pick(r, *o): return o[r.integers(len(o))]()
def u(r, a, b): return r.uniform(a, b)

def char(c, r):
    """획 목록. 좌표는 대략 0~1, y는 아래쪽"""
    if c == '0':
        s = u(r, -150, -40); over = u(r, -25, 60); d = r.choice([-1, 1], p=[.8, .2]); w = u(r, .24, .46)
        return [arc(.5, .5, w, .5, s, s + d*(360+over), 26)]
    if c == '1':
        def flag(): return [L((u(r,.25,.42), u(r,.12,.34)), (.5, 0), (.5, 1))]
        def base(): return [L((.3,.2),(.5,0),(.5,1)), L((.22,1),(.78,1))]
        return pick(r, *([lambda: [L((.5,0),(.5+u(r,-.06,.06),1))]]*5), flag, flag, base)
    if c == '2':
        m = u(r,.45,.62)
        def a(): return [arc(.48,.28,.36,.28,-165+u(r,-15,35),25,12)+[(.62,m),(.1,1)]+[(.5,1+u(r,-.06,.04)),(.9,1+u(r,-.08,.06))]]
        def loop(): return [arc(.48,.28,.36,.28,-165,30,12)+[(.55,.66),(.24,.95),(.1,.9),(.2,.8),(.42,.92),(.7,1.0),(.95,.9)]]
        def z(): return [L((.12,.08),(.5,0),(.85,.12),(.8,.36),(.45,.7),(.08,1),(.92,1))]
        return pick(r, a, a, a, loop, z)
    if c == '3':
        q = u(r,.42,.54); k = u(r,.28,.55)
        def a(): return [arc(.42,q/2,.36,q/2,-150,75,11)+[(k,q)]+arc(.42,(1+q)/2,.42,(1-q)/2,-75,150,12)]
        def flat(): return [L((.12,.02),(.8,.02),(.42,.4))+arc(.42,.7,.42,.3,-75,150,12)]
        return pick(r, a, a, a, flat)
    if c == '4':
        y = u(r,.55,.74); x = u(r,.58,.8)
        def a(): return [L((u(r,.35,.6),0),(.05,y),(1,y+u(r,-.05,.05))), L((x,u(r,.15,.42)),(x+u(r,-.05,.05),1))]
        def op(): return [L((.15,u(r,0,.1)),(.1,y),(.95,y)), L((x,u(r,0,.2)),(x,1))]
        def one(): return [L((x,1),(x,0),(.05,y),(1,y))]
        def cl(): return [L((x,0),(.05,y),(1,y)), L((x,0),(x,1))]
        return pick(r, a, a, op, op, one, cl)
    if c == '5':
        t = u(r,.34,.48); g = u(r,-.06,.1)
        bowl = lambda: arc(.42,(1+t)/2+.02,.42,(1-t)/2,-125,140,14)
        def two(): return [[(.2,.03),(.15,t+.05)]+bowl(), L((.2+g,u(r,-.03,.05)),(u(r,.75,.98),u(r,-.06,.05)))]
        def one(): return [L((u(r,.75,.95),.0),(.2,.02),(.15,t+.05))+bowl()]
        return pick(r, two, two, two, one, one)
    if c == '6':
        q = u(r,.42,.6)
        def a(): return [L((u(r,.5,.85),0),(.3,.25),(.1,(1+q)/2-.05))+arc(.45,(1+q)/2,.36,(1-q)/2,180,-190+u(r,-30,20),18)]
        def st(): return [L((.25,0),(.1,(1+q)/2))+arc(.45,(1+q)/2,.36,(1-q)/2,180,-190,18)]
        return pick(r, a, a, a, st)
    if c == '7':
        b = (u(r,.25,.6),1)
        def a(): return [L((.05,u(r,0,.08)),(.9,u(r,-.03,.06)),b)]
        def hook(): return [L((.08,u(r,.2,.42)),(.08,.03),(.9,.02),b)]
        def hook2(): return [L((.08,.02),(.06,u(r,.22,.42))), L((.08,.03),(.9,.02),b)]
        def bar(): return [L((.05,.02),(.9,.02),b), L((.25,.5),(.85,.5))]
        def cv(): return [L((.05,.05),(.5,.04),(.9,.02),(.6,.45),(.45,.75),b)]
        return pick(r, a, a, hook, hook, hook2, hook2, bar, cv)
    if c == '8':
        q = u(r,.4,.54)
        def s(): return [[(.8,.12)]+arc(.5,q/2,.33,q/2,-40,-250,10)+arc(.48,(1+q)/2,.4,(1-q)/2,-60,240,16)+[(.6,q*.85),(.82,.1)]]
        def two(): return [arc(.5,q/2,.32,q/2,-90,-90+360+u(r,-20,30),16), arc(.5,(1+q)/2,.4,(1-q)/2,-90,-90+360+u(r,-20,30),18)]
        def x(): return [L((.5,0),(.15,.2),(.5,.48),(.85,.78),(.5,1),(.12,.78),(.5,.48),(.83,.2),(.5,0))]
        return pick(r, s, s, x, two)
    if c == '9':
        q = u(r,.42,.6); e = (u(r,.2,.85),1)
        o = lambda: arc(.44,q/2,.34,q/2,-20,-20-350+u(r,-25,15),18)
        def st(): return [o()+[(.79,.1),(.78,.5),(u(r,.6,.82),1)]]
        def cu(): return [o()+[(.79,.12),(.77,.6),(.55,.95),(.2,.95)]]
        def two(): return [o(), L((.79,u(r,0,.12)),(.77,.5),(u(r,.55,.82),1))]
        return pick(r, st, st, cu, two)
    if c == '+':
        h = L((0,.5+u(r,-.08,.08)),(1,.5+u(r,-.08,.08))); v = L((.5+u(r,-.1,.1),u(r,-.1,.12)),(.5+u(r,-.1,.1),1+u(r,-.1,.1)))
        return [h, v] if r.random() < .5 else [v, h]
    if c == '-': return [L((0,.5),(.5,.5+u(r,-.03,.03)),(1,.5+u(r,-.08,.08)))]
    if c == 'x':
        k = u(r,.6,1)
        return [L((0,0),(k,1)), L((k,u(r,-.08,.08)),(0,1+u(r,-.08,.08)))]
    if c == '/':
        y = .5; g = u(r,.26,.5); dx = u(r,-.1,.1)
        dot = lambda X, Y: [(X,Y),(X+u(r,-.06,.06),Y+u(r,-.06,.06)),(X+u(r,-.04,.06),Y+u(r,0,.06))]
        return [L((0,y),(1,y+u(r,-.08,.08))), dot(.5+dx,y-g), dot(.5-dx,y+g)]
    if c == '=':
        g = u(r,.14,.38)
        return [L((u(r,-.06,.1),.5-g),(1+u(r,-.15,.05),.5-g+u(r,-.06,.06))), L((u(r,-.06,.1),.5+g),(1+u(r,-.15,.05),.5+g+u(r,-.06,.06)))]
    # 글자 아님: 붙은 두 글자, 반쪽 글자, 낙서, 글자+선
    k = r.integers(5)
    if k <= 1:
        a, b = (CL[r.integers(10)] for _ in 'ab'); d = u(r,.9,1.35)
        return [[(x*.8,y) for x,y in s] for s in char(a,r)] + [[(x*.8+d,y+u(r,-.02,.02)) for x,y in s] for s in char(b,r)]
    if k == 2:
        n = r.integers(5,12); p = np.cumsum(r.normal(0,.35,(n,2)),0); return [[tuple(q) for q in p]]
    if k == 3:
        s = char(CL[r.integers(2,10)],r); return s + [L((u(r,-.5,0),1.25),(1.4,1.25+u(r,-.1,.1)))]
    a = CL[r.integers(10)]; return char(a,r) + [[(x+u(r,-.01,.01),y+1.25) for x,y in s] for s in char(CL[r.integers(10)],r)]

def smooth(p, r, n=9):
    """Catmull-Rom. 꺾인 글자도 나오게 일부는 직선 그대로"""
    p = np.array(p, float)
    if len(p) < 3 or (len(p) < 7 and r.random() < .55):
        out = [p[0]]
        for a, b in zip(p[:-1], p[1:]): out += [a + (b-a)*t for t in np.linspace(0,1,7)[1:]]
        return np.array(out)
    q = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]]); out = []; t = np.linspace(0,1,5 if len(p) > 10 else n)[:-1,None]
    for i in range(1, len(q)-2):
        a,b,c,d = q[i-1:i+3]; out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t**2+(-a+3*b-3*c+d)*t**3))
    return np.vstack(out+[p[-1:]])

def raster(strokes):
    """획을 0.5칸 간격의 점으로 나눠 그려요. js/ink.js 의 raster 와 같은 계산이어야 해요"""
    P = np.vstack(strokes); lo, hi = P.min(0), P.max(0); k = BOX/max((hi-lo).max(), 1e-6); c = (lo+hi)/2; pts = []
    for s in strokes:
        q = (s-c)*k + (S-1)/2; pts.append(q[:1])
        if len(q) > 1:
            d = np.diff(q, axis=0); n = np.maximum(1, np.ceil(np.hypot(d[:,0],d[:,1])/.5)).astype(int); i = np.repeat(np.arange(len(d)), n)
            f = (np.arange(len(i)) - np.repeat(np.cumsum(n)-n, n) + 1)/n[i]; pts.append(q[i] + d[i]*f[:,None])
    q = np.vstack(pts); g = np.floor(q).astype(int)[:,None,:] + OFF[None]; d = np.hypot(*(np.moveaxis(g - q[:,None,:], -1, 0)))
    best = np.full(S*S, 9.); ok = ((g >= 0)&(g < S)).all(-1); np.minimum.at(best, (g[...,1]*S+g[...,0])[ok], d[ok])
    return np.clip(PEN + .5 - best, 0, 1).reshape(S,S)
OFF = np.array([(x,y) for y in range(-1,3) for x in range(-1,3)])

def alen(s):
    d = np.cumsum(np.r_[0, np.hypot(*np.diff(s,axis=0).T)]); return d/max(d[-1],1e-6)

def distort(st, r, c):
    n = len(st); out = []; j = r.choice([.012,.03,.05])
    sh, rot = r.normal(0,.13), r.normal(0,.085); ax = math.exp(r.normal(0,.2))
    if c in '-=': ax = 1; sh *= .3
    M = np.array([[math.cos(rot),-math.sin(rot)],[math.sin(rot),math.cos(rot)]]) @ np.array([[ax,sh],[0,1]])
    w = r.normal(0,.05,(2,2,2)); ph = r.uniform(0,6.28,(2,2))
    for s in st:
        s = np.array(s,float); s = s + r.normal(0,j*.7,s.shape) + r.normal(0,j*.8,2); s = smooth(s,r)
        if len(s) > 9:                      # 시작·끝이 짧거나 삐침이 생긴 글씨
            if r.random() < .3: s = s[int(np.searchsorted(alen(s), u(r,0,.05))):]
            if r.random() < .3: s = s[:max(4, int(np.searchsorted(alen(s), 1-u(r,0,.05))))]
            if r.random() < .18: e = s[-1]-s[-4]; s = np.vstack([s, s[-1]+e*u(r,.2,.8)+r.normal(0,.05,2)])
            if r.random() < .12: s = np.vstack([s[0]+r.normal(0,.07,2), s])
        for a in range(2):
            s = s + np.stack([w[a,0,0]*np.sin((a+1)*2.6*s[:,1]+ph[a,0]), w[a,1,1]*np.sin((a+1)*2.6*s[:,0]+ph[a,1])],-1)
        out.append(s @ M.T)
    return out

def batch(a):
    seed, n = a; r = R(seed); X = np.zeros((n,S,S),np.uint8); y = np.zeros(n,np.int64)
    for i in range(n):
        y[i] = r.integers(17) % 16 if r.random() > .06 else 15; c = CL[y[i]]; X[i] = (raster(distort(char(c,r),r,c))*255).astype(np.uint8)
    return X, y

def thin(b):
    b = b.copy().astype(np.uint8); ch = True
    while ch:
        ch = False
        for k in (0,1):
            p = np.pad(b,1); n = [p[:-2,1:-1],p[:-2,2:],p[1:-1,2:],p[2:,2:],p[2:,1:-1],p[2:,:-2],p[1:-1,:-2],p[:-2,:-2]]
            B = sum(x.astype(int) for x in n); A = sum(((n[i]==0)&(n[(i+1)%8]==1)).astype(int) for i in range(8))
            c1,c2 = (n[0]*n[2]*n[4], n[2]*n[4]*n[6]) if k == 0 else (n[0]*n[2]*n[6], n[0]*n[4]*n[6])
            m = (b==1)&(B>=2)&(B<=6)&(A==1)&(c1==0)&(c2==0)
            if m.any(): b[m] = 0; ch = True
    return b
def fonts():
    """학습에 쓰지 않은 손글씨 글꼴로 시험 (뼈대만 뽑아 같은 굵기로 그림)"""
    from PIL import Image, ImageDraw, ImageFont
    X, y, nm = [], [], []
    for f in ['Inkfree','segoepr','segoeprb','comic','comici','LHANDW','HMKMMAG','HMKMAMI','JUICE___','PAPYRUS']:
        p = f'C:/Windows/Fonts/{f}.ttf'
        if not os.path.exists(p): continue
        F = ImageFont.truetype(p, 90)
        for i, c in enumerate('0123456789+ ×÷='):
            im = Image.new('L',(160,170),0); ImageDraw.Draw(im).text((35,20),c,255,font=F); b = (np.array(im)>110).astype(np.uint8)
            if b.sum() < 20: continue
            t = thin(b); pts = np.argwhere(t)[:,::-1].astype(float); X.append((raster([pts[k:k+1] for k in range(len(pts))])*255).astype(np.uint8)); y.append(i); nm.append(f+':'+c)
    return np.array(X), np.array(y), nm

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    import torch, torch.nn as nn, torch.nn.functional as Fn
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 240000; EP = int(sys.argv[2]) if len(sys.argv) > 2 else 12; t0 = time.time(); torch.set_num_threads(10); torch.manual_seed(1)
    with Pool(10) as po:
        o = po.map(batch, [(s,2000) for s in range(N//2000)]); v = po.map(batch, [(90000+s,1000) for s in range(10)])
    X = torch.from_numpy(np.concatenate([a for a,_ in o])); Y = torch.from_numpy(np.concatenate([b for _,b in o])); VX = torch.from_numpy(np.concatenate([a for a,_ in v])); VY = torch.from_numpy(np.concatenate([b for _,b in v]))
    print('data', len(X), round(time.time()-t0,1), 's', flush=True)
    net = nn.Sequential(nn.Conv2d(1,12,5,2,2), nn.ReLU(), nn.Conv2d(12,24,3,2,1), nn.ReLU(), nn.Conv2d(24,32,3,2,1), nn.ReLU(), nn.Flatten(), nn.Dropout(.15), nn.Linear(512,64), nn.ReLU(), nn.Linear(64,16))
    B = 256; opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-3); steps = EP*(len(X)//B); sch = torch.optim.lr_scheduler.OneCycleLR(opt, 4e-3, total_steps=steps)
    inp = lambda x: x[:,None].float()/255
    FX, FY, FN = fonts(); FXt = torch.from_numpy(FX)
    for e in range(EP):
        net.train(); pm = torch.randperm(len(X))
        for k in range(0, len(X)-B+1, B):
            i = pm[k:k+B]; loss = Fn.cross_entropy(net(inp(X[i])), Y[i], label_smoothing=.03); opt.zero_grad(); loss.backward(); opt.step(); sch.step()
        net.eval()
        with torch.no_grad(): va = (net(inp(VX)).argmax(1)==VY).float().mean().item(); fp = net(inp(FXt)).argmax(1).numpy()
        print(e, 'val', round(va,4), 'fonts', round((fp==FY).mean(),4), round(time.time()-t0), 's', flush=True)
    print('font errors:', [f'{n}→{CL[a]}' for n,a,b in zip(FN,fp,FY) if a != b])
    with torch.no_grad(): p = net(inp(VX)).argmax(1)
    cm = {}
    for a,b in zip(VY.tolist(), p.tolist()):
        if a != b: cm[CL[a]+'→'+CL[b]] = cm.get(CL[a]+'→'+CL[b],0)+1
    print('val confusions:', sorted(cm.items(), key=lambda x:-x[1])[:12])
    layers = []
    for m in net:
        if hasattr(m,'weight'):
            w = m.weight.detach().numpy().ravel(); k = float(np.abs(w).max()/127); layers.append({'k': k, 'w': base64.b64encode(np.round(w/k).astype(np.int8).tobytes()).decode(), 'b': [round(float(x),5) for x in m.bias.detach().numpy()]})
    here = os.path.dirname(os.path.abspath(__file__)); js = os.path.join(here,'..','..','js','inknet.js')
    open(js,'w',encoding='utf8',newline='\n').write('/* 글자 인식 신경망의 값 (자동 생성: design/ink/train.py). 가상 글씨로만 학습했어요. */\nwindow.MD = window.MD || {};\nMD.inknet = ' + json.dumps({'classes': CL, 'layers': layers}, separators=(',',':'), ensure_ascii=False) + ';\n')
    with torch.no_grad(): lg = net(inp(VX[:60])).numpy()
    if len(sys.argv) > 3: json.dump({'x': VX[:60].reshape(60,-1).tolist(), 'y': VY[:60].tolist(), 'lg': lg.tolist()}, open(sys.argv[3],'w'))
    print('size', os.path.getsize(js))
