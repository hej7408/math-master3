"""세로식·가로식 한 장을 가상 글씨로 만들어 js/ink.js 를 시험할 자료를 출력해요. 사용: python pages.py 300 out.json"""
import sys, json, numpy as np
sys.path.insert(0, __file__.rsplit('pages.py',1)[0] or '.')
import train as T
ASP = {'1':.25,'+':.75,'-':.6,'x':.65,'/':.65,'=':.65}
def put(r, c, x, y, H):
    """왼쪽 x, 가운데 높이 y 에 글자 c. 반환: 획, 오른쪽 끝"""
    if c == '.':
        q = np.array([[x+2,y+H*.45],[x+4,y+H*.47]]); return [q], x+H*.2
    st = T.distort(T.char(c,r),r,c); P = np.vstack(st); lo, hi = P.min(0), P.max(0)
    h = H*r.uniform(.85,1.12)*(.62 if c in '+x/' else .3 if c in '=' else .06 if c == '-' else 1); w = H*ASP.get(c,.62)*r.uniform(.8,1.2)
    d = np.maximum(hi-lo,1e-6); k = np.array([w/d[0], h/d[1]])
    if c == '1' and d[0] < .2: k[0] = k[1]
    if c == '-': k = np.array([w/d[0]]*2)
    st = [(s-lo)*k + [x, y-(hi-lo)[1]*k[1]/2 + r.normal(0,.04)*H] for s in st]; return st, x + (hi-lo)[0]*k[0]
def page(seed):
    r = np.random.default_rng(seed); H = r.uniform(38,62); pit = H*r.uniform(.85,1.15); op = '+-x'[r.integers(3)] if seed % 4 else '='
    out = []; top = 30+H*.9
    def right(s, y, X):
        x = X
        for c in reversed(s):
            if c == '.': st,_ = put(r,c,x+pit*.02,y,H); x -= pit*.22
            else: st,_ = put(r,c,x-pit*.85+r.normal(0,.04)*H,y,H); x -= pit
            out.extend(st)
        return x
    if op == '=':
        a, b = r.integers(3,999), r.integers(2,99); o = '+-x'[r.integers(3)]; a, b = max(a,b), min(a,b); v = {'+':a+b,'-':a-b,'x':a*b}[o]; s = f'{a}{o}{b}={v}'; x = 20
        for c in s: st, x = put(r,c,x,top,H); out += st; x += H*r.uniform(.18,.38)
        return dict(kind='line', s=s, strokes=[np.round(q,1).tolist() for q in out], W=900, H=400)
    dec = op != 'x' and r.random() < .2
    if op == 'x': a, b = int(r.integers(12,999)), int(r.integers(2,10)); v = a*b; sa, sb, sv = str(a), str(b), str(v)
    else:
        a, b = sorted((int(r.integers(10,999)), int(r.integers(5,999))), reverse=True); v = a+b if op == '+' else a-b
        sa, sb, sv = (str(a),str(b),str(v)) if not dec else (f'{a/10:.1f}',f'{b/10:.1f}',f'{v/10:.1f}')
    X = 330; dy = H*r.uniform(1.35,1.6)
    xa = right(sa, top, X); xb = right(sb, top+dy, X); st,_ = put(r,op,min(xa,xb)-H*.8,top+dy,H); out += st
    yr = top+dy+H*.85; x0 = min(xa,xb)-H*1.1; n = 12; out.append(np.stack([np.linspace(x0,X+H*.4,n), yr+r.normal(0,.03)*H*np.linspace(0,1,n)+r.normal(0,.6,n)],-1)); k = len(out)
    right(sv, yr+H*.85, X)
    if op == '+' and r.random() < .5: st,_ = put(r,'1',X-pit*1.6,top-H*.85,H*.38); out += st
    return dict(kind='col', a=sa, b=sb, op=op, r=sv, strokes=[np.round(q,1).tolist() for q in out], W=480, H=440)
if __name__ == '__main__': json.dump([page(5000+i) for i in range(int(sys.argv[1]))], open(sys.argv[2],'w'))
