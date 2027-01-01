/* 연산판 코치 — 6단계를 푸는 동안 곁에서 바로 반응해요.
   기기 안 분석(무료): 고른 카드·식·칸에 쓴 숫자·말한 설명을 보고 까닭을 짚어 줘요.
   AI 분석(선택): 학급 코드가 연결된 경우에만, 학생이 버튼을 누르면 지금까지의 과정을 보여 줘요. */
window.MD = window.MD || {};
(function () {
  const U = MD.util, h = U.h, F = U.frac, S = MD.std, C = MD.comp;
  const FREE = '바로 분석';
  const doc = (pose) => h('img', { class: 'doc', src: `assets/3d/doctor_${pose}.webp`, alt: '' });
  const POSE = { cheer: 'cheer', check: 'point', next: 'think' };

  /* 단계마다 생각을 묻는 말, 말할 때 살펴볼 것 */
  const ASK = [
    ['이 문제는 무엇을 구하라고 하나요? 문제에 나온 수도 함께 찾아봐요.', ['ask', 'num']],
    ['어떤 이야기인가요? 왜 그 계산이 필요한지 말해 볼까요?', ['op', 'why']],
    ['어떤 수를 먼저 놓아야 할까요? 까닭을 생각하며 식을 만들어요.', ['num', 'op']],
    ['계산하기 전에 준비해요. 무엇을 맞추어야 할까요?', ['num', 'why']],
    ['어디부터 계산할까요? 계산하는 차례를 말로 설명해 봐요.', ['op', 'why', 'ans']],
    ['', ['ask', 'op', 'why', 'ans']],
  ];

  /* ---------- 세로식 진단 (정답 숫자는 말하지 않아요) ---------- */
  const PLACE = ['일', '십', '백', '천', '만', '십만', '백만'], DEC = ['소수 첫째', '소수 둘째', '소수 셋째'];
  const placeName = (L, i) => (i < L.I ? (PLACE[L.I - 1 - i] ? PLACE[L.I - 1 - i] + '의' : '맨 앞') : DEC[i - L.I - 1] || '끝') + ' 자리';
  /* 오른쪽 자리부터 살펴서 처음 어긋난 자리를 찾아요 */
  function firstWrong(L, got) {
    for (let i = L.cols - 1; i >= 0; i--) { const e = L.R[i], g = got[i]; if (e === g || (!e && g === '0') || (e === '0' && !g && L.D && i > L.I)) continue; return i; }
    return -1;
  }
  function columnTip(c, L, i) {
    if (L.R[i] === '.' || i === L.decStart) return '소수점은 위의 두 수와 같은 자리에 찍어요.';
    const name = placeName(L, i), x = +L.A[i] || 0, y = +L.B[i] || 0;
    if (c.op === '×') return `${name}를 다시 계산해 볼까요? 앞에서 올린 수를 더했는지도 살펴봐요.`;
    let carry = 0; for (let k = L.cols - 1; k > i; k--) { if (L.A[k] === '.' || L.B[k] === '.' || L.R[k] === '.') continue; const p = +L.A[k] || 0, q = +L.B[k] || 0; carry = c.op === '+' ? (p + q + carry >= 10 ? 1 : 0) : (p - q - carry < 0 ? 1 : 0); }
    if (c.op === '+') return carry ? `${name}를 다시 봐요. 오른쪽 자리에서 받아올림한 1도 더했나요?` : `${name}를 다시 더해 볼까요? ${x}과 ${y}를 모아 봐요.`.replace(/(\d)과/, (_, d) => U.josa(d, '과/와')).replace(/(\d)를 모아/, (_, d) => U.josa(d, '을/를') + ' 모아');
    if (x - carry < y) return `${name}에서 ${carry ? '빌려주고 남은 수' : x}보다 빼는 수 ${y}가 더 커요. 윗자리에서 10을 받아내림했나요?`.replace(/(\d)가 더/, (_, d) => U.josa(d, '이/가') + ' 더');
    return carry ? `${name}를 다시 봐요. 오른쪽 자리에 10을 빌려주어서 1이 줄었어요.` : `${name}를 다시 빼 볼까요?`;
  }
  /* 자주 나오는 잘못을 알아보기 */
  function diagnose(c, ans) {
    const a = F.parse(c.a), b = F.parse(c.b), r = F.parse(ans); if (!a || !b || !r) return null;
    const v = (op) => { const x = U.evalTokens([c.a, op, c.b]); return x && F.eq(x, r); };
    const other = ['+', '−', '×'].find((op) => op !== c.op && v(op));
    if (other) return ['기호 헷갈림', `혹시 ${{ '+': '더하기', '−': '빼기', '×': '곱하기' }[other]}로 계산했나요? 세로식의 기호 ${c.op} 를 다시 봐요.`];
    if (c.op === '×') return null;
    const L = C.layout(c.op, c.a, c.b, c.op === '+' ? F.toDec ? F.toDec(F.add(a, b)) : '' : F.toDec ? F.toDec(F.sub(a, b)) : ''), D = L.D;
    const dg = (s) => { const [i, d = ''] = String(s).split('.'); return (i + d.padEnd(D, '0')).split('').reverse().map(Number); }, A = dg(c.a), B = dg(c.b), n = Math.max(A.length, B.length), out = [];
    for (let k = 0; k < n; k++) out.push(c.op === '+' ? ((A[k] || 0) + (B[k] || 0)) % 10 : Math.abs((A[k] || 0) - (B[k] || 0)));
    const bug = out.reverse().join(''), mine = dg(ans).reverse().join('');
    if (+bug === +mine) return c.op === '+' ? ['받아올림 빠뜨림', '자리마다 잘 더했어요! 그런데 10이 넘은 자리가 있어요. 받아올림한 1을 윗자리에 더했나요?'] : ['큰 수에서 작은 수 빼기', '자리마다 큰 수에서 작은 수를 뺀 것 같아요. 위의 수에서 아래 수를 빼야 해요. 모자라면 윗자리에서 10을 받아내림해요.'];
    return null;
  }

  /* 말한 계산과 식의 계산이 같은지 */
  const SAID = [['+', /더하|더해|합치|합하|모으/], ['−', /빼|덜어|뺄/], ['×', /곱하|곱해|몇 ?배/], ['÷', /나누|나눠|나눗/]];

  MD.boardCoach = {
    diagnose, columnTip, firstWrong,
    create(ctx) {
      // ctx: {p, state():B, getImage(), getTyped(), wb()}
      const A = MD.ai, p = ctx.p, log = []; let step = 0, dead = false, busy = false, idleT = 0, talkT = 0, asked = {}, nudges = 0, lastSt = 0, attempt = 0, dialog = [], praised = new Set(), open = false, lastSaid = '';
      const bubble = h('div', { class: 'bc-say', role: 'status' }), out = h('div', { class: 'coach-out' }), chips = h('div', { class: 'lchips' });
      const pose = h('div', { class: 'bc-doc' }, doc('wave'));
      const ta = h('textarea', { rows: 2, maxlength: 800, 'aria-label': '내 생각 설명하기', placeholder: '말하거나 써 보세요' });
      const cons = h('div'), mic = MD.coach.voiceButton(ta, { label: '말하기', onSeg: () => react() });
      mic.addEventListener('click', (e) => { if (A.cfg.consent !== 2) { e.stopImmediatePropagation(); showConsent(); U.toast('먼저 안내를 읽고 ‘알겠어요’를 체크해 주세요.', 'bad'); } }, true);
      const aiBtn = h('button', { type: 'button', class: 'btn w sm', onclick: () => ask() }, 'AI 선생님께 보여주기');
      const talk = h('div', { class: 'bc-talk', hidden: true }, cons, h('div', { class: 'microw' }, mic, chips), ta);
      const tgl = h('button', { type: 'button', class: 'btn sm', 'aria-expanded': 'false', onclick: () => { open = !open; talk.hidden = !open; tgl.setAttribute('aria-expanded', String(open)); tgl.textContent = open ? '설명 접기' : '내 생각 말하기'; if (open) { chipsDraw(); ta.focus({ preventScroll: true }); } } }, '내 생각 말하기');
      const el = h('section', { class: 'card bcoach', 'aria-label': '연산판 코치' }, h('div', { class: 'bc-top' }, pose, h('div', { class: 'bc-main' }, bubble, h('div', { class: 'row bc-act' }, tgl, aiBtn))), talk, out);
      function showConsent() { const b = MD.coach.consentBox(); cons.replaceChildren(...(b ? [b] : [])); }

      function say(tone, text, src) {
        if (dead || !text) return; lastSaid = text; el.dataset.tone = tone; pose.replaceChildren(doc(POSE[tone] || 'think'));
        bubble.replaceChildren(h('p', null, text), h('small', null, src || FREE)); if (A.cfg.tts) MD.coach.speak(text);
      }
      /* ---- 말로 한 설명에 바로 반응 ---- */
      function chipsDraw() { const L = MD.coach.listen(p, ta.value), ids = ASK[Math.max(0, step - 1)][1]; const cs = L.chips.filter((c) => ids.includes(c.id)); chips.replaceChildren(...cs.map((c) => h('span', { class: 'lchip' + (c.on ? ' on' : ''), title: c.tip }, h('i', null, c.on ? '✓' : ''), c.label))); return { L, cs }; }
      function react() {
        clearTimeout(talkT); if (dead || !ta.value.trim()) return; const { L, cs } = chipsDraw(), t = ta.value;
        if (L.wrong.length) { miss('말한 계산이 다름: ' + L.wrong[0]); return say('check', `방금 말한 ${U.josa(L.wrong[0], '을/를')} 한 번 더 계산해 볼까요?`); }
        const ops = p.eq ? p.eq.tokens.filter((x) => /^[+−×÷]$/.test(x)) : [], said = SAID.filter(([, re]) => re.test(t)).map(([o]) => o);
        if (step >= 2 && ops.length && said.length && !said.some((o) => ops.includes(o))) return say('check', `‘${{ '+': '더하기', '−': '빼기', '×': '곱하기', '÷': '나누기' }[said[0]]}’라고 말했네요. 문제의 마지막 질문을 다시 읽고, 정말 그 계산이 필요한지 생각해 봐요.`);
        const fresh = cs.filter((c) => c.on && !praised.has(step + c.id)), next = cs.find((c) => !c.on); fresh.forEach((c) => praised.add(step + c.id));
        if (!next) return say('cheer', step >= 6 ? '구하는 것부터 답까지 차례로 잘 설명했어요!' : '생각을 또렷하게 말했어요. 이제 그 생각대로 해 봐요!');
        say(fresh.length ? 'cheer' : 'next', (fresh.length ? { ask: '구하는 것을 잘 찾았어요. ', num: '문제의 수를 잘 짚었어요. ', op: '계산 방법을 말했네요. ', why: '까닭까지 말해서 좋아요. ', ans: '답을 말했네요. ' }[fresh[0].id] : '') + next.tip);
      }
      ta.addEventListener('input', () => { chipsDraw(); clearTimeout(talkT); talkT = setTimeout(react, 1500); wake(); });

      const miss = (note) => log.push([step || 1, note]);

      /* ---- 오래 멈추면 먼저 말 걸기 ---- */
      function wake() { clearTimeout(idleT); if (!dead && step < 6) idleT = setTimeout(onIdle, MD.fast ? 60 : 15000); }
      async function onIdle() {
        const B = ctx.state(); if (dead || busy || step >= 6 || document.hidden || !document.body.contains(el)) return;
        const wb = ctx.wb(), st = wb ? wb.process().strokes : 0;
        if (wb && st - lastSt >= 3 && nudges < 2 && A.cfg.live && A.cfg.consent === 2 && A.ready() && !(A.status() && A.status().live === false)) {
          nudges++; lastSt = st; const at = step;
          try { const r = await A.nudge({ image: wb.toDataURL(), problem: problem(), explanation: ta.value.trim() }); if (!dead && !busy && step === at && r.hint) return say(r.need_hint ? r.tone : 'cheer', r.hint, 'AI 실시간 코칭' + (r.mock ? ' (시연용)' : '')); } catch (e) { /* 실패하면 기기 안 힌트 */ }
        }
        const k = step + ':' + B.placed.length + ':' + B.tokens.length + ':' + B.notes.length; if (dead || asked[k]) return; asked[k] = 1; say('next', idleTip(B));
      }
      function idleTip(B) {
        if (step === 1) { const left = p.cards.length - B.placed.length; return left ? `문제에서 수가 나올 때마다 손가락으로 짚어 봐요. 아직 ${left}장이 남았어요.` : '그림을 다 붙였어요. 다음 단계로 가 볼까요?'; }
        if (step === 2) return B.kindOk ? '잘 골랐어요. 다음 단계로 가요!' : '문제의 마지막 문장을 소리 내어 읽어 봐요. 무엇이 궁금한 문제인가요?';
        if (step === 3) return B.eqDone ? '식이 완성됐어요. 다음 단계로 가요!' : !B.preDone ? '먼저 나온 질문의 빈칸부터 하나씩 채워 봐요.' : B.tokens.length ? `지금 식은 ‘${B.tokens.join(' ')}’ 이에요. 다음에는 무엇이 와야 할까요?` : '이야기에 나온 차례대로 수를 떠올려 봐요. 처음에 있던 수는 무엇인가요?';
        if (step === 4) return B.calcDone ? '준비가 끝났어요. 이제 계산해요!' : p.calc && p.calc.type === 'col' ? '두 수의 일의 자리가 위아래로 나란한지 살펴봐요.' : '윗줄부터 하나씩 차근차근 풀어 봐요.';
        return p.calc && p.calc.type === 'col' ? '오른쪽 일의 자리부터 한 자리씩 계산해 봐요.' : p.calc && p.calc.type === 'units' ? '작은 단위부터 계산하고, 받아올림이 있는지 살펴봐요.' : '앞 단계에서 구한 것을 모아 답을 써 봐요.';
      }

      /* ---- 칸에 숫자를 쓰는 동안 ---- */
      /* 답 줄 살펴보기 (칸 입력·손글씨 공통). got: 자리마다 쓴 글자, st: 지난번에 살펴본 내용 */
      function digits(c, L, got, st, src) {
          if (st.okTo == null) st.okTo = L.cols;
          let from = L.cols - 1; while (from > 0 && got[from - 1]) from--;
          const bad = firstWrong(L, got), full = got.every((g, i) => g || !L.R[i]), key = got.join(',');
          if (key === st.seen) return ''; st.seen = key;
          if (bad >= from) { if (full) { const d = diagnose(c, got.join('')); if (d) { miss(d[0]); say('check', d[1], src); return 'check'; } } miss(placeName(L, bad) + ' 계산'); st.okTo = L.cols; say('check', columnTip(c, L, bad), src); return 'check'; }
          if (full) { say('cheer', '모든 자리를 채웠어요. [답 확인]을 눌러 봐요!', src); return 'cheer'; }
          if (from < st.okTo && L.R[from] !== '.') { st.okTo = from; const nx = from - 1; if (nx >= 0 && L.R[nx]) { say('cheer', `${placeName(L, from)}까지 좋아요. ` + (L.R[nx] === '.' ? '이제 소수점을 찍어요.' : `다음은 ${placeName(L, nx)}예요.`), src); return 'cheer'; } }
          return '';
      }
      function watch(form, mode) {
        if (!form || !form.L || form.watched) return; form.watched = true; const c = p.calc, L = form.L, st = {}; let t = 0, seen = '';
        const vals = (k) => form.ins[k].map((e) => e.value.trim());
        const run = () => {
          if (dead) return;
          if (mode === 4) for (const k of ['A', 'B']) {
            const got = vals(k), want = L[k], num = k === 'A' ? c.a : c.b;
            if (got.join('') === num && got.some((g, i) => g !== want[i])) { if (seen !== k) { seen = k; miss('세로식 자리 맞춤'); } return say('check', `${U.josa(num, '은/는')} 맞게 썼어요. 그런데 자리가 어긋났어요. ${num.includes('.') ? '소수점' : '일의 자리'}끼리 위아래로 맞추어 봐요.`); }
          }
          if (mode !== 5) return;
          const got = vals('R'), last = got[L.cols - 1]; if (!last) return; // 일의 자리(끝자리)를 써야 살펴봐요
          digits(c, L, got, st);
        };
        ['A', 'B', 'R'].forEach((k) => form.ins[k].forEach((e) => e.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, MD.fast ? 5 : 800); wake(); })));
      }

      /* ---- 답이 틀렸을 때 까닭 찾기 ---- */
      function wrongAnswer(input, msg) {
        const c = p.calc, f = p.final;
        if (f.type === 'num' && input && input.v && c && c.type === 'col') { const d = diagnose(c, input.v); if (d) { miss(d[0]); return d[1]; } }
        if (f.type === 'frac' && p.eq && p.eq.tokens.length === 3 && input) {
          const m = p.eq.tokens.map((x) => /^(\d+)\/(\d+)$/.exec(x)), op = p.eq.tokens[1]; // 분자끼리, 분모끼리 더한 오개념
          if (m[0] && m[2] && op === '+' && !+input.w && +input.n === +m[0][1] + +m[2][1] && +input.d === +m[0][2] + +m[2][2]) { miss('분모끼리 더함'); return '분모끼리도 더한 것 같아요. 분모는 한 조각의 크기예요. 조각의 크기가 바뀔까요?'; }
        }
        if (f.type === 'qr' && input && +input.r >= +f.b) { miss('나머지가 나누는 수보다 큼'); return `나머지가 ${f.b}보다 크거나 같아요. 한 번 더 나눌 수 있지 않을까요?`; }
        miss('답 계산'); return msg;
      }

      /* ---- 다 풀었을 때: 내 풀이 돌아보기 ---- */
      function report(B) {
        const by = [1, 2, 3, 4, 5].map((n) => log.filter((l) => l[0] === n).length), L = MD.coach.listen(p, ta.value), lv = (n) => (n === 0 ? 4 : n === 1 ? 3 : n <= 3 ? 2 : 1);
        const said = L.chips.filter((c) => c.on).length, notes = Array.from(new Set(log.map((l) => l[1]).filter(Boolean)));
        const pr = B.ink ? B.ink.process() : null, calcBug = notes.find((n) => /받아올림|큰 수에서|자리 계산|자리 맞춤|세로식 옮겨/.test(n)), c = p.calc;
        const good = B.demoUsed ? '다음에는 정답 보기 없이 한 단계씩 해 봐요.' : !log.length ? '한 번도 틀리지 않고 차근차근 풀었어요!' : by[0] + by[1] === 0 ? '문제를 정확히 읽고 알맞은 계산을 골랐어요.' : by[2] === 0 ? '식을 한 번에 바르게 세웠어요.' : '틀린 곳을 스스로 고쳐서 끝까지 풀었어요.';
        say('cheer', good + (said < 3 ? ' 어떻게 풀었는지 친구에게 말하듯 설명해 볼까요?' : ''));
        const rub = { understand: lv(by[0] + by[1]), strategy: lv(by[2]), compute: lv(by[3] + by[4]), explain: Math.min(3, said) };
        out.replaceChildren(...[B.demoUsed ? null : h('div', { class: 'bc-rep' }, h('b', null, '내 풀이 돌아보기'), MD.coach.rubricBars(rub), notes.length ? h('p', null, h('b', null, '다시 볼 것: '), notes.slice(0, 3).join(', ')) : null,
          pr && pr.strokes > 3 ? h('p', null, h('b', null, '풀이 과정: '), `${pr.sec >= 60 ? Math.floor(pr.sec / 60) + '분 ' : ''}${pr.sec % 60}초 동안 썼어요. ` + (pr.erases ? `${pr.erases}번 지우고 고쳤고, ` : '지우지 않고 한 번에 썼고, ') + (pr.pauses ? `${pr.pauses}번 멈춰서 생각했어요.` : '멈추지 않고 이어서 풀었어요.')) : null,
          calcBug && c && c.type === 'col' && c.op !== '×' ? h('a', { class: 'btn y sm', href: `#/place?a=${encodeURIComponent(c.a)}&b=${encodeURIComponent(c.b)}&op=${encodeURIComponent(c.op)}` }, '조작판에서 자리마다 확인하기') : null)].filter(Boolean));
      }

      /* ---- AI 선생님 (선택) ---- */
      const problem = () => ({ grade: p.grade, text: p.text, expr: p.eq ? p.eq.show : '', answer: p.ansText, kind: S.KINDS[p.kind] ? S.KINDS[p.kind].label : '' });
      async function ask(reply) {
        if (busy || dead) return;
        if (A.cfg.consent !== 2) { if (!open) tgl.click(); showConsent(); U.toast('먼저 안내를 읽고 ‘알겠어요’를 체크해 주세요.', 'bad'); return; }
        if (!A.ready()) { await A.ping(); if (!A.ready()) { say('next', 'AI 선생님은 아직 연결되지 않았어요. 그래도 제가 푸는 동안 계속 봐 줄게요!'); if (MD.state.teacher) out.replaceChildren(MD.coach.settings()); return; } }
        busy = true; aiBtn.disabled = true; if (mic.stop) mic.stop(); if (reply) dialog.push({ role: 'student', text: reply }); else { attempt++; dialog = []; }
        const at = step, wb = ctx.wb(), img = ctx.getImage(), txt = h('p', { class: 'fbm' }, '풀이를 살펴보고 있어요…'); out.replaceChildren(h('div', { class: 'fb wait bc-fb' }, txt)); say('next', '지금까지 푼 것을 AI 선생님과 함께 볼게요.', 'AI 선생님');
        try {
          const size = img ? await new Promise((ok) => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ok(null); i.src = img; }) : null;
          const r = await A.coach({ image: img, imageSize: size, problem: problem(), explanation: ta.value.trim(), typed: ctx.getTyped() + (log.length ? '\n고친 것: ' + log.slice(-6).map((l) => `${l[0]}단계 ${l[1]}`).join(', ') : ''), stage: at, attempt, dialog, process: wb ? wb.process() : null }, (d) => { if (d.feedback) txt.textContent = d.feedback; });
          if (dead) return; dialog.push({ role: 'coach', text: (r.feedback + ' ' + (r.hint_question || '')).trim() });
          if (wb && step === at) wb.marks(r.marks || []);
          MD.coach.addLog({ t: Date.now(), grade: p.grade, text: p.text.slice(0, 120), attempt, verdict: at < 6 && r.verdict === 'correct' ? 'partly' : r.verdict, read: r.read_answer, thinking: r.thinking, mis: r.misconception, note: `[연산판 ${at}단계] ` + (r.teacher_note || ''), rubric: r.rubric, said: (ta.value.trim() + (reply ? ' / ' + reply : '')).slice(0, 300) });
          if (MD.quest) { MD.quest.addXP(3); MD.quest.event('coach', 1); }
          const card = MD.coach.feedbackCard(r, { title: at < 6 && r.verdict !== 'incorrect' && r.verdict !== 'unclear' ? '잘 가고 있어요' : null }); out.replaceChildren(card);
          if (r.hint_question && dialog.length < 6) { const i = h('input', { type: 'text', maxlength: 200, placeholder: '선생님 질문에 대답해 보세요', 'aria-label': '선생님 질문에 대답하기' }), go = () => i.value.trim() && ask(i.value.trim()); i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) go(); }); out.append(h('div', { class: 'replybox' }, i, h('button', { class: 'btn sm', onclick: go }, '대답하기'))); }
        } catch (e) { if (reply) dialog.pop(); out.replaceChildren(h('div', { class: 'msg bad' }, e.message)); }
        busy = false; aiBtn.disabled = false;
      }

      const act = () => wake(); ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, act));
      A.ping();
      return {
        el, say, miss, watch, digits, wrongAnswer, log, said: () => lastSaid, react: (t) => { ta.value = t; react(); }, idle: onIdle,
        /* draw() 때마다: 단계가 바뀌었으면 그 단계의 질문을 건네요 */
        sync(B) { if (B.step === step) return; const prev = step; step = B.step; chipsDraw(); if (prev) out.replaceChildren(); if (step === 6) report(B); else say(prev ? 'cheer' : 'next', (prev ? ['', '그림을 모두 찾았어요. ', '알맞은 계산을 골랐어요. ', '식을 잘 세웠어요. ', '계산할 준비가 됐어요. '][prev] || '' : '') + ASK[step - 1][0]); wake(); },
        destroy() { dead = true; clearTimeout(idleT); clearTimeout(talkT); if (mic.stop) mic.stop(); ['pointerdown', 'keydown'].forEach((t) => document.removeEventListener(t, act)); if ('speechSynthesis' in window) speechSynthesis.cancel(); },
      };
    },
  };
})();
