/* 콘텐츠랩스 견적(PM 검토 화면 앱) — 푸시 알림 받기
 * 견적 서버가 보낸 알림을 휴대폰에 띄우고, 누르면 그 견적 검토 화면을 엽니다.
 * 화면·자료를 저장해 두지(캐시) 않습니다. 검토 화면은 항상 최신으로 열립니다. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: '콘텐츠랩스 견적', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '콘텐츠랩스 견적', {
    body: d.body || '',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    icon: '/assets/img/app/icon-192.png',
    badge: '/assets/img/app/badge-96.png',
    data: { url: d.url || '/admin.html' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/admin.html';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).pathname === '/admin.html') { await w.focus(); try { await w.navigate(url); } catch (err) { /* */ } return; }
    }
    await self.clients.openWindow(url);
  })());
});
