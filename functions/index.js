/* 도윤 시간표 — 알림 서버 함수
   1) notifyChange : 가족이 휴원·임시 변경·메모·일정 추가를 등록하면,
                     등록한 사람을 뺀 나머지 가족 휴대폰으로 알림
   2) busReminder  : 그날 첫 일정 30분 전, 두 번째부터는 10분 전에 가족 모두에게 알림
                     (학원 차량이면 '탑승' 알림, 아빠 차면 '아빠 차 알림 받기'를 켠 휴대폰에 아빠 차 알림,
                      휴원이면 안 보내고, 임시 변경이면 바뀐 시간 기준, 추가 일정도 포함)
   3) notifyMessage: 가족 한마디를 보내면 보낸 사람을 뺀 가족에게 알림
                     (지난 한마디는 busReminder가 5분마다 지워요)
   기본 시간표는 앱과 같은 schedule.json 을 읽어요. */
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const { getAuth } = require('firebase-admin/auth');

initializeApp();
const REGION = 'asia-northeast3';
const APP_URL = 'https://jart-academy.github.io/doyun/';
const STEP_MIN = 5;        // 서버가 확인하는 간격 (분)

/* ── 시간표 (schedule.json) ── */
let cache = { at: 0, data: null };
async function schedule() {
  if (cache.data && Date.now() - cache.at < 10 * 60 * 1000) return cache.data;
  try {
    const r = await fetch(APP_URL + 'schedule.json', { headers: { 'cache-control': 'no-cache' } });
    if (r.ok) {
      const d = await r.json();
      if (Array.isArray(d.week) && d.week.length === 7 && d.academies) cache = { at: Date.now(), data: d };
    }
  } catch (e) { console.warn('schedule.json fetch failed', e.message); }
  return cache.data;
}
const classMap = sch => {
  const m = {};
  (sch ? sch.week : []).forEach((day, i) => day.forEach(it => { m[it.id] = { ...it, day: i }; }));
  return m;
};

