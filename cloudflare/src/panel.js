// Konta panelu administracyjnego: e‑mail + JEDNORAZOWE hasło zakładane ręcznie przez właściciela strony.
// Hasło działa raz: po udanym logowaniu serwer je kasuje, a osoba zostaje zalogowana na tym urządzeniu (sesja odnawia się sama,
// wygasa po 90 dniach nieużywania). Na nowe urządzenie właściciel wydaje nowe hasło jednorazowe; niewykorzystane wygasa po 7 dniach.
// Po co: żeby ktoś z obsługi mógł wejść do panelu bez konta na GitHubie i bez własnego klucza.
// Jak: właściciel (zalogowany kluczem GitHub z prawami administratora repozytorium) dodaje w panelu e‑mail i hasło — hasło idzie raz
// na serwer i zostaje tu tylko jako skrót (PBKDF2‑SHA256 z solą). Osoba z kontem loguje się e‑mailem i hasłem, dostaje sesję na 7 dni,
// a panel rozmawia z GitHubem przez ten serwer (/api/panel/gh/…), który używa klucza z sekretu PANEL_GH_TOKEN.
// Pośrednik przepuszcza tylko to, czego panel potrzebuje, i pozwala zmieniać wyłącznie treść strony (dane, zdjęcia, strony HTML) —
// nie da się przez niego ruszyć kodu serwera, panelu, skryptów ani automatyzacji, a więc także dobrać się do sekretów.
import { now, randomId, sha256, json, err, body, rateOk, clean, sameOrigin, ipHash } from './util.js';

