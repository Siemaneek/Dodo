/* Powiadomienia panelu (czat). Tylko to: panel niczego nie trzyma w pamięci podręcznej, więc zawsze działa najnowsza wersja ze strony. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const panels = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => new URL(c.url).pathname.startsWith('/admin/'));

self.addEventListener('push', e => e.waitUntil((async () => {
	let m = {}; try { m = e.data.json(); } catch (_) { /* powiadomienie bez treści */ }
	// panel jest właśnie na ekranie: zamiast powiadomienia systemu pokaże komunikat u siebie (próbne zawsze idzie przez system)
	const seen = m.g === 'proba' ? null : (await panels()).find(c => c.visibilityState === 'visible');
	if (seen) return seen.postMessage({ kind: 'push', msg: m });
	await self.registration.showNotification(m.t || 'Dodos Company', { body: m.b || 'Nowa wiadomość w panelu.', tag: m.g || 'panel', renotify: true, icon: '/images/brand/icon-192.png', badge: '/admin/znaczek.png', lang: 'pl', vibrate: [120, 60, 120], data: { u: m.u || '/admin/' } });
})()));

self.addEventListener('notificationclick', e => {
	e.notification.close();
	const to = new URL(e.notification.data?.u || '/admin/', self.location.origin);
	if (to.origin !== self.location.origin || !to.pathname.startsWith('/admin/')) return;
	e.waitUntil((async () => {
		// otwarty panel tylko przełączamy na rozmowę — bez przeładowania, żeby nie zgubić rozpoczętej edycji
		const open = (await panels())[0];
		if (open) { open.postMessage({ kind: 'open', hash: to.hash }); try { return await open.focus(); } catch (_) { /* niżej otworzymy nowe okno */ } }
		return self.clients.openWindow(to.href);
	})());
});
