// Czat ze strony kontaktowej (wspólny dla strony firmowej i Dodos Modding).
// Gość pisze bez konta: podaje nazwę albo zostaje anonimowy. Zespół czyta i odpisuje w dwóch miejscach naraz:
//   · w panelu administratora strony (zakładka „Czat”) — dostęp ma każdy, kto może publikować w repozytorium (jak statystyki),
//   · na prywatnym kanale serwera Fluxer (server.json → „site-chat”): bot wkleja tam wiadomości gości, a odpowiedź
//     zespołu to zwykłe „Odpowiedz” (Reply) na wiadomość bota albo wiadomość zaczynająca się od #KOD rozmowy.
// Bez tokenu bota (sekret FLUXER_BOT_TOKEN w Cloudflare) most do Fluxera po prostu śpi — czat działa przez panel.
//
// Prywatność: nie zapisujemy adresów IP (do limitów tempa służy ich skrót z solą), rozmowy starsze niż 180 dni są kasowane.
import { now, randomId, sha256, json, err, body, rateOk, clean, sameOrigin } from './util.js';

const MAX_TEXT = 1500, MAX_NAME = 40, KEEP_DAYS = 180;
const SCHEMA = [
	`CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL)`,
	`CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
	`CREATE TABLE IF NOT EXISTS chat_threads (
		id TEXT PRIMARY KEY,
		code TEXT NOT NULL UNIQUE,
		token_hash TEXT NOT NULL,
		name TEXT NOT NULL DEFAULT '',
		lang TEXT NOT NULL DEFAULT 'pl',
		origin TEXT NOT NULL DEFAULT 'firma',
		status TEXT NOT NULL DEFAULT 'open',
		last_from TEXT NOT NULL DEFAULT 'v',
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL,
		staff_read_at INTEGER NOT NULL DEFAULT 0
	)`,
	`CREATE INDEX IF NOT EXISTS chat_threads_upd ON chat_threads(updated_at)`,
	`CREATE TABLE IF NOT EXISTS chat_msgs (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		thread_id TEXT NOT NULL,
		sender TEXT NOT NULL,
		author TEXT NOT NULL DEFAULT '',
		via TEXT NOT NULL DEFAULT 'site',
		body TEXT NOT NULL,
		fx_id TEXT,
		created_at INTEGER NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS chat_msgs_thread ON chat_msgs(thread_id, id)`,
	`CREATE UNIQUE INDEX IF NOT EXISTS chat_msgs_fx ON chat_msgs(fx_id) WHERE fx_id IS NOT NULL`,
];
let ready = null;
const ensure = db => (ready ||= db.batch(SCHEMA.map(s => db.prepare(s))).catch(e => { ready = null; throw e; }));

const kvGet = async (db, k) => (await db.prepare('SELECT v FROM kv WHERE k = ?1').bind(k).first())?.v ?? null;
const kvSet = (db, k, v) => db.prepare('INSERT INTO kv (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(k, String(v)).run();
const ipKey = async (req, env) => (await sha256('chat|' + (req.headers.get('cf-connecting-ip') || '?') + '|' + (env.SITE_URL || ''))).slice(0, 24);
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // bez 0/O i 1/I — kod rozmowy da się przepisać z ekranu
const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => CODE_ABC[b % CODE_ABC.length]).join('');
const pubMsg = m => ({ id: m.id, s: m.sender, a: m.sender === 's' ? (m.author || '') : '', b: m.body, t: m.created_at });

/* ------------------------------------------------------------------ most do Fluxera */
const fxOn = env => !!(env.FLUXER_BOT_TOKEN && env.FLUXER_GUILD);
async function fx(env, method, path, payload) {
	const r = await fetch((env.FLUXER_API || 'https://api.fluxer.app/v1').replace(/\/$/, '') + path, {
		method, headers: { authorization: `Bot ${env.FLUXER_BOT_TOKEN}`, 'content-type': 'application/json', 'user-agent': 'DodosCompanyModdingBOT (https://dodoscompany.com, 1.0)' },
		body: payload ? JSON.stringify(payload) : undefined,
	}).catch(() => null);
	if (!r || !r.ok) { if (r) console.warn('fluxer', method, path.split('?')[0], r.status); return null; }
	return r.status === 204 ? {} : r.json().catch(() => null);
}
// kanał szukamy po nazwie (zakłada go bot z fluxer-bot/server.json) i zapamiętujemy jego id
async function fxChannel(env) {
	const db = env.DB, name = (env.FLUXER_CHAT_CHANNEL || 'site-chat').toLowerCase();
	const hit = await kvGet(db, 'chat_fx_channel');
	if (hit) { const [n, id] = hit.split('|'); if (n === name && id) return id; }
	const list = await fx(env, 'GET', `/guilds/${env.FLUXER_GUILD}/channels`);
	const ch = Array.isArray(list) ? list.find(c => String(c.name || '').toLowerCase() === name) : null;
	if (!ch) return null;
	await kvSet(db, 'chat_fx_channel', name + '|' + ch.id);
	return ch.id;
}
const quote = s => String(s).split('\n').map(l => '> ' + l).join('\n');
const who = t => `**#${t.code}** · ${t.name ? t.name.replace(/[*_`~|>\\]/g, '') : 'Anonim'} · ${t.origin === 'modding' ? 'Dodos Modding' : 'Dodos Company'} (${t.lang.toUpperCase()})`;
async function fxPost(env, content, msgId) {
	if (!fxOn(env)) return;
	const ch = await fxChannel(env); if (!ch) return;
	const m = await fx(env, 'POST', `/channels/${ch}/messages`, { content: content.slice(0, 3900), allowed_mentions: { parse: [] } });
	if (m?.id && msgId) await env.DB.prepare('UPDATE chat_msgs SET fx_id = ?1 WHERE id = ?2 AND fx_id IS NULL').bind(String(m.id), msgId).run().catch(() => { });
	// pierwsza wiadomość w ogóle: od niej zaczynamy nasłuch odpowiedzi (żeby nie zgubić odpowiedzi wysłanej, zanim ktokolwiek odpytał czat)
	if (m?.id && !(await kvGet(env.DB, 'chat_fx_after'))) await kvSet(env.DB, 'chat_fx_after', String(m.id));
}
// odpowiedzi zespołu z kanału → rozmowy na stronie; wołane przy odpytywaniu czatu i z crona
let lastSync = 0;
export async function fxSync(env, force = false) {
	if (!fxOn(env)) return;
	const db = env.DB;
	// najwyżej raz na 4 s; licznik w pamięci, nie w bazie — odpytywanie czatu nie może zużywać dziennego limitu zapisów D1
	if (!force && Date.now() - lastSync < 4000) return;
	lastSync = Date.now();
	const ch = await fxChannel(env); if (!ch) return;
	const after = await kvGet(db, 'chat_fx_after');
	const list = await fx(env, 'GET', `/channels/${ch}/messages?limit=50${after ? '&after=' + after : ''}`);
	if (!Array.isArray(list) || !list.length) return;
	list.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
	const newest = list[list.length - 1].id;
	if (!after) { await kvSet(db, 'chat_fx_after', newest); return; } // pierwsze uruchomienie: startujemy od teraz, starych wiadomości nie wciągamy
	for (const m of list) {
		if (m.author?.bot || !m.content) continue;
		let t = null;
		const ref = m.message_reference?.message_id || m.referenced_message?.id;
		if (ref) t = await db.prepare('SELECT t.* FROM chat_msgs m JOIN chat_threads t ON t.id = m.thread_id WHERE m.fx_id = ?1').bind(String(ref)).first();
		let text = m.content;
		if (!t) { const c = /^#([A-Z2-9]{5})\b[\s:,-]*/i.exec(text); if (c) { t = await db.prepare('SELECT * FROM chat_threads WHERE code = ?1').bind(c[1].toUpperCase()).first(); text = text.slice(c[0].length); } }
		text = clean(text, MAX_TEXT);
		if (!t || !text) continue;
		const author = clean(m.member?.nick || m.author?.global_name || m.author?.username || 'Zespół', MAX_NAME);
		const ins = await db.prepare('INSERT OR IGNORE INTO chat_msgs (thread_id, sender, author, via, body, fx_id, created_at) VALUES (?1, \'s\', ?2, \'fluxer\', ?3, ?4, ?5)').bind(t.id, author, text, String(m.id), now()).run();
		if (ins.meta?.changes) {
			await db.prepare('UPDATE chat_threads SET updated_at = ?1, last_from = \'s\', staff_read_at = ?1, status = CASE WHEN status = \'closed\' THEN \'open\' ELSE status END WHERE id = ?2').bind(now(), t.id).run();
			await fx(env, 'PUT', `/channels/${ch}/messages/${m.id}/reactions/${encodeURIComponent('✅')}/@me`); // znak dla zespołu: odpowiedź doszła na stronę
		}
	}
	await kvSet(db, 'chat_fx_after', newest);
}

/* ------------------------------------------------------------------ gość */
async function threadOf(db, id, token) {
	if (!/^[\w-]{10,40}$/.test(String(id || '')) || !token) return null;
	const t = await db.prepare('SELECT * FROM chat_threads WHERE id = ?1').bind(id).first();
	return t && t.token_hash === await sha256(String(token)) ? t : null;
}

async function send(req, env, ctx, url) {
	if (!sameOrigin(req, url)) return err(403, 'obce_zrodlo');
	const db = env.DB, b = await body(req);
	if (b.hp) return json({ ok: true }); // pułapka na automaty
	const text = clean(b.text, MAX_TEXT);
	if (!text) return err(400, 'pusta_wiadomosc');
	const ip = await ipKey(req, env);
	if (!(await rateOk(db, 'chat_ip:' + ip, 30, 600))) return err(429, 'za_szybko');
	let t = await threadOf(db, b.id, b.token), token = null;
	if (!t) {
		if (!(await rateOk(db, 'chat_new:' + ip, 5, 3600))) return err(429, 'za_duzo_rozmow');
		token = randomId(24);
		t = { id: randomId(12), code: newCode(), name: clean(b.name, MAX_NAME), lang: b.lang === 'en' ? 'en' : 'pl', origin: b.origin === 'modding' ? 'modding' : 'firma', status: 'open' };
		await db.prepare('INSERT INTO chat_threads (id, code, token_hash, name, lang, origin, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)').bind(t.id, t.code, await sha256(token), t.name, t.lang, t.origin, now()).run();
	} else {
		if (t.status === 'blocked') return err(403, 'zablokowana');
		if (!(await rateOk(db, 'chat_t:' + t.id, 8, 60))) return err(429, 'za_szybko');
		const name = clean(b.name, MAX_NAME);
		if (name !== t.name && 'name' in b) { await db.prepare('UPDATE chat_threads SET name = ?1 WHERE id = ?2').bind(name, t.id).run(); t.name = name; }
	}
	const ins = await db.prepare('INSERT INTO chat_msgs (thread_id, sender, via, body, created_at) VALUES (?1, \'v\', \'site\', ?2, ?3) RETURNING id, created_at').bind(t.id, text, now()).first();
	await db.prepare('UPDATE chat_threads SET updated_at = ?1, last_from = \'v\', status = CASE WHEN status = \'closed\' THEN \'open\' ELSE status END WHERE id = ?2').bind(now(), t.id).run();
	ctx.waitUntil(fxPost(env, `💬 ${who(t)}\n${quote(text)}\n-# Odpowiedz (Reply) na tę wiadomość, żeby odpisać gościowi · panel: ${env.SITE_URL || ''}/admin/`, ins.id).catch(e => console.error(e)));
	return json({ ok: true, id: t.id, code: t.code, ...(token ? { token } : {}), msg: { id: ins.id, s: 'v', a: '', b: text, t: ins.created_at } });
}

async function poll(req, env, ctx, url) {
	const db = env.DB, t = await threadOf(db, url.searchParams.get('id'), url.searchParams.get('token'));
	if (!t) return err(404, 'brak_rozmowy');
	await fxSync(env).catch(e => console.error(e));
	const after = Math.max(0, parseInt(url.searchParams.get('after'), 10) || 0);
	const rows = await db.prepare('SELECT id, sender, author, body, created_at FROM chat_msgs WHERE thread_id = ?1 AND id > ?2 ORDER BY id LIMIT 200').bind(t.id, after).all();
	const st = (await db.prepare('SELECT status FROM chat_threads WHERE id = ?1').bind(t.id).first())?.status || t.status;
	return json({ code: t.code, status: st, msgs: rows.results.map(pubMsg) });
}

/* ------------------------------------------------------------------ zespół (panel administratora) */
const authCache = new Map();
async function staff(req, env) {
	const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
	if (!tok) return null;
	const k = await sha256(tok), hit = authCache.get(k);
	if (hit && hit.t > Date.now()) return hit.who;
	const api = (env.GITHUB_API || 'https://api.github.com').replace(/\/$/, ''), headers = { authorization: `Bearer ${tok}`, 'user-agent': 'dodos-chat', accept: 'application/vnd.github+json' };
	const [r, u] = await Promise.all([fetch(`${api}/repos/${env.ADMIN_REPO || 'Siemaneek/Dodo'}`, { headers }).catch(() => null), fetch(`${api}/user`, { headers }).catch(() => null)]);
	const repo = r && r.ok ? await r.json().catch(() => null) : null, user = u && u.ok ? await u.json().catch(() => null) : null;
	const ok = !!(repo?.permissions && (repo.permissions.push || repo.permissions.admin || repo.permissions.maintain));
	const whoIs = ok ? { name: clean(user?.name || user?.login || 'Zespół', MAX_NAME) } : null;
	authCache.set(k, { who: whoIs, t: Date.now() + 10 * 60e3 });
	return whoIs;
}

async function admin(req, env, ctx, url, action) {
	const me = await staff(req, env);
	if (!me) return err(401, 'brak_dostepu');
	const db = env.DB;
	if (req.method === 'GET' && action === 'list') {
		await fxSync(env).catch(e => console.error(e));
		const rows = await db.prepare(`SELECT t.id, t.code, t.name, t.lang, t.origin, t.status, t.last_from, t.created_at, t.updated_at, t.staff_read_at,
			(SELECT body FROM chat_msgs m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS last,
			(SELECT COUNT(*) FROM chat_msgs m WHERE m.thread_id = t.id) AS n
			FROM chat_threads t ORDER BY t.updated_at DESC LIMIT 150`).all();
		return json({ fluxer: fxOn(env), threads: rows.results.map(t => ({ id: t.id, code: t.code, name: t.name, lang: t.lang, origin: t.origin, status: t.status, n: t.n, last: String(t.last || '').slice(0, 140), created: t.created_at, updated: t.updated_at, unread: t.last_from === 'v' && t.updated_at > t.staff_read_at })) });
	}
	if (req.method === 'GET' && action === 'thread') {
		const t = await db.prepare('SELECT * FROM chat_threads WHERE id = ?1').bind(url.searchParams.get('id') || '').first();
		if (!t) return err(404, 'brak_rozmowy');
		await fxSync(env).catch(e => console.error(e));
		const rows = await db.prepare('SELECT id, sender, author, via, body, created_at FROM chat_msgs WHERE thread_id = ?1 ORDER BY id LIMIT 500').bind(t.id).all();
		await db.prepare('UPDATE chat_threads SET staff_read_at = ?1 WHERE id = ?2').bind(now(), t.id).run();
		return json({ id: t.id, code: t.code, name: t.name, lang: t.lang, origin: t.origin, status: t.status, created: t.created_at, msgs: rows.results.map(m => ({ id: m.id, s: m.sender, a: m.author, via: m.via, b: m.body, t: m.created_at })) });
	}
	if (req.method !== 'POST') return err(405, 'zla_metoda');
	const b = await body(req);
	const t = await db.prepare('SELECT * FROM chat_threads WHERE id = ?1').bind(String(b.id || '')).first();
	if (!t) return err(404, 'brak_rozmowy');
	if (action === 'reply') {
		const text = clean(b.text, MAX_TEXT);
		if (!text) return err(400, 'pusta_wiadomosc');
		const ins = await db.prepare('INSERT INTO chat_msgs (thread_id, sender, author, via, body, created_at) VALUES (?1, \'s\', ?2, \'panel\', ?3, ?4) RETURNING id, created_at').bind(t.id, me.name, text, now()).first();
		await db.prepare('UPDATE chat_threads SET updated_at = ?1, last_from = \'s\', staff_read_at = ?1, status = CASE WHEN status = \'closed\' THEN \'open\' ELSE status END WHERE id = ?2').bind(now(), t.id).run();
		ctx.waitUntil(fxPost(env, `↩️ ${who(t)} — odpowiedź z panelu (${me.name})\n${quote(text)}`, ins.id).catch(e => console.error(e)));
		return json({ ok: true, msg: { id: ins.id, s: 's', a: me.name, via: 'panel', b: text, t: ins.created_at } });
	}
	if (action === 'status') {
		const st = ['open', 'closed', 'blocked'].includes(b.status) ? b.status : null;
		if (!st) return err(400, 'zly_status');
		await db.prepare('UPDATE chat_threads SET status = ?1, staff_read_at = ?2 WHERE id = ?3').bind(st, now(), t.id).run();
		return json({ ok: true, status: st });
	}
	if (action === 'delete') {
		await db.batch([db.prepare('DELETE FROM chat_msgs WHERE thread_id = ?1').bind(t.id), db.prepare('DELETE FROM chat_threads WHERE id = ?1').bind(t.id)]);
		return json({ ok: true });
	}
	return err(404, 'nie_ma');
}

/* ------------------------------------------------------------------ wejście */
export async function handleChat(req, env, ctx, url) {
	if ((env.CHAT || 'on') === 'off') return err(404, 'czat_wylaczony');
	if (!env.DB) return err(503, 'brak_bazy');
	await ensure(env.DB);
	const p = url.pathname.replace(/^\/api\/chat\/?/, '');
	if (p === 'send' && req.method === 'POST') return send(req, env, ctx, url);
	if (p === 'poll' && req.method === 'GET') return poll(req, env, ctx, url);
	if (p === 'ping') return json({ ok: true });
	if (p.startsWith('admin/')) return admin(req, env, ctx, url, p.slice(6));
	return err(404, 'nie_ma');
}

// cron: wciągnij odpowiedzi z Fluxera (gdy nikt akurat nie ma otwartego czatu) i skasuj stare rozmowy
export async function chatCron(env) {
	if ((env.CHAT || 'on') === 'off' || !env.DB) return;
	await ensure(env.DB);
	await fxSync(env, true).catch(e => console.error(e));
	const old = now() - KEEP_DAYS * 86400;
	await env.DB.batch([
		env.DB.prepare('DELETE FROM chat_msgs WHERE thread_id IN (SELECT id FROM chat_threads WHERE updated_at < ?1)').bind(old),
		env.DB.prepare('DELETE FROM chat_threads WHERE updated_at < ?1').bind(old),
		env.DB.prepare('DELETE FROM rate WHERE reset_at < ?1').bind(now() - 86400),
	]);
}
