/* AI 연결 클라이언트 — 서버리스 함수(/api/ai)를 통해서만 호출합니다. (API 키는 브라우저에 없습니다) */
window.MD = window.MD || {};
(function () {
  const KEY = 'mathdoctor3.ai.v1';
  const cfg = Object.assign({ endpoint: '/api/ai', code: '', consent: false, mock: false, live: true, tts: false, keep: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  if (/[?&]mockai=1/.test(location.search + location.hash)) cfg.mock = true; // 시연·점검용 (가짜 응답)
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, cfg, { mock: false }))); } catch (e) {} };
  let status = null;

  /* 기기 ID: 이름 같은 개인정보가 아닌 무작위 문자열이에요. 기기별 하루 사용 횟수 제한에만 써요. */
  if (!cfg.device) { cfg.device = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join(''); save(); }
  /* 선생님이 나눠 준 링크로 학급 코드 전달: …/index.html?code=XXXX#/coach  (주소창에서는 바로 지워요) */
  (function () {
    const m = /[?&]code=([^&#]+)/.exec(location.search + location.hash); if (!m) return;
    cfg.code = decodeURIComponent(m[1]).trim(); save();
    try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])code=[^&]*&?/, '$1').replace(/[?&]$/, '') + location.hash.replace(/([?&])code=[^&]*&?/, '$1').replace(/[?&]$/, '')); } catch (e) {}
  })();

  async function call(payload) {
    const res = await fetch(cfg.endpoint, { method: 'POST', headers: { 'content-type': 'application/json', 'x-class-code': cfg.code || '', 'x-device': cfg.device }, body: JSON.stringify(payload) }).catch(() => null);
    if (!res) throw new Error('AI 서버에 연결하지 못했어요. 인터넷이나 서버 주소를 확인해 주세요.');
    let j = null; try { j = await res.json(); } catch (e) {}
    if (j && typeof j.remaining === 'number') MD.ai.remaining = j.remaining;
    if (!res.ok || !j || j.error) throw new Error((j && j.message) || 'AI 응답을 받지 못했어요. (' + res.status + ')');
    return j;
  }
  /* 한 줄에 JSON 하나씩 흘러오는 응답 읽기 (쓰는 대로 화면에 보여 주기) */
  async function callStream(payload, onPart) {
    const res = await fetch(cfg.endpoint, { method: 'POST', headers: { 'content-type': 'application/json', 'x-class-code': cfg.code || '', 'x-device': cfg.device }, body: JSON.stringify(Object.assign({ stream: true }, payload)) }).catch(() => null);
    if (!res) throw new Error('AI 서버에 연결하지 못했어요. 인터넷이나 서버 주소를 확인해 주세요.');
    if (!/ndjson/.test(res.headers.get('content-type') || '') || !res.body) { const j = await res.json().catch(() => null); if (!res.ok || !j || j.error) throw new Error((j && j.message) || 'AI 응답을 받지 못했어요. (' + res.status + ')'); return j; }
    const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '', fin = null;
    const line = (l) => { if (!l.trim()) return; const o = JSON.parse(l); if (o.t === 'part') onPart && onPart(o); else if (o.t === 'error') throw new Error(o.message); else if (o.t === 'done') fin = o; };
    for (;;) { const { done, value } = await rd.read(); if (value) buf += dec.decode(value, { stream: true }); const ls = buf.split('\n'); buf = ls.pop(); ls.forEach(line); if (done) { line(buf); break; } }
    if (!fin) throw new Error('AI 응답이 중간에 끊겼어요. 다시 시도해 주세요.');
    if (typeof fin.remaining === 'number') MD.ai.remaining = fin.remaining;
    return fin;
  }
  const norm = (s) => String(s == null ? '' : s).replace(/[−–—]/g, '-').replace(/[xX*]/g, '×').replace(/[\s,]/g, '');

  MD.ai = {
    cfg, save, remaining: null,
    /* 서버 상태 확인: {ok, configured, needsCode, model} 또는 {offline:true} */
    async ping() {
      if (cfg.mock) return (status = { ok: true, configured: true, mock: true });
      try { const r = await fetch(cfg.endpoint, { method: 'GET' }); status = r.ok ? await r.json() : { offline: true }; } catch (e) { status = { offline: true }; }
      return status;
    },
    ready() { return !!(cfg.mock || (status && status.configured && cfg.code)); },
    status: () => status,

    /* 손글씨 판독. truth 는 mock 모드에서만 쓰이고 서버로는 보내지 않아요. */
    async read(image, truth) {
      if (cfg.mock) return mockRead(truth);
      return call({ task: 'read', image });
    },
    /* 풀이 과정 피드백 (onPart: 쓰는 중인 글을 받는 함수) */
    async coach(o, onPart) {
      if (cfg.mock) return mockCoach(o, onPart);
      return callStream(Object.assign({ task: 'coach' }, o), onPart);
    },
    /* 푸는 도중 멈췄을 때의 한 문장 힌트 */
    async nudge(o) {
      if (cfg.mock) return new Promise((ok) => setTimeout(() => ok({ ok: true, mock: true, need_hint: true, tone: 'next', hint: '(시연용) 일의 자리부터 차례로 더해 볼까요?' }), 400));
      return call(Object.assign({ task: 'nudge' }, o));
    },
    norm,
  };

  /* ---------- 시연용 가짜 응답 (서버·키 없이 화면을 확인할 때만) ---------- */
  function mockRead(t) {
    t = t || {};
    return new Promise((ok) => setTimeout(() => ok({ ok: true, mock: true, legible: true, lines: t.lines || [], operator: t.op || null, numbers: t.numbers || [], answer: t.answer == null ? null : String(t.answer), carry: [], unit: null, note: '시연용 가짜 판독' }), 500));
  }
  async function mockCoach(o, onPart) {
    const p = o.problem, ex = (o.explanation || '') + (o.dialog || []).filter((d) => d.role === 'student').map((d) => d.text).join(' '), good = /맞|왜냐|그래서|일의|받아올림|먼저|때문/.test(ex);
    const fb = '(시연용 가짜 피드백) 식을 세로로 자릿값에 맞춰 쓴 점이 좋아요. 같은 자리끼리 계산했는지 한 번 더 살펴볼까요?', th = '(시연용) 일의 자리부터 차근차근 계산한 것으로 보여요.';
    for (let i = 8; i < fb.length; i += 8) { onPart && onPart({ thinking: th, feedback: fb.slice(0, i) }); await new Promise((r) => setTimeout(r, 40)); }
    return { ok: true, mock: true, verdict: good ? 'correct' : 'partly', read_answer: p && p.answer != null ? String(p.answer) : null, strengths: ['계산 과정을 차례로 적었어요'], thinking: th, misconception: null, feedback: fb, hint_question: '일의 자리 계산에서 10이 넘었을 때 그 10을 어디로 보냈나요?', teacher_note: '(시연용) 절차는 이해, 받아올림 설명 확인 필요',
      rubric: { understand: 4, strategy: 3, compute: good ? 4 : 2, explain: ex ? 3 : 0 }, marks: o.image ? [{ x: .12, y: .18, w: .3, h: .3, kind: 'good', note: '자리를 맞췄어요' }, { x: .5, y: .5, w: .28, h: .3, kind: 'check', note: '여기를 다시 볼까요?' }] : [] };
  }
})();
