// 한국세차 앱 껍데기: 시작 화면만 기기에 보관 (고객 정보·전화번호는 보관하지 않음)
const C = 'chagok-shell-v15';
const SHELL = ['./', './index.html', './manifest.webmanifest', './chagok-green-192.png', './badge-96.png', './chagok-green-512.png', './chagok-green-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== 'chagok-push').map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;   // 구글 앱(데이터)은 건드리지 않음
  // 시작 화면은 기기에 보관된 것을 바로 보여 주고(흰 화면 없음), 새 버전은 뒤에서 받아 다음번에 씀
  e.respondWith(caches.open(C).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit || c.match('./index.html'));
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })));
});

// 앱 알림: 알림 내용은 싣지 않고 '왔다'는 신호만 옴 → 앱에서 마지막 알림 문구를 가져와 보여 줌
// 여러 개가 한꺼번에 오면 아직 안 보여 준 것을 모두 보여 줌
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let L = [];
    try {
      const c = await caches.open('chagok-push'), r = await c.match('./push-cfg'), cfg = r ? await r.json() : null;
      if (cfg && cfg.key) {
        const j = await (await fetch(cfg.app + '?pl=' + encodeURIComponent(cfg.key), { cache: 'no-store' })).json();
        const all = (j.list && j.list.length ? j.list : [j]).filter(m => m && m.body);
        const sr = await c.match('./push-seen'), seen = sr ? Number(await sr.text()) || 0 : 0;
        L = all.filter(m => (m.at || 0) > seen && Date.now() - (m.at || 0) < 864e5);
        if (!L.length && all.length) L = all.slice(-1);
        if (L.length) await c.put('./push-seen', new Response(String(Math.max(seen, ...L.map(m => m.at || 0)))));
      }
    } catch (x) {}
    if (!L.length) L = [{ title: '차곡차곡', body: '새 알림이 있습니다. 눌러서 앱을 열어 주세요.', at: Date.now() }];
    // icon: 알림창 안의 큰 그림(색 있음), badge: 맨 위 상태줄의 작은 그림(안드로이드가 흰색 한 가지로만 그림)
    for (const m of L) await self.registration.showNotification(m.title || '차곡차곡', { body: m.body, icon: './chagok-green-192.png', badge: './badge-96.png', tag: 'chagok-' + (m.at || Date.now()), renotify: true, data: { url: './' } });
    await tell();
  })());
});
// 열려 있는 앱에 새 일정을 바로 받아 오라고 알림
async function tell() { for (const w of await clients.matchAll({ type: 'window', includeUncontrolled: true })) w.postMessage({ chagok: 'refresh' }); }
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async ws => {
    for (const w of ws) if ('focus' in w) { await tell(); return w.focus(); }
    return clients.openWindow('./');
  }));
});
