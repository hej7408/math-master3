/* 화이트보드 — 마우스·터치·스타일러스 필기 (벡터 획 저장: 되돌리기·크기 변경 대응) */
window.MD = window.MD || {};
(function () {
  const h = MD.util.h;
  const COLORS = [['#1b1f2a', '검정'], ['#1c7ed6', '파랑'], ['#e03131', '빨강']];
  const SIZES = [['S', 2.5], ['M', 4.5], ['L', 8]];

  MD.wb = {
    create(o) {
      o = Object.assign({ height: 260, grid: true, placeholder: '여기에 손으로 써 보세요 ✍️' }, o || {});
      const st = { color: COLORS[0][0], size: 4.5, erase: false, strokes: [], cur: null, penSeen: false, grid: !!o.grid, born: Date.now(), erases: 0, acts: [] };
      const now = () => Date.now() - st.born;
      const canvas = h('canvas', { class: 'wb-canvas', 'aria-label': '필기 화이트보드', tabindex: 0 });
      const hint = h('div', { class: 'wb-hint' }, o.placeholder);
      const stage = h('div', { class: 'wb-stage' + (st.grid ? ' grid' : ''), style: { height: o.height + 'px' } }, hint, canvas);
      const ctx = canvas.getContext('2d');
      let W = 0, H = 0, dpr = 1, marksEl = null, marked = [], uid = 0;
      /* 필기 위 표시. 화면 크기가 바뀌면 필기와 함께 옮겨요 */
      function setMarks(list) { if (marksEl) marksEl.remove(); marked = list || []; marksEl = MD.wb.overlay(marked); if (marksEl) stage.append(marksEl); }

      function fit() {
        const r = stage.getBoundingClientRect(); if (!r.width) return;
        dpr = Math.min(2, window.devicePixelRatio || 1); const ow = W, oh = H; W = Math.round(r.width); H = Math.round(r.height);
        // 태블릿을 돌려 너비가 바뀌어도 글씨가 찌그러지지 않게 (좁아지면 같은 비율로 줄여요)
        if (ow && oh && (ow !== W || oh !== H) && st.strokes.length) { const k = Math.min(1, W / ow, H / oh); st.strokes.forEach((s) => { s.size *= k; s.pts.forEach((q) => { q[0] = (q[0] * ow * k) / W; q[1] = (q[1] * oh * k) / H; }); }); const fx = (ow * k) / W, fy = (oh * k) / H; if (marksEl) setMarks(marked.map((m) => Object.assign({}, m, { x: m.x * fx, y: m.y * fy, w: m.w * fx, h: m.h * fy }))); o.onResize && o.onResize(fx, fy); }
        canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; redraw();
      }
      function seg(s, a, b) {
        ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
        ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = s.erase ? s.size * 3.2 : s.size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(a[0] * W, a[1] * H); ctx.lineTo(b[0] * W, b[1] * H); ctx.stroke();
      }
      function dot(s, p) { ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'; ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(p[0] * W, p[1] * H, (s.erase ? s.size * 3.2 : s.size) / 2, 0, 7); ctx.fill(); }
      function redraw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
        st.strokes.forEach((s) => { if (s.pts.length === 1) dot(s, s.pts[0]); for (let i = 1; i < s.pts.length; i++) seg(s, s.pts[i - 1], s.pts[i]); });
        hint.style.display = st.strokes.some((s) => !s.erase) ? 'none' : '';
      }
      const pos = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, now()]; };

      canvas.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'pen') st.penSeen = true;
        if (e.pointerType === 'touch' && st.penSeen) return; // 펜을 쓰는 중에는 손바닥(터치) 무시
        const tip = e.pointerType === 'pen' && (e.button === 5 || e.buttons & 32); // 펜 뒤쪽 지우개
        if (e.button > 0 && !tip) return;
        if (st.cur) { if (e.pointerType !== 'pen') return; if (st.cur.touch) st.strokes.pop(); st.cur = null; redraw(); } // 두 번째 손가락은 무시, 손바닥이 먼저 닿았으면 지우고 펜으로
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 일부 환경에서는 캡처 없이도 그려요 */ }
        e.preventDefault();
        st.cur = { color: st.color, size: st.size, erase: st.erase || !!tip, pts: [pos(e)], id: e.pointerId, touch: e.pointerType === 'touch', uid: 'k' + (++uid) };
        if (st.cur.erase) st.erases++;
        if (marksEl) { marksEl.remove(); marksEl = null; }
        o.onStart && o.onStart();
        st.strokes.push(st.cur); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); dot(st.cur, st.cur.pts[0]); hint.style.display = 'none';
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!st.cur || e.pointerId !== st.cur.id) return;
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        (evs.length ? evs : [e]).forEach((ev) => { const p = pos(ev), last = st.cur.pts[st.cur.pts.length - 1]; if (Math.abs(p[0] - last[0]) * W + Math.abs(p[1] - last[1]) * H < 0.6) return; st.cur.pts.push(p); seg(st.cur, last, p); });
      });
      const end = (e) => { if (st.cur && e.pointerId === st.cur.id) { st.acts.push([st.cur.pts[0][2], now()]); st.cur = null; o.onChange && o.onChange(); } };
      canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      const btn = (label, title, fn, cls) => h('button', { type: 'button', class: 'wbtn ' + (cls || ''), title, 'aria-label': title, onclick: fn }, label);
      const colorBtns = COLORS.map(([c, n]) => { const b = h('button', { type: 'button', class: 'wcolor' + (c === st.color ? ' on' : ''), style: { background: c }, title: n + ' 펜', 'aria-label': n + ' 펜', onclick: () => { st.color = c; st.erase = false; sync(); } }); b.dataset.c = c; return b; });
      const sizeBtns = SIZES.map(([n, v]) => { const b = h('button', { type: 'button', class: 'wbtn' + (v === st.size ? ' on' : ''), title: '굵기 ' + n, onclick: () => { st.size = v; sync(); } }, n); b.dataset.v = v; return b; });
      const eraser = btn('🧽', '지우개', () => { st.erase = !st.erase; sync(); });
      const gridBtn = btn('▦', '칸 안내선 켜기/끄기', () => { st.grid = !st.grid; stage.classList.toggle('grid', st.grid); sync(); });
      function sync() { colorBtns.forEach((b) => b.classList.toggle('on', !st.erase && b.dataset.c === st.color)); sizeBtns.forEach((b) => b.classList.toggle('on', +b.dataset.v === st.size)); eraser.classList.toggle('on', st.erase); gridBtn.classList.toggle('on', st.grid); canvas.style.cursor = st.erase ? 'cell' : 'crosshair'; }
      const bar = h('div', { class: 'wb-bar' }, colorBtns, h('span', { class: 'wsep' }), sizeBtns, h('span', { class: 'wsep' }), eraser, btn('↩', '되돌리기', () => { if (st.strokes.pop()) st.erases++; redraw(); o.onChange && o.onChange(); }), btn('🗑️', '모두 지우기', () => { if (st.strokes.length) st.erases++; st.strokes = []; redraw(); o.onChange && o.onChange(); }), gridBtn);
      const el = h('div', { class: 'wb' }, bar, stage);
      sync();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fit()) : null; if (ro) ro.observe(stage);
      setTimeout(fit, 0); window.addEventListener('resize', fit);

      return {
        el, canvas,
        clear() { st.strokes = []; redraw(); },
        now, busy: () => !!st.cur,
        strokes: () => st.strokes,
        size: () => ({ w: W, h: H }),
        /* 풀이 과정 기록: 푼 시간, 8초 넘게 멈춘 횟수, 지운 횟수 (모두 기기 안에서 계산) */
        process() {
          const a = st.acts; let pauses = 0; for (let i = 1; i < a.length; i++) if (a[i][0] - a[i - 1][1] > 8000) pauses++;
          return { sec: a.length ? Math.round((a[a.length - 1][1] - a[0][0]) / 1000) : 0, pauses, erases: st.erases, strokes: st.strokes.filter((x) => !x.erase).length };
        },
        /* AI가 짚어 준 곳을 필기 위에 표시 (다시 쓰기 시작하면 사라져요) */
        marks: setMarks,
        isEmpty() { return !st.strokes.some((s) => !s.erase); },
        /* 흰 배경 JPEG (AI 판독용). 안내선은 포함하지 않아요. */
        toDataURL(maxW) {
          maxW = maxW || 900; const sc = Math.min(1, maxW / (W || 1)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * sc)); c.height = Math.max(1, Math.round(H * sc));
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85);
        },
        refit: fit,
        destroy() { if (ro) ro.disconnect(); window.removeEventListener('resize', fit); },
      };
    },

    /* 0~1 좌표의 네모들을 겹쳐 보여 주는 층 */
    overlay(list) {
      if (!list || !list.length) return null;
      return h('div', { class: 'wb-marks', 'aria-hidden': 'true' }, list.map((m, i) => h('div', { class: 'wb-mark ' + m.kind, style: { left: m.x * 100 + '%', top: m.y * 100 + '%', width: m.w * 100 + '%', height: m.h * 100 + '%' } }, h('b', null, m.kind === 'good' ? '✓' : String(i + 1)))));
    },

    /* 풀이 재생: 필기와 말한 내용을 시간 순서대로 다시 보여 줘요. rec = {w,h,strokes:[{c,s,e,p:[[x,y,t]]}], say:[[t,text]]} */
    pack(strokes) { const r = (v) => Math.round(v * 1000) / 1000; return strokes.map((s) => ({ c: s.color, s: s.size, e: s.erase ? 1 : 0, p: s.pts.filter((_, i, a) => i % 2 === 0 || i === a.length - 1).map((q) => [r(q[0]), r(q[1]), Math.round(q[2] || 0)]) })); },
    replay(rec) {
      const cv = h('canvas', { class: 'rp-canvas' }), sub = h('p', { class: 'rp-say', 'aria-live': 'polite' }), rng = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': '재생 위치' }), play = h('button', { type: 'button', class: 'btn sm' }, '▶ 재생');
      const W = 720, H = Math.round((W * rec.h) / rec.w); cv.width = W; cv.height = H; const x = cv.getContext('2d'), k = W / rec.w;
      // 오래 멈춘 구간은 1.5초로 줄여서 재생
      const ts = []; rec.strokes.forEach((s) => s.p.forEach((q) => ts.push(q[2]))); (rec.say || []).forEach((s) => ts.push(s[0])); ts.sort((a, b) => a - b);
      const map = new Map(); let acc = 0; ts.forEach((t, i) => { if (i) acc += Math.min(1500, t - ts[i - 1]); map.set(t, acc); });
      const total = Math.max(600, acc + 400); let cur = total, speed = 2, raf = 0, last = 0;
      function draw() {
        x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.lineCap = x.lineJoin = 'round';
        rec.strokes.forEach((s) => { const pts = s.p.filter((q) => map.get(q[2]) <= cur); if (!pts.length) return; x.globalCompositeOperation = s.e ? 'destination-out' : 'source-over'; x.strokeStyle = s.c; x.lineWidth = (s.e ? s.s * 3.2 : s.s) * k; x.beginPath(); x.moveTo(pts[0][0] * W, pts[0][1] * H); pts.forEach((q) => x.lineTo(q[0] * W + .01, q[1] * H)); x.stroke(); });
        const said = (rec.say || []).filter((s) => map.get(s[0]) <= cur); sub.textContent = said.length ? '🗣️ ' + said.slice(-2).map((s) => s[1]).join(' ') : '🗣️ (말한 내용이 여기에 나와요)'; rng.value = Math.round((cur / total) * 1000);
      }
      const stop = () => { cancelAnimationFrame(raf); raf = 0; play.textContent = '▶ 재생'; };
      const tick = (n) => { cur = Math.min(total, cur + (n - last) * speed); last = n; draw(); if (cur >= total) stop(); else raf = requestAnimationFrame(tick); };
      play.addEventListener('click', () => { if (raf) return stop(); if (cur >= total) cur = 0; play.textContent = '⏸ 멈춤'; last = performance.now(); raf = requestAnimationFrame(tick); });
      rng.addEventListener('input', () => { stop(); cur = (rng.value / 1000) * total; draw(); });
      const sp = h('div', { class: 'modeswitch' }, [1, 2, 4].map((v) => h('button', { type: 'button', class: v === speed ? 'on' : '', onclick: (e) => { speed = v; [...sp.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } }, v + '배')));
      draw();
      return { el: h('div', { class: 'rp' }, h('div', { class: 'rp-stage' }, cv), sub, h('div', { class: 'row' }, play, rng, sp)), stop };
    },
  };
})();
