// Powiadomienia push o czacie na telefony i komputery zespołu (aplikacja panelu na Androida i sam panel w przeglądarce).
// Standard Web Push: bez konta Firebase i bez ustawień w Cloudflare. Serwer sam zakłada parę kluczy VAPID i trzyma ją w bazie (kv → vapid).
// Treść powiadomienia jest szyfrowana dla konkretnego urządzenia (RFC 8291), więc firma dostarczająca powiadomienia (np. Google) jej nie odczyta.
// Kto dostaje: urządzenia, na których ktoś z dostępem do czatu włączył powiadomienia. Wylogowanie albo wyłączenie konta panelu od razu je ucina.
import { now, sha256, json, err, body, rateOk, clean, sameOrigin } from './util.js';
import { isSessionToken, ensurePanel } from './panel.js';

const KEEP_DAYS = 90, MAX_DEVICES = 20; // urządzenie, na którym nikt nie otworzył panelu przez 90 dni, przestaje dostawać powiadomienia (jak sesja panelu)
const SCHEMA = [
	`CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
	`CREATE TABLE IF NOT EXISTS push_subs (
		id TEXT PRIMARY KEY,
		endpoint TEXT NOT NULL,
		p256dh TEXT NOT NULL,
		auth TEXT NOT NULL,
		token_hash TEXT NOT NULL,
		session INTEGER NOT NULL DEFAULT 0,
		name TEXT NOT NULL DEFAULT '',
		device TEXT NOT NULL DEFAULT '',
		created_at INTEGER NOT NULL,
		seen_at INTEGER NOT NULL
	)`,
];
let ready = null;
const ensure = env => (ready ||= (async () => { await ensurePanel(env.DB); await env.DB.batch(SCHEMA.map(s => env.DB.prepare(s))); })().catch(e => { ready = null; throw e; }));

const te = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out; };
const EC = { name: 'ECDH', namedCurve: 'P-256' };

// serwer łączy się tylko ze znanymi dostawcami powiadomień — podany adres nie może skierować go nigdzie indziej
const HOSTS = [/^fcm\.googleapis\.com$/, /^jmt17\.google\.com$/, /^(.+\.)?push\.services\.mozilla\.com$/, /^.+\.notify\.windows\.com$/, /^(.+\.)?push\.apple\.com$/];
function goodEndpoint(s) {
	try { const u = new URL(s); return u.protocol === 'https:' && !u.port && !u.username && s.length < 1000 && HOSTS.some(h => h.test(u.hostname)); } catch { return false; }
}

/* ------------------------------------------------------------------ klucze i szyfrowanie */
async function vapid(env) {
	const read = async () => (await env.DB.prepare("SELECT v FROM kv WHERE k = 'vapid'").first())?.v;
	let v = await read();
	if (!v) {
		const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
		// dwa równoczesne pierwsze zapytania: wygrywa jeden zapis, a oba czytają tę samą parę
		await env.DB.prepare("INSERT OR IGNORE INTO kv (k, v) VALUES ('vapid', ?1)").bind(JSON.stringify({ pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) })).run();
		v = await read();
	}
	return JSON.parse(v);
}
async function vapidHeader(env, keys, endpoint) {
	const head = b64u(te.encode('{"typ":"JWT","alg":"ES256"}'));
	const claims = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: now() + 12 * 3600, sub: env.SITE_URL || 'https://dodoscompany.com' })));
	const { kty, crv, x, y, d } = keys.jwk;
	const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
	return `vapid t=${head}.${claims}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(`${head}.${claims}`)))}, k=${keys.pub}`;
}
async function hkdf(salt, ikm, info, len) {
	const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
	return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
// szyfrowanie treści: RFC 8291 + aes128gcm (RFC 8188), jeden rekord. „fixed” (klucze i sól) podają tylko testy — przykład z RFC
export async function encrypt(text, p256dh, auth, fixed) {
	const ua = unb64u(p256dh), uaKey = await crypto.subtle.importKey('raw', ua, EC, false, []);
	const as = fixed?.keys || await crypto.subtle.generateKey(EC, true, ['deriveBits']);
	const pub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey)), salt = fixed?.salt || crypto.getRandomValues(new Uint8Array(16));
	const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
	const ikm = await hkdf(unb64u(auth), shared, join(te.encode('WebPush: info\0'), ua, pub), 32);
	const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
	const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
	const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, join(te.encode(text), new Uint8Array([2]))));
	return join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, data);
}

/* ------------------------------------------------------------------ wysyłka */
async function deliver(env, keys, sub, msg) {
	const r = await fetch(sub.endpoint, {
		method: 'POST', redirect: 'manual',
		headers: { authorization: await vapidHeader(env, keys, sub.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' },
		body: await encrypt(JSON.stringify(msg), sub.p256dh, sub.auth),
	}).catch(() => null);
	// 404 i 410: aplikacja odinstalowana albo powiadomienia wyłączone w telefonie
	if (r && (r.status === 404 || r.status === 410)) await env.DB.prepare('DELETE FROM push_subs WHERE id = ?1').bind(sub.id).run();
	else if (r && !r.ok) console.warn('push', new URL(sub.endpoint).hostname, r.status);
	return r ? r.status : 0;
}
// tylko urządzenia, których właściciel nadal ma dostęp: konto panelu musi być włączone, a jego sesja ważna
const LIVE = `SELECT p.* FROM push_subs p WHERE p.seen_at > ?1 AND (p.session = 0 OR EXISTS
	(SELECT 1 FROM panel_sessions s JOIN panel_users u ON u.id = s.user_id WHERE s.token_hash = p.token_hash AND s.expires_at > ?2 AND u.active = 1))`;
export async function pushAll(env, msg) {
	await ensure(env);
	const subs = (await env.DB.prepare(LIVE + ' ORDER BY p.seen_at DESC LIMIT ' + MAX_DEVICES).bind(now() - KEEP_DAYS * 86400, now()).all()).results;
	if (!subs.length) return;
	const keys = await vapid(env);
	await Promise.all(subs.map(s => deliver(env, keys, s, msg).catch(e => console.error('push', e))));
}
export async function pushCron(env) {
	await ensure(env);
	await env.DB.prepare('DELETE FROM push_subs WHERE seen_at < ?1').bind(now() - KEEP_DAYS * 86400).run();
	await env.DB.prepare('DELETE FROM push_subs WHERE session = 1 AND token_hash NOT IN (SELECT token_hash FROM panel_sessions WHERE expires_at > ?1)').bind(now()).run();
}

/* ------------------------------------------------------------------ panel: włączanie, lista urządzeń, próba (me = osoba z dostępem do czatu) */
export async function handlePush(req, env, url, action, me) {
	await ensure(env);
	const db = env.DB, tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim(), hash = await sha256(tok);
	if (req.method === 'GET' && action === 'key') return json({ key: (await vapid(env)).pub });
	if (req.method !== 'POST') return err(405, 'zla_metoda');
	if (!sameOrigin(req, url)) return err(403, 'obce_zrodlo');
	const b = await body(req);
	if (action === 'on') {
		const s = b.sub || {};
		let ok = goodEndpoint(s.endpoint);
		try { ok = ok && unb64u(s.keys.p256dh).length === 65 && unb64u(s.keys.auth).length === 16; } catch { ok = false; }
		if (!ok) return err(400, 'zle_urzadzenie');
		const id = (await sha256(s.endpoint)).slice(0, 32);
		if (!(await db.prepare('SELECT 1 AS x FROM push_subs WHERE id = ?1').bind(id).first()) && (await db.prepare('SELECT COUNT(*) AS n FROM push_subs').first()).n >= MAX_DEVICES) return err(409, 'za_duzo_urzadzen');
		await db.prepare(`INSERT INTO push_subs (id, endpoint, p256dh, auth, token_hash, session, name, device, created_at, seen_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)
			ON CONFLICT(id) DO UPDATE SET p256dh = ?3, auth = ?4, token_hash = ?5, session = ?6, name = ?7, device = ?8, seen_at = ?9`)
			.bind(id, s.endpoint, s.keys.p256dh, s.keys.auth, hash, isSessionToken(tok) ? 1 : 0, me.name, clean(b.device, 40), now()).run();
		return json({ ok: true, id });
	}
	if (action === 'list') {
		const rows = await db.prepare(LIVE + ' ORDER BY p.created_at').bind(now() - KEEP_DAYS * 86400, now()).all();
		return json({ devices: rows.results.map(p => ({ id: p.id, name: p.name, device: p.device, created: p.created_at, seen: p.seen_at })) });
	}
	const sub = await db.prepare('SELECT * FROM push_subs WHERE id = ?1').bind(String(b.id || '')).first();
	if (action === 'off') {
		// konto panelu wyłącza tylko własne urządzenia, właściciel i osoby z kluczem GitHub — każde
		if (sub && isSessionToken(tok) && sub.token_hash !== hash) return err(403, 'nie_twoje');
		if (sub) await db.prepare('DELETE FROM push_subs WHERE id = ?1').bind(sub.id).run();
		return json({ ok: true });
	}
	if (action === 'test') {
		if (!sub || sub.token_hash !== hash) return err(404, 'nie_ma_urzadzenia');
		if (!(await rateOk(db, 'push_test:' + sub.id, 5, 60))) return err(429, 'za_szybko');
		const status = await deliver(env, await vapid(env), sub, { t: 'Powiadomienia działają', b: 'Tak zobaczysz nowe wiadomości z czatu na stronie.', u: '/admin/#powiadomienia', g: 'proba' });
		return status >= 200 && status < 300 ? json({ ok: true }) : err(502, 'nie_dostarczono', { status });
	}
	return err(404, 'nie_ma');
}
