/* 연산판 — 서술형 문제를 6단계(MASTER KEY)로 푸는 웹 교구 */
(function () {
  const U = MD.util, h = U.h, F = U.frac, P = MD.problems, S = MD.std, C = MD.comp;
  const T = () => (MD.fast ? 15 : 450);
const STEPS = ['그림 붙이기', '분류하기', '식 세우기', '세로식 쓰기', '답 구하기', 'GOOD!'];
  const MAG = ['#e63946', '#f4a261', '#2a9d8f', '#1c7ed6', '#7048e8', '#d6336c', '#f2b705', '#2f9e44'];
  const GUIDE = [
    '서술형 문제에 있는 <b>그림</b>을 찾아 붙여 봐요!',
    '문제를 읽고 <b>어떤 계산</b>인지 생각해요. (양옆에 표를 봐요)',
    '<b>숫자 자석</b>과 <b>기호</b>를 붙여서 식을 세워 봐요!',
    '만들어진 식을 쉬운 <b>세로식</b>으로 바꿔 써 봐요!',
    '세로식을 계산해서 <b>답</b>을 구해요!',
    '<b>GOOD!</b> 참 잘했습니다. 어때요? 서술형 문제 참 쉽죠?',
  ];

  MD.pages.board = {
    title: '연산판',
    render(root, params) {
      let grade = +params.grade || MD.state.grade || 2, domain = params.domain || MD.state.domain || 'all', std = params.std || 'all';
      if (params.grade) MD.state.grade = grade;
      let B = null;
      MD.dbg = { get B() { return B; } }; // 자동 점검용
      const timers = [];
      const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); };
      const wrap = h('div', { class: 'bd' });
      const toolbar = h('div', { class: 'card bd-tools' });
      const main = h('div', { class: 'bd-main' });
      wrap.append(toolbar, main); root.append(wrap);

      /* ---------- 문제 생성 ---------- */
      function newProblem(keepTpl) {
        timers.splice(0).forEach(clearTimeout);
        if (B && B.ink) B.ink.destroy();
        if (B && B.coach) B.coach.destroy();
        const opts = { grade, domain: domain === 'all' ? undefined : domain, std: std === 'all' ? undefined : std };
        if (keepTpl && B) opts.tpl = B.p.tpl; else if (B) opts.avoid = B.p.tpl;
        const p = P.make(opts);
        B = { p, step: 1, view: 1, placed: [], kindOk: false, kindPick: null, tokens: [], preDone: !(p.pre && p.pre.length), eqDone: !p.eq, calcDone: false, finalDone: false, wrong: 0, hints: 0, demoUsed: false, tray: U.shuffle(p.cards.concat(p.decoys)), msg: null, notes: [], hand: MD.inkBoard.prefer(), ink: null, get wb() { const a = handActive(); return a ? this.ink.wb() : null; }, readRes: null, reading: false, readFail: 0, form: null, formMode: null, fills: {}, glow: null, hintKw: false, done: false };
        if (!p.eq) B.msgEq = true;
        const me = B; B.coach = MD.boardCoach.create({ p, state: () => me, wb: () => (me.wb && !me.wb.isEmpty() ? me.wb : null), getImage: () => (me.wb && !me.wb.isEmpty() ? me.wb.toDataURL() : null), getTyped: typedText });
        B.ink = MD.inkBoard.create({ p, state: () => me, coach: B.coach, miss, say: (tone, text, src) => B.coach.say(tone, text, src), onEq, eqHint, onColumn, onAnswer });
        draw();
      }

      /* ---------- 도구 모음 ---------- */
      function drawToolbar() {
        const stdOpts = P.stdsFor(grade, domain).filter((c) => S.byCode[c]);
        if (std !== 'all' && !stdOpts.includes(std)) std = 'all';
        const sel = h('select', { 'aria-label': '성취기준 선택', onchange: (e) => { std = e.target.value; newProblem(); } }, h('option', { value: 'all' }, '성취기준: 모두 (섞어서)'),
          stdOpts.map((c) => h('option', { value: c, selected: c === std || null }, `[${c}] ${S.byCode[c].text.slice(0, 30)}…`)));
        const dsel = h('select', { 'aria-label': '영역 선택', onchange: (e) => { domain = e.target.value; MD.state.domain = domain; MD.saveState(); std = 'all'; drawToolbar(); newProblem(); } },
          [['all', '🌈 전 영역']].concat(Object.values(S.DOMAINS).map((d) => [d.id, d.icon + ' ' + d.name])).map(([v, t]) => h('option', { value: v, selected: v === domain || null }, t)));
        toolbar.replaceChildren(
          h('div', { class: 'row' }, h('b', { class: 'tl' }, '학년'), MD.ui.gradeChips(grade, (g) => { grade = g; MD.state.grade = g; MD.saveState(); std = 'all'; drawToolbar(); newProblem(); })),
          h('div', { class: 'row grow' }, dsel, sel),
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => newProblem() }, '🔄 새 문제'), h('button', { class: 'btn w', onclick: () => newProblem(true) }, '같은 유형으로'))
        );
      }

      /* ---------- 그리기 ---------- */
      function draw() {
        const p = B.p;
        const left = h('div', { class: 'bd-left' }, problemCard(), strip(), B.coach.el, panel());
        main.replaceChildren(left, h('div', { class: 'bd-right' }, boardFrame()));
        B.coach.sync(B); const m = B.msg; if (m && m !== B.saidMsg) { B.saidMsg = m; B.coach.say(m.kind === 'ok' ? 'cheer' : m.kind === 'bad' ? 'check' : 'next', m.text, m.src); }
      }
      const say = (text, kind) => { B.msg = text ? { text, kind: kind || '' } : null; }; // 코치 말풍선으로 보여 줘요
      const miss = (note) => { B.wrong++; B.coach.miss(note); };

      function problemCard() {
        const p = B.p, d = S.DOMAINS[p.domain];
        const kw = B.kindOk || B.hintKw ? C.findKw(p.text, p.kind) : [];
        const wrap = h('div', { class: 'card problem', style: { '--c': S.GRADE_COLOR[p.grade] } },
          h('div', { class: 'prow' }, h('span', { class: 'pbadge' }, `${p.grade}학년`), h('span', { class: 'pdom' }, d.icon + ' ' + d.name), h('span', { class: 'grow' }), p.std.map((c) => h('span', { class: 'pill', title: S.byCode[c] ? S.byCode[c].text : '' }, c))),
          h('p', { class: 'ptext' }, C.hlText(p.text, kw)));
        if (p.figure) wrap.append(h('div', { class: 'pfig', html: MD.fig.render(p.figure) }));
        return wrap;
      }
      function strip() {
        return h('div', { class: 'stepstrip', role: 'list' }, STEPS.map((t, i) => {
          const n = i + 1, cls = n < B.step || (n === 6 && B.done) ? 'done' : n === B.step ? 'cur' : 'lock';
          return h('button', { class: 'sc ' + cls + (B.view === n ? ' view' : ''), role: 'listitem', disabled: n > B.step || null, 'aria-current': n === B.step ? 'step' : null, onclick: () => { B.view = n; draw(); } }, h('i', null, n < B.step ? '✓' : String(n)), h('span', null, t));
        }));
      }

      /* ---------- 칠판(연산판) ---------- */
      function boardFrame() {
        const p = B.p;
        const maxBar = Math.max(...p.cards.map((c) => parseFloat(c.value)).filter((x) => !isNaN(x)), 1);
        const surf = h('div', { class: 'surface' + (handActive() ? ' handy' : '') });
        const cards = h('div', { class: 'bz cards' + (B.placed.length > 2 ? ' many' : '') });
        B.placed.forEach((id) => { const c = p.cards.find((x) => x.id === id); cards.append(h('div', { class: 'pc pop' }, C.gcard(c, p.grade, { cls: 'placed' }), C.visEl(c, { max: maxBar }))); });
        if (!B.placed.length) cards.append(h('div', { class: 'hintz' }, '① 그림카드를 이곳에 붙여요'));
        surf.append(cards);
        const lower = h('div', { class: 'bz lower' + (handActive() ? ' hand' : '') });
        const left = h('div', { class: 'bz leftcol' });
        if (B.kindOk) { const K = S.KINDS[p.kind]; left.append(h('div', { class: 'kbadge', style: { '--kc': K.color } }, h('span', { class: 'ksym' }, K.sym), h('span', null, K.label))); }
        const toks = B.eqDone ? (p.eq ? p.eq.tokens : []) : B.tokens;
        if (toks.length || B.eqDone) left.append(h('div', { class: 'eqline' }, toks.map((t, i) => (/^[+−×÷()]$/.test(t) ? h('span', { class: 'mag op sm', style: { '--mc': MAG[(i + 2) % 8] } }, t) : h('span', { class: 'mag num sm', style: { '--mc': MAG[i % 8] } }, C.tok(t)))), p.eq && B.eqDone ? h('span', { class: 'mag eq sm' }, '=') : null));
        if (B.notes.length) left.append(h('ul', { class: 'notes' }, B.notes.map((n) => h('li', null, n))));
        lower.append(left);
        const right = h('div', { class: 'bz rightcol' });
        const hand = handActive();
        const form = handRead() ? null : ensureForm();
        if (hand) { if (form) right.append(form.el); right.append(handBox()); }
        else if (form) right.append(form.el);
        else if (B.step >= 5 && B.finalDone) right.append(h('div', { class: 'bigans' }, p.ansText));
        lower.append(right);
        surf.append(lower);
        return h('div', { class: 'frame' }, h('div', { class: 'hinge' }), surf, h('div', { class: 'frame-foot' }, h('span', null, '🧲 연산판'), h('span', { class: 'muted' }, '서술형 문제를 눈으로 풀어요')));
      }
      function formKind() { return B.p.calc && (B.p.calc.type === 'col' || B.p.calc.type === 'units') ? B.p.calc.type : null; }

      /* ---------- ✍️ 손글씨 모드 (화이트보드 + AI 판독) ---------- */
      const handActive = () => !!(B && B.hand && B.ink && B.ink.kind(B.step));
      const handRead = () => handActive() && B.ink.kind(B.step) !== 'memo'; // 손으로 쓴 것으로 확인까지 하는 단계
      const handBox = () => h('div', { class: 'hand-wrap' }, B.ink.el(B.step), B.readRes ? readChip(B.readRes) : null);
      /* 손글씨로 쓴 식·세로식·답이 맞았을 때 */
      function onEq(t) { B.tokens = t; B.eqDone = true; say(null); draw(); }
      function onColumn() { B.calcDone = true; B.step = B.view = 5; say(null); draw(); }
      function onAnswer(v) {
        const r = P.checkFinal(B.p, { v }); if (r.ok) { B.finalDone = true; B.step = B.view = 6; say(null); finish(); return draw(); }
        B.wrong++; const m = B.coach.wrongAnswer({ v }, r.msg); B.ink.say('check', m); say(m, 'bad'); draw();
      }
      const aiRead = (n) => (MD.ai.ready() ? [consent(), h('button', { class: 'btn w sm', disabled: B.reading || null, onclick: () => readHand(n) }, '🔍 AI 선생님이 읽고 확인')] : []);
      const readChip = (r) => h('div', { class: 'readchip' }, h('small', { class: 'muted' }, 'AI가 읽은 내 글씨' + (r.mock ? ' (시연용)' : '')), h('span', { class: 'rl' }, r.lines && r.lines.length ? r.lines.join('  /  ') : '(읽지 못했어요)'), r.answer ? h('span', null, '답: ', h('b', null, r.answer + (r.unit || ''))) : null);
      function modeSwitch() {
        const set = (v) => { B.hand = v; MD.inkBoard.setPrefer(v); B.readRes = null; say(null); draw(); };
        return h('div', { class: 'modeswitch', role: 'group', 'aria-label': '쓰는 방법' }, h('button', { class: B.hand ? '' : 'on', onclick: () => set(false) }, B.step === 3 ? '🧲 자석으로' : '⌨️ 칸에 쓰기'), h('button', { class: B.hand ? 'on' : '', onclick: () => set(true) }, '✍️ 손글씨'));
      }
      const nums = (r) => { let n = (r.numbers || []).filter((x) => /\d/.test(x)); if (n.length < 2) n = (r.lines || []).map((l) => (String(l).match(/\d+(?:\.\d+)?/) || [])[0]).filter(Boolean); return n; };
      const sameNum = (a, b) => { const x = F.parse(String(a).replace(/[^0-9./]/g, '')), y = F.parse(String(b)); return !!(x && y && F.eq(x, y)); };
      async function readHand(stepNo) {
        if (B.reading) return;
        const A = MD.ai;
        if (!B.wb || B.wb.isEmpty()) { say('먼저 화이트보드에 손으로 써 주세요.', 'bad'); return draw(); }
        if (A.cfg.consent !== 2) { say('아래 안내를 읽고 ‘알겠어요’를 체크한 뒤 다시 눌러 주세요.', 'bad'); return draw(); }
        if (!A.ready()) { await A.ping(); if (!A.ready()) { say('AI 연결이 아직 안 되었어요. 선생님께 설정을 부탁하거나 [⌨️ 칸에 쓰기]로 바꿔 보세요.', 'bad'); return draw(); } }
        B.reading = true; say('🔍 AI가 손글씨를 읽고 있어요…'); draw();
        const c = B.p.calc, truth = stepNo === 4 ? { lines: [c.a, c.op + ' ' + c.b], op: c.op, numbers: [c.a, c.b] } : { lines: [c.a || '', c.b ? c.op + ' ' + c.b : '', B.p.final.ans].filter(Boolean), op: c.op, numbers: c.a ? [c.a, c.b] : [], answer: B.p.final.ans };
        try {
          const r = await A.read(B.wb.toDataURL(), truth); B.readRes = r; B.readFail = B.readFail || 0;
          if (!r.legible) { say('글씨를 읽기 어려웠어요. 조금 크고 또박또박 다시 써 줄래요?', 'bad'); }
          else if (stepNo === 4) {
            const n = nums(r), opOk = !r.operator || A.norm(r.operator) === A.norm(c.op);
            if (n.length >= 2 && sameNum(n[0], c.a) && sameNum(n[1], c.b) && opOk) { B.calcDone = true; say('✍️ 세로식을 잘 썼어요! AI가 읽은 것과 같아요.', 'ok'); }
            else { miss('세로식 옮겨 쓰기'); B.readFail++; say(!opOk ? `기호가 ${c.op} 맞나요? 문제의 계산을 다시 확인해 봐요.` : `AI가 읽은 두 수는 ${n.join(', ') || '없음'} 이에요. 문제의 수(${c.a}, ${c.b})를 자릿값에 맞게 위아래로 써 주세요.`, 'bad'); }
          } else {
            if (r.answer == null || r.answer === '') { say('답을 찾지 못했어요. 가로선 아래에 답을 크게 써 주세요.', 'bad'); }
            else { const rr = P.checkFinal(B.p, { v: String(r.answer).replace(/[^0-9./-]/g, '') }); if (rr.ok) { B.finalDone = true; B.step = 6; B.view = 6; say(null); finish(); } else { B.wrong++; B.readFail++; say(`AI가 읽은 답은 ${r.answer} 이에요. ` + B.coach.wrongAnswer({ v: String(r.answer) }, '일의 자리부터 한 자리씩 다시 살펴볼까요?'), 'bad'); } }
          }
          if (B.readFail >= 2 && !B.calcDone && !B.finalDone) say((B.msg ? B.msg.text + ' ' : '') + '(계속 안 되면 [⌨️ 칸에 쓰기]로 바꿔도 돼요.)', 'bad');
        } catch (e) { say(e.message, 'bad'); }
        B.reading = false; draw();
      }
      function typedText() {
        const out = []; if (B.placed.length) out.push(`붙인 그림카드 ${B.placed.length}/${B.p.cards.length}장`); if (B.kindPick) out.push('고른 분류: ' + S.KINDS[B.kindPick].label + (B.kindOk ? ' (맞음)' : ' (틀림)')); if (B.eqDone && B.p.eq) out.push('식: ' + B.p.eq.show); else if (B.tokens.length) out.push('만들고 있는 식: ' + B.tokens.join(' '));
        const f = B.form; if (f && f.ins) ['A', 'B', 'R'].forEach((k) => { const t = (f.ins[k] || []).map((e) => e.value || ' ').join('').trim(); if (t) out.push((k === 'A' ? '위 수' : k === 'B' ? '아래 수' : '답') + ': ' + t); });
        const ink = B.ink && B.ink.text(); if (ink) out.push('손글씨(기기에서 읽음): ' + ink);
        if (B.notes.length) out.push('계산 과정: ' + B.notes.join(' / '));
        return out.join('\n');
      }
      const consent = () => MD.coach.consentBox() || document.createDocumentFragment();
      function ensureForm() {
        const k = formKind(); if (!k) return null;
        const mode = B.step >= 6 ? 'view' : B.step === 5 ? 5 : B.step === 4 ? 4 : B.step > 4 ? 'view' : null;
        if (mode == null) return null;
        if (B.formMode !== mode) { B.form = k === 'col' ? C.colForm(B.p, mode) : C.unitsForm(B.p, mode); B.formMode = mode; B.coach.watch(B.form, mode); }
        return B.form;
      }

      /* ---------- 단계 패널 ---------- */
      function panel() {
        const p = B.p, v = B.view, box = h('div', { class: 'card steppanel' });
        box.append(h('div', { class: 'guide' }, h('span', { class: 'gnum' }, String(v)), h('span', { html: GUIDE[v - 1] })));
        if (v < B.step) { box.append(h('p', { class: 'muted' }, '✓ 이미 끝낸 단계예요. 위 칠판에서 결과를 확인해요.'), h('button', { class: 'btn y', onclick: () => { B.view = B.step; draw(); } }, '지금 단계로 ▶')); return box; }
        if (v === 1) step1(box); else if (v === 2) step2(box); else if (v === 3) step3(box); else if (v === 4) step4(box); else if (v === 5) step5(box); else step6(box);
        if (v < 6) box.append(tools(box));
        return box;
      }
      function tools() {
        const t = h('div', { class: 'ptools' });
        t.append(h('button', { class: 'btn w sm', onclick: hint }, '💡 힌트'));
        if (MD.state.teacher || B.wrong >= 3) t.append(h('button', { class: 'btn y sm', onclick: () => { B.demoUsed = true; demo(); } }, MD.state.teacher ? '▶ 시범 보이기' : '👀 정답 보기'));
        return t;
      }
      const nextBtn = (label, cond) => h('button', { class: 'btn g next', onclick: () => { B.step = Math.min(6, B.step + 1); B.view = B.step; say(null); if (B.step === 6) finish(); draw(); } }, label || '다음 단계 ▶');

      /* 1단계: 그림카드 */
      function step1(box) {
        const p = B.p, need = p.cards.length, got = B.placed.length;
        box.append(h('p', { class: 'sub' }, `문제에 나온 그림카드를 모두 찾아 붙여요. (${got}/${need})`));
        const tray = h('div', { class: 'tray' });
        B.tray.forEach((c) => {
          const placed = B.placed.includes(c.id);
          tray.append(C.gcard(c, p.grade, { cls: (placed ? 'used ' : '') + (B.glow === c.id ? 'glow' : ''), onclick: () => pickCard(c) }));
        });
        box.append(tray);
        if (got === need) box.append(h('div', { class: 'msg ok' }, '👏 좋아요! 문제에 나온 그림을 모두 붙였어요.'), nextBtn());
      }
      function pickCard(c) {
        if (B.step !== 1 || B.placed.includes(c.id)) return;
        const p = B.p;
        if (c.id[0] === 'c') { B.placed.push(c.id); B.glow = null; say(null); if (B.placed.length === p.cards.length) { say('👏 좋아요! 문제에 나온 그림을 모두 붙였어요.', 'ok'); } draw(); return; }
        const same = p.cards.find((x) => x.label === c.label);
        miss(same ? '문제의 수 확인' : '문제에 없는 그림');
        say(same ? '그림은 맞지만 수가 달라요! 문제에 나온 수와 비교해 보세요.' : '이 그림은 문제에 나오지 않았어요. 문제를 다시 읽어 봐요.', 'bad'); draw();
      }

      /* 2단계: 분류 */
      function step2(box) {
        const p = B.p;
        box.append(h('p', { class: 'sub' }, '이 문제는 어떤 계산일까요? 알맞은 분류카드를 골라요.'));
        const grid = h('div', { class: 'kgrid' });
        p.choices.forEach((k) => {
          const K = S.KINDS[k], chosen = B.kindPick === k;
          grid.append(h('button', { class: 'kcard' + (chosen ? (B.kindOk ? ' ok' : ' no') : ''), style: { '--kc': K.color }, disabled: B.kindOk || null, onclick: () => pickKind(k) },
            h('span', { class: 'ksym' }, K.sym), h('b', null, K.label), h('small', null, K.desc), h('span', { class: 'kws' }, K.keywords.slice(0, 6).map((w) => h('i', null, w)))));
        });
        box.append(grid);
        if (B.kindOk) box.append(h('div', { class: 'msg ok' }, `✅ 맞아요! ${S.KINDS[p.kind].label} — ${S.KINDS[p.kind].desc}`), nextBtn());
      }
      function pickKind(k) {
        if (B.kindOk) return;
        const p = B.p; B.kindPick = k;
        if (k === p.kind) { B.kindOk = true; say(null); draw(); return; }
        miss(`‘${S.KINDS[k].label}’로 생각함`);
        const found = C.findKw(p.text, k);
        say(found.length ? `‘${found[0]}’라는 말 때문에 이 카드를 골랐나요? 낱말만 보지 말고 마지막 질문까지 읽어 봐요.` : `이 카드는 ‘${S.KINDS[k].desc}’ 문제에 써요. 우리 문제도 그런 이야기인가요?`, 'bad'); draw();
      }

      /* 3단계: 식 세우기 */
      function step3(box) {
        const p = B.p;
        if (!p.eq) { box.append(h('div', { class: 'msg ok' }, '이 문제는 식 대신 아래 단계별 계산으로 풀어요. 바로 다음으로 가요!'), nextBtn()); return; }
        if (!B.preDone) {
          box.append(h('p', { class: 'sub' }, '먼저 알아볼 것이 있어요.'));
          if (!B.fills.pre) B.fills.pre = C.fillList(p.pre, { onDone: () => { B.preDone = true; say('좋아요! 이제 자석으로 식을 만들어요.', 'ok'); draw(); }, onWrong: (i) => prepMiss(p.pre[i]) });
          if (p.eq) box.append(modeSwitch()); box.append(B.fills.pre.el); return;
        }
        if (!B.eqDone && B.ink.kind(3)) box.append(modeSwitch());
        if (handRead()) { box.append(h('p', { class: 'sub' }, '칠판에 식을 손으로 써요. 쓰다가 멈추면 바로 읽어 줘요.')); return; }
        box.append(h('p', { class: 'sub' }, '숫자 자석과 기호 자석을 눌러 식을 만들어요.'));
        const tray = h('div', { class: 'magtray' });
        p.eq.tray.forEach((t, i) => tray.append(h('button', { class: 'mag num', style: { '--mc': MAG[i % 8], '--rot': ((i * 37) % 7) - 3 + 'deg' }, disabled: B.eqDone || null, onclick: () => { B.tokens.push(t); draw(); }, 'aria-label': t }, C.tok(t))));
        p.eq.ops.forEach((o, i) => tray.append(h('button', { class: 'mag op', style: { '--mc': MAG[(i + 3) % 8], '--rot': ((i * 53) % 7) - 3 + 'deg' }, disabled: B.eqDone || null, onclick: () => { B.tokens.push(o); draw(); }, 'aria-label': o }, o)));
        box.append(tray);
        const line = h('div', { class: 'eqprev' }, h('span', { class: 'muted' }, '내가 만든 식:'), B.tokens.length ? C.tokens(B.tokens) : h('span', { class: 'muted' }, '(자석을 눌러요)'));
        box.append(line);
        if (!B.eqDone) box.append(h('div', { class: 'row' },
          h('button', { class: 'btn w sm', onclick: () => { B.tokens.pop(); draw(); } }, '⌫ 하나 지우기'), h('button', { class: 'btn w sm', onclick: () => { B.tokens = []; say(null); draw(); } }, '⟲ 모두 지우기'),
          h('button', { class: 'btn', onclick: checkEq }, '✔ 식 확인')));
        else box.append(h('div', { class: 'msg ok' }, '🎉 식이 맞아요! ' + p.eq.show + ' ='), nextBtn());
      }
      function prepMiss(st) { miss('계산 과정'); B.coach.say('check', st && st.type === 'list' ? '빠뜨린 수가 없는지 1부터 차례로 찾아봐요. 쉼표로 나누어 써요.' : '물음을 천천히 다시 읽어 봐요. 바로 앞에서 구한 수를 써야 할 때도 있어요.'); }
      function eqHint(t) {
        const w = (x) => x.join(' '), swapped = t.length === 3 && /^[−÷]$/.test(t[1]) && w([t[2], t[1], t[0]]) === w(B.p.eq.tokens);
        return swapped ? `${t[1] === '−' ? '빼는 수와 빼지는 수' : '나누는 수와 나누어지는 수'}의 자리가 바뀌었어요. 어떤 수가 먼저 와야 할까요?` : P.checkEq(B.p, t).msg;
      }
      function checkEq() {
        const r = P.checkEq(B.p, B.tokens);
        if (r.ok) { B.eqDone = true; say(null); } else { miss('식 세우기'); say(eqHint(B.tokens), 'bad'); }
        draw();
      }

      /* 4단계: 세로식 쓰기 / 계산 준비 */
      function step4(box) {
        const p = B.p, k = formKind();
        if (k) {
          box.append(h('p', { class: 'sub' }, k === 'col' ? '칠판의 칸에 두 수를 ' + (p.calc.a.includes('.') || p.calc.b.includes('.') ? '소수점과 자릿값을 맞추어 ' : '일의 자리부터 자릿값을 맞추어 ') + '써 넣어요.' : '단위끼리 맞추어 두 양을 써 넣어요.'));
          if (B.ink.kind(4)) box.append(modeSwitch());
          if (B.calcDone) box.append(h('div', { class: 'msg ok' }, '✍️ 세로식을 잘 썼어요!'), nextBtn());
          else if (handRead()) box.append(h('p', { class: 'sub' }, '칠판에 두 수를 위아래로 쓰고 가로선을 그은 다음, 답까지 이어서 써도 돼요.'), ...aiRead(4));
          else box.append(h('button', { class: 'btn', onclick: check4 }, '✔ 확인'));
        } else {
          box.append(h('p', { class: 'sub' }, '계산 과정을 차례로 풀어 봐요.')); if (!B.calcDone) box.append(modeSwitch());
          if (!B.fills.prep) B.fills.prep = C.fillList(p.prep || [], { onStep: (i) => { const s = p.prep[i], a = Array.isArray(s.ans) ? s.ans.join(', ') : String(s.ans), fr = /^(\d+)\/\d+$/.exec(a); B.notes.push(String(s.q).replace(/□(?!.*□)/, fr && /□\s*\/\s*\d+/.test(s.q) ? fr[1] : a)); draw(); }, onDone: () => { B.calcDone = true; say('계산 준비 끝!', 'ok'); draw(); }, onWrong: (i) => prepMiss(p.prep[i]) });
          if (!(p.prep || []).length) { B.calcDone = true; }
          if (p.prep && p.prep.length) box.append(B.fills.prep.el);
          if (B.calcDone) box.append(h('div', { class: 'msg ok' }, '👍 준비한 과정을 잘 풀었어요!'), nextBtn());
        }
      }
      function check4() {
        const f = ensureForm(); if (!f) return;
        if (f.ok4()) { B.calcDone = true; say(null); } else { miss('세로식 자리 맞춤'); say('빨간 칸을 확인해요. 자릿값(일의 자리, 소수점)에 맞게 써야 해요.', 'bad'); }
        draw();
      }

      /* 5단계: 답 */
      function step5(box) {
        const p = B.p, k = formKind();
        if (B.finalDone) { box.append(h('div', { class: 'msg ok' }, '🎊 정답이에요!'), nextBtn()); return; }
        box.append(modeSwitch());
        if (handRead()) {
          box.append(h('p', { class: 'sub' }, '일의 자리부터 계산해서 가로선 아래에 답을 크게 써요. 받아올림·받아내림은 작게 메모해도 좋아요.'), ...aiRead(5));
        } else if (k) {
          box.append(h('p', { class: 'sub' }, k === 'col' ? '일의 자리부터 계산해서 아래 칸에 답을 써요. 받아올림·받아내림은 위 작은 칸에 메모해도 좋아요.' : '작은 단위부터 계산해요. 60(또는 100, 1000)이 넘으면 받아올림!'));
          box.append(h('button', { class: 'btn', onclick: check5 }, '✔ 답 확인'));
        } else {
          if (!B.fin) B.fin = C.finalInput(p, { onSubmit: check5 }); const fi = B.fin; box.append(h('div', { class: 'finwrap' }, fi), h('button', { class: 'btn', onclick: check5 }, '✔ 답 확인'));
        }
      }
      function check5() {
        const p = B.p, k = formKind(); let r, inp;
        if (k === 'col') { const f = ensureForm(), s = f.readRes().trim(); inp = { v: s }; r = s ? P.checkFinal(p, inp) : { ok: false, msg: '답을 써 넣어요.' }; }
        else if (k === 'units') { const f = ensureForm(); inp = { parts: f.readParts() }; r = P.checkFinal(p, inp); }
        else { inp = B.fin.read(); r = P.checkFinal(p, inp); }
        if (r.ok) { B.finalDone = true; B.step = 6; B.view = 6; say(null); finish(); } else { B.wrong++; say(B.coach.wrongAnswer(inp, r.msg), 'bad'); }
        draw();
      }

      /* 6단계: GOOD! */
      function finish() {
        if (B.done) return; B.done = true; B.finalDone = true; B.step = 6;
        const stars = B.demoUsed ? 0 : B.wrong <= 1 && B.hints === 0 ? 3 : B.wrong <= 4 ? 2 : 1; B.stars = stars;
        U.store.record(B.p.std, B.p.grade, stars >= 1, B.coach.log.map((l) => l[1]).filter(Boolean));
        if (stars > 1) { const d = U.store.load(); d.stars += stars - 1; U.store.save(d); }
        if (stars > 0 && MD.quest) MD.quest.event('board', 1, stars);
      }
      function checkBack(p) {
        const f = p.final, c = p.calc;
        if (c && c.type === 'col') { const A = c.a, Bb = c.b, R = f.ans; if (c.op === '+') return `${R} − ${Bb} = ${A}`; if (c.op === '−') return `${R} + ${Bb} = ${A}`; if (c.op === '×') return `${R} ÷ ${Bb} = ${A}`; }
        if (f.type === 'qr') return `${f.b} × ${f.q} + ${f.r} = ${f.a}`;
        return null;
      }
      function step6(box) {
        const p = B.p, stars = B.stars == null ? 0 : B.stars;
        box.append(h('div', { class: 'good' }, h('img', { src: 'assets/3d/doctor_cheer.webp', alt: '수학박사 칭찬' }), h('div', null,
          h('div', { class: 'stars', 'aria-label': `별 ${stars}개` }, '⭐'.repeat(stars) + '☆'.repeat(3 - stars)),
          h('p', { class: 'sentence' }, p.sentenceDone), p.explain ? h('p', { class: 'muted' }, '💡 ' + p.explain) : null,
          checkBack(p) ? h('p', { class: 'chk' }, '🔁 거꾸로 확인: ', h('b', null, checkBack(p))) : null,
          B.demoUsed ? h('p', { class: 'muted' }, '(시범/정답 보기를 사용해서 별은 얻지 못했어요. 다음에는 직접 해 봐요!)') : null)));
        const acts = h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => newProblem() }, '다음 문제 ▶'), h('button', { class: 'btn w', onclick: () => newProblem(true) }, '같은 유형 한 번 더'));
        const c = p.calc;
        if (c && c.type === 'col' && (c.op === '+' || c.op === '−')) acts.append(h('a', { class: 'btn y', href: `#/place?a=${encodeURIComponent(c.a)}&b=${encodeURIComponent(c.b)}&op=${encodeURIComponent(c.op)}` }, '🔢 조작판에서 확인'));
        box.append(acts);
        if (!B.rep) B.rep = B.ink.replay(); if (B.rep) box.append(h('details', { class: 'inkrep' }, h('summary', null, '✍️ 내가 쓴 풀이 다시 보기'), B.rep.el));
      }

      /* ---------- 힌트 / 시범 ---------- */
      function hint() {
        const p = B.p; B.hints++;
        if (B.view === 1) { const miss = p.cards.find((c) => !B.placed.includes(c.id)); if (miss) { B.glow = miss.id; say(`문제를 읽으며 ‘${miss.value}’ 이라는 수를 찾아봐요. 반짝이는 그림카드가 힌트예요!`); } }
        else if (B.view === 2) { B.hintKw = true; say('문제 속 낱말이 표시되었어요. 질문 문장도 다시 읽어 봐요: ' + (p.kindHint || S.KINDS[p.kind].desc)); }
        else if (B.view === 3) { if (!B.preDone) say('위의 질문부터 차근차근 풀어 봐요.'); else say(`식은 ‘${p.eq.tokens[0]}’(으)로 시작해요. 기호는 분류카드에서 고른 계산이에요.`); }
        else say(p.explain || '앞 단계에서 만든 식을 다시 살펴봐요.');
        draw();
      }
      function demo() {
        const p = B.p, v = B.view;
        if (handRead()) { B.hand = false; B.readRes = null; draw(); } // 시범은 칸 입력으로 보여 줘요
        if (v === 1) { if (B.demoBusy) return; B.demoBusy = true; const miss = p.cards.filter((c) => !B.placed.includes(c.id)); later(() => { B.demoBusy = false; }, T() * (miss.length + 1)); miss.forEach((c, i) => later(() => { if (!B.placed.includes(c.id)) B.placed.push(c.id); say('이 그림카드는 문제에 나온 수예요: ' + c.value + c.unit, 'ok'); if (B.placed.length === p.cards.length) say('시범: 문제에 나온 그림카드를 모두 붙였어요!', 'ok'); draw(); }, T() * (i + 1))); if (!miss.length) say(null); }
        else if (v === 2) { B.kindPick = p.kind; B.kindOk = true; say('시범: ' + S.KINDS[p.kind].desc, 'ok'); draw(); }
        else if (v === 3) {
          if (!p.eq) { draw(); return; }
          if (!B.preDone && B.fills.pre) { B.fills.pre.solveAll(); }
          B.preDone = true; B.tokens = p.eq.tokens.slice(); B.eqDone = true; say('시범: 식은 ' + p.eq.show + ' 이에요.', 'ok'); draw();
        } else if (v === 4) {
          const k = formKind();
          if (k) { const f = ensureForm(); f.fill4(); check4(); } else if (B.fills.prep && p.prep && p.prep.length) { B.fills.prep.solveAll(); }
          else { B.calcDone = true; draw(); }
        } else if (v === 5) {
          const k = formKind();
          if (k) { const f = ensureForm(); f.fill5(); later(check5, MD.fast ? 10 : 250); } else if (B.fin) { B.fin.fill(); later(check5, MD.fast ? 10 : 250); }
        }
      }

      /* 시작 */
      drawToolbar(); newProblem();
      return () => { timers.forEach(clearTimeout); if (B) { if (B.coach) B.coach.destroy(); if (B.ink) B.ink.destroy(); } };
    },
  };
})();

