/* 수학 마블 — 부루마블 스타일 보드게임. 땅을 사고, 통행료를 깎고, 건물을 올리려면 서술형 문제를 풀어요! */
(function () {
  const U = MD.util, h = U.h, P = MD.problems, S = MD.std, C = MD.comp;
  const SIDE = 8, N = 28;
  const PCOL = ['#e63946', '#1c7ed6', '#2f9e44', '#f08c00'];
  const PEMO = ['🐶', '🐱', '🐰', '🦊'];
  const LEVEL_ICON = ['', '🏠', '🏢', '🏰'];
  const SALARY = 150, START_COINS = 1500, TAX = 80;
  const DOM = ['num', 'rel', 'geo', 'data'];
  const PLACES = {
    num: [['덧셈 마을', '덧셈'], ['뺄셈 항구', '뺄셈'], ['곱셈 숲', '곱셈'], ['나눗셈 언덕', '나눗']],
    rel: [['규칙 정원', '규칙'], ['대응 다리', '대응'], ['비율 시장', '비율'], ['비례 호수', '비례']],
    geo: [['삼각형 탑', '삼각'], ['원형 광장', '원'], ['넓이 들판', '넓이'], ['부피 창고', '부피']],
    data: [['막대 거리', '막대'], ['평균 공원', '평균'], ['주사위 놀이터', '주사위'], ['가능성 별빛', '가능']],
  };
  const PRICE0 = { num: 100, rel: 180, geo: 260, data: 340 };

  /* 칸 구성 (시계 방향, 0=출발 오른쪽 아래) */
  function buildTiles() {
    const t = [];
    const prop = (d, k) => ({ type: 'prop', domain: d, name: PLACES[d][k][0], short: PLACES[d][k][1], price: PRICE0[d] + k * 20, owner: -1, level: 0 });
    const key = () => ({ type: 'key', name: '황금열쇠', short: '열쇠' });
    const tax = () => ({ type: 'tax', name: '수학 세금', short: '세금' });
    const bonus = () => ({ type: 'bonus', name: '보너스 퀴즈', short: '보너스' });
    const layout = [
      { type: 'start', name: '출발', short: '출발' }, prop('num', 0), prop('num', 1), key(), prop('num', 2), prop('num', 3), tax(),
      { type: 'island', name: '무인도', short: '무인도' }, prop('rel', 0), prop('rel', 1), key(), prop('rel', 2), prop('rel', 3), bonus(),
      { type: 'library', name: '수학 도서관', short: '도서관' }, prop('geo', 0), prop('geo', 1), key(), prop('geo', 2), prop('geo', 3), tax(),
      { type: 'space', name: '우주여행', short: '우주' }, prop('data', 0), prop('data', 1), key(), prop('data', 2), prop('data', 3), bonus(),
    ];
    layout.forEach((x) => t.push(x));
    return t;
  }
  const ICON = { start: '🏁', island: '🏝️', library: '📚', space: '🚀', key: '🔑', tax: '💸', bonus: '🎁' };
  const DICON = { num: '🔢', rel: '🔁', geo: '📐', data: '📊' };

  function cellPos(i) { // 0..27 → [row, col] (1-index)
    if (i <= 7) return [8, 8 - i];
    if (i <= 14) return [8 - (i - 7), 1];
    if (i <= 21) return [1, 1 + (i - 14)];
    return [1 + (i - 21), 8];
  }
  const toll = (t) => Math.round(t.price * 0.25 * (1 + t.level));
  const upCost = (t) => Math.round(t.price * 0.5);

  MD.pages.marble = {
    title: '수학 마블',
    render(root, params) {
      const cfg = { grade: +params.grade || MD.state.grade || 2, n: 2, rounds: 12, names: ['빨강', '파랑', '초록', '주황'] };
      const wrap = h('div', { class: 'mb' }); root.append(wrap);
      let G = null, alive = true;
      const sleep = (ms) => new Promise((r) => setTimeout(r, MD.fast ? 1 : ms));

      /* ---------- 설정 ---------- */
      function setup() {
        wrap.replaceChildren(MD.ui.head('marble', '수학 마블'), h('p', { class: 'muted' }, '부루마블처럼 주사위를 굴려 땅을 사고 건물을 올려요. 단, 땅을 사거나 통행료를 깎으려면 그 땅의 영역 서술형 문제를 풀어야 해요!'),
          h('div', { class: 'card mb-setup' },
            h('div', { class: 'row' }, h('b', null, '학년'), MD.ui.gradeChips(cfg.grade, (g) => { cfg.grade = g; MD.state.grade = g; MD.saveState(); setup(); })),
            h('div', { class: 'row' }, h('b', null, '인원'), [2, 3, 4].map((n) => h('button', { class: 'btn sm ' + (cfg.n === n ? '' : 'w'), onclick: () => { cfg.n = n; setup(); } }, n + '명')),
              Array.from({ length: cfg.n }, (_, i) => h('label', { class: 'chip', style: { borderColor: PCOL[i] } }, PEMO[i] + ' ', h('input', { type: 'text', value: cfg.names[i], maxlength: 6, style: { width: '84px', padding: '2px 6px' }, 'aria-label': (i + 1) + '번 이름', oninput: (e) => (cfg.names[i] = e.target.value.trim() || '팀' + (i + 1)) })))),
            h('div', { class: 'row' }, h('b', null, '라운드'), [8, 12, 16].map((n) => h('button', { class: 'btn sm ' + (cfg.rounds === n ? '' : 'w'), onclick: () => { cfg.rounds = n; setup(); } }, n + '라운드')), h('span', { class: 'muted', style: { fontSize: '.85rem' } }, '약 ' + Math.round(cfg.rounds * cfg.n * 0.9) + '분')),
            h('button', { class: 'btn y', style: { fontSize: '1.2rem', justifySelf: 'start' }, onclick: start }, '🎮 게임 시작!')),
          h('details', { class: 'card', style: { marginTop: '12px' } }, h('summary', null, '📜 규칙 보기'), h('ol', { class: 'rules' },
            h('li', null, '모두 ', h('b', null, `🪙 ${START_COINS}`), '으로 시작해요. 출발 칸을 지날 때마다 월급 ', h('b', null, `🪙 ${SALARY}`), '!'),
            h('li', null, '주사위 두 개를 굴려 나온 수만큼 가요.'),
            h('li', null, h('b', null, '빈 땅'), ': 문제를 맞히면 땅값을 내고 살 수 있어요. 틀리면 못 사요.'),
            h('li', null, h('b', null, '남의 땅'), ': 통행료를 내요. 문제를 맞히면 ', h('b', null, '반값'), '!'),
            h('li', null, h('b', null, '내 땅'), ': 문제를 맞히면 건물을 올려요 (🏠→🏢→🏰). 통행료가 올라가요.'),
            h('li', null, '🔑 황금열쇠, 🎁 보너스 퀴즈, 💸 세금, 🏝️ 무인도(문제를 맞히면 탈출), 🚀 우주여행(원하는 곳으로)'),
            h('li', null, '정해진 라운드가 끝나면 ', h('b', null, '코인 + 땅값 + 건물값'), '이 가장 많은 팀이 이겨요. 코인은 0보다 내려가지 않아요.'))));
      }

      function start() {
        G = { tiles: buildTiles(), players: Array.from({ length: cfg.n }, (_, i) => ({ name: cfg.names[i], emo: PEMO[i], color: PCOL[i], pos: 0, coins: START_COINS, skip: 0, shield: false })), turn: 0, round: 1, over: false, busy: false, last: null };
        layoutGame(); takeTurn();
      }

      /* ---------- 화면 ---------- */
      let boardEl, stage, panel, logEl;
      function layoutGame() {
        stage = h('div', { class: 'mb-stage card' });
        boardEl = h('div', { class: 'mb-board' });
        panel = h('div', { class: 'mb-panel' }); logEl = h('ul', { class: 'glog' });
        wrap.replaceChildren(h('div', { class: 'row' }, h('button', { class: 'btn w sm', onclick: () => { if (confirm('게임을 그만둘까요?')) { alive = false; setup(); } } }, '← 그만두기'), h('h2', { style: { margin: 0 } }, '수학 마블'), h('span', { class: 'pill', id: 'mbround' }, ''), h('span', { class: 'pill' }, cfg.grade + '학년')), panel, boardEl, logEl);
        draw();
      }
      const ownerOf = (t) => (t.owner >= 0 ? G.players[t.owner] : null);
      const assets = (p, i) => p.coins + G.tiles.filter((t) => t.owner === i).reduce((s, t) => s + Math.round(t.price * (1 + 0.5 * t.level)), 0);
      function draw() {
        document.getElementById('mbround') && (document.getElementById('mbround').textContent = `라운드 ${Math.min(G.round, cfg.rounds)} / ${cfg.rounds}`);
        boardEl.replaceChildren();
        G.tiles.forEach((t, i) => {
          const [r, c] = cellPos(i), here = G.players.map((p, k) => (p.pos === i ? k : -1)).filter((k) => k >= 0), own = ownerOf(t);
          boardEl.append(h('div', { class: 'mt ' + t.type + (t.domain ? ' d-' + t.domain : '') + (i % 7 === 0 ? ' corner' : ''), style: { gridRow: r, gridColumn: c, '--oc': own ? own.color : 'transparent' }, title: t.name + (t.price ? ` · 땅값 ${t.price}` : '') },
            t.domain ? h('div', { class: 'band' }, DICON[t.domain]) : null,
            h('span', { class: 'ti' }, t.type === 'prop' ? '' : ICON[t.type]), h('b', { class: 'tn' }, t.short), t.type === 'prop' ? h('small', { class: 'tp' }, own ? t.level ? [h('img', { class: 'mhouse', src: `assets/3d/house${t.level}.webp`, alt: ['', '집', '빌딩', '성'][t.level] }), ' ' + toll(t)] : `🚩 ${toll(t)}` : '🪙' + t.price) : null,
            h('div', { class: 'toks' }, here.map((k) => h('i', { class: 'tok' + (k === G.turn ? ' on' : ''), style: { background: G.players[k].color } }, G.players[k].emo)))));
        });
        boardEl.append(stage);
        panel.replaceChildren(...G.players.map((p, i) => h('div', { class: 'sp card' + (i === G.turn && !G.over ? ' turn' : ''), style: { borderColor: p.color } }, h('b', { style: { color: p.color } }, p.emo + ' ' + p.name), h('div', null, '🪙 ' + p.coins), h('small', { class: 'muted' }, `땅 ${G.tiles.filter((t) => t.owner === i).length}개 · 자산 ${assets(p, i)}`))));
      }
      const log = (t) => { const li = h('li', null, t); logEl.prepend(li); while (logEl.children.length > 5) logEl.lastChild.remove(); };
      const ui = (...kids) => { stage.replaceChildren(...kids); };
      const ask = (build) => new Promise((res) => ui(build(res)));
      const okBtn = (label, res, v, cls) => h('button', { class: 'btn ' + (cls || ''), onclick: () => res(v) }, label);
      const note = async (emoji, title, text, ms) => { const lv = LEVEL_ICON.indexOf(emoji); await ask((res) => h('div', { class: 'mbc' }, lv > 0 ? h('img', { class: 'mbig', src: `assets/3d/house${lv}.webp`, alt: '' }) : h('div', { class: 'big' }, emoji), h('h3', null, title), text ? h('p', null, text) : null, okBtn('확인', res, true))); };
      const pay = (from, amount, to) => { const a = Math.min(amount, from.coins); from.coins -= a; if (to) to.coins += a; return a; };

      /* ---------- 문제 풀기 ---------- */
      function quiz(domain, title, sub) {
        return new Promise((res) => {
          let p = P.make({ grade: cfg.grade, domain }), tries = 0, hint = false, msg = null;
          MD.dbgQuiz = p; // 자동 점검용
          const fin = C.finalInput(p, { onSubmit: submit });
          const K = S.KINDS[p.kind];
          function drawQ() {
            ui(h('div', { class: 'mbq' }, h('div', { class: 'row' }, h('b', null, title), h('span', { class: 'pill' }, DICON[domain] + ' ' + S.DOMAINS[domain].name)), sub ? h('p', { class: 'muted', style: { margin: 0 } }, sub) : null,
              h('p', { class: 'ptext' }, C.hlText(p.text, hint ? C.findKw(p.text, p.kind) : [])), p.figure ? h('div', { class: 'pfig', html: MD.fig.render(p.figure) }) : null,
              hint ? h('div', { class: 'msg' }, '💡 ' + K.label + ' — ' + K.desc) : null, h('div', { class: 'finwrap' }, fin), msg ? h('div', { class: 'msg ' + msg.k }, msg.t) : null,
              h('div', { class: 'row' }, h('button', { class: 'btn', onclick: submit }, '✔ 정답 확인'), h('button', { class: 'btn w', onclick: () => { hint = true; drawQ(); } }, '💡 힌트'), h('button', { class: 'btn w', onclick: () => finish(false, '포기') }, '포기'))));
          }
          function submit() {
            const inp = fin.read(); if (p.final.type === 'num' && String(inp.v).trim() === '') { msg = { t: '답을 써 보세요.', k: 'bad' }; return drawQ(); }
            const r = P.checkFinal(p, inp); if (r.ok) return finish(true);
            tries++; if (tries >= 2) return finish(false, '정답은 ' + p.ansText + ' 였어요.'); msg = { t: r.msg + ' (한 번 더!)', k: 'bad' }; drawQ();
          }
          function finish(ok, why) {
            if (MD.quest && ok) MD.quest.event('correct', 1, { dom: domain });
            U.store.record(p.std, p.grade, ok);
            ui(h('div', { class: 'mbc' }, h('div', { class: 'big' }, ok ? '🎉' : '😢'), h('h3', null, ok ? '정답!' : '아쉬워요'), h('p', null, ok ? p.sentenceDone : why), okBtn('계속', () => res(ok), true)));
          }
          drawQ();
        });
      }

      /* ---------- 턴 진행 ---------- */
      async function takeTurn() {
        if (!alive || G.over) return;
        const p = G.players[G.turn]; draw();
        if (p.skip > 0) {
          const esc = await ask((res) => h('div', { class: 'mbc' }, h('div', { class: 'big' }, '🏝️'), h('h3', null, `${p.emo} ${p.name}: 무인도에 갇혀 있어요`), h('p', null, '문제를 맞히면 지금 탈출해서 주사위를 굴려요!'), h('div', { class: 'row', style: { justifyContent: 'center' } }, okBtn('문제 풀고 탈출', res, 'quiz', 'y'), okBtn('이번 턴 쉬기', res, 'rest', 'w'))));
          if (esc === 'quiz') { const ok = await quiz(rndDom(), '🏝️ 탈출 문제'); if (ok) { p.skip = 0; log(`${p.name}: 무인도 탈출!`); } else { p.skip--; return endTurn(); } }
          else { p.skip--; log(`${p.name}: 무인도에서 쉬어요`); return endTurn(); }
        }
        await ask((res) => h('div', { class: 'mbc' }, h('div', { class: 'die' }, G.last ? G.last.map((d) => '⚀⚁⚂⚃⚄⚅'[d - 1]).join(' ') : '🎲'), h('h3', null, `${p.emo} ${p.name} 차례`), okBtn('🎲 주사위 굴리기', res, true, 'y')));
        const rolling = h('div', { class: 'mbc' }, h('div', { class: 'die' }, '🎲'), h('h3', null, '굴러가는 중…')); ui(rolling);
        for (let i = 0; i < 8; i++) { rolling.querySelector('.die').textContent = '⚀⚁⚂⚃⚄⚅'[U.int(0, 5)] + ' ' + '⚀⚁⚂⚃⚄⚅'[U.int(0, 5)]; await sleep(70); }
        const d1 = U.int(1, 6), d2 = U.int(1, 6); G.last = [d1, d2]; rolling.querySelector('.die').textContent = '⚀⚁⚂⚃⚄⚅'[d1 - 1] + ' ' + '⚀⚁⚂⚃⚄⚅'[d2 - 1]; log(`${p.name}: 주사위 ${d1}+${d2}=${d1 + d2}`); await sleep(500);
        await moveBy(p, d1 + d2);
        await land(p);
        endTurn();
      }
      const rndDom = () => U.pick(DOM);
      async function moveBy(p, n, back) {
        for (let s = 0; s < n; s++) {
          const old = p.pos; p.pos = back ? (p.pos + N - 1) % N : (p.pos + 1) % N;
          if (!back && p.pos === 0 && old === N - 1) { p.coins += SALARY; log(`${p.name}: 출발! 월급 🪙${SALARY}`); }
          draw(); await sleep(170);
        }
      }
      async function goTo(p, idx) { // 앞으로 이동 (출발 통과 월급)
        let g = 0; while (p.pos !== idx && g++ < N) { await moveBy(p, 1); }
      }

      async function land(p) {
        const i = p.pos, t = G.tiles[i], pi = G.turn;
        if (t.type === 'start') { p.coins += 50; log(`${p.name}: 출발 칸 보너스 🪙50`); return note('🏁', '출발 칸!', '보너스 🪙50을 받았어요.'); }
        if (t.type === 'tax') { const a = pay(p, TAX); log(`${p.name}: 세금 🪙${a}`); return note('💸', '수학 세금', `🪙${a}을(를) 냈어요.`); }
        if (t.type === 'bonus' || t.type === 'library') {
          const go = await ask((res) => h('div', { class: 'mbc' }, h('div', { class: 'big' }, ICON[t.type]), h('h3', null, t.name), h('p', null, '문제를 맞히면 ', h('b', null, '🪙120'), '을 받아요!'), h('div', { class: 'row', style: { justifyContent: 'center' } }, okBtn('도전!', res, true, 'y'), okBtn('지나가기', res, false, 'w'))));
          if (go) { const ok = await quiz(rndDom(), '🎁 보너스 퀴즈'); if (ok) { p.coins += 120; log(`${p.name}: 보너스 🪙120`); } } return;
        }
        if (t.type === 'island') { p.skip = 1; log(`${p.name}: 무인도!`); return note('🏝️', '무인도에 도착!', '다음 차례에 쉬어요. (문제를 맞히면 바로 탈출할 수 있어요)'); }
        if (t.type === 'space') {
          const dest = await ask((res) => h('div', { class: 'mbc' }, h('div', { class: 'big' }, '🚀'), h('h3', null, '우주여행! 어디로 갈까요?'), h('div', { class: 'row', style: { justifyContent: 'center' } }, [0, 1, 8, 15, 22].map((k) => h('button', { class: 'btn w sm', onclick: () => res(k) }, (ICON[G.tiles[k].type] || DICON[G.tiles[k].domain]) + ' ' + G.tiles[k].name)))));
          p.pos = dest; if (dest === 0) p.coins += SALARY; draw(); log(`${p.name}: 우주여행 → ${G.tiles[dest].name}`); await sleep(300); return land(p);
        }
        if (t.type === 'key') return goldenKey(p);
        /* 땅 */
        const own = ownerOf(t);
        if (!own) {
          const go = await ask((res) => h('div', { class: 'mbc' }, h('div', { class: 'big' }, DICON[t.domain]), h('h3', null, `${t.name} (땅값 🪙${t.price})`), h('p', null, `통행료 🪙${toll(t)} · ${S.DOMAINS[t.domain].name} 문제를 맞히면 살 수 있어요.`), p.coins < t.price ? h('p', { class: 'ok', style: { color: 'var(--bad)' } }, '코인이 모자라요…') : null, h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { class: 'btn y', disabled: p.coins < t.price || null, onclick: () => res(true) }, '🏷️ 문제 풀고 사기'), okBtn('지나가기', res, false, 'w'))));
          if (go) { const ok = await quiz(t.domain, `🏷️ ${t.name} 구입 문제`); if (ok) { p.coins -= t.price; t.owner = pi; draw(); log(`${p.name}: ${t.name} 구입!`); await note('🎉', `${t.name}이(가) 내 땅!`, `🪙${t.price}을 냈어요.`); } else log(`${p.name}: 구입 실패`); }
        } else if (own === p) {
          if (t.level >= 3) return note('🏰', '이미 성이 있어요!', '더 올릴 수 없어요.');
          const go = await ask((res) => h('div', { class: 'mbc' }, h('img', { class: 'mbig', src: `assets/3d/house${t.level + 1}.webp`, alt: '' }), h('h3', null, `${t.name} 건물 올리기`), h('p', null, `🪙${upCost(t)}을 내고 문제를 맞히면 통행료가 올라가요. (지금 🪙${toll(t)} → 🪙${Math.round(t.price * 0.25 * (2 + t.level))})`), h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { class: 'btn y', disabled: p.coins < upCost(t) || null, onclick: () => res(true) }, '🔨 도전'), okBtn('다음에', res, false, 'w'))));
          if (go) { const ok = await quiz(t.domain, `🔨 ${t.name} 건설 문제`); if (ok) { p.coins -= upCost(t); t.level++; draw(); log(`${p.name}: ${t.name} ${LEVEL_ICON[t.level]}`); await note(LEVEL_ICON[t.level], '건물을 올렸어요!', `통행료가 🪙${toll(t)}이(가) 됐어요.`); } }
        } else {
          if (p.shield) { p.shield = false; log(`${p.name}: 통행료 면제권 사용`); return note('🛡️', '통행료 면제!', '면제권을 썼어요.'); }
          const full = toll(t), go = await ask((res) => h('div', { class: 'mbc' }, h('div', { class: 'big' }, '🚪'), h('h3', null, `${own.emo} ${own.name}의 ${t.name}`), h('p', null, `통행료는 🪙${full}! 문제를 맞히면 `, h('b', null, `반값(🪙${Math.round(full / 2)})`), '이에요.'), h('div', { class: 'row', style: { justifyContent: 'center' } }, okBtn('💡 문제 풀고 반값 도전', res, true, 'y'), okBtn('그냥 내기', res, false, 'w'))));
          let amt = full; if (go) { const ok = await quiz(t.domain, '🚪 통행료 할인 문제'); if (ok) amt = Math.round(full / 2); }
          const paid = pay(p, amt, own); log(`${p.name} → ${own.name}: 통행료 🪙${paid}`); await note('🪙', '통행료를 냈어요', `${own.name}에게 🪙${paid}${paid < amt ? ' (가진 코인이 모자라 여기까지)' : ''}.`);
        }
      }

      const KEYS = [
        ['🌠', '별똥별이 떨어졌어요!', '코인 🪙100을 주웠어요.', (p) => { p.coins += 100; }],
        ['🏆', '수학 대회 참가비', '🪙60을 냈어요.', (p) => { pay(p, 60); }],
        ['🏁', '출발지로 순간이동!', '월급 🪙150을 받아요.', async (p) => { p.pos = 0; p.coins += SALARY; }],
        ['👟', '3칸 앞으로!', '', async (p) => { await moveBy(p, 3); return 'again'; }],
        ['🐌', '2칸 뒤로…', '', async (p) => { await moveBy(p, 2, true); return 'again'; }],
        ['🎂', '생일 축하해요!', '다른 친구들이 🪙30씩 줘요.', (p) => { G.players.forEach((q) => { if (q !== p) pay(q, 30, p); }); }],
        ['🏝️', '무인도로 가요!', '다음 차례에 쉬어요.', async (p) => { p.pos = 7; p.skip = 1; }],
        ['🛡️', '통행료 면제권!', '다음 통행료를 한 번 면제해요.', (p) => { p.shield = true; }],
        ['🧠', '수학 퀴즈 열쇠', '맞히면 🪙150!', 'quiz'],
      ];
      async function goldenKey(p) {
        const k = U.pick(KEYS); await note(k[0], '🔑 ' + k[1], k[2] || '');
        if (k[3] === 'quiz') { if (await quiz(rndDom(), '🧠 열쇠 퀴즈')) { p.coins += 150; log(`${p.name}: 열쇠 퀴즈 🪙150`); } return; }
        const r = await k[3](p); log(`${p.name}: ${k[1]}`); draw();
        if (r === 'again') return land(p);
      }

      function endTurn() {
        if (!alive) return;
        G.turn = (G.turn + 1) % G.players.length;
        if (G.turn === 0) { G.round++; if (G.round > cfg.rounds) return finishGame(); }
        draw(); setTimeout(takeTurn, 200);
      }

      /* ---------- 끝 ---------- */
      function finishGame() {
        G.over = true; draw();
        const rank = G.players.map((p, i) => ({ p, a: assets(p, i), i })).sort((x, y) => y.a - x.a);
        if (MD.quest) { MD.quest.addXP(20 + cfg.n * 3); MD.quest.addCoins(10); MD.quest.event('correct', 0); }
        ui(h('div', { class: 'mbc' }, h('div', { class: 'big' }, '🏆'), h('h2', null, `${rank[0].p.emo} ${rank[0].p.name} 승리!`),
          h('table', { class: 'map', style: { width: 'auto', margin: '0 auto' } }, h('thead', null, h('tr', null, ['순위', '팀', '코인', '땅·건물', '자산'].map((t) => h('th', null, t)))), h('tbody', null, rank.map((r, k) => h('tr', null, h('td', null, ['🥇', '🥈', '🥉', '4'][k]), h('td', { style: { color: r.p.color, fontWeight: 800 } }, r.p.emo + ' ' + r.p.name), h('td', null, r.p.coins), h('td', null, r.a - r.p.coins), h('td', null, h('b', null, r.a)))))),
          h('div', { class: 'row', style: { justifyContent: 'center' } }, okBtn('🔁 다시 하기', () => start(), 1, 'y'), okBtn('설정으로', () => setup(), 1, 'w'))));
        if (MD.quest) U.toast('🏙️ 게임 완료! 모험 경험치 +' + (20 + cfg.n * 3), 'ok');
      }

      setup();
      return () => { alive = false; };
    },
  };
})();