const SESSION_DAYS = 90, CODE_DAYS = 7, ITER = 100000, MIN_PASS = 10, MAX_PASS = 200;
const REPO = env => env.ADMIN_REPO || 'Siemaneek/Dodo';
const BRANCH = env => env.ADMIN_BRANCH || 'main';
const GH = env => (env.GITHUB_API || 'https://api.github.com').replace(/\/$/, '');
const SCHEMA = [
	`CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL)`,
	`CREATE TABLE IF NOT EXISTS panel_users (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		email TEXT NOT NULL UNIQUE,
		name TEXT NOT NULL DEFAULT '',
		salt TEXT NOT NULL,
		hash TEXT NOT NULL,
		iters INTEGER NOT NULL,
		active INTEGER NOT NULL DEFAULT 1,
		created_at INTEGER NOT NULL,
		created_by TEXT NOT NULL DEFAULT '',
		last_login INTEGER NOT NULL DEFAULT 0
	)`,
	`CREATE TABLE IF NOT EXISTS panel_sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
	`CREATE INDEX IF NOT EXISTS panel_sessions_user ON panel_sessions(user_id)`,
	// drzewa i commity, które pośrednik sam sprawdził — tylko takie wolno potem podpiąć pod gałąź
	`CREATE TABLE IF NOT EXISTS panel_ok (sha TEXT PRIMARY KEY, exp INTEGER NOT NULL, base TEXT NOT NULL DEFAULT '')`,
];
let ready = null;
const ensure = db => (ready ||= (async () => {
	await db.batch(SCHEMA.map(s => db.prepare(s)));
	// hasło jednorazowe: do kiedy można go użyć (0 = brak ważnego hasła)
	if (!(await db.prepare("SELECT 1 AS x FROM pragma_table_info('panel_users') WHERE name = 'code_exp'").first())) await db.prepare('ALTER TABLE panel_users ADD COLUMN code_exp INTEGER NOT NULL DEFAULT 0').run().catch(() => { });
	// na jakim stanie gałęzi powstało sprawdzone drzewo lub commit
	if (!(await db.prepare("SELECT 1 AS x FROM pragma_table_info('panel_ok') WHERE name = 'base'").first())) await db.prepare("ALTER TABLE panel_ok ADD COLUMN base TEXT NOT NULL DEFAULT ''").run().catch(() => { });
})().catch(e => { ready = null; throw e; }));

export const ensurePanel = db => ensure(db);

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function kdf(password, salt, iters) {
	const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
	return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: iters }, key, 256));
}
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const bearer = req => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
const emailOf = s => { const e = clean(s, 120).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : null; };
const passOk = p => typeof p === 'string' && p.length >= MIN_PASS && p.length <= MAX_PASS;
export const isSessionToken = t => /^dps_[\w-]{30,80}$/.test(t || '');

/* ------------------------------------------------------------------ kto pyta */
// konto panelu (sesja po zalogowaniu e‑mailem i hasłem)
const sessCache = new Map();
export async function sessionUser(req, env) {
	const t = bearer(req);
	if (!isSessionToken(t) || !env.DB) return null;
	const k = await sha256(t), hit = sessCache.get(k);
	if (hit && hit.t > Date.now()) return hit.u;
	await ensure(env.DB);
	const u = await env.DB.prepare('SELECT u.id, u.email, u.name, s.expires_at AS exp FROM panel_sessions s JOIN panel_users u ON u.id = s.user_id WHERE s.token_hash = ?1 AND s.expires_at > ?2 AND u.active = 1').bind(k, now()).first() || null;
	// używana sesja się odnawia (zapis najwyżej raz na dobę) — kto korzysta z panelu, nie zostanie wylogowany
	if (u && u.exp - now() < (SESSION_DAYS - 1) * 86400) await env.DB.prepare('UPDATE panel_sessions SET expires_at = ?1 WHERE token_hash = ?2').bind(now() + SESSION_DAYS * 86400, k).run().catch(() => { });
	if (sessCache.size > 500) sessCache.clear();
	sessCache.set(k, { u, t: Date.now() + 20e3 }); // krótko: wyłączenie konta ma działać prawie od razu
	return u;
}
// osoba zalogowana kluczem GitHub z prawem publikacji w repozytorium strony — tylko taka wydaje i odbiera przepustki;
// konta panelu (e‑mail + hasło jednorazowe) nie mają tu wstępu, nawet jeśli są zalogowane
const ownCache = new Map();
async function owner(req, env) {
	const tok = bearer(req);
	if (!tok || isSessionToken(tok)) return null;
	const k = await sha256(tok), hit = ownCache.get(k);
	if (hit && hit.t > Date.now()) return hit.who;
	const headers = { authorization: `Bearer ${tok}`, 'user-agent': 'dodos-panel', accept: 'application/vnd.github+json' };
	const [r, u] = await Promise.all([fetch(`${GH(env)}/repos/${REPO(env)}`, { headers }).catch(() => null), fetch(`${GH(env)}/user`, { headers }).catch(() => null)]);
	const repo = r && r.ok ? await r.json().catch(() => null) : null, user = u && u.ok ? await u.json().catch(() => null) : null;
	const who = repo?.permissions && (repo.permissions.push || repo.permissions.admin || repo.permissions.maintain) ? { login: clean(user?.login || 'GitHub', 60) } : null;
	if (ownCache.size > 200) ownCache.clear();
	ownCache.set(k, { who, t: Date.now() + 5 * 60e3 });
	return who;
}

/* ------------------------------------------------------------------ logowanie */
async function login(req, env, url) {
	if (!sameOrigin(req, url)) return err(403, 'obce_zrodlo');
	const db = env.DB, b = await body(req), email = emailOf(b.email), pass = typeof b.password === 'string' ? b.password : '';
	if (!email || !pass || pass.length > MAX_PASS) return err(400, 'zle_dane');
	// limity PRZED liczeniem skrótu hasła: zgadywanie ma być wolne i tanie dla serwera
	const ip = await ipHash(req, env, 'panel');
	if (!(await rateOk(db, 'pl_ip:' + ip, 12, 900)) || !(await rateOk(db, 'pl_em:' + (await sha256(email)).slice(0, 24), 6, 900))) return err(429, 'za_duzo_prob');
	const u = await db.prepare('SELECT * FROM panel_users WHERE email = ?1').bind(email).first();
	const live = u && u.active && u.hash && u.code_exp > now();
	// nieistniejące konto i zużyte hasło też liczą skrót — odpowiedź trwa tyle samo, więc nie zdradza, czy e‑mail jest w bazie
	const got = await kdf(pass, live ? u.salt : 'AAAAAAAAAAAAAAAAAAAAAA==', live ? u.iters : ITER);
	if (!live || !same(got, u.hash)) return err(401, 'zle_haslo');
	// hasło jednorazowe: kasujemy je warunkowo — dwa równoczesne logowania tym samym hasłem nie dadzą dwóch sesji
	const burn = await db.prepare("UPDATE panel_users SET hash = '', salt = '', code_exp = 0 WHERE id = ?1 AND hash = ?2").bind(u.id, u.hash).run();
	if (!burn.meta?.changes) return err(401, 'zle_haslo');
	const token = 'dps_' + randomId(32), exp = now() + SESSION_DAYS * 86400;
	await db.batch([
		db.prepare('INSERT INTO panel_sessions (token_hash, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)').bind(await sha256(token), u.id, now(), exp),
		db.prepare('UPDATE panel_users SET last_login = ?1 WHERE id = ?2').bind(now(), u.id),
		db.prepare('DELETE FROM panel_sessions WHERE expires_at < ?1').bind(now()),
	]);
	return json({ ok: true, token, email: u.email, name: u.name, expires: exp, github: !!env.PANEL_GH_TOKEN });
}

/* ------------------------------------------------------------------ konta (tylko właściciel) */
async function users(req, env, action) {
	const me = await owner(req, env);
	if (!me) return err(isSessionToken(bearer(req)) ? 403 : 401, 'tylko_wlasciciel');
	const db = env.DB;
	if (req.method === 'GET' && !action) {
		const rows = await db.prepare("SELECT id, email, name, active, created_at, created_by, last_login, CASE WHEN hash != '' AND code_exp > ?1 THEN code_exp ELSE 0 END AS code_exp, (SELECT COUNT(*) FROM panel_sessions s WHERE s.user_id = u.id AND s.expires_at > ?1) AS sessions FROM panel_users u ORDER BY email").bind(now()).all();
		// szybki test: czy klucz serwera do GitHuba działa i ma prawo zapisu
		let gh = 'brak';
		if (env.PANEL_GH_TOKEN) {
			const r = await fetch(`${GH(env)}/repos/${REPO(env)}`, { headers: { authorization: `Bearer ${env.PANEL_GH_TOKEN}`, 'user-agent': 'dodos-panel', accept: 'application/vnd.github+json' } }).catch(() => null);
			const j = r && r.ok ? await r.json().catch(() => null) : null;
			gh = j?.permissions?.push ? 'ok' : r && r.status === 401 ? 'zly' : j ? 'bez_zapisu' : 'blad';
		}
		return json({ github: gh, minPass: MIN_PASS, sessionDays: SESSION_DAYS, codeDays: CODE_DAYS, users: rows.results.map(u => ({ id: u.id, email: u.email, name: u.name, active: !!u.active, created: u.created_at, by: u.created_by, lastLogin: u.last_login, codeUntil: u.code_exp, sessions: u.sessions })) });
	}
	if (req.method !== 'POST') return err(405, 'zla_metoda');
	const b = await body(req);
	// próba: czy serwer mieści się w limicie czasu przy liczeniu skrótu hasła (to samo dzieje się przy każdym logowaniu)
	if (action === 'selftest') { const t0 = Date.now(); await kdf('proba-' + randomId(8), b64(crypto.getRandomValues(new Uint8Array(16))), ITER); return json({ ok: true, iters: ITER, ms: Date.now() - t0 }); }
	if (action === 'add') {
		const email = emailOf(b.email), name = clean(b.name, 40);
		if (!email) return err(400, 'zly_email');
		if (!passOk(b.password)) return err(400, 'slabe_haslo', { min: MIN_PASS });
		if (await db.prepare('SELECT 1 AS x FROM panel_users WHERE email = ?1').bind(email).first()) return err(409, 'juz_jest');
		if ((await db.prepare('SELECT COUNT(*) AS n FROM panel_users').first()).n >= 50) return err(400, 'za_duzo_kont');
		const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
		await db.prepare('INSERT INTO panel_users (email, name, salt, hash, iters, created_at, created_by, code_exp) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)').bind(email, name, salt, await kdf(b.password, salt, ITER), ITER, now(), me.login, now() + CODE_DAYS * 86400).run();
		return json({ ok: true, codeUntil: now() + CODE_DAYS * 86400 });
	}
	const u = await db.prepare('SELECT id FROM panel_users WHERE id = ?1').bind(parseInt(b.id, 10) || 0).first();
	if (!u) return err(404, 'brak_konta');
	const kick = db.prepare('DELETE FROM panel_sessions WHERE user_id = ?1').bind(u.id);
	sessCache.clear();
	if (action === 'password') {
		if (!passOk(b.password)) return err(400, 'slabe_haslo', { min: MIN_PASS });
		sessCache.clear();
		const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
		await db.prepare('UPDATE panel_users SET salt = ?1, hash = ?2, iters = ?3, code_exp = ?4 WHERE id = ?5').bind(salt, await kdf(b.password, salt, ITER), ITER, now() + CODE_DAYS * 86400, u.id).run();
		return json({ ok: true, codeUntil: now() + CODE_DAYS * 86400 }); // nie wylogowuje: nowe hasło służy zwykle do zalogowania kolejnego urządzenia
	}
	if (action === 'logout') { await db.batch([kick, db.prepare("UPDATE panel_users SET hash = '', salt = '', code_exp = 0 WHERE id = ?1").bind(u.id)]); return json({ ok: true }); }
	if (action === 'active') { await db.batch([db.prepare('UPDATE panel_users SET active = ?1 WHERE id = ?2').bind(b.active ? 1 : 0, u.id), kick]); return json({ ok: true }); }
	if (action === 'name') { await db.prepare('UPDATE panel_users SET name = ?1 WHERE id = ?2').bind(clean(b.name, 40), u.id).run(); return json({ ok: true }); }
	if (action === 'delete') { await db.batch([kick, db.prepare('DELETE FROM panel_users WHERE id = ?1').bind(u.id)]); return json({ ok: true }); }
	return err(404, 'nie_ma');
}

/* ------------------------------------------------------------------ pośrednik do GitHuba dla kont panelu */
// co wolno zmieniać: dane strony, zdjęcia, strony HTML w katalogu głównym i /en, mapa strony i kanały RSS. Nic poza tym.
const okPath = p => typeof p === 'string' && p.length < 200 && !p.includes('..') && (
	/^content\/[\w.-]+(\/[\w.-]+)*\.json$/.test(p) || /^images\/[\w .()+,-]+(\/[\w .()+,-]+)*\.(webp|jpe?g|png|avif|gif)$/i.test(p) ||
	/^(en\/)?[\w-]+\.html$/.test(p) || /^(en\/)?feed\.xml$/.test(p) || p === 'sitemap.xml');
const SHA = /^[0-9a-f]{40}$/;
async function proxy(req, env, url, me) {
	if (!env.PANEL_GH_TOKEN) return err(503, 'brak_klucza_github');
	const repo = REPO(env), base = `/repos/${repo}`, branch = BRANCH(env), db = env.DB;
	let p = '/'; try { p = decodeURI(url.pathname.slice('/api/panel/gh'.length)) || '/'; } catch (_) { return err(400, 'zly_adres'); }
	const up = (path, init = {}) => fetch(GH(env) + path, { ...init, headers: { authorization: `Bearer ${env.PANEL_GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'dodos-panel', ...(init.body ? { 'content-type': 'application/json' } : {}) } });
	const back = r => { const h = { 'content-type': r.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' }; for (const k of ['retry-after', 'x-ratelimit-remaining']) if (r.headers.get(k)) h[k] = r.headers.get(k); return new Response(r.body, { status: r.status, headers: h }); };
	if (req.method === 'GET') {
		if (p === '/user') return json({ login: me.name || me.email.split('@')[0], name: me.name || me.email, avatar_url: '', panel_account: true });
		if (p === base) return json({ full_name: repo, permissions: { push: true, admin: false } });
		if (!p.startsWith(base + '/')) return err(403, 'niedozwolone');
		const sub = p.slice(base.length);
		const ok = (/^\/contents\/[\w .()+,/-]+$/.test(sub) && !sub.includes('..')) || /^\/git\/blobs\/[0-9a-f]{40}$/.test(sub) || sub === `/git/ref/heads/${branch}` || sub === '/commits' || /^\/git\/commits\/[0-9a-f]{40}$/.test(sub) || /^\/git\/trees\/[0-9a-f]{40}$/.test(sub);
		return ok ? back(await up(encodeURI(p) + url.search)) : err(403, 'niedozwolone');
	}
	if (!p.startsWith(base + '/')) return err(403, 'niedozwolone');
	const sub = p.slice(base.length), b = await body(req);
	const head = async () => { // stan gałęzi teraz: zmiany wolno dokładać tylko na jej czubek
		const ref = await up(`${base}/git/ref/heads/${branch}`).then(r => r.ok ? r.json() : null).catch(() => null);
		const c = ref?.object?.sha ? await up(`${base}/git/commits/${ref.object.sha}`).then(r => r.ok ? r.json() : null).catch(() => null) : null;
		return c?.tree?.sha ? { sha: ref.object.sha, tree: c.tree.sha } : null;
	};
	// drzewo i commit są ważne tylko dla tego czubka gałęzi, na którym powstały — inaczej cofnęłyby zmiany opublikowane w międzyczasie
	const allow = (sha, base) => db.batch([db.prepare('INSERT OR REPLACE INTO panel_ok (sha, exp, base) VALUES (?1, ?2, ?3)').bind(sha, now() + 3600, base), db.prepare('DELETE FROM panel_ok WHERE exp < ?1').bind(now())]);
	const baseOf = async sha => SHA.test(sha || '') ? (await db.prepare('SELECT base FROM panel_ok WHERE sha = ?1 AND exp > ?2').bind(sha, now()).first())?.base ?? null : null; // null = tego nie sprawdzaliśmy
	const send = async (path, method, payload, base) => { const r = await up(path, { method, body: JSON.stringify(payload) }); const txt = await r.text(); if (r.ok && base) { try { const j = JSON.parse(txt); if (SHA.test(j.sha || '')) await allow(j.sha, base); } catch (_) { /* */ } } return new Response(txt, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...(r.headers.get('retry-after') ? { 'retry-after': r.headers.get('retry-after') } : {}), ...(r.headers.get('x-ratelimit-remaining') ? { 'x-ratelimit-remaining': r.headers.get('x-ratelimit-remaining') } : {}) } }); };
	if (req.method === 'POST' && sub === '/git/blobs') {
		if (typeof b.content !== 'string' || b.encoding !== 'base64' || b.content.length > 45e6) return err(400, 'zly_plik');
		return send(p, 'POST', { content: b.content, encoding: 'base64' });
	}
	if (req.method === 'POST' && sub === '/git/trees') {
		const h = await head(); if (!h) return err(502, 'github_niedostepny');
		if (b.base_tree !== h.tree) return err(409, 'stara_wersja');
		if (!Array.isArray(b.tree) || !b.tree.length || b.tree.length > 4000) return err(400, 'zle_drzewo');
		for (const e of b.tree) if (!e || e.type !== 'blob' || e.mode !== '100644' || !SHA.test(e.sha || '') || !okPath(e.path)) return err(403, 'niedozwolony_plik', { path: clean(e?.path, 200) });
		return send(p, 'POST', { base_tree: h.tree, tree: b.tree.map(e => ({ path: e.path, mode: '100644', type: 'blob', sha: e.sha })) }, h.sha);
	}
	if (req.method === 'POST' && sub === '/git/commits') {
		const h = await head(); if (!h) return err(502, 'github_niedostepny');
		if (!Array.isArray(b.parents) || b.parents.length !== 1 || b.parents[0] !== h.sha) return err(409, 'stara_wersja');
		const base = await baseOf(b.tree);
		if (base === null) return err(403, 'niedozwolone_drzewo');
		if (base !== h.sha) return err(409, 'stara_wersja');
		return send(p, 'POST', { message: `${clean(b.message, 300) || 'Panel: zmiany'}\n\nKonto panelu: ${me.email}`, tree: b.tree, parents: [h.sha] }, h.sha);
	}
	if (req.method === 'PATCH' && sub === `/git/refs/heads/${branch}`) {
		const base = await baseOf(b.sha);
		if (base === null) return err(403, 'niedozwolony_commit');
		const h = await head(); if (!h) return err(502, 'github_niedostepny');
		if (base !== h.sha) return err(409, 'stara_wersja');
		return send(p, 'PATCH', { sha: b.sha, force: false });
	}
	return err(403, 'niedozwolone');
}

