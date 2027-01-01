/* 블록코딩으로 풀기 — 엔트리·스크래치처럼 블록을 끼워 서술형 문제의 풀이 순서를 만들고, 다른 수로도 되는지 시험해요.
 * 블록 편집기: Blockly (Apache-2.0, vendor/blockly). 실행기는 아래에 직접 만든 것으로, 블록을 분수·소수까지 정확히 계산합니다. */
(function () {
  const U = MD.util, h = U.h, F = U.frac, P = MD.problems, S = MD.std, C = MD.comp;
  const KEY = 'mathdoctor3.code.v1';
  const st = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || { done: {} }; } catch (e) { return { done: {} }; } })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const Z = F.make(0), VARS = ['결과', '개수', '합계', '남은 수'];
  const show = (v) => (v == null ? '?' : v.d === 1 ? String(v.n) : F.toDec(v, 6) || F.toStr(v));

  /* ================= 문제 준비 ================= */
  /* 문제 엔진의 문제 중 ‘수’만으로 풀 수 있는 것을 블록코딩용으로 바꿔요. */
  function adapt(p) {
    if (!p.eq || !['num', 'frac', 'qr'].includes(p.final.type) || p.final.unit === '%') return null;
    const isOp = (t) => /^[+−×÷()]$/.test(t); if (p.eq.tokens.some((t) => !isOp(t) && !F.parse(t))) return null;
    const cards = p.cards.filter((c) => F.parse(c.value)).map((c) => ({ label: c.label, value: c.value, unit: c.unit, e: c.e }));
    const vals = cards.map((c) => c.value); if (!cards.length || cards.length > 5 || new Set(vals).size !== vals.length) return null;
    const idx = p.eq.tokens.map((t) => (isOp(t) ? t : vals.includes(t) ? 'c' + vals.indexOf(t) : 'n' + t)); if (idx.filter((t) => t[0] === 'c').length < 1) return null;
    const f = p.final; if (f.type !== 'qr' && !F.eq(F.parse(f.ans), p.eq.val)) return null;
    if (f.type === 'qr' && !(p.eq.tokens.length === 3 && p.eq.tokens[1] === '÷')) return null;
    return { p, grade: p.grade, text: p.text, figure: p.figure, cards, qr: f.type === 'qr', ans: f.type === 'qr' ? { q: F.make(f.q), r: F.make(f.r) } : { v: F.parse(f.ans) }, ansText: p.ansText, done: p.sentenceDone, kind: p.kind, sig: [p.tpl, p.kind, f.type, vals.length, idx.join(' ')].join('|'), sol: () => solFromTokens(idx, f.type === 'qr') };
  }
  function freeProblem(o, sig) {
    for (let i = 0; i < (sig ? 400 : 200); i++) { const a = adapt(P.make({ grade: o.grade, domain: o.domain === 'all' ? undefined : o.domain, tpl: sig ? sig.split('|')[0] : undefined, avoid: o.avoid })); if (a && (!sig || a.sig === sig)) return Object.assign(a, { regen: () => freeProblem(o, a.sig) }); }
    return null;
  }

  /* 정답 블록 만들기 (예시·점검용) */
  const nb = (v) => ({ type: 'md_num', fields: { N: String(v) } }), cb = (i) => ({ type: 'md_card', fields: { I: 'c' + i } }), vb = (n) => ({ type: 'md_get', fields: { V: n } }), sb = () => ({ type: 'md_stage' });
  const op = (a, o, b) => ({ type: 'md_op', fields: { OP: o }, inputs: { A: { block: a }, B: { block: b } } });
  const cmp = (a, o, b) => ({ type: 'md_cmp', fields: { OP: o }, inputs: { A: { block: a }, B: { block: b } } });
  const stm = (type, inputs, fields, stack) => { const b = { type, fields: fields || {}, inputs: {} }; for (const k in inputs || {}) b.inputs[k] = { block: inputs[k] }; for (const k in stack || {}) b.inputs[k] = { block: chain(stack[k]) }; return b; };
  function chain(list) { const a = list.slice(); for (let i = a.length - 2; i >= 0; i--) a[i].next = { block: a[i + 1] }; return a[0]; }
  const say = (v) => stm('md_ans', { V: v });
  function solFromTokens(tk, qr) {
    const node = (t) => (t[0] === 'c' ? cb(+t.slice(1)) : nb(t.slice(1)));
    if (qr) return [stm('md_ansqr', { Q: { type: 'md_quot', fields: { K: 'Q' }, inputs: { A: { block: node(tk[0]) }, B: { block: node(tk[2]) } } }, R: { type: 'md_quot', fields: { K: 'R' }, inputs: { A: { block: node(tk[0]) }, B: { block: node(tk[2]) } } } })];
    const pr = { '+': 1, '−': 1, '×': 2, '÷': 2 }, out = [], ops = [], ap = () => { const o = ops.pop(), b = out.pop(), a = out.pop(); out.push(op(a, o, b)); };
    tk.forEach((t) => { if (t === '(') ops.push(t); else if (t === ')') { while (ops[ops.length - 1] !== '(') ap(); ops.pop(); } else if (pr[t]) { while (ops.length && pr[ops[ops.length - 1]] >= pr[t]) ap(); ops.push(t); } else out.push(node(t)); });
    while (ops.length) ap(); return [say(out[0])];
  }

  /* ================= 미션 ================= */
  const nm = () => U.pick(P.NAMES), J = U.josa, ri = U.int;
  const M = (text, cards, ans, extra) => Object.assign({ text, cards: cards.map(([label, value, unit, e]) => ({ label, value: String(value), unit, e })), qr: false, ans: { v: F.make(ans) }, ansText: String(ans) }, extra);
  const MISSIONS = [
    { id: 'seq1', lv: '순서대로', g: '1~2학년', t: '무대에 차례로 놓기', d: '블록은 위에서 아래로 차례차례 실행돼요.', tip: '‘무대에 놓기’를 두 번 쓰고, 답은 ‘무대에 있는 수’로 말해 보세요.', gen() { const a = ri(6, 28), b = ri(4, 29), n = nm(); return M(`${J(n, '은/는')} 사과를 ${a}개 땄어요. 잠시 뒤에 ${b}개를 더 땄어요. 사과는 모두 몇 개일까요?`, [['처음 딴 사과', a, '개', '🍎'], ['더 딴 사과', b, '개', '🍎']], a + b, { ansText: a + b + '개' }); }, sol: () => [stm('md_put', { V: cb(0) }), stm('md_put', { V: cb(1) }), say(sb())] },
    { id: 'seq2', lv: '순서대로', g: '2학년', t: '타고 내리는 버스', d: '일어난 순서 그대로 블록을 쌓아요.', tip: '내리는 사람은 ‘무대에서 빼기’로 나타내요.', gen() { const a = ri(12, 30), b = ri(3, 11), c = ri(4, 15); return M(`버스에 ${a}명이 타고 있었어요. 이번 정류장에서 ${b}명이 내리고 ${c}명이 탔어요. 지금 버스에는 몇 명이 타고 있을까요?`, [['타고 있던 사람', a, '명', '🧒'], ['내린 사람', b, '명', '🧒'], ['탄 사람', c, '명', '🧒']], a - b + c, { ansText: a - b + c + '명' }); }, sol: () => [stm('md_put', { V: cb(0) }), stm('md_take', { V: cb(1) }), stm('md_put', { V: cb(2) }), say(sb())] },
    { id: 'rep1', lv: '반복하기', g: '2학년', t: '곱하기를 반복으로', d: '똑같은 일을 여러 번 할 때는 ‘반복하기’ 하나면 돼요. (× 없이!)', tip: '봉지 수만큼 반복하면서 한 봉지의 개수를 무대에 놓아요.', need: ['md_repeat'], ban: ['×', '÷'], gen() { const a = ri(3, 9), b = ri(2, 9); return M(`쿠키가 한 봉지에 ${a}개씩 들어 있어요. 봉지가 ${b}개 있으면 쿠키는 모두 몇 개일까요?`, [['한 봉지의 쿠키', a, '개', '🍪'], ['봉지', b, '개', '🛍️']], a * b, { ansText: a * b + '개' }); }, sol: () => [stm('md_repeat', { N: cb(1) }, null, { DO: [stm('md_put', { V: cb(0) })] }), say(sb())] },
    { id: 'rep2', lv: '반복하기', g: '3학년', t: '저금통 채우기', d: '변수는 값을 담아 두는 상자예요. 반복하면서 상자의 수를 키워요.', tip: '‘합계’를 처음 돈으로 정하고, 날마다 더해요.', need: ['md_repeat', 'md_change'], ban: ['×', '÷'], gen() { const a = ri(3, 20) * 100, b = ri(2, 9) * 100, c = ri(4, 14), n = nm(); return M(`${n}의 저금통에 ${a}원이 있어요. 하루에 ${b}원씩 ${c}일 동안 저금하면 모두 얼마가 될까요?`, [['처음 있던 돈', a, '원', '💰'], ['하루 저금', b, '원', '🪙'], ['저금한 날', c, '일', '📅']], a + b * c, { ansText: a + b * c + '원' }); }, sol: () => [stm('md_set', { V: cb(0) }, { V: '합계' }), stm('md_repeat', { N: cb(2) }, null, { DO: [stm('md_change', { V: cb(1) }, { V: '합계' })] }), say(vb('합계'))] },
    { id: 'if1', lv: '만약에', g: '2~3학년', t: '누가 더 많을까?', d: '어느 쪽이 큰지 모를 때는 컴퓨터가 판단하게 해요.', tip: '만약 첫째 수가 더 크면 (첫째−둘째), 아니면 (둘째−첫째)예요.', need: ['md_if|md_ifelse'], gen(k) { let a = ri(20, 89), b = ri(20, 89); while (a === b) b = ri(20, 89); if ((k % 2 === 0) !== (a > b)) [a, b] = [b, a]; return M(`줄넘기를 ${J('하늘', '은/는')} ${a}번, ${J('지우', '은/는')} ${b}번 했어요. 두 사람이 한 횟수의 차는 몇 번일까요?`, [['하늘의 줄넘기', a, '번', '🪢'], ['지우의 줄넘기', b, '번', '🪢']], Math.abs(a - b), { ansText: Math.abs(a - b) + '번' }); }, sol: () => [stm('md_ifelse', { C: cmp(cb(0), '>', cb(1)) }, null, { DO: [say(op(cb(0), '−', cb(1)))], EL: [say(op(cb(1), '−', cb(0)))] })] },
    { id: 'if2', lv: '만약에', g: '3~4학년', t: '무료 배송 계산기', d: '조건에 따라 배송비가 달라져요.', tip: '물건값이 30000원보다 크거나 같은지 비교해요. 30000과 3000은 숫자 블록으로 써도 돼요.', need: ['md_if|md_ifelse'], gen(k) { const a = (k % 3 === 0 ? 300 : k % 2 ? ri(301, 560) : ri(90, 299)) * 100; return M(`문구점에서는 물건값이 30000원 이상이면 배송비가 무료이고, 그렇지 않으면 배송비 3000원을 더 내요. 물건값이 ${a}원일 때 내야 할 돈은 모두 얼마일까요?`, [['물건값', a, '원', '🛒']], a >= 30000 ? a : a + 3000, { ansText: (a >= 30000 ? a : a + 3000) + '원' }); }, sol: () => [stm('md_ifelse', { C: cmp(cb(0), '≥', nb(30000)) }, null, { DO: [say(cb(0))], EL: [say(op(cb(0), '+', nb(3000)))] })] },
    { id: 'whl', lv: '~하는 동안', g: '3~4학년', t: '나누기를 빼기로', d: '나눗셈은 똑같이 덜어 내기를 되풀이하는 거예요. (÷ 없이!)', tip: '무대에 있는 수가 한 상자보다 크거나 같은 동안 빼고, 뺄 때마다 ‘개수’를 1 늘려요.', need: ['md_while'], ban: ['÷', '×'], gen(k) { const b = ri(3, 9), q = ri(3, 11), r = k % 3 === 1 ? 0 : ri(1, b - 1), a = b * q + r; return M(`귤 ${a}개를 한 상자에 ${b}개씩 담으려고 해요. 몇 상자가 되고 몇 개가 남을까요?`, [['전체 귤', a, '개', '🍊'], ['한 상자', b, '개', '📦']], 0, { qr: true, ans: { q: F.make(q), r: F.make(r) }, ansText: `몫 ${q}상자, 나머지 ${r}개` }); }, sol: () => [stm('md_put', { V: cb(0) }), stm('md_while', { C: cmp(sb(), '≥', cb(1)) }, null, { DO: [stm('md_take', { V: cb(1) }), stm('md_change', { V: nb(1) }, { V: '개수' })] }), stm('md_ansqr', { Q: vb('개수'), R: sb() })] },
    { id: 'gauss', lv: '도전', g: '4~6학년', t: '1부터 차례로 더하기', d: '가우스가 어릴 때 풀었다는 문제! 컴퓨터는 반복이 특기예요.', tip: '‘개수’를 1씩 늘리면서 그 수를 ‘합계’에 더해요.', need: ['md_repeat|md_while'], gen() { const n = ri(8, 40); return M(`1부터 ${n}까지의 자연수를 모두 더하면 얼마일까요?`, [['마지막 수', n, '', '🔢']], (n * (n + 1)) / 2, {}); }, sol: () => [stm('md_repeat', { N: cb(0) }, null, { DO: [stm('md_change', { V: nb(1) }, { V: '개수' }), stm('md_change', { V: vb('개수') }, { V: '합계' })] }), say(vb('합계'))] },
  ];
  function missionProblem(m, k) { const x = m.gen(k || 0); return Object.assign(x, { mission: m, grade: MD.state.grade || 3, done: `답은 ${x.ansText}입니다.`, sol: m.sol, regen: (i) => missionProblem(m, i) }); }

  /* ================= 블록 정의 ================= */
  let defined = false, cur = null;
  const COL = { start: '#1f9d6d', stage: '#2f7de1', num: '#e08600', calc: '#7a5af0', flow: '#e5533f', vars: '#c2417c' };
  function define() {
    if (defined) return; defined = true; const B = Blockly;
    const val = (b, n, t) => { const i = b.appendValueInput(n); if (t) i.appendField(t); return i; };
    const D = {
      md_start(b) { b.appendDummyInput().appendField('▶ 시작하기를 눌렀을 때'); b.setNextStatement(true); b.setColour(COL.start); b.setDeletable(false); if (b.hat !== undefined) b.hat = 'cap'; },
      md_num(b) { b.appendDummyInput().appendField(new B.FieldTextInput('1', (v) => { v = String(v).trim(); return F.parse(v) && v.length <= 12 ? v : null; }), 'N'); b.setOutput(true, 'Number'); b.setColour(COL.num); b.setTooltip('수를 직접 써요. 분수는 3/4처럼 써요.'); },
      md_card(b) { b.appendDummyInput().appendField(new B.FieldDropdown(() => (cur ? cur.cards : [{ label: '수', value: '1' }]).map((c, i) => [`${c.label} ${c.value}${c.unit || ''}`, 'c' + i])), 'I'); b.setOutput(true, 'Number'); b.setColour(COL.num); b.setTooltip('문제에 나온 수예요. 다른 수로 시험할 때 저절로 바뀌어요.'); },
      md_op(b) { val(b, 'A').setCheck('Number'); val(b, 'B').setCheck('Number').appendField(new B.FieldDropdown([['+', '+'], ['−', '−'], ['×', '×'], ['÷', '÷']]), 'OP'); b.setInputsInline(true); b.setOutput(true, 'Number'); b.setColour(COL.calc); },
      md_quot(b) { val(b, 'A').setCheck('Number'); val(b, 'B', '÷').setCheck('Number'); b.appendDummyInput().appendField('의').appendField(new B.FieldDropdown([['몫', 'Q'], ['나머지', 'R']]), 'K'); b.setInputsInline(true); b.setOutput(true, 'Number'); b.setColour(COL.calc); },
      md_cmp(b) { val(b, 'A').setCheck('Number'); val(b, 'B').setCheck('Number').appendField(new B.FieldDropdown([['=', '='], ['>', '>'], ['<', '<'], ['≥', '≥'], ['≤', '≤']]), 'OP'); b.setInputsInline(true); b.setOutput(true, 'Boolean'); b.setColour(COL.calc); b.setTooltip('두 수를 비교해요.'); },
      md_put(b) { val(b, 'V', '무대에').setCheck('Number'); b.appendDummyInput().appendField('만큼 놓기'); line(b, COL.stage); },
      md_take(b) { val(b, 'V', '무대에서').setCheck('Number'); b.appendDummyInput().appendField('만큼 빼기'); line(b, COL.stage); },
      md_stage(b) { b.appendDummyInput().appendField('무대에 있는 수'); b.setOutput(true, 'Number'); b.setColour(COL.stage); },
      md_say(b) { val(b, 'V').setCheck('Number'); b.appendDummyInput().appendField('말하기'); line(b, COL.stage); },
      md_ans(b) { val(b, 'V', '답은').setCheck('Number'); b.appendDummyInput().appendField('이라고 말하기'); line(b, COL.start); },
      md_ansqr(b) { val(b, 'Q', '답은 몫').setCheck('Number'); val(b, 'R', '나머지').setCheck('Number'); b.appendDummyInput().appendField('이라고 말하기'); line(b, COL.start); },
      md_repeat(b) { val(b, 'N').setCheck('Number'); b.appendDummyInput().appendField('번 반복하기'); b.appendStatementInput('DO'); line(b, COL.flow); },
      md_while(b) { val(b, 'C').setCheck('Boolean'); b.appendDummyInput().appendField('인 동안 반복하기'); b.appendStatementInput('DO'); line(b, COL.flow); },
      md_if(b) { val(b, 'C', '만약').setCheck('Boolean'); b.appendDummyInput().appendField('이라면'); b.appendStatementInput('DO'); line(b, COL.flow); },
      md_ifelse(b) { val(b, 'C', '만약').setCheck('Boolean'); b.appendDummyInput().appendField('이라면'); b.appendStatementInput('DO'); b.appendDummyInput().appendField('아니면'); b.appendStatementInput('EL'); line(b, COL.flow); },
      md_set(b) { b.appendDummyInput().appendField(new B.FieldDropdown(VARS.map((v) => [v, v])), 'V').appendField('을(를)'); val(b, 'V').setCheck('Number'); b.appendDummyInput().appendField('(으)로 정하기'); line(b, COL.vars); },
      md_change(b) { b.appendDummyInput().appendField(new B.FieldDropdown(VARS.map((v) => [v, v])), 'V').appendField('에'); val(b, 'V').setCheck('Number'); b.appendDummyInput().appendField('만큼 더하기'); line(b, COL.vars); },
      md_get(b) { b.appendDummyInput().appendField(new B.FieldDropdown(VARS.map((v) => [v, v])), 'V').appendField('값'); b.setOutput(true, 'Number'); b.setColour(COL.vars); },
    };
    function line(b, c) { b.setInputsInline(true); b.setPreviousStatement(true); b.setNextStatement(true); b.setColour(c); }
    Object.keys(D).forEach((k) => (B.Blocks[k] = { init() { D[k](this); } }));
  }
  const sh = (v) => ({ shadow: nb(v) });
  function toolbox(m) {
    const ban = (m && m.ban) || [], b = (type, inputs, fields) => ({ kind: 'block', type, inputs, fields }), ops = ['+', '−', '×', '÷'].filter((o) => !ban.includes(o));
    return { kind: 'categoryToolbox', contents: [
      { kind: 'category', name: '무대·말하기', colour: COL.stage, contents: [b('md_put', { V: sh(1) }), b('md_take', { V: sh(1) }), b('md_stage'), b('md_say', { V: sh(1) }), b('md_ans', { V: sh(0) }), b('md_ansqr', { Q: sh(0), R: sh(0) })] },
      { kind: 'category', name: '문제의 수', colour: COL.num, contents: cur.cards.map((c, i) => b('md_card', undefined, { I: 'c' + i })).concat([b('md_num')]) },
      { kind: 'category', name: '계산', colour: COL.calc, contents: ops.map((o) => b('md_op', { A: sh(1), B: sh(1) }, { OP: o })).concat(ban.includes('÷') ? [] : [b('md_quot', { A: sh(1), B: sh(1) })], [b('md_cmp', { A: sh(1), B: sh(1) }, { OP: '>' })]) },
      { kind: 'category', name: '흐름', colour: COL.flow, contents: [b('md_repeat', { N: sh(3) }), b('md_while'), b('md_if'), b('md_ifelse')] },
      { kind: 'category', name: '변수', colour: COL.vars, contents: [b('md_set', { V: sh(0) }), b('md_change', { V: sh(1) }), b('md_get')] },
    ] };
  }

  /* ================= 실행기 ================= */
  const err = (msg, b) => Object.assign(new Error(msg), { kid: true, block: b });
  const EMPTY = '빈칸이 있어요. 수 블록을 끼워 보세요.';
  /* prob 의 수로 블록을 실행. on: {step(block,note,ctx)→Promise} 가 없으면 화면 없이 바로 계산해요. */
  async function run(start, prob, on) {
    const x = { stage: Z, vars: {}, ans: null, steps: 0, note: '' };
    const T = (b, n) => b.getInputTargetBlock(n);
    function num(b, host) {
      if (!b) throw err(EMPTY, host);
      const f = (n) => b.getFieldValue(n);
      switch (b.type) {
        case 'md_num': return F.parse(f('N'));
        case 'md_card': { const c = prob.cards[+f('I').slice(1)]; if (!c) throw err('문제의 수를 다시 골라 주세요.', b); return F.parse(c.value); }
        case 'md_stage': return x.stage;
        case 'md_get': return x.vars[f('V')] || Z;
        case 'md_op': { const a = num(T(b, 'A'), b), c = num(T(b, 'B'), b), o = f('OP'); if (o === '÷' && !c.n) throw err('0으로는 나눌 수 없어요.', b); const r = o === '+' ? F.add(a, c) : o === '−' ? F.sub(a, c) : o === '×' ? F.mul(a, c) : F.div(a, c); if (r.n < 0) throw err(`${show(a)}에서 ${U.josa(show(c), '을/를')} 뺄 수 없어요. 순서를 바꿔 볼까요?`, b); if (!Number.isSafeInteger(r.n) || !Number.isSafeInteger(r.d)) throw err('수가 너무 커졌어요.', b); x.note = `${show(a)} ${o} ${show(c)} = ${show(r)}`; return r; }
        case 'md_quot': { const a = num(T(b, 'A'), b), c = num(T(b, 'B'), b); if (!c.n) throw err('0으로는 나눌 수 없어요.', b); const q = Math.floor(F.val(F.div(a, c)) + 1e-12), r = F.sub(a, F.mul(F.make(q), c)); x.note = `${show(a)} ÷ ${show(c)} → 몫 ${q}, 나머지 ${show(r)}`; return f('K') === 'Q' ? F.make(q) : r; }
      }
      throw err('여기에는 수가 들어가야 해요.', b);
    }
    function cond(b, host) {
      if (!b) throw err('조건이 비어 있어요. 보라색 비교 블록을 끼워 보세요.', host);
      const a = num(T(b, 'A'), b), c = num(T(b, 'B'), b), d = F.sub(a, c).n, o = b.getFieldValue('OP'), r = o === '=' ? d === 0 : o === '>' ? d > 0 : o === '<' ? d < 0 : o === '≥' ? d >= 0 : d <= 0;
      x.note = `${show(a)} ${o} ${show(c)} → ${r ? '맞아요' : '아니에요'}`; return r;
    }
    const tick = async (b) => { if (++x.steps > 3000) throw err('끝나지 않는 반복이에요. 반복이 멈추는 조건을 살펴보세요.', b); if (on) await on.step(b, x.note, x); };
    async function seq(b) {
      for (; b && !x.ans; b = b.getNextBlock()) {
        x.note = ''; const f = (n) => b.getFieldValue(n);
        switch (b.type) {
          case 'md_put': { const v = num(T(b, 'V'), b); x.stage = F.add(x.stage, v); x.note = `무대에 ${show(v)} 놓기`; await tick(b); break; }
          case 'md_take': { const v = num(T(b, 'V'), b), r = F.sub(x.stage, v); if (r.n < 0) throw err(`무대에 ${show(x.stage)}만 있어서 ${U.josa(show(v), '을/를')} 뺄 수 없어요.`, b); x.stage = r; x.note = `무대에서 ${show(v)} 빼기`; await tick(b); break; }
          case 'md_say': { const v = num(T(b, 'V'), b); x.note = x.note || show(v); await tick(b); break; }
          case 'md_set': { x.vars[f('V')] = num(T(b, 'V'), b); await tick(b); break; }
          case 'md_change': { x.vars[f('V')] = F.add(x.vars[f('V')] || Z, num(T(b, 'V'), b)); await tick(b); break; }
          case 'md_ans': { const v = num(T(b, 'V'), b); await tick(b); x.ans = { v }; break; }
          case 'md_ansqr': { const q = num(T(b, 'Q'), b), r = num(T(b, 'R'), b); await tick(b); x.ans = { q, r }; break; }
          case 'md_repeat': { const n = num(T(b, 'N'), b); if (n.d !== 1) throw err('반복 횟수는 자연수여야 해요.', b); for (let i = 0; i < n.n && !x.ans; i++) { x.note = `${n.n}번 중 ${i + 1}번째`; await tick(b); await seq(T(b, 'DO')); } break; }
          case 'md_while': { for (;;) { const c = cond(T(b, 'C'), b); await tick(b); if (!c || x.ans) break; await seq(T(b, 'DO')); } break; }
          case 'md_if': { const c = cond(T(b, 'C'), b); await tick(b); if (c) await seq(T(b, 'DO')); break; }
          case 'md_ifelse': { const c = cond(T(b, 'C'), b); await tick(b); await seq(T(b, c ? 'DO' : 'EL')); break; }
        }
      }
    }
    await seq(start.getNextBlock()); return x;
  }
  function judge(prob, a) {
    if (!a) return { ok: false, msg: '아직 답을 말하지 않았어요. 초록색 ‘답은 □ 이라고 말하기’ 블록을 마지막에 붙여 보세요.' };
    if (prob.qr) { if (a.v) return { ok: false, msg: '몫과 나머지를 모두 말해야 해요. ‘답은 몫 □ 나머지 □’ 블록을 써 보세요.' }; const q = F.eq(a.q, prob.ans.q), r = F.eq(a.r, prob.ans.r); return { ok: q && r, msg: q ? '몫은 맞아요! 나머지를 다시 살펴봐요.' : '몫을 다시 살펴봐요. 똑같이 몇 번 덜어 낼 수 있나요?' }; }
    if (!a.v) return { ok: false, msg: '이 문제의 답은 수 하나예요. ‘답은 □ 이라고 말하기’ 블록을 써 보세요.' };
    return { ok: F.eq(a.v, prob.ans.v), msg: `컴퓨터가 말한 답은 ${show(a.v)}. 문제의 이야기와 맞는지 다시 읽어 볼까요?` };
  }
  /* 시작 블록에 이어진 블록들 */
  function connected(start) { const out = []; (function w(b) { for (; b; b = b.getNextBlock()) { out.push(b); b.inputList.forEach((i) => { const t = i.connection && i.connection.targetBlock(); if (t) w(t); }); } })(start.getNextBlock()); return out; }
  /* 블록 → 글 (AI 코치에게 보여 줄 때) */
  function toText(start, prob) {
    const T = (b, n) => b.getInputTargetBlock(n), f = (b, n) => b.getFieldValue(n);
    const e = (b) => { if (!b) return '(빈칸)'; switch (b.type) { case 'md_num': return f(b, 'N'); case 'md_card': { const c = prob.cards[+f(b, 'I').slice(1)] || {}; return `[${c.label} ${c.value}]`; } case 'md_stage': return '무대에 있는 수'; case 'md_get': return f(b, 'V'); case 'md_quot': return `(${e(T(b, 'A'))} ÷ ${e(T(b, 'B'))}의 ${f(b, 'K') === 'Q' ? '몫' : '나머지'})`; default: return `(${e(T(b, 'A'))} ${f(b, 'OP')} ${e(T(b, 'B'))})`; } };
    const L = []; (function w(b, d) { for (; b; b = b.getNextBlock()) { const p = '  '.repeat(d), v = () => e(T(b, 'V')); L.push(p + ({ md_put: () => `무대에 ${v()} 놓기`, md_take: () => `무대에서 ${v()} 빼기`, md_say: () => `${v()} 말하기`, md_set: () => `${f(b, 'V')} = ${v()}`, md_change: () => `${f(b, 'V')}에 ${v()} 더하기`, md_ans: () => `답은 ${v()}`, md_ansqr: () => `답은 몫 ${e(T(b, 'Q'))} 나머지 ${e(T(b, 'R'))}`, md_repeat: () => `${e(T(b, 'N'))}번 반복`, md_while: () => `${e(T(b, 'C'))}인 동안 반복`, md_if: () => `만약 ${e(T(b, 'C'))}이면`, md_ifelse: () => `만약 ${e(T(b, 'C'))}이면` })[b.type]()); if (T(b, 'DO')) w(T(b, 'DO'), d + 1); if (b.type === 'md_ifelse') { L.push(p + '아니면'); w(T(b, 'EL'), d + 1); } } })(start.getNextBlock(), 0); return L.join('\n');
  }

  /* ================= Blockly 불러오기 ================= */
  let loading = null;
  const script = (src) => new Promise((ok, no) => { const s = h('script', { src }); s.onload = ok; s.onerror = () => no(new Error('블록 편집기를 불러오지 못했어요.')); document.head.append(s); });
  const loadBlockly = () => loading || (loading = (window.Blockly ? Promise.resolve() : script('vendor/blockly/blockly.min.js').then(() => script('vendor/blockly/ko.js'))).then(define).catch((e) => { loading = null; throw e; }));

  /* ================= 화면 ================= */
  MD.pages.code = {
    title: '블록코딩',
    render(root, params) {
      let tab = params.tab || 'mission', grade = MD.state.grade || 2, domain = 'all', ws = null, startB = null, token = 0, running = false, speed = 1, alive = true, ro = null, hints = 0;
      const wrap = h('div', { class: 'cd' }); root.append(wrap);
      const stop = () => { token++; running = false; };
      const kill = () => { stop(); if (ro) { ro.disconnect(); ro = null; } if (ws) { ws.dispose(); ws = null; } };
      const head = () => MD.ui.head('code', '블록코딩으로 풀기', '블록을 끼워 풀이 순서를 만들어요. 답을 맞히면 다른 수로도 되는지 컴퓨터가 시험해 줘요.');
      const tabs = () => h('div', { class: 'tabsmall' }, [['mission', '코딩 미션'], ['free', '서술형 문제로 코딩하기']].map(([k, t]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; list(); } }, t)));

      function list() {
        kill(); cur = null;
        if (tab === 'free') { cur = freeProblem({ grade, domain }); return editor(); }
        const lv = [...new Set(MISSIONS.map((m) => m.lv))], n = MISSIONS.filter((m) => st.done[m.id]).length;
        wrap.replaceChildren(head(), tabs(), h('p', { class: 'muted' }, `해결한 미션 ${n} / ${MISSIONS.length}. 순서 → 반복 → 조건 차례로 해 보면 좋아요.`),
          h('div', { class: 'cd-missions' }, lv.map((l, i) => h('section', { class: 'card' }, h('h3', null, `${i + 1}. ${l}`), MISSIONS.filter((m) => m.lv === l).map((m) => h('button', { class: 'cd-m' + (st.done[m.id] ? ' ok' : ''), onclick: () => { cur = missionProblem(m, 0); editor(); } }, h('span', { class: 'ck' }, st.done[m.id] ? '✓' : ''), h('span', null, h('b', null, m.t), h('small', null, m.d)), h('span', { class: 'pill' }, m.g)))))));
      }

      let stageEl, bubble, varsEl, resEl, playB;
      async function editor() {
        kill(); hints = 0; const my = token, prob = cur, m = prob && prob.mission;
        if (!prob) { wrap.replaceChildren(head(), tabs(), h('div', { class: 'card' }, '이 학년·영역에는 블록으로 풀 수 있는 문제가 아직 없어요. 다른 영역을 골라 보세요.'), pick()); return; }
        stageEl = h('div', { class: 'cd-objs' }); bubble = h('div', { class: 'cd-bubble' }); varsEl = h('div', { class: 'cd-vars' }); resEl = h('div', { class: 'cd-res', 'aria-live': 'polite' });
        const area = h('div', { class: 'cd-ws' }, h('div', { class: 'muted', style: { padding: '20px' } }, '블록을 꺼내는 중…'));
        playB = h('button', { class: 'btn g big', onclick: play }, '▶ 시작하기');
        const sp = h('div', { class: 'modeswitch' }, [['천천히', 1], ['보통', 2], ['빠르게', 6]].map(([t, v]) => h('button', { class: v === speed ? 'on' : '', onclick: (e) => { speed = v; [...sp.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } }, t)));
        wrap.replaceChildren(head(), tabs(), m ? '' : pick(), h('div', { class: 'cd-grid' },
          h('div', { class: 'cd-l' }, h('div', { class: 'card' }, m ? h('div', { class: 'row' }, h('button', { class: 'btn w sm', onclick: list }, '← 미션 목록'), h('b', null, m.t)) : null, h('p', { class: 'ptext' }, C.hlText(prob.text, [])), prob.figure ? h('div', { class: 'pfig', html: MD.fig.render(prob.figure) }) : null, m ? h('p', { class: 'muted', style: { margin: 0 } }, m.d) : null),
            h('div', { class: 'cd-stage' }, stageEl, varsEl, h('div', { class: 'cd-doc' }, h('img', { src: 'assets/3d/doctor_wave.webp', alt: '' }), bubble)), resEl),
          h('div', { class: 'cd-r' }, h('div', { class: 'row cd-bar' }, playB, sp, h('span', { class: 'grow' }), h('button', { class: 'btn w sm', onclick: hint }, '힌트'), h('button', { class: 'btn w sm', onclick: () => { stop(); fresh(); } }, '비우기'), h('button', { class: 'btn w sm', onclick: ai }, 'AI 선생님께 보여주기')), area)));
        talk('블록을 시작 블록 아래에 끼워 보세요.'); paint(null);
        try { await loadBlockly(); } catch (e) { area.replaceChildren(h('div', { class: 'msg bad' }, e.message)); return; }
        if (!alive || my !== token) return;
        area.replaceChildren(); const small = innerWidth < 700;
        ws = Blockly.inject(area, { toolbox: toolbox(m), renderer: 'zelos', media: 'vendor/blockly/media/', trashcan: true, sounds: !(MD.quest && MD.quest.state().mute), zoom: { controls: true, wheel: false, startScale: small ? 0.62 : 0.78, maxScale: 1.4, minScale: 0.4 }, move: { scrollbars: true, drag: true, wheel: true }, grid: { spacing: 26, length: 2, colour: '#d5e0ee', snap: false },
          theme: Blockly.Theme.defineTheme('mathdoctor', { name: 'mathdoctor', base: Blockly.Themes.Zelos, fontStyle: { family: "'Noto Sans KR','Malgun Gothic',sans-serif", weight: '700', size: 12 }, componentStyles: { workspaceBackgroundColour: '#f8fbff', toolboxBackgroundColour: '#ffffff', flyoutBackgroundColour: '#eaf2fc', flyoutOpacity: 0.97 } }) });
        ro = new ResizeObserver(() => ws && Blockly.svgResize(ws)); ro.observe(area); fresh();
        MD.dbgCode = { exec: run, set: (p) => { cur = p; }, ws: () => ws, prob: () => cur, load: loadSol, play, run: () => run(startB, cur), judge, connected: () => connected(startB), text: () => toText(startB, cur), MISSIONS, missionProblem, freeProblem, start: () => startB };
      }
      const pick = () => h('div', { class: 'card tl-card row' }, h('b', null, '학년'), MD.ui.gradeChips(grade, (g) => { grade = g; MD.state.grade = g; MD.saveState(); list(); }), MD.ui.domainChips(domain, (d) => { domain = d; list(); }, true), h('span', { class: 'grow' }), h('button', { class: 'btn w', onclick: () => { cur = freeProblem({ grade, domain, avoid: cur && cur.p && cur.p.tpl }); editor(); } }, '새 문제'));
      function loadCode(next) { Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [Object.assign({ type: 'md_start', x: 40, y: 40 }, next ? { next: { block: next } } : {})] } }, ws); startB = ws.getBlocksByType('md_start')[0]; }
      const fresh = () => { if (!ws) return; loadCode(null); resEl.replaceChildren(); paint(null); };
      const loadSol = () => loadCode(chain(cur.sol()));

      /* ---- 무대 ---- */
      const talk = (t) => { bubble.textContent = t; };
      function paint(x) {
        const v = x ? x.stage : Z, n = v.d === 1 ? v.n : null, img = (k, cls) => h('img', { src: `assets/3d/${k}.webp`, alt: '', class: cls });
        let kids;
        if (!v.n) kids = [h('span', { class: 'cd-empty' }, x && x.steps ? '무대에 아무것도 없어요' : '무대')];
        else if (n != null && n <= 999) kids = [h('div', { class: 'cd-pv' }, Array.from({ length: Math.floor(n / 100) }, () => img('hundred', 'p100')), Array.from({ length: Math.floor(n / 10) % 10 }, () => img('ten', 'p10')), h('span', { class: 'cd-ones' }, Array.from({ length: n % 10 }, () => img('unit', 'p1'))))];
        else kids = [];
        if (v.n) kids.push(h('b', { class: 'cd-n' }, show(v)));
        stageEl.replaceChildren(...kids);
        const vs = x ? Object.entries(x.vars) : []; varsEl.replaceChildren(...vs.map(([k, a]) => h('span', { class: 'cd-var' }, k, h('b', null, show(a)))));
      }
      const wait = (ms) => new Promise((r) => setTimeout(r, MD.fast ? 0 : ms));

      async function play() {
        if (running) { stop(); playB.textContent = '▶ 시작하기'; ws.highlightBlock(null); talk('멈췄어요.'); return; }
        if (!ws) return; running = true; const my = ++token, prob = cur; playB.textContent = '■ 멈추기'; resEl.replaceChildren();
        const over = () => my !== token || !alive;
        const fin = () => { running = false; playB.textContent = '▶ 시작하기'; if (ws) ws.highlightBlock(null); };
        try {
          if (!startB.getNextBlock()) throw err('시작 블록 아래에 블록을 끼워 보세요.', startB);
          let k = 0;
          const x = await run(startB, prob, { async step(b, note, c) { if (over()) throw { halt: true }; ws.highlightBlock(b.id); paint(c); if (note) talk(note); k++; await wait((k > 40 ? 120 : 700) / speed); if (over()) throw { halt: true }; } });
          paint(x); const r = judge(prob, x.ans); fin();
          if (x.ans) talk(x.ans.v ? `답은 ${show(x.ans.v)}!` : `답은 몫 ${show(x.ans.q)}, 나머지 ${show(x.ans.r)}!`);
          if (!r.ok) { res('bad', r.msg); if (MD.quest) MD.quest.sound('bad'); return; }
          await verify(prob, my);
        } catch (e) { if (e && e.halt) return; if (!e.kid) { fin(); throw e; } fin(); if (e.block && ws) ws.highlightBlock(e.block.id); talk('어? 여기서 막혔어요.'); res('bad', e.message); }
      }
      const res = (k, ...kids) => resEl.replaceChildren(h('div', { class: 'msg ' + k }, kids));

      /* ---- 맞힌 다음: 블록 조건 확인 → 다른 수로 시험 ---- */
      const NAMES = { md_repeat: '반복하기', md_while: '~인 동안 반복하기', md_if: '만약 ~이라면', md_ifelse: '만약 ~이라면/아니면', md_change: '변수에 더하기' };
      async function verify(prob, my) {
        const bs = connected(startB), types = bs.map((b) => b.type), m = prob.mission;
        if (!types.includes('md_card')) return res('mid', h('b', null, '답은 맞았어요! '), '그런데 숫자를 직접 써 넣었네요. 주황색 ‘문제의 수’ 블록을 써야 다른 수로도 풀 수 있는 프로그램이 돼요.');
        const lack = ((m && m.need) || []).find((n) => !n.split('|').some((t) => types.includes(t)));
        if (lack) return res('mid', h('b', null, '답은 맞았어요! '), `이번 미션은 ‘${NAMES[lack.split('|').pop()]}’ 블록을 써서 풀어 보세요.`);
        const bad = m && m.ban && bs.find((b) => (b.type === 'md_op' && m.ban.includes(b.getFieldValue('OP'))) || (b.type === 'md_quot' && m.ban.includes('÷')));
        if (bad) return res('mid', h('b', null, '답은 맞았어요! '), `이번 미션에서는 ${m.ban.join(', ')} 계산을 쓰지 않아요.`);
        const rows = []; for (let i = 1; i <= 4; i++) { const q = prob.regen(i); if (!q) continue; let a = null, msg = ''; try { a = (await run(startB, q)).ans; } catch (e) { if (!e.kid) throw e; msg = e.message; } rows.push({ q, a, ok: a ? judge(q, a).ok : false, msg }); }
        if (my !== token) return;
        const good = rows.every((r) => r.ok), tbl = h('table', { class: 'map cd-t' }, h('thead', null, h('tr', null, ['시험한 수', '내 프로그램의 답', ''].map((t) => h('th', null, t)))), h('tbody', null, rows.map((r) => h('tr', { class: r.ok ? 'ok' : 'no' }, h('td', null, r.q.cards.map((c) => c.value + (c.unit || '')).join(', ')), h('td', null, r.a ? (r.a.v ? show(r.a.v) : `몫 ${show(r.a.q)}, 나머지 ${show(r.a.r)}`) : r.msg || '답을 말하지 않음'), h('td', null, r.ok ? '✓' : `✗ (정답 ${r.q.ansText})`)))));
        if (!good) return res('mid', h('b', null, '이 문제의 답은 맞았어요! '), '그런데 다른 수로 시험하니 틀린 경우가 있어요. 어떤 수에서 틀렸는지 살펴보세요.', tbl);
        const first = m && !st.done[m.id]; if (m) { st.done[m.id] = Date.now(); } st.solved = (st.solved || 0) + 1; save();
        const xp = m ? (first ? 30 : 8) : 15, coin = m ? (first ? 12 : 2) : 6; if (MD.quest) { MD.quest.addXP(xp); MD.quest.addCoins(coin); MD.quest.event('code', 1); MD.quest.sound('win'); MD.quest.burst(24); }
        if (prob.p) U.store.record(prob.p.std, prob.p.grade, true);
        const nx = m && MISSIONS[MISSIONS.indexOf(m) + 1];
        res('ok', h('b', null, '성공! 어떤 수가 나와도 풀 수 있는 프로그램이에요. '), prob.done, tbl, h('p', { class: 'muted', style: { margin: '6px 0' } }, `경험치 +${xp}, 코인 +${coin}`), h('div', { class: 'row' }, nx ? h('button', { class: 'btn', onclick: () => { cur = missionProblem(nx, 0); editor(); } }, '다음 미션: ' + nx.t) : null, m ? h('button', { class: 'btn w', onclick: list }, '미션 목록') : h('button', { class: 'btn', onclick: () => { cur = freeProblem({ grade, domain, avoid: prob.p.tpl }); editor(); } }, '다음 문제')));
      }
      function hint() {
        const m = cur.mission; hints++;
        if (m) return res('', h('b', null, '힌트 '), m.tip, exBtn());
        const K = S.KINDS[cur.kind];
        res('', h('b', null, '힌트 '), hints === 1 ? `분류카드: ${K.label} — ${K.desc}` : `‘문제의 수’ 블록 ${cur.cards.length}개를 보라색 계산 블록에 끼우고, 초록색 ‘답은’ 블록에 넣어 보세요.`, exBtn());
      }
      const exBtn = () => (MD.state.teacher ? h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { class: 'btn w sm', onclick: loadSol }, '예시 블록 보기 (교사)')) : null);
      function ai() {
        if (!startB || !startB.getNextBlock()) { U.toast('먼저 블록을 끼워 보세요.', 'bad'); return; }
        const t = toText(startB, cur), p = cur.p || { grade: cur.grade, text: cur.text, eq: null, ansText: cur.ansText, kind: null, cards: cur.cards };
        MD.coach.modal({ p, getImage: () => null, getTyped: () => ('블록코딩 풀이:\n' + t).slice(0, 400), markable: false, preview: h('pre', { class: 'cd-pre' }, t) });
      }
      list();
      return () => { alive = false; kill(); };
    },
  };
})();
