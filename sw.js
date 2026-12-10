/* 도윤 시간표 서비스 워커
   - 화면 파일(index.html 등): 인터넷이 되면 항상 새로 받고, 안 되면 저장해 둔 것을 보여 줌
   - 폰트·Firebase 라이브러리: 한 번 받으면 저장해 두고 씀
   - 가족 공유 데이터(Firestore)·로그인: 여기서 건드리지 않음 (Firebase가 직접 오프라인 처리)
   파일 목록을 바꾸면 VERSION 숫자를 올려 주세요. */
const VERSION = 'doyun-v2';
const SHELL = ['./', './index.html', './manifest.json', './firebase-config.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];
const LIBS = ['https://www.gstatic.com/firebasejs/', 'https://fonts.googleapis.com/', 'https://fonts.gstatic.com/'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin){
    // 내 파일: 네트워크 먼저 → 실패하면 저장본
    e.respondWith(fetch(req).then(res => {
      if (res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch:true}).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
    return;
  }
  if (LIBS.some(p => req.url.startsWith(p))){
    // 라이브러리·폰트: 저장본 먼저
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque'){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
