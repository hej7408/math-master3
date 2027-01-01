/* 연산판 손글씨 풀이 — 칠판에 직접 쓴 풀이를 기기 안 AI가 읽고, 쓰다가 멈추면 바로 되짚어 줘요.
   글씨를 잘못 읽은 것 같으면 틀렸다고 하지 않고 먼저 물어봐요. (글자를 눌러 고칠 수 있어요) */
window.MD = window.MD || {};
(function () {
  const U = MD.util, h = U.h, F = U.frac, C = MD.comp, P = MD.problems, I = MD.ink, PREF = 'mathdoctor3.hand';
  const SRC = '기기 안 AI가 읽었어요', NUM = /^\d+(\.\d+)?$/;
  const NTH = ['첫째', '둘째', '셋째', '넷째'], ro = (v) => (/\d$/.test(v) ? U.josa(v, '으로/로') : `‘${v}’로`);
  const same = (a, b) => { const x = NUM.test(a) && F.parse(a), y = F.parse(String(b)); return !!(x && y && F.eq(x, y)); };
  const simple = (p) => !!(p.eq && p.eq.tokens.every((t) => NUM.test(t) || I.OPS.includes(t)));

  MD.inkBoard = {
    /* 태블릿·크롬북처럼 손가락이나 펜을 쓰는 기기는 처음부터 손글씨로 시작해요 (바꾸면 기억해요) */
    prefer() { let v = null; try { v = localStorage.getItem(PREF); } catch (e) {} if (v) return v === '1'; return !!(window.matchMedia && matchMedia('(any-pointer: coarse)').matches && navigator.maxTouchPoints > 0); },
    setPrefer(v) { try { localStorage.setItem(PREF, v ? '1' : '0'); } catch (e) {} },
    create(ctx) {
      // ctx: {p, state(), coach, redraw(), miss(note), say(tone,text), onEq(tokens), eqHint(tokens), onColumn(), onAnswer(v)}
      const p = ctx.p, c = p.calc && p.calc.type === 'col' ? p.calc : null, sheets = {}; let dead = false, above = null, cc = c, timer = 0, told = '', asked = '', praised = new Set(), digitSt = {};
      const key = (step) => (step === 3 ? 'e' : 'm');
      function kind(step) {
        const B = ctx.state(); if (step < 3 || step > 5) return null;
        if (step === 3) return !p.eq || B.eqDone ? null : B.preDone && simple(p) ? 'eq' : 'memo';
        if (step === 4) return c ? (B.calcDone ? null : 'col') : 'memo';
        return B.finalDone ? null : c ? 'ans' : p.final.type === 'num' ? 'num' : 'memo';
      }
      const HINT = { eq: '식을 손으로 써 보세요 ✍️\n예) 12 + 5', col: '두 수를 위아래로 쓰고\n가로선을 그어 계산해 보세요 ✍️', ans: '계산하고 가로선 아래에 답을 써 보세요 ✍️', num: '풀이를 쓰고 마지막 줄에 답을 써 보세요 ✍️', memo: '풀이 과정을 자유롭게 써 보세요 ✍️' };
      function sheet(step) {
        const k = key(step); if (sheets[k]) return sheets[k];
        const s = { fix: {}, lines: [], read: h('div', { class: 'inkread' }), tip: h('p', { class: 'inktip' }, '쓰다가 멈추면 여기에서 바로 알려 줄게요.'), btn: h('button', { type: 'button', class: 'btn', onclick: () => run(true) }, '✔ 확인') };
        s.wb = MD.wb.create({ height: Math.round(Math.max(300, Math.min(460, window.innerHeight * 0.42))), placeholder: HINT[kind(step)] || HINT.memo, onStart: () => clearTimeout(timer), onResize: (fx, fy) => { if (k === 'm' && above) above = { H: above.H * fx, floor: above.floor * fy, x: above.x * fx, pit: above.pit * fx }; }, onChange: () => { clearTimeout(timer); timer = setTimeout(() => run(false), MD.fast ? 20 : 1000); } });
        s.el = h('div', { class: 'hand-wrap' }, s.tip, s.wb.el, h('div', { class: 'inkbar' }, s.read, s.btn));
        return (sheets[k] = s);
      }
      const cur = () => { const st = ctx.state().step; return kind(st) ? sheet(st) : null; };
      let now = null;
      function say(tone, text, marks) { if (now) { now.tip.textContent = text; now.tip.dataset.tone = tone; } ctx.say(tone, text, SRC); if (now) now.wb.marks(marks || []); }

      /* ---------- 읽은 글자 보여 주기 · 고치기 ---------- */
      function show(s, list) {
        s.lines = list;
        s.read.replaceChildren(h('small', null, list.length ? '이렇게 읽었어요 (다르면 글자를 눌러 고쳐요)' : '쓰면 바로 읽어 줘요. 글씨는 이 기기 밖으로 나가지 않아요.'), ...list.map(([name, l]) => h('div', { class: 'inkline' }, name ? h('i', null, name) : null, l.chars.map((ch) => h('button', { type: 'button', class: 'inkch' + (ch.p < 0.8 ? ' dim' : ''), 'aria-label': `${ch.c} 고치기`, onclick: () => pick(s, ch) }, ch.c)))));
      }
      function pick(s, ch) {
        const opts = Array.from(new Set(ch.alt.concat('0123456789+−×÷=.'.split('')))), box = h('div', { class: 'inkpick', role: 'group', 'aria-label': '글자 고르기' }, h('small', null, `‘${ch.c}’ 대신 무엇을 썼나요?`), opts.map((o) => h('button', { type: 'button', onclick: () => { s.fix[ch.key] = o; told = asked = ''; run(false); } }, o)), h('button', { type: 'button', onclick: () => { s.fix[ch.key] = ''; told = asked = ''; run(false); } }, '글자 아님'));
        const old = s.read.querySelector('.inkpick'); if (old) old.remove(); s.read.append(box);
      }

      /* ---------- 판단 ---------- */
      const mk = (s, b) => { const z = s.wb.size(); return I.mark(b, z.w, z.h); };
      /* 정답 글자일 가능성이 남아 있으면 학생이 틀린 게 아니라 잘못 읽었을 수 있어요 */
      const doubt = (ch, want) => !ch.fixed && (ch.p < 0.8 || (want && ch.pr[want] > 0.06));
      const doubtful = (cs, want) => { const bad = cs.filter((x, i) => x.c !== want[i]); return cs.length === want.length ? bad.some((x) => doubt(x, want[cs.indexOf(x)])) : cs.some((x) => !x.fixed && x.p < 0.8); };
      const once = (k, fn) => { if (told === k) return; told = k; fn(); };
      const ask = (s, text, cs, final) => { if (!final && asked === text) return; asked = text; say('next', text, cs.map((x) => mk(s, x.b))); };

      function run(final) {
        const s = cur(); if (dead || !s || s.wb.busy() || !I.ready()) return; now = s; const B = ctx.state(), k = kind(B.step), z = s.wb.size();
        if (s.wb.isEmpty()) { show(s, []); if (final) say('next', '먼저 칠판에 풀이를 써 주세요.'); return; }
        if (final) told = '';
        if (k === 'eq') return runEq(s, z, final); if (k === 'col') return runCol(s, z, final); if (k === 'ans') return runAns(s, z, final);
        const L = I.lines(s.wb.strokes(), z.w, z.h, s.fix).lines; show(s, L.map((l) => ['', l])); const bad = checkLines(s, L); if (k === 'num' && (final || !bad)) runNum(s, L, final);
      }
      const split = (l) => { const t = l.s.split('=')[0]; return t.match(/\d+(\.\d+)?|[+−×÷]/g) || []; };
      function runEq(s, z, final) {
        const L = I.lines(s.wb.strokes(), z.w, z.h, s.fix).lines, l = L[L.length - 1]; show(s, L.map((x) => ['', x])); if (!l) return final && say('next', '글자를 읽지 못했어요. 조금 크게 써 줄래요?');
        const t = split(l), full = t.length >= 3 && t.length % 2 === 1 && t.every((x, i) => (i % 2 ? I.OPS.includes(x) : NUM.test(x)));
        if (full && P.checkEq(p, t).ok) { s.wb.marks([]); return ctx.onEq(t); }
        if (!full) return final && say('next', '수와 기호를 번갈아 써서 식을 끝까지 만들어 봐요.');
        const last = t[t.length - 1]; if (!final && (t.length < p.eq.tokens.length || p.eq.need.some((n) => n !== last && n.startsWith(last)))) return; // 아직 쓰는 중
        const want = p.eq.tokens.join(''), cs = l.chars.slice(0, l.s.split('=')[0].length);
        if (doubtful(cs, want) && !(final && asked === 'eq' + l.s)) { asked = 'eq' + l.s; return say('next', `식을 ‘${t.join(' ')}’ 이렇게 읽었어요. 다르게 썼다면 아래 글자를 눌러 고쳐 주세요.` + (final ? ' 맞으면 [확인]을 한 번 더 눌러요.' : '')); }
        once('eq' + l.s, () => { ctx.miss('식 세우기'); say('check', ctx.eqHint(t), [mk(s, l.b)]); });
      }

      /* 세로식: 위아래 두 수 */
      function ones(cs, str) { const i = c.op === '×' || !str.includes('.') ? cs.length - 1 : str.indexOf('.') - 1; return cs[i] && cs[i].b; }
      function runCol(s, z, final) {
        const r = I.column(s.wb.strokes(), z.w, z.h, s.fix), T = r.top; show(s, T.map((l, i) => [i ? '아래' : '위', l]).concat(r.below.map((l) => ['답', l])));
        if (T.length < 2) { const one = T[0]; if (one && /\d[+−×÷]\d/.test(one.s) && (final || r.rules.length)) return once('flat', () => say('next', '이번에는 두 수를 위아래로 써 봐요. 일의 자리끼리 줄을 맞추면 계산하기 쉬워요.')); return final && say('next', '위의 수와 아래 수를 두 줄로 써 주세요.'); }
        const a = I.splitOp(T[0]), b = I.splitOp(T[1]), as = I.str(a.n), bs = I.str(b.n), op = b.op || a.op;
        cc = c; if ((c.op === '+' || c.op === '×') && c.a !== c.b && same(as, c.b) && same(bs, c.a)) cc = { op: c.op, a: c.b, b: c.a }; // 더하기·곱하기는 위아래를 바꿔도 돼요
        for (const [cs, got, want, where] of [[a.n, as, cc.a, '위의 수'], [b.n, bs, cc.b, '아래 수']]) {
          if (same(got, want)) continue; if (!final && (got.length < want.length || !r.rules.length)) return; // 아직 쓰는 중
          const q = `${where}를 ${ro(got || '?')} 읽었어요. 다르게 썼다면 아래 글자를 눌러 고쳐 주세요.`; if (doubtful(cs, want)) return ask(s, q, cs, final);
          return once('n' + where + got, () => { ctx.miss('세로식 옮겨 쓰기'); say('check', `${where}를 ${ro(got || '?')} 썼어요. 식에 있는 수와 같은지 다시 비교해 볼까요?`, cs.map((x) => mk(s, x.b))); });
        }
        if (!op) return (final || r.rules.length) && once('noop', () => say('next', '두 수는 잘 썼어요! 어떤 계산인지 알 수 있게 아래 수 앞에 기호도 써 주세요.'));
        if (op.c !== c.op) { if (doubt(op, c.op)) return ask(s, `기호를 ‘${op.c}’ 이렇게 읽었어요. 다르게 썼다면 아래 글자를 눌러 고쳐 주세요.`, [op], final); return once('op' + op.c, () => { ctx.miss('기호 헷갈림'); say('check', '기호를 다시 볼까요? 앞에서 세운 식의 계산과 같은지 비교해 봐요.', [mk(s, op.b)]); }); }
        const u = ones(a.n, as), v = ones(b.n, bs), H = r.H * z.w, all = a.n.concat(b.n).filter((x) => x.c !== '.'); let pit = 0.9 * H; const gaps = []; [a.n, b.n].forEach((cs) => { const d = cs.filter((x) => x.c !== '.'); for (let i = 1; i < d.length; i++) gaps.push(d[i].b.cx - d[i - 1].b.cx); }); if (gaps.length) pit = gaps.sort((x, y) => x - y)[Math.floor(gaps.length / 2)];
        if (u && v && Math.abs(u.cx - v.cx) > 0.72 * pit) return once('al', () => { ctx.miss('세로식 자리 맞춤'); say('check', `수는 맞게 썼어요. 그런데 자리가 어긋났어요. ${c.a.includes('.') || c.b.includes('.') ? '소수점' : '일의 자리'}끼리 위아래로 맞추어 다시 써 볼까요?`, [mk(s, u), mk(s, v)]); });
        above = { H: r.H, floor: r.floor, x: Math.max(...all.map((x) => x.b.cx)) / z.w, pit: pit / z.w }; asked = told = '';
        ctx.onColumn(); // 다음 단계로 넘어가고, 이미 쓴 답이 있으면 이어서 살펴봐요
        if (!dead && kind(5) === 'ans') run(false);
      }

      /* 세로식: 가로선 아래의 답 */
      function runAns(s, z, final) {
        let r = I.column(s.wb.strokes(), z.w, z.h, s.fix, above), rowsB = r.below;
        if (!above && !rowsB.length) { rowsB = r.top.length === 1 ? r.top : []; } // 위 수는 칸에 쓰고 답만 손으로 쓴 경우
        const nz = cc.op === '×' ? cc.b.replace('.', '').split('').reverse().map((d, k) => [+d, k]).filter((x) => x[0]) : [], n = nz.length; let ans = rowsB[rowsB.length - 1], parts = [];
        if (n > 1 && ans && !(rowsB.length === 1 && same(ans.s, p.final.ans))) { if (r.last && r.last.length) parts = rowsB.slice(0, rowsB.length - r.last.length); else if (rowsB.length > n) parts = rowsB.slice(0, n); else { parts = rowsB; ans = null; } }
        show(s, parts.map((l, i) => [NTH[i] || '', l]).concat(ans ? [['답', ans]] : []));
        const A = +cc.a.replace('.', '');
        for (let i = 0; i < Math.min(parts.length, n); i++) { // 두 자리 수 곱셈의 중간 줄
          const [d, k] = nz[i], e = A * d, v = parts[i].s.replace(/^[+=]/, ''); if (+v === e * 10 ** k || (k && +v === e)) { if (!praised.has('p' + i)) { praised.add('p' + i); say('cheer', `${NTH[i]} 줄을 잘 곱했어요. ` + (i + 1 < n ? '다음 자리 수도 곱해 봐요. 쓰는 자리를 잘 맞춰요!' : '이제 줄마다 구한 수를 더해요.')); } continue; }
          if (!final && v.length < String(e).length) return; if (doubtful(parts[i].chars, String(e * 10 ** k))) return ask(s, `${NTH[i]} 줄을 ${ro(v)} 읽었어요. 다르면 글자를 눌러 고쳐 주세요.`, parts[i].chars, final);
          return once('pp' + i + v, () => { ctx.miss('곱셈 중간 계산'); say('check', `${NTH[i]} 줄(${cc.a} × ${d}${k ? '0' : ''})을 다시 곱해 볼까요? 올린 수를 더했는지도 살펴봐요.`, [mk(s, parts[i].b)]); });
        }
        if (!ans) return final && say('next', parts.length ? '중간 계산을 다 했으면 가로선을 긋고, 더한 답을 써 주세요.' : '가로선 아래에 답을 써 주세요.');
        const cs = ans.chars.filter((x) => !'+='.includes(x.c)), v = I.str(cs).replace(/^\./, ''); if (!v) return;
        if (same(v, p.final.ans)) { if (final) return ctx.onAnswer(v); return once('ok' + v, () => say('cheer', '답까지 썼네요! 다시 한번 살펴보고 [확인]을 눌러 봐요.')); }
        const L = C.layout(cc.op, cc.a, cc.b, p.final.ans), got = Array(L.cols).fill(''), at = {}, dot = v.indexOf('.');
        if (L.D && dot >= 0) { let j = L.I; for (let i = cs.length - 1, past = false; i >= 0; i--) { if (cs[i].c === '.') { past = true; got[L.I] = '.'; at[L.I] = cs[i]; continue; } const o = past ? --j : L.I + (i - cs.findIndex((x) => x.c === '.')); if (o >= 0 && o < L.cols) { got[o] = cs[i].c; at[o] = cs[i]; } } }
        else { let j = L.cols - 1; for (let i = cs.length - 1; i >= 0 && j >= 0; i--, j--) { if (j === L.decStart) j--; if (j < 0) break; got[j] = cs[i].c; at[j] = cs[i]; } }
        const need = L.R.filter((x) => x && x !== '.').length, have = cs.filter((x) => x.c !== '.').length;
        if (!final && above && have < need && cs[cs.length - 1].b.cx / z.w < above.x - 0.6 * above.pit) return; // 왼쪽 자리부터 쓰는 중
        const bad = MD.boardCoach.firstWrong(L, got), ch = at[bad], maybe = ch && doubt(ch, L.R[bad]);
        if (final) { if ((maybe || cs.some((x) => !x.fixed && x.p < 0.8)) && asked !== 'a' + v) { asked = 'a' + v; return say('next', `답을 ${ro(v)} 읽었어요. 맞으면 [확인]을 한 번 더 누르고, 다르면 글자를 눌러 고쳐 주세요.`, ch ? [mk(s, ch.b)] : []); } ctx.onAnswer(v); if (!dead && ch) s.wb.marks([mk(s, ch.b)]); return; }
        if (ch && maybe) return ask(s, `이 글자를 ${ro(ch.c)} 읽었어요. 맞나요? 다르면 아래에서 눌러 고쳐 주세요.`, [ch]);
        const res = ctx.coach.digits(cc, L, got, digitSt, SRC); if (res) { s.tip.textContent = ctx.coach.said(); s.tip.dataset.tone = res; s.wb.marks(res === 'check' && ch ? [mk(s, ch.b)] : []); }
      }

      /* 풀이 줄마다 계산이 맞는지: ‘3×4=12’ */
      function checkLines(s, L) {
        const fixed = new Set(); // 아래에 다시 바르게 쓴 줄은 지나가요
        for (const l of L.slice().reverse()) {
          const m = /^(\d+(?:\.\d+)?(?:[+−×÷]\d+(?:\.\d+)?)+)=(\d+(?:\.\d+)?)$/.exec(l.s); if (!m || !l.chars.every((x) => x.fixed || x.p > 0.8)) continue;
          const t = m[1].match(/\d+(\.\d+)?|[+−×÷]/g), v = U.evalTokens(t), r = F.parse(m[2]); if (!v || !r) continue;
          const ok = F.eq(v, r) || (t.length === 3 && t[1] === '÷' && r.d === 1 && Math.floor(F.val(v)) === r.n);
          if (ok) fixed.add(m[1]); else if (fixed.has(m[1])) continue;
          if (!ok) { const e = F.toDec ? String(F.toDec(v)) : ''; if (m[2].length < e.length && e.startsWith(m[2])) return true; once('l' + l.s, () => { ctx.miss('계산 과정'); say('check', `‘${m[1]} = ${m[2]}’ 줄을 한 번 더 계산해 볼까요?`, [mk(s, l.b)]); }); return true; }
          if (!praised.has(l.s)) { praised.add(l.s); say('cheer', `‘${m[1]} = ${m[2]}’ 맞게 계산했어요. 이 계산으로 무엇을 알게 되었나요?`); return true; }
        }
        return false;
      }
      function runNum(s, L, final) {
        const l = L[L.length - 1]; if (!l) return final && say('next', '글자를 읽지 못했어요. 조금 크게 써 줄래요?');
        const v = l.s.includes('=') ? l.s.slice(l.s.lastIndexOf('=') + 1) : l.s; if (!NUM.test(v)) return final && say('next', '마지막 줄에 답을 숫자로 써 주세요.');
        if (!final) return; const cs = l.chars.slice(-v.length), ok = same(v, p.final.ans);
        if (!ok && doubtful(cs, p.final.ans) && asked !== 'a' + v) { asked = 'a' + v; return say('next', `답을 ${ro(v)} 읽었어요. 맞으면 [확인]을 한 번 더 누르고, 다르면 글자를 눌러 고쳐 주세요.`, cs.map((x) => mk(s, x.b))); }
        ctx.onAnswer(v); if (!ok && !dead) s.wb.marks([mk(s, l.b)]);
      }

      const used = () => Object.values(sheets).filter((s) => !s.wb.isEmpty());
      return {
        kind, run, fix: (k, v) => { const s = cur(); if (s) s.fix[k] = v; },
        el(step) { const s = sheet(step), k = kind(step); s.btn.hidden = k === 'memo'; s.btn.textContent = k === 'eq' ? '✔ 식 확인' : k === 'col' ? '✔ 세로식 확인' : '✔ 답 확인'; if (!s.lines.length) show(s, []); setTimeout(() => !dead && s.wb.refit(), 30); return s.el; },
        wb() { const s = cur(); return s && s.wb; },
        say(tone, text) { now = cur(); if (now) { now.tip.textContent = text; now.tip.dataset.tone = tone; } },
        text: () => used().map((s) => s.lines.map(([n, l]) => (n ? n + ': ' : '') + l.s).join(' / ')).filter(Boolean).join(' / '),
        /* 풀이 과정 요약 (시간·멈춤·고침) */
        process() { const a = used().map((s) => s.wb.process()); return a.length ? a.reduce((x, y) => ({ sec: x.sec + y.sec, pauses: x.pauses + y.pauses, erases: x.erases + y.erases, strokes: x.strokes + y.strokes })) : null; },
        replay() { const s = sheets.m && !sheets.m.wb.isEmpty() ? sheets.m : used()[0]; if (!s) return null; const z = s.wb.size(); if (!z.w) return null; const r = MD.wb.replay({ w: z.w, h: z.h, strokes: MD.wb.pack(s.wb.strokes()), say: [] }); const q = r.el.querySelector('.rp-say'); if (q) q.remove(); return r; },
        destroy() { dead = true; clearTimeout(timer); Object.values(sheets).forEach((s) => s.wb.destroy()); },
      };
    },
  };
})();
