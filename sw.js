// 한국세차 앱 껍데기: 시작 화면만 기기에 보관 (고객 정보·전화번호는 보관하지 않음)
const C = 'chagok-shell-v13';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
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
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let t = '차곡차곡', b = '새 알림이 있습니다. 눌러서 앱을 열어 주세요.', at = 0;
    try {
      const c = await caches.open('chagok-push'), r = await c.match('./push-cfg'), cfg = r ? await r.json() : null;
      if (cfg && cfg.key) {
        const j = await (await fetch(cfg.app + '?pl=' + encodeURIComponent(cfg.key), { cache: 'no-store' })).json();
        if (j && j.body) { t = j.title || t; b = j.body; at = j.at || 0; }
      }
    } catch (x) {}
    await self.registration.showNotification(t, { body: b, icon: './icon-192.png', badge: './icon-192.png', tag: 'chagok-' + (at || Date.now()), renotify: true, data: { url: './' } });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('focus' in w) return w.focus();
    return clients.openWindow('./');
  }));
});