/* ── 날짜·시간 도우미 (한국 시간, 서머타임 없음) ── */
const DN = ['일', '월', '화', '수', '목', '금', '토'];
const pad = n => String(n).padStart(2, '0');
const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const day = s => { const [y, m, d] = String(s).split('-').map(Number); if (!y) return ''; return `${m}/${d}(${DN[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`; };
const tm = t => { if (!/^\d{2}:\d{2}$/.test(t || '')) return ''; const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${pad(m)}`; };
function seoulNow(date = new Date()) {
  const k = new Date(date.getTime() + 9 * 3600 * 1000);
  return {
    date: `${k.getUTCFullYear()}-${pad(k.getUTCMonth() + 1)}-${pad(k.getUTCDate())}`,
    idx: (k.getUTCDay() + 6) % 7,               // 0=월 … 6=일 (앱과 같음)
    min: k.getUTCHours() * 60 + k.getUTCMinutes()
  };
}

/* ── 알림 보내기 ── */
async function send(tokens, data) {
  if (!tokens.length) return;
  const db = getFirestore();
  const res = await getMessaging().sendEachForMulticast({
    tokens,
    data: { url: APP_URL, ...data },
    // notification 도 함께 넣어 아이폰(사파리)·안드로이드 모두에서 알림이 확실히 뜨게 함
    webpush: {
      headers: { Urgency: 'high', TTL: '3600' },
      notification: { title: data.title, body: data.body, icon: APP_URL + 'icons/icon-192.png', tag: data.tag },
      fcmOptions: { link: APP_URL }
    }
  });
  // 결과 기록 (Firebase 콘솔 → Functions → 로그에서 확인)
  const fails = res.responses.map((r, i) => r.error ? `${tokens[i].slice(0, 12)}…:${r.error.code}` : null).filter(Boolean);
  console.log(`[알림] ${data.title} | 성공 ${res.successCount} / 실패 ${res.failureCount}`, fails.join(' '));
  // 더 이상 쓰지 않는 휴대폰(앱 삭제·알림 끔)의 주소는 정리
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error && r.error.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token' || code === 'messaging/invalid-argument') dead.push(tokens[i]);
  });
  await Promise.all(dead.map(t => db.collection('tokens').doc(t).delete().catch(() => {})));
}

/* 1) 변경 등록 알림 — 등록한 사람 본인은 제외 */
exports.notifyChange = onDocumentCreated({ document: 'changes/{id}', region: REGION }, async (event) => {
  const c = event.data && event.data.data();
  if (!c) return;
  const db = getFirestore();
  const snap = await db.collection('tokens').get();
  const targets = snap.docs.filter(d => d.get('uid') && d.get('uid') !== c.by).map(d => d.id);
  if (!targets.length) return;

  let who = '가족';
  try { const u = await getAuth().getUser(c.by); who = u.displayName || (u.email || '').split('@')[0] || who; } catch (e) {}

  const cl = classMap(await schedule())[c.c];
  const cls = cl ? `${cl.e} ${cl.s}` : '수업';
  const what = c.kind === 'off' ? `${cls} ${day(c.date)} 휴원`
    : c.kind === 'move' ? `${cls} ${day(c.from)} → ${day(c.date)} ${tm(c.start)} 임시 변경`
    : c.kind === 'add' ? `📌 ${c.title || '추가 일정'} ${day(c.date)} ${tm(c.start)} 추가`
    : c.kind === 'memo' ? `${cls} ${day(c.date)} 메모` : '시간표 변경';
  const body = what + (c.note ? ` · ${String(c.note).slice(0, 80)}` : '');
  await send(targets, { title: `🚌 ${who}님이 시간표를 바꿨어요`, body, tag: `chg-${event.params.id}` });
});

/* 3) 가족 한마디 알림 — 보낸 사람 본인은 제외 */
exports.notifyMessage = onDocumentCreated({ document: 'messages/{id}', region: REGION }, async (event) => {
  const m = event.data && event.data.data();
  if (!m || !m.text) return;
  const snap = await getFirestore().collection('tokens').get();
  const targets = snap.docs.filter(d => d.get('uid') && d.get('uid') !== m.by).map(d => d.id);
  if (!targets.length) return;
  let who = String(m.name || '').slice(0, 40);
  if (!who) { try { const u = await getAuth().getUser(m.by); who = u.displayName || (u.email || '').split('@')[0]; } catch (e) {} }
  await send(targets, { title: `💬 ${who || '가족'}의 한마디`, body: String(m.text).slice(0, 60), tag: `msg-${event.params.id}` });
});

/* 지난 한마디 지우기 (앱은 시간이 지나면 이미 안 보여 줌, 저장소 정리용) */
async function cleanMessages(db) {
  const old = await db.collection('messages').where('exp', '<', Date.now()).limit(200).get();
  await Promise.all(old.docs.map(d => d.ref.delete().catch(() => {})));
}

/* 오늘 일정 목록 — 휴원·임시 변경·추가 일정 반영, 시작 시간 순 */
const FIRST_LEAD_MIN = 30;  // 그날 첫 일정: 몇 분 전에 알릴지
const NEXT_LEAD_MIN = 10;   // 두 번째부터: 몇 분 전에 알릴지
const T = /^\d{2}:\d{2}$/;
function dayList(sch, today, changes) {
  const cls = classMap(sch);
  const list = [];
  for (const it of sch.week[today.idx] || []) {
    const first = it.steps && it.steps[0];
    if (!first || !T.test(first[0])) continue;
    const cancelled = changes.some(c => c.c === it.id && ((c.kind === 'off' && c.date === today.date) || (c.kind === 'move' && c.from === today.date)));
    if (!cancelled) list.push({ key: `${it.id}`, it, how: first[2] || '', time: first[0], temp: null });
  }
  for (const c of changes) {
    if (c.date !== today.date || !T.test(c.start || '')) continue;
    if (c.kind === 'move' && cls[c.c]) {
      const it = cls[c.c];
      list.push({ key: `m-${c.id}`, it, how: it.steps[0][2] || '', time: c.start, temp: c });
    } else if (c.kind === 'add') {
      list.push({ key: `a-${c.id}`, it: { e: '📌', s: String(c.title || '추가 일정').slice(0, 30), steps: [[c.start, '시작', '']] }, how: '', time: c.start, temp: null, added: true });
    }
  }
  list.sort((x, y) => toMin(x.time) - toMin(y.time));
  // 첫 일정은 30분 전, 두 번째부터는 10분 전
  list.forEach((x, n) => { x.order = n; x.lead = n === 0 ? FIRST_LEAD_MIN : NEXT_LEAD_MIN; });
  return list;
}

/* 2) 일정 알림 — 5분마다 확인
   그날 첫 일정 30분 전, 두 번째·세 번째… 일정 10분 전에 가족 모두에게 알림
   (학원 차량이면 '탑승' 알림, 아빠 차면 아빠 차 알림을 켠 휴대폰에는 아빠 차 알림) */
// 매시 0·5·10…분에 맞춰 실행 (시계에 맞춰야 시작이 늦어져도 빠뜨리지 않음)
exports.busReminder = onSchedule({ schedule: `*/${STEP_MIN} * * * *`, timeZone: 'Asia/Seoul', region: REGION }, async () => {
  await cleanMessages(getFirestore()).catch(e => console.warn('cleanMessages', e.message));
  const sch = await schedule();
  if (!sch) return;
  const now = seoulNow();
  const db = getFirestore();
  const [a, b] = await Promise.all([
    db.collection('changes').where('date', '==', now.date).get(),
    db.collection('changes').where('from', '==', now.date).get()
  ]);
  const changes = [...a.docs, ...b.docs].map(d => ({ id: d.id, ...d.data() }));

  // 남은 시간이 (알림 시간 - 8분) ~ 알림 시간 사이면 보냄
  //  (실행이 조금 늦거나 한 번 건너뛰어도 걸리게 넉넉히, 같은 일정은 sent 기록으로 한 번만)
  const due = dayList(sch, now, changes).filter(x => {
    const left = toMin(x.time) - now.min;
    return left > x.lead - STEP_MIN - 3 && left <= x.lead;
  });
  if (!due.length) return;

  const docs = (await db.collection('tokens').get()).docs;
  const everyone = docs.map(d => d.id);
  const carSet = new Set(docs.filter(d => d.get('car') === true).map(d => d.id));   // 아빠 차 알림 켠 휴대폰
  for (const x of due) {
    if (!everyone.length) continue;
    const kind = x.how === 'bus' || x.how === 'car' ? x.how : 'cls';
    // 같은 일정은 한 번만 (서버가 다시 돌아도 중복 안 됨)
    try { await db.collection('sent').doc(`${kind}-${now.date}-${x.key}`).create({ at: new Date().toISOString() }); }
    catch (e) { continue; }
    const ac = x.added ? '' : ((sch.academies[x.it.a] || {}).n || '');
    const body = `${tm(x.time)} ${ac ? ac + ' · ' : ''}${x.it.e} ${x.it.s} ${x.it.steps[0][1]}` + (x.temp ? ' (임시 변경된 시간)' : '');
    const tag = `${kind}-${now.date}-${x.key}`;
    const plain = x.order === 0 ? `⏰ ${x.lead}분 뒤 오늘 첫 일정` : `⏰ ${x.lead}분 뒤 다음 일정`;
    if (kind === 'bus') {
      await send(everyone, { title: `🚌 ${x.lead}분 뒤 학원 차량 탑승`, body, tag });
    } else if (kind === 'car') {
      const car = everyone.filter(t => carSet.has(t)), rest = everyone.filter(t => !carSet.has(t));
      if (car.length) await send(car, { title: `🚗 ${x.lead}분 뒤 아빠 차로 등원`, body, tag });
      if (rest.length) await send(rest, { title: plain, body, tag });
    } else {
      await send(everyone, { title: plain, body, tag });
    }
  }
});
