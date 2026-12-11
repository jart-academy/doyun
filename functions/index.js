/* 도윤 시간표 — 변경 알림 서버 함수
   가족이 휴원·임시 변경·메모·일정 추가를 등록하면,
   등록한 사람을 뺀 나머지 가족 휴대폰으로 푸시 알림을 보내요. */
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const { getAuth } = require('firebase-admin/auth');

initializeApp();
const APP_URL = 'https://jart-academy.github.io/doyun/';

// 수업 id → 이름 (index.html의 WEEK와 맞춰 두세요. 없어도 알림은 가요)
const CLASS = {
  eng1: '🔤 영어1', eng2: '🔤 영어2', eng3: '🔤 영어3', read: '📚 독서', vio: '🎻 바이올린',
  hist: '🏯 국사', kor: '✏️ 국어', vioP: '🎻 바이올린 연습', base1: '⚾ 야구1', math: '🧮 수학', base2: '⚾ 야구2'
};
const DN = ['일', '월', '화', '수', '목', '금', '토'];
const day = s => { const [y, m, d] = String(s).split('-').map(Number); if (!y) return ''; return `${m}/${d}(${DN[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`; };
const tm = t => { if (!/^\d{2}:\d{2}$/.test(t || '')) return ''; const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(m).padStart(2, '0')}`; };

function describe(c) {
  const cls = CLASS[c.c] || '수업';
  if (c.kind === 'off') return `${cls} ${day(c.date)} 휴원`;
  if (c.kind === 'move') return `${cls} ${day(c.from)} → ${day(c.date)} ${tm(c.start)} 임시 변경`;
  if (c.kind === 'add') return `📌 ${c.title || '추가 일정'} ${day(c.date)} ${tm(c.start)} 추가`;
  if (c.kind === 'memo') return `${cls} ${day(c.date)} 메모`;
  return '시간표 변경';
}

exports.notifyChange = onDocumentCreated({ document: 'changes/{id}', region: 'asia-northeast3' }, async (event) => {
  const c = event.data && event.data.data();
  if (!c) return;
  const db = getFirestore();
  const snap = await db.collection('tokens').get();
  // ▼ 등록한 사람(by) 본인 계정의 휴대폰은 빼고 보냄
  const targets = snap.docs.filter(d => d.get('uid') && d.get('uid') !== c.by).map(d => d.id);
  if (!targets.length) return;

  let who = '가족';
  try { const u = await getAuth().getUser(c.by); who = u.displayName || (u.email || '').split('@')[0] || who; } catch (e) {}

  const body = describe(c) + (c.note ? ` · ${String(c.note).slice(0, 80)}` : '');
  const res = await getMessaging().sendEachForMulticast({
    tokens: targets,
    data: { title: `🚌 ${who}님이 시간표를 바꿨어요`, body, url: APP_URL, tag: `chg-${event.params.id}` },
    webpush: { headers: { Urgency: 'high', TTL: '86400' }, fcmOptions: { link: APP_URL } }
  });

  // 더 이상 쓰지 않는 휴대폰(앱 삭제·알림 끔)의 주소는 정리
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error && r.error.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token' || code === 'messaging/invalid-argument') dead.push(targets[i]);
  });
  await Promise.all(dead.map(t => db.collection('tokens').doc(t).delete().catch(() => {})));
});
