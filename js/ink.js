/* 필체 인식 — 화이트보드에 쓴 획을 숫자·기호·세로식으로 읽어요.
   작은 신경망(js/inknet.js)이 기기 안에서 계산해요. 글씨가 밖으로 전송되지 않고, 인터넷이 없어도 돼요. */
window.MD = window.MD || {};
(function () {
  const S = 28, BOX = 20, PEN = 1.15, OUT = { x: '×', '/': '÷', '-': '−' };
  let net = null;
  function load() {
    if (net || !MD.inknet) return net;
    const dec = (l) => { const s = atob(l.w), w = new Float32Array(s.length); for (let i = 0; i < s.length; i++) { const v = s.charCodeAt(i); w[i] = (v > 127 ? v - 256 : v) * l.k; } return { w, b: l.b }; };
    return (net = { cls: MD.inknet.classes, L: MD.inknet.layers.map(dec) });
  }
  function conv(x, ci, n, l, co, k, st, pad) {
    const m = Math.floor((n + 2 * pad - k) / st) + 1, o = new Float32Array(co * m * m);
    for (let c = 0; c < co; c++) for (let r = 0; r < m; r++) for (let q = 0; q < m; q++) {
      let s = l.b[c]; const y0 = r * st - pad, x0 = q * st - pad;
      for (let i = 0; i < ci; i++) for (let a = 0; a < k; a++) { const y = y0 + a; if (y < 0 || y >= n) continue; for (let b = 0; b < k; b++) { const z = x0 + b; if (z < 0 || z >= n) continue; const v = x[(i * n + y) * n + z]; if (v) s += v * l.w[((c * ci + i) * k + a) * k + b]; } }
      o[(c * m + r) * m + q] = s > 0 ? s : 0;
    }
    return o;
  }
  const dense = (x, l, n, relu) => { const o = new Float32Array(n), m = x.length; for (let i = 0; i < n; i++) { let s = l.b[i]; for (let j = 0; j < m; j++) s += x[j] * l.w[i * m + j]; o[i] = relu && s < 0 ? 0 : s; } return o; };
  function logits(img) { const L = load().L; return dense(dense(conv(conv(conv(img, 1, 28, L[0], 12, 5, 2, 2), 12, 14, L[1], 24, 3, 2, 1), 24, 7, L[2], 32, 3, 2, 1), L[3], 64, true), L[4], 16); }

  const boxOf = (sts) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; sts.forEach((s) => s.p.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); })); return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }; };
  /* 학습 때와 똑같이 그려야 해요 (design/ink/train.py 의 raster) */
  function raster(sts) {
    const b = boxOf(sts), k = BOX / Math.max(b.w, b.h, 1e-6), best = new Float32Array(S * S).fill(9), m = (S - 1) / 2;
    const put = (x, y) => { const fx = Math.floor(x), fy = Math.floor(y); for (let j = fy - 1; j < fy + 3; j++) for (let i = fx - 1; i < fx + 3; i++) { if (i < 0 || j < 0 || i >= S || j >= S) continue; const d = Math.hypot(i - x, j - y); if (d < best[j * S + i]) best[j * S + i] = d; } };
    sts.forEach((s) => { const q = s.p.map((a) => [(a[0] - b.cx) * k + m, (a[1] - b.cy) * k + m]); put(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) { const dx = q[i][0] - q[i - 1][0], dy = q[i][1] - q[i - 1][1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.5)); for (let t = 1; t <= n; t++) put(q[i - 1][0] + (dx * t) / n, q[i - 1][1] + (dy * t) / n); } });
    return best.map((d) => Math.min(1, Math.max(0, PEN + 0.5 - d)));
  }
  const flat = (sts) => sts.flatMap((s) => (s.more ? [s, s.more] : [s]));
  function classify(sts) {
    sts = flat(sts);
    const z = logits(raster(sts)), cls = net.cls, mx = Math.max(...z); let sum = 0; const e = Array.from(z, (v) => { const t = Math.exp(v - mx); sum += t; return t; });
    const pr = {}; cls.forEach((c, i) => (pr[OUT[c] || c] = e[i] / sum)); const top = Object.keys(pr).filter((c) => c !== '?').sort((a, b) => pr[b] - pr[a]);
    return { c: top[0], p: pr[top[0]], pr, alt: top.slice(0, 4) };
  }

  /* 화이트보드 획 → 지우개로 지운 부분을 뺀 획 (화면 좌표) */
  function visible(strokes, W, H) {
    let out = [];
    strokes.forEach((s, n) => {
      const p = []; s.pts.forEach((q) => { const c = [q[0] * W, q[1] * H], l = p[p.length - 1]; if (l) { const k = Math.floor(Math.hypot(c[0] - l[0], c[1] - l[1]) / 4); for (let i = 1; i < k; i++) p.push([l[0] + ((c[0] - l[0]) * i) / k, l[1] + ((c[1] - l[1]) * i) / k]); } p.push(c); });
      if (!s.erase) { out.push({ p, id: s.uid || n, dot: p.length < 3 }); return; }
      const r = s.size * 1.6 + 1, bx = boxOf([{ p }]); const next = [];
      out.forEach((o) => {
        const b = boxOf([o]); if (b.x0 > bx.x1 + r || b.x1 < bx.x0 - r || b.y0 > bx.y1 + r || b.y1 < bx.y0 - r) { next.push(o); return; }
        let run = [], cut = false; const flush = () => { if (run.length > 2 || (run.length && !cut)) next.push({ p: run, id: o.id + (cut ? '~' + next.length : ''), dot: o.dot }); run = []; };
        o.p.forEach((q) => { if (p.some((a) => Math.hypot(a[0] - q[0], a[1] - q[1]) < r)) { cut = true; flush(); } else run.push(q); }); flush();
      });
      out = next;
    });
    return eights(out.map((s) => Object.assign(s, { b: boxOf([s]) })));
  }
  /* 동그라미 두 개를 위아래로 붙여 쓴 8은 한 글자로 묶어요 (두 줄로 나뉘지 않게) */
  function eights(v) {
    const ring = (s) => s.p.length > 8 && s.b.h > 7 && s.b.w > 0.35 * s.b.h && s.b.w < 2.6 * s.b.h && Math.hypot(s.p[0][0] - s.p[s.p.length - 1][0], s.p[0][1] - s.p[s.p.length - 1][1]) < 0.5 * Math.max(s.b.w, s.b.h);
    const c = v.filter(ring), gone = new Set();
    c.forEach((a) => c.forEach((b) => {
      if (a === b || gone.has(a) || gone.has(b) || a.b.cy >= b.b.cy) return; const gap = b.b.y0 - a.b.y1, m = Math.min(a.b.h, b.b.h);
      if (Math.abs(gap) > 0.22 * m || Math.abs(a.b.cx - b.b.cx) > 0.4 * Math.max(a.b.w, b.b.w) || Math.max(a.b.h, b.b.h) > 2 * m) return;
      const g = classify([a, b]); if (g.c !== '8' || g.p < 0.8) return; a.more = b; a.id = a.id + '+' + b.id; gone.add(b);
    }));
    gone.size && c.forEach((a) => { if (a.more) a.b = boxOf([a, a.more]); });
    return v.filter((s) => !gone.has(s));
  }
  function charHeight(v) { const a = v.map((s) => s.b.h).filter((x) => x > 12).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length * 0.65)] : 40; }
  const isRule = (s, H) => s.b.w > 1.5 * H && s.b.h < 0.25 * s.b.w && s.b.h < 0.6 * H;

  /* 줄 나누기: 큰 획으로 줄을 정하고 작은 획(점·짧은 선)은 가까운 줄에 붙여요 */
  function rows(v, H) {
    const big = v.filter((s) => s.b.h >= 0.5 * H).sort((a, b) => a.b.cy - b.b.cy), R = [];
    big.forEach((s) => { const r = R[R.length - 1]; if (r && Math.abs(s.b.cy - r.cy) < 0.6 * H) { r.s.push(s); r.cy = r.s.reduce((a, x) => a + x.b.cy, 0) / r.s.length; } else R.push({ s: [s], cy: s.b.cy }); });
    R.forEach((r) => { r.y0 = Math.min(...r.s.map((s) => s.b.y0)); r.y1 = Math.max(...r.s.map((s) => s.b.y1)); });
    const notes = [];
    v.filter((s) => s.b.h < 0.5 * H).forEach((s) => {
      const flat = s.b.h < 0.45 * s.b.w || Math.max(s.b.w, s.b.h) < 0.25 * H;
      let best = null, bd = 1e9; R.forEach((r) => { const d = s.b.cy < r.y0 ? r.y0 - s.b.cy : s.b.cy > r.y1 ? s.b.cy - r.y1 : 0; if (d < bd) { bd = d; best = r; } });
      const over = best && best.s.some((t) => t.b.h >= 0.5 * H && Math.min(t.b.x1, s.b.x1) - Math.max(t.b.x0, s.b.x0) > -0.12 * H && Math.min(t.b.y1, s.b.y1) - Math.max(t.b.y0, s.b.y0) > -0.12 * H);
      if (best && (bd < 0.14 * H || over) && (flat || over || (s.b.cy > best.y0 + 0.25 * H && s.b.cy < best.y1))) best.s.push(s); else notes.push(s); // 줄 위의 작은 숫자는 받아올림 메모
    });
    return { rows: R, notes };
  }

  /* 한 줄을 글자로 나누기: 이어진 획 1~4개씩 묶어 보고 가장 그럴듯한 나누기를 골라요 */
  function chars(row, H, fix) {
    /* 소수점 먼저 떼기: 줄 아래쪽의 아주 작은 획. 나누기(÷)의 아래 점은 바로 위에 가로 선이 있어서 구별돼요 */
    const tall = row.filter((q) => q.b.h > 0.5 * H), lo = tall.length ? Math.max(...tall.map((q) => q.b.y1)) : 0, hi = tall.length ? Math.min(...tall.map((q) => q.b.y0)) : 0;
    const pts = row.filter((q) => tall.length && Math.max(q.b.w, q.b.h) < 0.24 * H && q.b.cy > hi + 0.6 * (lo - hi) && !(Math.max(q.b.w, q.b.h) > 0.12 * H && tall.some((d) => q.b.cx > d.b.x0 - 0.07 * H && q.b.cx < d.b.x1 + 0.07 * H)) && !row.some((d) => d !== q && d.b.h < 0.35 * d.b.w && d.b.w > 0.3 * H && d.b.cy < q.b.cy && q.b.cx > d.b.x0 && q.b.cx < d.b.x1 && q.b.cy - d.b.cy < 0.6 * H));
    if (pts.length) {
      const out = chars(row.filter((q) => !pts.includes(q)), H, fix);
      pts.forEach((q) => { const c = fix && fix[q.id] != null ? fix[q.id] : '.'; if (c) out.push({ c, p: 0.95, pr: { '.': 0.95 }, alt: ['.'], b: q.b, key: String(q.id), cost: 0 }); });
      return out.sort((a, b) => a.b.cx - b.b.cx);
    }
    const s = row.slice().sort((a, b) => a.b.cx - b.b.cx), n = s.length; if (!n) return [];
    const y1 = Math.max(...s.map((q) => q.b.y1)), y0 = Math.min(...s.map((q) => q.b.y0)), memo = {};
    const one = (i, j) => {
      const k = i + ',' + j; if (memo[k]) return memo[k]; const g = s.slice(i, j), b = boxOf(g), key = g.map((q) => q.id).sort().join('.'); let cost = 0.5, r;
      for (let t = i + 1; t < j; t++) { const gap = s[t].b.x0 - Math.max(...s.slice(i, t).map((q) => q.b.x1)); if (gap > 0.3 * H) cost += 20; else if (gap > 0) cost += (4 * gap) / H; }
      if (fix && fix[key] != null) r = { c: fix[key], p: 1, pr: { [fix[key]]: 1 }, alt: [], fixed: true };
      else if (g.length === 1 && Math.max(b.w, b.h) < 0.24 * H) r = b.cy > y0 + 0.55 * (y1 - y0) || n === 1 ? { c: '.', p: 0.95, pr: { '.': 0.95 }, alt: ['.', '1'] } : { c: '', p: 0.05, pr: {}, alt: [] };
      else r = classify(g);
      if (b.w > 1.7 * H) cost += 6; cost -= Math.log(Math.max(r.p, 1e-4)); if (r.fixed) cost -= 8;
      return (memo[k] = Object.assign({ cost, b, key }, r));
    };
    const cut = (i) => { let c = 0; if (i) { const a = s[i - 1].b, b = s[i].b, o = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), m = Math.min(a.w, b.w); if (o > 0.4 * Math.max(m, 0.1 * H)) c = 2.2; } return c; };
    const D = [0], from = []; for (let j = 1; j <= n; j++) { D[j] = 1e9; for (let i = Math.max(0, j - 4); i < j; i++) { const c = D[i] + one(i, j).cost + cut(i); if (c < D[j]) { D[j] = c; from[j] = i; } } }
    const out = []; for (let j = n; j > 0; j = from[j]) out.unshift(one(from[j], j));
    return out.filter((c) => c.c);
  }
  const OPS = '+−×÷';
  const str = (cs) => cs.map((c) => c.c).join('');
  const sure = (cs) => cs.every((c) => c.p > 0.8);

  /* 모든 줄 읽기 (풀이 메모·식) */
  function lines(strokes, W, H0, fix) {
    const v = visible(strokes, W, H0), H = charHeight(v), R = rows(v.filter((s) => !isRule(s, H)), H);
    return { H, lines: R.rows.map((r) => { const cs = chars(r.s, H, fix); return { chars: cs, s: str(cs), sure: sure(cs), b: boxOf(r.s) }; }).filter((l) => l.s) };
  }
  /* 세로식 읽기. above: 앞에서 이미 읽은 위 두 수의 자리(있으면 그 아래만 읽어요) */
  function column(strokes, W, H0, fix, above) {
    const v = visible(strokes, W, H0); if (!v.length) return { top: [], below: [], rules: [] };
    const H = above ? above.H * W : charHeight(v), all = v.filter((s) => isRule(s, H)).sort((a, b) => a.b.cy - b.b.cy), ink = v.filter((s) => !isRule(s, H));
    const mk = (list, noteTop) => { const q = rows(list, H); return q.rows.map((r) => { const cs = chars(r.s, H, fix); return { chars: cs, s: str(cs), sure: sure(cs), b: boxOf(r.s) }; }).filter((l) => l.s); };
    let top, floor, rules;
    if (above) { floor = above.floor * H0; rules = all.filter((s) => s.b.cy > floor - 0.25 * H); }
    else {
      const ok = (r) => ink.some((s) => s.b.h > 0.4 * H && s.b.cy < r.b.y0 && s.b.cy > r.b.y0 - 2.2 * H && s.b.cx > r.b.x0 - 0.6 * H && s.b.cx < r.b.x1 + 0.6 * H);
      rules = all.filter(ok);
      if (rules.length) top = mk(ink.filter((s) => s.b.cy < rules[0].b.cy)); else { const q = mk(ink); top = q.slice(0, 2); if (q.length > 2) return { H: H / W, top, below: q.slice(2), rules: [], floor: (top[1].b.y1 + 2) / H0 }; }
      floor = rules.length ? rules[0].b.y1 : top.length ? top[top.length - 1].b.y1 + 2 : 0;
    }
    const low = ink.filter((s) => { const r = rules[0]; return s.b.cy > (r ? Math.max(r.b.cy, r.b.y1 - 0.2 * H) : floor + 0.1 * H); });
    const seg = []; let rest = low; rules.slice(1).forEach((r) => { seg.push(rest.filter((s) => s.b.cy < r.b.cy)); rest = rest.filter((s) => s.b.cy >= r.b.cy); }); seg.push(rest);
    const parts = seg.map((x) => mk(x));
    return { H: H / W, top: top || [], below: parts.flat(), last: parts.length > 1 ? parts[parts.length - 1] : null, rules: rules.map((r) => r.b), floor: floor / H0 };
  }
  /* 줄 맨 앞(또는 끝)의 기호 떼기 */
  function splitOp(l) { const c = l.chars; if (c.length > 1 && OPS.includes(c[0].c)) return { op: c[0], n: c.slice(1) }; if (c.length > 1 && OPS.includes(c[c.length - 1].c)) return { op: c[c.length - 1], n: c.slice(0, -1), tail: true }; return { op: null, n: c }; }

  load();
  MD.ink = { ready: () => !!load(), classify, raster, logits, visible, lines, column, splitOp, str, sure, OPS,
    mark: (b, W, H, kind) => ({ x: Math.max(0, b.x0 / W - 0.012), y: Math.max(0, b.y0 / H - 0.02), w: b.w / W + 0.024, h: b.h / H + 0.04, kind: kind || 'check' }) };
})();