/* ------------------------------------------------------------------ wejście */
export async function handlePanel(req, env, ctx, url) {
	if (!env.DB) return err(503, 'brak_bazy');
	await ensure(env.DB);
	const p = url.pathname.replace(/^\/api\/panel\/?/, '');
	if (p === 'login' && req.method === 'POST') return login(req, env, url);
	if (p === 'logout' && req.method === 'POST') { const t = bearer(req); if (isSessionToken(t)) { await env.DB.prepare('DELETE FROM panel_sessions WHERE token_hash = ?1').bind(await sha256(t)).run(); sessCache.clear(); } return json({ ok: true }); }
	if (p === 'users' || p.startsWith('users/')) return users(req, env, p.slice(6));
	if (p === 'gh' || p.startsWith('gh/')) { const me = await sessionUser(req, env); return me ? proxy(req, env, url, me) : err(401, 'brak_sesji'); }
	return err(404, 'nie_ma');
}
// licznik ruchu sprawdza klucz GitHub — konto panelu dostaje w jego miejsce klucz serwera
export async function statsAuth(req, env) {
	if (!isSessionToken(bearer(req))) return req;
	const me = await sessionUser(req, env);
	const h = new Headers(req.headers); h.set('authorization', me && env.PANEL_GH_TOKEN ? `Bearer ${env.PANEL_GH_TOKEN}` : 'Bearer -');
	return new Request(req, { headers: h });
}
