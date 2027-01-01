/* 미니게임 오락실 — 키워드 탐정 · 받아올림 공장 · 분수 피자 가게 · 수직선 양궁 · 별똥별 계산 */
(function () {
  const U = MD.util, h = U.h, F = U.frac, P = MD.problems, S = MD.std, C = MD.comp, ri = U.int;
  const KEY = 'mathdoctor3.arcade.v1';
  const best = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  const img = (n, c, alt) => h('img', { src: `assets/3d/${n}.webp`, alt: alt || '', class: c || '', draggable: 'false' });
  const snd = (k) => MD.quest && MD.quest.sound(k);

  const GAMES = {
    detective: { t: '키워드 탐정', d: '문제를 읽고 어떤 계산인지 재빨리 알아맞혀요. 답은 계산하지 않아도 돼요!', pic: 'ic_diagnose', sec: 60, skill: '문제 읽기', run: detective },
    factory: { t: '받아올림 공장', d: '낱개 10개를 골라 십 막대로 묶어요. 다 묶으면 주문 수가 나와요.', pic: 'ic_place', sec: 90, skill: '자릿값', run: factory },
    pizza: { t: '분수 피자 가게', d: '손님이 말한 분수만큼 피자 조각을 담아요.', pic: 'ic_lab', sec: 90, skill: '분수의 크기', run: pizza },
    archery: { t: '수직선 양궁', d: '수가 있을 자리를 어림해서 화살을 쏴요. 화살은 10발!', pic: 'boss_data', sec: 0, skill: '수 감각', run: archery },
    stars: { t: '별똥별 계산', d: '별이 떨어지기 전에 계산한 답을 눌러 잡아요. 놓치면 하트가 줄어요.', pic: 'star', sec: 0, skill: '빠른 계산', run: stars },
  };

  /* ---------- 1. 키워드 탐정 ---------- */
  function detective(g) {
    let p = null, lock = false;
    function next() {
      if (g.over()) return;
      do { p = P.make({ grade: g.grade, avoid: p && p.tpl }); } while (!p.eq);
      lock = false;
      const btns = p.choices.map((k) => h('button', { class: 'ar-kind', onclick: () => pick(k) }, h('b', null, S.KINDS[k].label), h('small', null, S.KINDS[k].desc)));
      const tx = h('p', { class: 'ptext' }, p.text);
      function pick(k) {
        if (lock || g.over()) return; lock = true; const ok = k === p.kind;
        btns.forEach((b, i) => { if (p.choices[i] === p.kind) b.classList.add('yes'); else if (p.choices[i] === k) b.classList.add('no'); });
        tx.replaceChildren(...[C.hlText(p.text, C.findKw(p.text, p.kind))].flat(Infinity)); g.hit(ok, 10); g.later(next, ok ? 700 : 1900);
      }
      g.box.replaceChildren(h('div', { class: 'card ar-q' }, tx), h('div', { class: 'ar-kinds' }, btns)); g.dbg = () => pick(p.kind);
    }
    next();
  }

  /* ---------- 2. 받아올림 공장 ---------- */
  function factory(g) {
    function next() {
      if (g.over()) return;
      const big = g.grade >= 3; let a, b; // 받아올림이 꼭 한 번은 있게
      do { a = big ? ri(115, 389) : g.grade === 1 ? ri(6, 29) : ri(16, 59); b = big ? ri(115, 389) : g.grade === 1 ? ri(5, 9) : ri(15, 39); } while ((a % 10) + (b % 10) < 10);
      let one = (a % 10) + (b % 10), ten = (Math.floor(a / 10) % 10) + (Math.floor(b / 10) % 10), hun = Math.floor(a / 100) + Math.floor(b / 100), asked = false;
      const sum = a + b, sel = new Set();
      const tray = (name, cls, n, pic, can) => h('div', { class: 'ar-tray ' + cls }, h('b', null, `${name} ${n}`), h('div', { class: 'ar-items' }, Array.from({ length: n }, (_, i) => can ? h('button', { class: 'ar-it' + (sel.has(cls + i) ? ' on' : ''), 'aria-label': `${name} ${i + 1}`, 'aria-pressed': sel.has(cls + i), onclick: () => tap(cls, i) }, img(pic)) : h('span', { class: 'ar-it' }, img(pic)))));
      function tap(cls, i) {
        const k = cls + i; for (const x of [...sel]) if (!x.startsWith(cls)) sel.delete(x);
        if (sel.has(k)) sel.delete(k); else sel.add(k);
        if (sel.size === 10) { sel.clear(); if (cls === 'o') { one -= 10; ten++; } else { ten -= 10; hun++; } snd('coin'); }
        draw();
      }
      function draw() {
        const oc = one >= 10, tc = ten >= 10, ready = !oc && !tc;
        const msg = oc ? `낱개 10개를 골라 묶어요 (${sel.size}/10)` : tc ? `십 막대 10개를 골라 묶어요 (${sel.size}/10)` : '다 묶었어요! 모두 몇일까요?';
        let ans = null;
        if (ready) { asked = true; const w = new Set([sum]); [sum - 10, sum + 10, sum - 1, sum + 1, sum + 100].forEach((v) => w.size < 4 && v > 0 && w.add(v)); ans = h('div', { class: 'ar-ans' }, U.shuffle([...w]).map((v) => h('button', { class: 'btn w big', onclick: () => done(v) }, String(v)))); }
        g.box.replaceChildren(h('div', { class: 'card ar-order' }, h('b', { class: 'bigeq' }, `${a} + ${b}`), h('span', null, msg)), h('div', { class: 'ar-trays' }, big || hun ? tray('백', 'h', hun, 'hundred') : null, tray('십', 't', ten, 'ten', tc && !oc), tray('일', 'o', one, 'unit', oc)), ans || document.createTextNode(''));
        g.dbg = () => { if (one >= 10 || ten >= 10) { const c = one >= 10 ? 'o' : 't'; for (let i = 0; i < 10; i++) tap(c, i); } else if (asked) done(sum); };
      }
      let fin = false; function done(v) { if (fin || g.over()) return; fin = true; g.hit(v === sum, 20, `${a} + ${b} = ${sum}`); g.later(next, v === sum ? 500 : 1600); }
      draw();
    }
    next();
  }

  /* ---------- 3. 분수 피자 가게 ---------- */
  function pizza(g) {
    const pt = (r, a) => [50 + r * Math.sin(a), 50 - r * Math.cos(a)].map((v) => v.toFixed(2)).join(' ');
    function next() {
      if (g.over()) return;
      const ds = g.grade <= 3 ? [2, 3, 4, 5, 6, 8] : [4, 6, 8, 9, 10, 12]; let cut = U.pick(ds), need, say;
      const type = g.grade <= 3 ? 0 : g.grade === 4 ? ri(0, 1) : ri(0, 2);
      if (type === 0) { need = ri(1, cut - 1); say = `${need}/${cut}만큼 주세요!`; }
      else if (type === 1) { const x = ri(1, cut - 2), y = ri(1, cut - 1 - x); need = x + y; say = `${x}/${cut}과 ${y}/${cut}을 합한 만큼 주세요!`; }
      else { cut = U.pick([6, 8, 10, 12]); do { need = ri(1, cut - 1); } while (U.gcd(need, cut) === 1); const k = U.gcd(need, cut); say = `${need / k}/${cut / k}만큼 주세요! (피자는 ${cut}조각이에요)`; }
      const on = new Set(); let fin = false;
      const pie = h('div', { class: 'ar-pie' }), cnt = h('p', { class: 'ar-cnt' });
      function draw() {
        const A = (Math.PI * 2) / cut; let s = '';
        for (let i = 0; i < cut; i++) { const a = i * A, b = a + A; s += `<path tabindex="0" role="button" aria-label="${i + 1}번째 조각" aria-pressed="${on.has(i)}" data-i="${i}" class="${on.has(i) ? 'on' : ''}" d="M50 50L${pt(48, a)}A48 48 0 0 1 ${pt(48, b)}Z"/>`; }
        pie.innerHTML = `<svg viewBox="0 0 100 100"><image href="assets/3d/pizza_top.webp" x="1" y="1" width="98" height="98"/>${s}</svg>`;
        pie.querySelectorAll('path').forEach((e) => { const f = () => { if (fin) return; const i = +e.dataset.i; if (on.has(i)) on.delete(i); else on.add(i); draw(); }; e.addEventListener('click', f); e.addEventListener('keydown', (k) => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); f(); } }); });
        cnt.textContent = `${cut}조각 중 ${on.size}조각을 담았어요`;
      }
      function serve() { if (fin || g.over()) return; if (!on.size) { U.toast('피자 조각을 눌러 담아 주세요.'); return; } fin = true; const ok = on.size === need; g.hit(ok, 15, `${cut}조각 중 ${need}조각이에요`); g.later(next, ok ? 600 : 1800); }
      draw(); g.box.replaceChildren(h('div', { class: 'ar-shop' }, h('div', { class: 'ar-guest' }, img('doctor_point'), h('div', { class: 'cd-bubble' }, say)), pie, h('div', null, cnt, h('button', { class: 'btn y big', onclick: serve }, '피자 내주기'))));
      g.dbg = () => { for (let i = 0; i < need; i++) on.add(i); serve(); };
    }
    next();
  }

  /* ---------- 4. 수직선 양궁 ---------- */
  function archery(g) {
    let n = 0;
    const R = { 1: [0, 50], 2: [0, 100], 3: [0, 1000], 4: [0, 10], 5: [0, 2], 6: [0, 1] }[g.grade], span = R[1] - R[0];
    function target() {
      if (g.grade <= 2) return [ri(2, span - 2)]; if (g.grade === 3) return [ri(3, 97) * 10];
      if (g.grade === 4) { const v = ri(3, 97); return [v / 10, (v / 10).toFixed(1)]; }
      if (g.grade === 5) { const d = U.pick([3, 4, 5, 8]), a = ri(1, 2 * d - 1); return [a / d, `${a}/${d}`]; }
      if (ri(0, 1)) { const v = ri(5, 95); return [v / 100, v + '%']; } const d = U.pick([3, 4, 5, 6, 8, 9]), a = ri(1, d - 1); return [a / d, `${a}/${d}`];
    }
    function next() {
      if (g.over()) return; if (n++ >= 10) return g.end();
      const [v, label] = target(), name = label || String(v); let fin = false, aim = 50;
      const mark = h('div', { class: 'ar-aim', style: { left: '50%' } }), line = h('div', { class: 'ar-line', tabindex: 0, role: 'slider', 'aria-label': '수직선에서 자리 고르기', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 50 }, h('span', { class: 'l' }, String(R[0])), h('span', { class: 'r' }, String(R[1])), h('i', { class: 'mid' }), mark), msg = h('p', { class: 'ar-cnt' }, '수직선을 눌러 화살을 쏘세요');
      const set = (x) => { aim = Math.max(0, Math.min(100, x)); mark.style.left = aim + '%'; line.setAttribute('aria-valuenow', Math.round(aim)); };
      const at = (e) => { const r = line.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };
      function shoot() {
        if (fin || g.over()) return; fin = true; const t = ((v - R[0]) / span) * 100, d = Math.abs(aim - t), pt = d <= 2 ? 30 : d <= 5 ? 20 : d <= 10 ? 10 : 0;
        mark.classList.add('shot'); line.append(h('div', { class: 'ar-true', style: { left: t + '%' } }, name)); msg.textContent = pt === 30 ? '명중!' : pt === 20 ? '아주 가까워요!' : pt === 10 ? '가까워요' : '조금 멀어요. 가운데와 비교해 봐요.';
        g.hit(pt > 0, pt, null, true); g.later(next, 1500);
      }
      line.addEventListener('pointermove', (e) => { if (!fin) set(at(e)); }); line.addEventListener('pointerup', (e) => { if (!fin) { set(at(e)); shoot(); } });
      line.addEventListener('keydown', (e) => { if (fin) return; if (e.key === 'ArrowLeft') set(aim - 1); else if (e.key === 'ArrowRight') set(aim + 1); else if (e.key === 'Enter' || e.key === ' ') shoot(); else return; e.preventDefault(); });
      g.box.replaceChildren(h('div', { class: 'card ar-order' }, h('span', { class: 'pill' }, `${n} / 10발`), h('b', { class: 'bigeq' }, name), h('span', null, '의 자리는 어디일까요?')), h('div', { class: 'card ar-field' }, line, msg));
      g.dbg = () => { set(((v - R[0]) / span) * 100); shoot(); };
    }
    next();
  }

  /* ---------- 5. 별똥별 계산 ---------- */
  function stars(g) {
    let list = [], life = 3, last = 0, gap = 0, t0 = 0, raf = 0, typed = '';
    const sky = h('div', { class: 'ar-sky' }), show = h('div', { class: 'ar-typed' }, ' '), hearts = h('span', { class: 'hearts' }, '❤️'.repeat(3));
    const mk = () => {
      const gr = g.grade; let a, b;
      if (gr === 1) { a = ri(2, 9); b = ri(1, 9); return ri(0, 1) ? [`${a}+${b}`, a + b] : [`${a + b}−${b}`, a]; }
      if (gr === 2) { if (ri(0, 1)) { a = ri(2, 9); b = ri(2, 9); return [`${a}×${b}`, a * b]; } a = ri(11, 60); b = ri(5, 30); return [`${a}+${b}`, a + b]; }
      if (gr === 3) { a = ri(3, 9); b = ri(3, 9); return ri(0, 1) ? [`${a * b}÷${a}`, b] : [`${a * 10}×${b}`, a * b * 10]; }
      if (gr === 4) { a = ri(11, 25); b = ri(3, 9); return ri(0, 1) ? [`${a}×${b}`, a * b] : [`${a * b}÷${b}`, a]; }
      a = ri(2, 9); b = ri(2, 9); const c = ri(2, 12); return ri(0, 1) ? [`${c}+${a}×${b}`, c + a * b] : [`${a}×${b}−${Math.min(c, a * b - 1)}`, a * b - Math.min(c, a * b - 1)];
    };
    function spawn() { let q, i = 0; do { q = mk(); } while (list.some((s) => s.v === q[1]) && i++ < 20); const el = h('div', { class: 'ar-star', style: { left: ri(4, 78) + '%' } }, img('star'), h('b', null, q[0])); sky.append(el); list.push({ el, v: q[1], y: 0 }); }
    function key(k) {
      if (g.over()) return; if (k === '⌫') typed = typed.slice(0, -1); else if (typed.length < 4) typed += k;
      const i = list.findIndex((s) => String(s.v) === typed);
      if (i >= 0) { const s = list.splice(i, 1)[0]; s.el.classList.add('pop'); setTimeout(() => s.el.remove(), 300); typed = ''; g.hit(true, 10, null, true); }
      show.textContent = typed || ' ';
    }
    function tick(t) {
      if (g.over()) return; if (!t0) t0 = last = t; const dt = Math.min(100, t - last) / 1000; last = t; gap -= dt; const el = (t - t0) / 1000, sp = 7 + Math.min(9, el / 12);
      if (gap <= 0 && list.length < 5) { spawn(); gap = Math.max(1.8, 4 - el / 30); }
      for (const s of [...list]) { s.y += sp * dt; s.el.style.top = s.y + '%'; if (s.y >= 84) { list.splice(list.indexOf(s), 1); s.el.remove(); life--; hearts.textContent = '❤️'.repeat(life) + '🖤'.repeat(3 - life); typed = ''; show.textContent = ' '; g.hit(false, 0, `놓친 별의 답은 ${s.v}`, true); if (life <= 0) return g.end(); } }
      raf = requestAnimationFrame(tick);
    }
    const kd = (e) => { if (e.target.tagName === 'INPUT') return; if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('⌫'); }; document.addEventListener('keydown', kd);
    g.onend(() => { cancelAnimationFrame(raf); document.removeEventListener('keydown', kd); });
    g.box.replaceChildren(h('div', { class: 'row' }, hearts, h('span', { class: 'muted' }, '별에 적힌 계산의 답을 누르세요')), h('div', { class: 'ar-space' }, sky, h('div', { class: 'ar-pad' }, show, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map((k) => h('button', { class: 'ar-key', 'aria-label': k === '⌫' ? '지우기' : k, onclick: () => key(k) }, k)))));
    g.dbg = () => { if (!list.length) spawn(); typed = ''; String(list[0].v).split('').forEach(key); };
    raf = requestAnimationFrame(tick);
  }

  /* ---------- 페이지 ---------- */
  MD.pages.arcade = {
    title: '미니게임',
    render(root, params) {
      let grade = MD.state.grade || 2, G = null; const wrap = h('div', { class: 'ar' }); root.append(wrap);
      const quit = () => { if (G) { G.kill(); G = null; } };
      function menu() {
        quit(); wrap.replaceChildren(MD.ui.head('arcade', '미니게임 오락실', '짧고 신나게 수학 감각을 키워요. 점수는 이 기기에 저장되고, 모험의 경험치와 코인도 함께 쌓여요.'),
          h('div', { class: 'card tl-card row' }, h('b', null, '학년'), MD.ui.gradeChips(grade, (x) => { grade = x; MD.state.grade = x; MD.saveState(); menu(); })),
          h('div', { class: 'ar-menu' }, Object.entries(GAMES).map(([id, x]) => h('button', { class: 'card ar-card', onclick: () => start(id) }, img(x.pic), h('b', null, x.t), h('span', null, x.d), h('small', null, h('span', { class: 'pill' }, x.skill), ` 최고 ${best[id + grade] || 0}점`)))));
      }
      function start(id) {
        quit(); const x = GAMES[id], box = h('div', { class: 'ar-box' }), sc = h('b', null, '0점'), tm = h('span', { class: 'timer' }), cb = h('span'), note = h('div', { class: 'ar-note', 'aria-live': 'polite' });
        let over = false, score = 0, combo = 0, max = 0, right = 0, tries = 0, left = x.sec, iv = 0; const outs = [], ends = [];
        const g = G = MD.dbgAr = {
          grade, box, over: () => over, later: (f, ms) => outs.push(setTimeout(() => { if (!over) f(); }, MD.fast ? 0 : ms)), onend: (f) => ends.push(f),
          hit(ok, pts, text, quiet) { tries++; if (ok) { combo++; right++; max = Math.max(max, combo); score += pts + (combo >= 3 ? 5 : 0); } else combo = 0; snd(ok ? 'ok' : 'bad'); sc.textContent = score + '점'; cb.replaceChildren(...(combo >= 2 ? [h('span', { class: 'combo' }, combo + ' 콤보')] : [])); note.className = 'ar-note ' + (ok ? 'ok' : 'bad'); note.textContent = ok ? (quiet ? '' : '정답!') : text || ''; },
          kill() { over = true; clearInterval(iv); outs.forEach(clearTimeout); ends.forEach((f) => f()); }, end, score: () => score,
        };
        function end() {
          if (over) return; g.kill(); const k = id + grade, rec = score > (best[k] || 0); if (rec) { best[k] = score; try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) {} }
          const xp = Math.min(40, Math.round(score / 6)), co = Math.min(15, Math.round(score / 20));
          if (MD.quest) { MD.quest.addXP(xp); MD.quest.addCoins(co); MD.quest.event('arcade', 1); if (right) MD.quest.event('correct', right); if (max >= 2) MD.quest.event('combo', max); if (score) { snd('win'); if (rec) MD.quest.burst(26); } }
          box.replaceChildren(h('div', { class: 'card result' }, img(score ? 'doctor_cheer' : 'doctor_think', 'ar-res'), h('h2', null, rec ? '새 기록이에요!' : '수고했어요!'), h('p', { class: 'bigeq' }, score + '점'), h('p', null, `${tries}번 중 ${right}번 성공, 최고 ${max}콤보`), h('p', { class: 'muted' }, `경험치 +${xp}, 코인 +${co}, 내 최고 ${best[k] || 0}점`), h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { class: 'btn y', onclick: () => start(id) }, '다시 하기'), h('button', { class: 'btn w', onclick: menu }, '다른 게임'))));
        }
        wrap.replaceChildren(h('div', { class: 'qtop' }, h('button', { class: 'btn w sm', onclick: menu }, '← 그만하기'), h('b', null, x.t), sc, cb, x.sec ? tm : null), note, box);
        if (x.sec) { tm.textContent = left + '초'; iv = setInterval(() => { left--; tm.textContent = left + '초'; tm.classList.toggle('low', left <= 10); if (left <= 0) end(); }, 1000); }
        x.run(g);
      }
      if (GAMES[params.g]) start(params.g); else menu();
      return quit;
    },
  };
  MD.arcadeGames = GAMES;
})();
