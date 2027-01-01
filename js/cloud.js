/* 우리 반 기록 — 학급 코드와 번호로 들어온 학생의 학습 기록을 Supabase 에 저장해요.
   이름·손글씨·설명 글은 보내지 않아요. 들어오지 않으면 지금처럼 이 기기에만 저장돼요. */
window.MD = window.MD || {};
(function () {
  const U = MD.util, h = U.h, S = MD.std;
  /* 공개용 주소와 키(sb_publishable_...)만 넣어요. 비밀 키(sb_secret_...)는 절대 넣지 않아요. */
  const CFG = { url: 'https://lxlmzfsfjomdrhudktys.supabase.co', key: 'sb_publishable_Dshx1yi9P0lucLUUcP23Lw_pDhg0Eis' };
  const ME = 'mathdoctor3.class', QK = 'mathdoctor3.class.queue', TK = 'mathdoctor3.teacher';
  const get = (k, d, s) => { try { return JSON.parse((s || localStorage).getItem(k)) || d; } catch (e) { return d; } };
  const put = (k, v, s) => { try { v == null ? (s || localStorage).removeItem(k) : (s || localStorage).setItem(k, JSON.stringify(v)); } catch (e) {} };
  const MSG = { pin_format: '비밀번호는 숫자 4개로 써 주세요.', no_class: '학급 코드를 다시 확인해 주세요.', no_student: '우리 반에 없는 번호예요.', locked: '여러 번 틀려서 잠깐 쉬어야 해요. 10분 뒤에 다시 해 주세요.', bad_pin: '비밀번호가 맞지 않아요. 잊었으면 선생님께 말씀드려요.', bad_key: '학급 코드나 선생님 열쇠가 맞지 않아요.' };
  async function rpc(name, body) {
    let r, d; try { r = await fetch(CFG.url + '/rest/v1/rpc/' + name, { method: 'POST', headers: { 'content-type': 'application/json', apikey: CFG.key }, body: JSON.stringify(body), signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }); d = await r.json(); } catch (e) { throw new Error('인터넷 연결을 확인하고 다시 해 주세요.'); }
    if (!r.ok) throw new Error('기록 서버가 응답하지 않아요. 잠시 뒤에 다시 해 주세요.');
    if (d && d.error) throw Object.assign(new Error(MSG[d.error] || '저장하지 못했어요.'), { code: d.error });
    return d;
  }
  const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const x = Array.from(b, (v) => v.toString(16).padStart(2, '0')).join(''); return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20)].join('-'); };
  let busy = null, timer = 0;
  const cloud = (MD.cloud = {
    on: () => !!(CFG.url && CFG.key), me: () => get(ME, null), pending: () => get(QK, []).length, setup(c) { Object.assign(CFG, c); },
    /* 문제를 풀 때마다: 먼저 기기에 쌓아 두고, 인터넷이 되면 보내요 */
    add(std, grade, ok, miss) { const m = cloud.me(); if (!m || !cloud.on()) return; const q = get(QK, []); q.push({ k: m.token, v: { uid: uuid(), t: Date.now(), grade, ok: !!ok, std: std || [], miss: Array.from(new Set(miss || [])).slice(0, 6) } }); put(QK, q.slice(-500)); clearTimeout(timer); timer = setTimeout(cloud.flush, 1500); },
    flush() { return (busy = busy || send().finally(() => (busy = null))); },
    async join(code, no, pin) { const r = await rpc('md_join', { p_code: code, p_no: +no, p_pin: pin }); put(ME, { token: r.token, class: r.class, no: r.no }); return r; },
    async leave() { const m = cloud.me(); if (!m) return; await cloud.flush(); put(ME, null); if (!get(QK, []).some((x) => x.k === m.token)) rpc('md_leave', { p_token: m.token }).catch(() => {}); },
  });
  async function send() {
    if (!cloud.on()) return;
    for (let i = 0; i < 20; i++) {
      const q = get(QK, []); if (!q.length) return; const k = q[0].k, part = q.filter((x) => x.k === k).slice(0, 50), ids = new Set(part.map((x) => x.v.uid));
      const drop = (f) => put(QK, get(QK, []).filter((x) => !f(x)));
      try { await rpc('md_push', { p_token: k, p_items: part.map((x) => x.v) }); drop((x) => ids.has(x.v.uid)); }
      catch (e) { if (e.code === 'no_session') { drop((x) => x.k === k); const m = cloud.me(); if (m && m.token === k) put(ME, null); } else if (e.code === 'bad_items') drop((x) => ids.has(x.v.uid)); else return; }
    }
  }
  window.addEventListener('online', () => cloud.flush()); setTimeout(() => cloud.flush(), 3000);

  const field = (label, attrs) => { const i = h('input', Object.assign({ type: 'text', autocomplete: 'off', 'aria-label': label }, attrs)); return [i, h('label', { class: 'cl-f' }, h('span', null, label), i)]; };
  const off = () => h('div', { class: 'card' }, h('p', null, '아직 기록 서버가 연결되지 않았어요. 학습 기록은 이 기기에만 저장돼요.'));
  const fail = (box, e) => box.replaceChildren(h('div', { class: 'msg bad', role: 'alert' }, e.message));

  /* ---------- 학생: 우리 반 들어가기 ---------- */
  MD.pages.join = { title: '우리 반 들어가기', render(root) {
    root.append(MD.ui.head('board', '우리 반 들어가기', '학급 코드와 번호로 들어오면 푼 기록이 선생님께 전해져요.')); if (!cloud.on()) return void root.append(off());
    const box = h('div', { class: 'card cl-box' }), out = h('div'); root.append(box);
    (function draw() {
      const m = cloud.me(); out.replaceChildren();
      if (m) return box.replaceChildren(h('h2', null, `${m.class} ${m.no}번으로 들어왔어요`), h('p', { class: 'muted' }, cloud.pending() ? `아직 보내지 못한 기록이 ${cloud.pending()}개 있어요. 인터넷이 되면 자동으로 보내요.` : '문제를 풀면 기록이 자동으로 저장돼요.'), h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/board' }, '문제 풀러 가기'), h('button', { class: 'btn w', onclick: async (e) => { e.target.disabled = true; await cloud.leave(); draw(); } }, '나가기')), h('p', { class: 'muted' }, '여러 명이 함께 쓰는 기기라면 끝난 뒤에 꼭 [나가기]를 눌러요.'));
      const [c, cf] = field('학급 코드', { maxlength: 8, autocapitalize: 'characters' }), [n, nf] = field('번호', { inputmode: 'numeric', maxlength: 2 }), [p, pf] = field('비밀번호 (숫자 4개)', { inputmode: 'numeric', maxlength: 4, type: 'password' }), b = h('button', { class: 'btn', type: 'submit' }, '들어가기');
      box.replaceChildren(h('form', { class: 'cl-form', onsubmit: async (e) => { e.preventDefault(); if (!c.value.trim() || !/^\d+$/.test(n.value)) return fail(out, new Error('학급 코드와 번호를 써 주세요.')); b.disabled = true; try { await cloud.join(c.value, n.value, p.value); draw(); } catch (x) { fail(out, x); b.disabled = false; } } }, cf, nf, pf, b), out, h('p', { class: 'muted' }, '처음 들어올 때 쓴 숫자 4개가 내 비밀번호가 돼요. 생일이나 전화번호는 쓰지 마세요.'), h('p', { class: 'muted' }, '저장하는 것: 번호, 푼 때, 학년과 성취기준, 맞았는지, 실수 종류. 이름과 손글씨는 저장하지 않아요.'));
    })();
  } };

  /* ---------- 선생님: 우리 반 현황 ---------- */
  MD.pages.klass = { title: '우리 반 현황', render(root) {
    root.append(MD.ui.head('diagnose', '우리 반 현황', '번호별 학습량과 자주 하는 실수를 한눈에 봐요.')); if (!cloud.on()) return void root.append(off());
    const sv = get(TK, {}, sessionStorage), [c, cf] = field('학급 코드', { maxlength: 8, value: sv.c || '' }), [k, kf] = field('선생님 열쇠', { maxlength: 20, type: 'password', value: sv.k || '' }), days = h('select', { 'aria-label': '기간' }, [[7, '최근 7일'], [30, '최근 30일'], [120, '최근 4개월'], [365, '최근 1년']].map(([v, t]) => h('option', { value: v, selected: v === 30 || null }, t))), out = h('div');
    const pct = (a, n) => (n ? Math.round((a / n) * 100) + '%' : '-'), cred = () => ({ p_code: c.value, p_key: k.value });
    const act = async (q, fn, o) => { if (!confirm(q)) return; try { await rpc(fn, Object.assign(cred(), o)); load(); } catch (e) { alert(e.message); } };
    async function load() {
      out.replaceChildren(h('p', { class: 'muted' }, '불러오는 중이에요…')); let d; try { d = await rpc('md_report', Object.assign(cred(), { p_days: +days.value })); } catch (e) { return fail(out, e); }
      put(TK, { c: c.value, k: k.value }, sessionStorage); const tb = (hd, rows) => h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'map' }, h('thead', null, h('tr', null, hd.map((x) => h('th', null, x)))), h('tbody', null, rows)));
      const weak = d.std.filter((x) => x[1] >= 3).sort((a, b) => a[2] / a[1] - b[2] / b[1]).slice(0, 8);
      out.replaceChildren(h('h2', null, d.name), h('section', { class: 'sec' }, h('h3', null, '번호별'), tb(['번호', '푼 문제', '정답률', '자주 하는 실수', '마지막', ''], d.students.map((s) => h('tr', null, h('th', null, s.no + '번'), h('td', null, s.joined ? String(s.n) : '아직 안 들어옴'), h('td', null, pct(s.ok, s.n)), h('td', null, s.miss.map((m) => `${m[0]} ${m[1]}번`).join(', ') || '-'), h('td', null, s.last ? new Date(s.last).toLocaleDateString('ko-KR') : '-'), h('td', null, s.joined ? [h('button', { class: 'btn w sm', onclick: () => act(`${s.no}번의 비밀번호를 지울까요? 다음에 들어올 때 새로 정해요.`, 'md_reset_pin', { p_no: s.no }) }, '비밀번호 초기화'), ' ', h('button', { class: 'btn w sm', onclick: () => act(`${s.no}번의 기록을 모두 지울까요? 되돌릴 수 없어요.`, 'md_clear', { p_no: s.no }) }, '기록 삭제')] : null))))),
        h('section', { class: 'sec' }, h('h3', null, '우리 반이 자주 하는 실수'), d.miss.length ? tb(['실수', '횟수', '학생 수'], d.miss.map((m) => h('tr', null, h('th', null, m[0]), h('td', null, String(m[1])), h('td', null, m[2] + '명')))) : h('p', { class: 'muted' }, '아직 기록이 없어요.')),
        h('section', { class: 'sec' }, h('h3', null, '더 연습할 성취기준'), weak.length ? tb(['성취기준', '푼 문제', '정답률'], weak.map((x) => h('tr', null, h('th', null, MD.ui.stdLabel(x[0])), h('td', null, String(x[1])), h('td', null, pct(x[2], x[1]))))) : h('p', { class: 'muted' }, '성취기준마다 3문제 이상 풀면 나타나요.')),
        h('button', { class: 'btn w sm', onclick: () => act('우리 반 전체 기록을 모두 지울까요? 되돌릴 수 없어요.', 'md_clear', { p_no: null }) }, '학급 기록 모두 삭제'));
    }
    days.addEventListener('change', () => c.value && k.value && load());
    root.append(h('form', { class: 'card cl-form', onsubmit: (e) => { e.preventDefault(); load(); } }, cf, kf, days, h('button', { class: 'btn', type: 'submit' }, '현황 보기'), h('button', { class: 'btn w', type: 'button', onclick: () => { put(TK, null, sessionStorage); c.value = k.value = ''; out.replaceChildren(); } }, '닫기')), out); if (sv.c && sv.k) load();
  } };
})();
