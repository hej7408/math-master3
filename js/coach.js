/* AI 풀이 코치 — 필기·말하기를 푸는 동안 바로 분석하고(기기 안), 다 풀면 AI가 사고 과정을 피드백 (Snorkl 방식의 학습 활동) */
window.MD = window.MD || {};
(function () {
  const U = MD.util, h = U.h, F = U.frac, P = MD.problems, S = MD.std, C = MD.comp;
  const LOG = 'mathdoctor3.coachlog.v1', RPL = 'mathdoctor3.coachreplay.v1';
  const VERDICT = {
    correct: ['cheer', '정답이에요!', 'ok'], partly: ['point', '거의 다 왔어요', 'mid'], incorrect: ['think', '다시 생각해 볼까요?', 'bad'], unclear: ['think', '글씨를 읽기 어려워요', 'mid'],
  };
  const RUBRIC = [['understand', '문제 이해'], ['strategy', '전략·식'], ['compute', '계산'], ['explain', '설명']];
  const LV = ['근거 없음', '도움 필요', '조금 더', '잘함', '아주 잘함'];
  const doc = (pose, cls) => h('img', { class: cls || 'doc', src: `assets/3d/doctor_${pose}.webp`, alt: '' });

  /* ---------- 기록 (이 기기에만) ---------- */
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } };
  const store = (k, a) => { while (a.length) { try { localStorage.setItem(k, JSON.stringify(a)); return; } catch (x) { a.shift(); } } try { localStorage.removeItem(k); } catch (x) {} };
  const readLog = () => load(LOG);
  const addLog = (e) => { const a = readLog(); a.push(e); while (a.length > 80) a.shift(); store(LOG, a); };
  const addReplay = (r) => { if (JSON.stringify(r).length > 150000) return false; const a = load(RPL).filter((x) => x.id !== r.id); a.push(r); while (a.length > 12) a.shift(); store(RPL, a); return true; };
  function csv() {
    const rows = [['날짜', '학년', '문제', '시도', '판정', '읽은 답', '사고 과정', '오개념', '교사용 메모', '문제 이해', '전략·식', '계산', '설명', '푼 시간(초)', '멈춤', '지움', '학생이 한 말']].concat(readLog().map((l) => [new Date(l.t).toLocaleString('ko-KR'), l.grade, l.text, l.attempt, l.verdict, l.read || '', l.thinking || '', l.mis || '', l.note || ''].concat(RUBRIC.map(([k]) => (l.rubric && l.rubric[k]) || ''), [l.proc ? l.proc.sec : '', l.proc ? l.proc.pauses : '', l.proc ? l.proc.erases : '', l.said || ''])));
    const cell = (c) => { c = String(c); if (/^[=+\-@\t]/.test(c)) c = "'" + c; return '"' + c.replace(/"/g, '""') + '"'; }; // 엑셀이 수식으로 읽지 않게
    const body = '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' })), download: 'ai-coach-log.csv' }); document.body.append(a); a.click(); a.remove();
  }

  /* ---------- 바로 분석 (AI 없이, 기기 안에서) ---------- */
  const OPW = { 더하기: '+', 빼기: '−', 곱하기: '×', 나누기: '÷', '+': '+', '-': '−', '−': '−', '×': '×', x: '×', X: '×', '*': '×', '÷': '÷' };
  function listen(p, raw) {
    const t = String(raw || '').replace(/(\d),(?=\d{3})/g, '$1'), tight = t.replace(/\s/g, '');
    const nums = Array.from(new Set(p.cards.map((c) => c.value))).filter((v) => /^[\d./ ]+$/.test(v));
    const has = (v) => { const k = v.replace(/\s/g, ''); if (new RegExp('(^|[^\\d.])' + k.replace(/[.]/g, '\\.') + '(?![\\d.]*\\d)').test(tight)) return true; return /^\d+$/.test(k) && +k >= 10 && tight.includes(U.readKorean(k).replace(/\s/g, '')); };
    const chips = [
      { id: 'ask', label: '구하는 것', on: /구하|구해|알고 ?싶|몇|얼마|모두|남은|차이|물어/.test(t), tip: '문제에서 무엇을 구하라고 했나요?' },
      { id: 'num', label: '주어진 수', on: nums.length ? nums.filter(has).length >= Math.min(2, nums.length) : /\d/.test(t), tip: '문제에 나온 수를 말해 볼까요?' },
      { id: 'op', label: '계산 방법', on: /더하|더해|합치|합하|빼|덜어|곱하|곱해|배를|나누|나눠|통분|약분|평균|[+\-−×÷]/.test(t), tip: '어떤 계산을 하면 될까요?' },
      { id: 'why', label: '까닭', on: /왜냐|때문|니까|므로|라서|해서|그래서|이유|까닭/.test(t), tip: '왜 그렇게 계산했는지 말해 볼까요?' },
      { id: 'ans', label: '답', on: /답|(이에요|예요|입니다|됩니다|돼요|이야)[\s.!]*$/.test(t), tip: '마지막으로 답을 말해 봐요.' },
    ];
    /* 말한 계산이 맞는지 바로 확인: “7 더하기 9는 15” (정답은 알려 주지 않아요) */
    const wrong = [], re = /(\d+(?:\.\d+)?)\s*(더하기|빼기|곱하기|나누기|[+\-−×xX*÷])\s*(\d+(?:\.\d+)?)\s*(?:은|는|이면|하면|=)\s*(\d+(?:\.\d+)?)/g; let m;
    while ((m = re.exec(t))) {
      if (/(더하기|빼기|곱하기|나누기|[+\-−×xX*÷/.\d])\s*$/.test(t.slice(0, m.index)) || /^\s*(\/|\d|\.\d|더하기|빼기|곱하기|나누기|[+\-−×÷])/.test(t.slice(re.lastIndex))) continue; // 더 긴 식의 일부면 건너뜀
      const v = U.evalTokens([m[1], OPW[m[2]], m[3]]), r = F.parse(m[4]); if (!v || !r) continue;
      if (!(F.eq(v, r) || (OPW[m[2]] === '÷' && r.d === 1 && Math.floor(F.val(v)) === r.n))) wrong.push(`${m[1]} ${OPW[m[2]]} ${m[3]}`);
    }
    return { chips, wrong };
  }

  /* ---------- 음성 입력 (브라우저 음성 인식: 크롬·엣지 등) ---------- */
  function voiceButton(ta, o) {
    o = o || {}; const label = o.label || '말로 설명하기';
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return h('span', { class: 'muted', style: { fontSize: '.8rem' } }, '🎤 이 브라우저는 음성 입력을 지원하지 않아요. 글로 써 주세요.');
    let rec = null, on = false;
    const b = h('button', { type: 'button', class: 'btn w mic', onclick: () => {
      if (on) { on = false; rec.stop(); return; }
      let base = ta.value ? ta.value.trim() + ' ' : '', done = 0;
      rec = new SR(); rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = true;
      rec.onresult = (e) => {
        let t = ''; for (let i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal && i >= done) { done = i + 1; o.onSeg && o.onSeg(e.results[i][0].transcript.trim()); } }
        ta.value = (base + t).slice(0, 800); ta.dispatchEvent(new Event('input'));
      };
      const off = () => { on = false; b.classList.remove('rec'); b.lastChild.textContent = ' ' + label; };
      rec.onend = () => { if (on) { base = ta.value.trim() + ' '; done = 0; try { rec.start(); return; } catch (x) {} } off(); }; // 잠깐 조용해도 이어서 듣기
      rec.onerror = (e) => { if (e.error === 'no-speech') return; on = false; U.toast(e.error === 'network' ? '음성 인식 서버에 연결하지 못했어요. 글로 써 주세요.' : '마이크를 사용할 수 없어요. 권한을 확인해 주세요.', 'bad'); };
      try { rec.start(); on = true; b.classList.add('rec'); b.lastChild.textContent = ' 듣고 있어요 (누르면 멈춤)'; } catch (e) {}
    } }, '🎤', document.createTextNode(' ' + label));
    b.stop = () => { if (on) { on = false; rec.stop(); } };
    return b;
  }
  /* 소리로 읽어 주기 */
  const canSpeak = () => 'speechSynthesis' in window;
  function speak(text) { if (!canSpeak()) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.95; speechSynthesis.speak(u); }
  const hush = () => { if (canSpeak()) speechSynthesis.cancel(); };

  /* ---------- AI 연결 설정 ---------- */
  function settings(onChange) {
    const A = MD.ai, box = h('details', { class: 'card ai-set' }), msg = h('div', { class: 'msg' }, '연결 상태를 확인해 보세요.');
    const code = h('input', { type: 'password', placeholder: '선생님이 알려 준 학급 코드', value: A.cfg.code, autocomplete: 'off', 'aria-label': '학급 코드', oninput: (e) => { A.cfg.code = e.target.value.trim(); A.save(); } });
    const ep = h('input', { type: 'text', value: A.cfg.endpoint, 'aria-label': '서버 주소', oninput: (e) => { A.cfg.endpoint = e.target.value.trim() || '/api/ai'; A.save(); } });
    const tog = (k, label) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', checked: A.cfg[k] || null, onchange: (e) => { A.cfg[k] = e.target.checked; A.save(); if (k === 'keep' && !e.target.checked) { try { localStorage.removeItem(RPL); } catch (x) {} U.toast('저장된 재생 기록을 지웠어요.'); } onChange && onChange(); } }), ' ' + label);
    const local = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname);
    const check = async () => {
      msg.className = 'msg'; msg.textContent = '확인 중…'; const s = await A.ping();
      if (s.offline) { msg.className = 'msg bad'; msg.textContent = local ? 'AI 서버가 없어요. 내 컴퓨터에서 시험하려면 터미널에서 npm run dev 로 여세요. (AI_SETUP.md 참고) 파일을 더블클릭해 연 화면에는 AI 서버가 없어요.' : 'AI 서버에 연결되지 않았어요. 인터넷과 서버 주소를 확인해 주세요.'; }
      else if (!s.configured && s.expired) { msg.className = 'msg bad'; msg.textContent = '학급 코드 사용 기간이 끝났어요. (서버의 CLASS_CODE_EXPIRES)'; }
      else if (!s.configured) { msg.className = 'msg bad'; msg.textContent = '서버는 있지만 설정이 덜 됐어요. (ANTHROPIC_API_KEY, CLASS_CODE 환경변수를 확인하세요)'; }
      else if (!A.cfg.code && !s.mock) { msg.className = 'msg'; msg.textContent = '서버는 준비됐어요! 학급 코드를 입력해 주세요.'; }
      else { msg.className = 'msg ok'; msg.textContent = '✅ 연결됐어요' + (s.models ? ` (판독: ${s.models.read} · 피드백: ${s.models.coach})` : '') + (s.limits ? ` · 기기당 하루 ${s.limits.perDevicePerDay}번, 학급 하루 ${s.limits.perClassPerDay}번` : '') + (s.expires ? ` · 코드 만료일 ${s.expires}` : '') + (s.mock ? ' — 시연용 가짜 응답' : ''); }
      onChange && onChange();
    };
    box.append(h('summary', null, '⚙️ AI 연결 설정 (선생님용)'), h('p', { class: 'muted', style: { fontSize: '.88rem' } }, 'AI 호출은 서버를 거쳐요. API 키는 서버에만 있고 이 화면에는 없어요. 처음 한 번만 학급 코드를 넣으면 이 기기에 기억돼요.'),
      h('label', null, '학급 코드 ', code), h('details', null, h('summary', { class: 'muted' }, '고급: 서버 주소'), h('label', null, ep)),
      h('div', { class: 'row' }, tog('live', '실시간 코칭 (멈추면 한 문장 힌트, 문제당 최대 2번 — 하루 횟수에 포함)'), canSpeak() ? tog('tts', '피드백 소리로 읽기') : null, tog('keep', '풀이 재생 저장 (이 기기에만, 최근 12개)')),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: check }, '연결 확인'), h('button', { class: 'btn w sm', onclick: () => { A.cfg.mock = !A.cfg.mock; U.toast(A.cfg.mock ? '시연 모드 켬 (가짜 응답)' : '시연 모드 끔'); check(); } }, '시연 모드 켜기/끄기'),
        h('button', { class: 'btn w sm', title: '학생에게는 이 링크만 보내면 학급 코드를 따로 입력하지 않아도 돼요', onclick: async () => {
          if (!A.cfg.code) { U.toast('먼저 학급 코드를 입력해 주세요.', 'bad'); return; }
          const link = location.origin + location.pathname + '?code=' + encodeURIComponent(A.cfg.code) + '#/coach';
          try { await navigator.clipboard.writeText(link); U.toast('🔗 학생용 링크를 복사했어요 (학급 코드 포함 — 우리 반에게만 보내세요)', 'ok'); } catch (e) { prompt('아래 링크를 복사하세요 (학급 코드 포함 — 우리 반에게만 보내세요)', link); }
        } }, '학생용 링크 복사')), msg);
    A.ping().then((s) => { if (s && (s.configured || s.mock)) box.open = !A.cfg.code && !s.mock; onChange && onChange(); });
    return box;
  }

  const agreed = () => MD.ai.cfg.consent === 2;
  function consentBox() {
    const A = MD.ai; if (agreed()) return null;
    const box = h('div', { class: 'msg consent' }, h('b', null, '📣 시작하기 전에 읽어 주세요. '), '손글씨 그림과 내가 한 설명이 AI(Anthropic)로 전송돼요. 🎤 말하기를 쓰면 목소리가 브라우저 회사(크롬은 구글)의 음성 인식 서버로 전송될 수 있어요. ', h('b', null, '이름·학교·전화번호 같은 개인정보는 쓰거나 말하지 마세요.'), ' ',
      h('label', { class: 'chip' }, h('input', { type: 'checkbox', onchange: (e) => { A.cfg.consent = e.target.checked ? 2 : false; A.save(); if (e.target.checked) setTimeout(() => box.remove(), 400); } }), ' 알겠어요'));
    return box;
  }

  /* ---------- 피드백 카드 ---------- */
  function rubricBars(r) {
    if (!r || !RUBRIC.some(([k]) => r[k])) return null;
    return h('div', { class: 'rub' }, RUBRIC.map(([k, n]) => h('div', { class: 'rubi', title: `${n}: ${LV[r[k] || 0]}` }, h('span', null, n), h('div', { class: 'rubb', role: 'img', 'aria-label': `${n} ${r[k] || 0}점 (4점 만점)` }, [1, 2, 3, 4].map((v) => h('i', { class: v <= (r[k] || 0) ? 'on l' + r[k] : '' }))), h('small', null, LV[r[k] || 0]))));
  }
  function feedbackCard(r, opts) {
    const [pose, t, k] = VERDICT[r.verdict] || VERDICT.unclear;
    return h('div', { class: 'card fb ' + k },
      h('div', { class: 'fbh' }, doc(pose), h('div', null, h('b', null, (opts && opts.title) || t), h('div', { class: 'row', style: { gap: '6px' } }, r.read_answer ? h('span', { class: 'pill' }, 'AI가 읽은 내 답: ' + r.read_answer) : null, r.mock ? h('span', { class: 'pill demo' }, '시연용') : null)),
        canSpeak() ? h('button', { type: 'button', class: 'btn w sm', style: { marginLeft: 'auto' }, 'aria-label': '피드백 소리로 듣기', onclick: () => speak(r.feedback + ' ' + (r.hint_question || '')) }, '🔊 듣기') : null),
      h('p', { class: 'fbm' }, r.feedback),
      r.strengths && r.strengths.length ? h('ul', { class: 'fbs' }, r.strengths.map((s) => h('li', null, '✓ ' + s))) : null,
      r.marks && r.marks.length ? h('ul', { class: 'mklist' }, r.marks.map((m, i) => h('li', { class: m.kind }, h('b', null, m.kind === 'good' ? '✓' : String(i + 1)), ' ' + (m.note || (m.kind === 'good' ? '잘했어요' : '다시 볼까요?'))))) : null,
      rubricBars(r.rubric),
      r.thinking ? h('details', { class: 'fbt' }, h('summary', null, 'AI가 이해한 내 생각'), h('p', null, r.thinking)) : null,
      r.hint_question ? h('div', { class: 'fbq' }, h('b', null, '생각해 볼까요? '), r.hint_question) : null,
      MD.state.teacher && (r.teacher_note || r.misconception) ? h('div', { class: 'fbn' }, h('b', null, '교사용 메모: '), r.teacher_note || '', r.misconception ? ' · 오개념: ' + r.misconception : '') : null,
      opts && opts.actions ? h('div', { class: 'row' }, opts.actions) : null);
  }

  /* ---------- 코치 패널 ---------- */
  const imgSize = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ok(null); i.src = src; });
  const aiProblem = (p) => ({ grade: p.grade, text: p.text, expr: p.eq ? p.eq.show : '', answer: p.ansText, kind: S.KINDS[p.kind] ? S.KINDS[p.kind].label : '' });
  function panel(o) {
    // o: {p, getImage():dataURL|null, getTyped():string, wb?, onMarks(list), onResult(r), onRetry(), onNext()}
    const A = MD.ai, p = o.p, id = Date.now() + '-' + Math.random().toString(36).slice(2, 7), born = Date.now();
    let attempt = 0, busy = false, dead = false, dialog = [], live = null, nudges = 0, lastStrokes = 0, idle = 0, solved = false;
    const segs = [], now = () => (o.wb ? o.wb.now() : Date.now() - born);
    const ta = h('textarea', { rows: 3, maxlength: 800, placeholder: '예) 구하는 것은 모두 몇 개인지예요. 일의 자리 7+9=16이라서 10을 십의 자리로 올렸어요.', 'aria-label': '풀이 설명' });
    const chips = h('div', { class: 'lchips', role: 'status', 'aria-label': '설명에 들어간 내용' }), warn = h('div'), bubble = h('div', { class: 'nudge', hidden: true }), out = h('div', { class: 'coach-out', 'aria-live': 'polite' });
    const mic = voiceButton(ta, { onSeg: (t) => segs.push([now(), t]) });
    const go = h('button', { class: 'btn y big', onclick: () => ask() }, 'AI 선생님께 보여주기');
    function analyze() {
      live = listen(p, ta.value);
      chips.replaceChildren(...live.chips.map((c) => h('span', { class: 'lchip' + (c.on ? ' on' : ''), title: c.tip }, h('i', null, c.on ? '✓' : ''), c.label)));
      warn.replaceChildren(...live.wrong.slice(0, 1).map((w) => h('div', { class: 'msg bad' }, `방금 말한 ${U.josa(w, '을/를')} 한 번 더 계산해 볼까요?`)));
    }
    function say(tone, text, src) { bubble.hidden = false; bubble.className = 'nudge ' + tone; bubble.replaceChildren(doc(tone === 'cheer' ? 'cheer' : tone === 'check' ? 'point' : 'think'), h('div', null, h('p', null, text), h('small', null, src))); if (A.cfg.tts) speak(text); }
    /* 멈추면 도와주기: ① 기기 안 힌트(무료) ② AI 한 문장 힌트(문제당 2번까지) */
    function wake() { clearTimeout(idle); if (!dead && !solved) idle = setTimeout(onIdle, 6000); }
    async function onIdle() {
      if (dead || busy || solved || document.hidden) return;
      const st = o.wb ? o.wb.process().strokes : 0, img = o.getImage ? o.getImage() : null;
      const canAI = A.cfg.live && agreed() && A.ready() && !(A.status() && A.status().live === false) && nudges < 2 && img && st - lastStrokes >= 3;
      if (canAI) {
        nudges++; lastStrokes = st;
        try { const r = await A.nudge({ image: img, problem: aiProblem(p), explanation: ta.value.trim() }); if (!dead && !busy && !solved && r.hint) say(r.need_hint ? r.tone : 'cheer', r.hint, 'AI 실시간 코칭' + (r.mock ? ' (시연용)' : '')); return; } catch (e) { /* 실패하면 조용히 기기 안 힌트로 */ }
      }
      if (dead || busy || solved || (!st && !ta.value)) return;
      const next = live.chips.find((c) => !c.on); if (next && !live.wrong.length) say('next', next.tip, '바로 분석 (AI 없이)');
    }
    ta.addEventListener('input', () => { analyze(); wake(); });

    async function ask(reply) {
      if (busy) return;
      if (!agreed()) { U.toast('먼저 안내를 읽고 ‘알겠어요’를 체크해 주세요.', 'bad'); return; }
      if (!A.ready()) { const s = await A.ping(); if (!A.ready()) { out.replaceChildren(h('div', { class: 'msg bad' }, s.offline ? 'AI 서버에 연결되지 않았어요. (아래 ‘AI 연결 설정’에서 까닭을 볼 수 있어요) AI가 없어도 위의 바로 분석과 정답 확인은 쓸 수 있어요.' : !A.cfg.code ? '학급 코드를 먼저 입력해 주세요. (AI 연결 설정)' : 'AI 서버 설정이 덜 되었어요.')); return; } }
      const img = o.getImage ? o.getImage() : null, typed = o.getTyped ? o.getTyped() : '', speech = ta.value.trim();
      if (!img && !speech && !typed && !reply) { U.toast('먼저 풀이를 쓰거나 설명을 해 주세요.', 'bad'); return; }
      if (mic.stop) mic.stop(); hush(); busy = true; go.disabled = true; if (!reply) { attempt++; dialog = []; } else dialog.push({ role: 'student', text: reply });
      bubble.hidden = true; clearTimeout(idle); o.onMarks && o.onMarks([]);
      const txt = h('p', { class: 'fbm' }, reply ? '대답을 듣고 있어요…' : '풀이를 살펴보고 있어요…'), wait = h('div', { class: 'card fb wait' }, h('div', { class: 'fbh' }, doc('think', 'doc think'), h('b', null, 'AI 선생님')), txt);
      out.replaceChildren(wait);
      const proc = o.wb ? o.wb.process() : null;
      try {
        const r = await A.coach({ image: img, imageSize: await imgSize(img), problem: aiProblem(p), explanation: speech, typed, attempt, dialog, process: proc }, (d) => { if (d.feedback) txt.textContent = d.feedback; });
        if (dead) return;
        solved = r.verdict === 'correct'; dialog.push({ role: 'coach', text: (r.feedback + ' ' + (r.hint_question || '')).trim() });
        const rec = o.wb && A.cfg.keep ? { id, t: Date.now(), text: p.text, ...o.wb.size(), strokes: MD.wb.pack(o.wb.strokes()), say: segs.length ? segs : speech ? [[now(), speech]] : [] } : null;
        const kept = rec && rec.w ? addReplay(rec) : false;
        addLog({ t: Date.now(), id: kept ? id : null, grade: p.grade, text: p.text.slice(0, 120), attempt, verdict: r.verdict, read: r.read_answer, thinking: r.thinking, mis: r.misconception, note: r.teacher_note, rubric: r.rubric, proc, said: (speech + (reply ? ' / ' + reply : '')).slice(0, 300) });
        if (MD.quest) { MD.quest.addXP(solved ? 8 : 3); MD.quest.event('coach', 1); }
        const marks = (r.marks || []); o.onMarks && o.onMarks(marks);
        const turns = dialog.filter((d) => d.role === 'student').length;
        out.replaceChildren(feedbackCard(r, { actions: [solved ? null : h('button', { class: 'btn', onclick: () => { out.replaceChildren(); o.onMarks && o.onMarks([]); o.onRetry && o.onRetry(); ta.focus(); wake(); } }, '고쳐서 다시 보여주기'), o.onNext && solved ? h('button', { class: 'btn g', onclick: o.onNext }, '다음 문제') : null] }));
        if (r.hint_question && turns < 3) out.append(replyBox(r));
        if (typeof A.remaining === 'number') out.append(h('div', { class: 'muted', style: { fontSize: '.82rem', textAlign: 'right' } }, `오늘 이 기기에서 AI를 ${A.remaining}번 더 쓸 수 있어요`));
        if (A.cfg.tts) speak(r.feedback + ' ' + (r.hint_question || ''));
        o.onResult && o.onResult(r);
      } catch (e) { if (reply) dialog.pop(); if (!dead) out.replaceChildren(h('div', { class: 'msg bad' }, e.message)); }
      busy = false; go.disabled = false;
    }
    function replyBox() {
      const t2 = h('input', { type: 'text', maxlength: 200, placeholder: '선생님 질문에 대답해 보세요', 'aria-label': '선생님 질문에 대답하기', onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) send(); } }), m2 = voiceButton(t2, { label: '말로 대답' });
      function send() { const v = t2.value.trim(); if (!v) { U.toast('대답을 말하거나 써 주세요.', 'bad'); return; } if (m2.stop) m2.stop(); ask(v); }
      return h('div', { class: 'replybox' }, m2, t2, h('button', { class: 'btn sm', onclick: send }, '대답하기'));
    }
    analyze(); A.ping();
    const el = h('div', { class: 'coach-panel' }, consentBox(), h('div', { class: 'microw' }, mic, h('span', { class: 'muted' }, '말하거나 아래에 써요')), chips, ta, warn, bubble, go, out);
    el.wake = wake; el.destroy = () => { dead = true; clearTimeout(idle); if (mic.stop) mic.stop(); hush(); };
    return el;
  }

  /* 연산판·블록코딩 등에서 띄우는 창 */
  function modal(o) {
    const back = h('div', { class: 'coach-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'AI 풀이 코치' });
    const prev = o.preview ? h('div', { class: 'cm-img' }, o.preview) : null; let ov = null;
    const pn = panel(Object.assign({}, o, { onMarks: (l) => { if (ov) ov.remove(); ov = prev && o.markable !== false ? MD.wb.overlay(l) : null; if (ov) prev.append(ov); }, onRetry: () => { close(); o.onRetry && o.onRetry(); } }));
    function close() { pn.destroy(); back.remove(); document.removeEventListener('keydown', esc); }
    const esc = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', esc);
    back.append(h('div', { class: 'card cm' }, h('div', { class: 'row' }, h('h3', { style: { margin: 0 } }, 'AI 풀이 코치'), h('span', { class: 'grow' }), h('button', { class: 'btn w sm', onclick: close, 'aria-label': '닫기' }, '✕ 닫기')),
      h('p', { class: 'ptext' }, o.p.text), prev ? h('div', { class: 'cm-prev' }, h('small', { class: 'muted' }, '내가 쓴 풀이'), prev) : null, pn, settings()));
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    document.body.append(back);
    return close;
  }

  MD.coach = { addLog, rubricBars, panel, modal, settings, consentBox, feedbackCard, voiceButton, readLog, csv, listen, speak };

  /* ================= 페이지: AI 풀이 코치 ================= */
  MD.pages.coach = {
    title: 'AI 풀이 코치',
    render(root, params) {
      let grade = +params.grade || MD.state.grade || 2, domain = params.domain || (MD.state.domain === 'all' ? 'num' : MD.state.domain) || 'num', p = null, wb = null, pn = null, tab = params.tab || 'solve', rp = null;
      const wrap = h('div', { class: 'coach' }); root.append(wrap);
      const cleanup = () => { if (wb) wb.destroy(); if (pn) pn.destroy(); if (rp) rp.stop(); wb = pn = rp = null; };
      function newP() { p = P.make({ grade, domain: domain === 'all' ? undefined : domain, avoid: p && p.tpl }); draw(); }
      function draw() {
        cleanup(); const body = h('div');
        wrap.replaceChildren(MD.ui.head('coach', 'AI 풀이 코치', '손으로 풀고 말로 설명하면, 푸는 동안 바로 살펴보고 어떻게 생각했는지 함께 이야기해요. 정답만 알려 주지는 않아요.'),
          h('div', { class: 'tabsmall' }, [['solve', '풀어 보기'], ['log', '풀이 기록·재생']].map(([k, t]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; draw(); } }, t))), body);
        if (tab === 'log') return logView(body);
        body.append(h('div', { class: 'card tl-card row' }, h('b', null, '학년'), MD.ui.gradeChips(grade, (g) => { grade = g; MD.state.grade = g; MD.saveState(); newP(); }), MD.ui.domainChips(domain, (d) => { domain = d; newP(); }, false), h('span', { class: 'grow' }), h('button', { class: 'btn w', onclick: newP }, '새 문제')));
        const card = h('div', { class: 'card problem', style: { '--c': S.GRADE_COLOR[p.grade] } }, h('div', { class: 'prow' }, h('span', { class: 'pbadge' }, p.grade + '학년'), h('span', { class: 'pdom' }, S.DOMAINS[p.domain].name), h('span', { class: 'grow' }), p.std.map((c) => h('span', { class: 'pill' }, c))), h('p', { class: 'ptext' }, C.hlText(p.text, [])), p.figure ? h('div', { class: 'pfig', html: MD.fig.render(p.figure) }) : null);
        wb = MD.wb.create({ height: 380, grid: false, placeholder: '여기에 풀이를 손으로 써 보세요 (식, 세로식, 그림 모두 좋아요)', onChange: () => pn.wake() });
        pn = panel({ p, wb, getImage: () => (wb.isEmpty() ? null : wb.toDataURL()), getTyped: () => '', onMarks: (l) => wb.marks(l), onNext: newP });
        body.append(h('div', { class: 'coach-grid' }, h('div', { class: 'cg-l' }, card, wb.el), h('div', { class: 'card cg-r' }, h('h3', null, '내 생각 말하기'), pn)), selfCheck(), settings());
      }
      /* AI 없이도: 최종 답 직접 입력해 확인 */
      function selfCheck() {
        const fin = C.finalInput(p, { onSubmit: chk }), res = h('div');
        function chk() { const r = P.checkFinal(p, fin.read()); res.replaceChildren(r.ok ? h('div', { class: 'msg ok' }, '정답이에요! ' + p.sentenceDone + (p.explain ? ' ' + p.explain : '')) : h('div', { class: 'msg bad' }, r.msg)); if (r.ok) U.store.record(p.std, p.grade, true); }
        return h('details', { class: 'card', style: { marginTop: '14px' } }, h('summary', null, '내 답이 맞는지 바로 확인하기 (AI 없이)'), h('div', { class: 'finwrap' }, fin), h('button', { class: 'btn sm', onclick: chk }, '확인'), res);
      }
      function logView(body) {
        const L = readLog().slice().reverse(), R = load(RPL), vv = { correct: '정답', partly: '거의', incorrect: '다시', unclear: '불명확' };
        const rb = L.filter((l) => l.rubric), avg = Object.fromEntries(RUBRIC.map(([k]) => { const a = rb.map((l) => l.rubric[k]).filter(Boolean); return [k, a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0]; }));
        const slot = h('div');
        const open = (id) => { if (rp) rp.stop(); const r = R.find((x) => x.id === id); rp = MD.wb.replay(r); slot.replaceChildren(h('div', { class: 'card' }, h('p', { class: 'ptext' }, r.text), rp.el)); slot.scrollIntoView({ block: 'nearest' }); };
        body.append(h('p', { class: 'muted' }, '이 기기에서 AI 코치로 푼 기록이에요. 필기 재생은 최근 12개까지 이 기기에만 저장되고 서버로 보내지 않아요. (목소리는 녹음하지 않고, 글로 바뀐 말만 남아요.)'), h('div', { class: 'row' }, h('button', { class: 'btn sm', disabled: !L.length || null, onclick: csv }, 'CSV 내려받기'), h('button', { class: 'btn w sm', disabled: !L.length || null, onclick: () => { if (confirm('풀이 기록과 재생을 모두 지울까요?')) { try { localStorage.removeItem(LOG); localStorage.removeItem(RPL); } catch (e) {} draw(); } } }, '기록 지우기')),
          rb.length ? h('div', { class: 'card', style: { margin: '12px 0' } }, h('h3', null, `최근 ${rb.length}번의 평균`), rubricBars(avg)) : '', slot,
          L.length ? h('div', { style: { overflowX: 'auto', marginTop: '12px' } }, h('table', { class: 'map' }, h('thead', null, h('tr', null, ['날짜', '학년', '문제', '판정', '사고 과정', '재생'].map((t) => h('th', null, t)))), h('tbody', null, L.map((l) => h('tr', null, h('td', null, new Date(l.t).toLocaleDateString('ko-KR')), h('td', null, l.grade), h('td', null, l.text), h('td', null, vv[l.verdict] || l.verdict), h('td', null, l.thinking || '', MD.state.teacher && l.note ? h('div', { class: 'fbn' }, l.note, l.mis ? ' · 오개념: ' + l.mis : '') : null), h('td', null, l.id && R.some((x) => x.id === l.id) ? h('button', { class: 'btn w sm', onclick: () => open(l.id) }, '▶ 보기') : '')))))) : h('p', { class: 'muted' }, '아직 기록이 없어요.'));
      }
      newP();
      return cleanup;
    },
  };
})();
