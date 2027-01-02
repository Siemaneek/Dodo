/* Powiadomienia push na tym urządzeniu (zaplecze: cloudflare/src/push.js, odbiór: admin/sw.js) */
const KEY = 'dodo-push-id';
export const pushId = () => localStorage.getItem(KEY);
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const registration = async () => { await navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' }); return navigator.serviceWorker.ready; };
const deviceName = () => { const u = navigator.userAgent, os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iPhone' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Linux'; return `${os} · ${/Edg/.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox/.test(u) ? 'Firefox' : /Chrome/.test(u) ? 'Chrome' : 'Safari'}`; };

async function connect(api) {
	const reg = await registration(), { key } = await api('push/key');
	let sub = await reg.pushManager.getSubscription();
	// serwer ma nowy klucz (np. po odtworzeniu bazy): stara zgoda byłaby głucha, więc zakładamy ją od nowa
	if (sub && sub.options?.applicationServerKey && b64u(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; }
	sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
	const { id } = await api('push/on', { sub: sub.toJSON(), device: deviceName() });
	localStorage.setItem(KEY, id);
	return id;
}
export async function pushOn(api) {
	const p = await Notification.requestPermission();
	if (p !== 'granted') throw new Error(p === 'denied' ? 'Powiadomienia są zablokowane. Włącz je w ustawieniach telefonu: Aplikacje → Panel Dodo → Powiadomienia (w przeglądarce: kłódka przy adresie → Powiadomienia).' : 'Bez zgody na powiadomienia telefon ich nie pokaże. Spróbuj jeszcze raz i wybierz „Zezwól”.');
	return connect(api);
}
export async function pushOff(api) {
	const id = pushId();
	if (id) await api('push/off', { id });
	localStorage.removeItem(KEY);
	const reg = await navigator.serviceWorker.getRegistration('/admin/');
	await (await reg?.pushManager.getSubscription())?.unsubscribe();
}
// przy każdym wejściu do panelu: odśwież zgłoszenie (adres urządzenia i sesja mogły się zmienić)
export async function pushRefresh(api) {
	if (!pushSupported() || !pushId()) return;
	if (Notification.permission === 'granted') await connect(api); else await pushOff(api);
}
// rozmowa otwarta w panelu: jej powiadomienie znika z ekranu
export async function pushClear(tag) {
	if (!pushSupported() || !pushId()) return;
	const reg = await navigator.serviceWorker.getRegistration('/admin/');
	(await reg?.getNotifications({ tag }) || []).forEach(n => n.close());
}
