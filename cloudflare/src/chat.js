// Czat ze strony kontaktowej (wspólny dla strony firmowej i Dodos Modding).
// Gość pisze bez konta: podaje nazwę albo zostaje anonimowy. Zespół czyta i odpisuje w dwóch miejscach naraz:
//   · w panelu administratora strony (zakładka „Czat”) — dostęp ma każdy, kto może publikować w repozytorium (jak statystyki),
//   · na prywatnym kanale serwera Fluxer (server.json → „site-chat”) i na prywatnym kanale Discorda (DISCORD_CHAT_CHANNEL):
//     bot wkleja tam wiadomości gości, a odpowiedź zespołu to zwykłe „Odpowiedz” (Reply) na wiadomość bota albo wiadomość
//     zaczynająca się od #KOD rozmowy. Oba kanały są też połączone ze sobą: co zespół napisze na jednym, bot przepisze na drugi.
// Bez tokenu bota (sekrety FLUXER_BOT_TOKEN / DISCORD_BOT_TOKEN w Cloudflare) dany most po prostu śpi — czat działa przez panel.
//
// Prywatność: nie zapisujemy adresów IP (do limitów tempa służy ich skrót z solą), rozmowy starsze niż 180 dni są kasowane, a załączniki po 30 dniach (files.js).
import { now, randomId, sha256, json, err, body, rateOk, clean, sameOrigin, ipHash } from './util.js';
import { sessionUser, isSessionToken } from './panel.js';
import { handlePush, pushAll, pushCron } from './push.js';
import { FILES_SCHEMA, MAX_FILES, MAX_TOTAL, isMultipart, readForm, takeFiles, readLimited, allowed, fileMeta, storeFiles, dropFiles, dropThreadFiles, dropOldFiles, pubFiles, serveFile } from './files.js';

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
	...FILES_SCHEMA,
];
let ready = null;
const ensure = db => (ready ||= (async () => {
	await db.batch(SCHEMA.map(s => db.prepare(s)));
	// most do Discorda doszedł później: kolumna z id wiadomości na Discordzie (w nowej bazie i w tej już działającej)
	if (!(await db.prepare("SELECT 1 AS x FROM pragma_table_info('chat_msgs') WHERE name = 'dc_id'").first())) await db.prepare('ALTER TABLE chat_msgs ADD COLUMN dc_id TEXT').run().catch(() => { });
	// załączniki: opis plików wiadomości (JSON), same pliki są w chat_files i chat_chunks
	if (!(await db.prepare("SELECT 1 AS x FROM pragma_table_info('chat_msgs') WHERE name = 'files'").first())) await db.prepare('ALTER TABLE chat_msgs ADD COLUMN files TEXT').run().catch(() => { });
	await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS chat_msgs_dc ON chat_msgs(dc_id) WHERE dc_id IS NOT NULL').run();
})().catch(e => { ready = null; throw e; }));

const kvGet = async (db, k) => (await db.prepare('SELECT v FROM kv WHERE k = ?1').bind(k).first())?.v ?? null;
const kvSet = (db, k, v) => db.prepare('INSERT INTO kv (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(k, String(v)).run();
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // bez 0/O i 1/I — kod rozmowy da się przepisać z ekranu
const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => CODE_ABC[b % CODE_ABC.length]).join('');
const pubMsg = m => ({ id: m.id, s: m.sender, a: m.sender === 's' ? (m.author || '') : '', b: m.body, t: m.created_at, f: pubFiles(m) });

/* ------------------------------------------------------------------ mosty do Fluxera i Discorda
   Oba serwery mają takie samo API wiadomości, więc most jest jeden, a „sieci” dwie. Na każdej jest jeden prywatny kanał zespołu:
     · gość pisze na stronie → bot wkleja wiadomość na oba kanały,
     · zespół odpowiada gościowi („Odpowiedz” na wiadomość bota albo #KOD rozmowy) z dowolnego kanału → odpowiedź trafia na stronę i na drugi kanał,
     · zwykła wiadomość zespołu na jednym kanale (nie do gościa) → bot przepisuje ją na drugi kanał (most w obie strony).
   Bez tokenu danej sieci jej most po prostu śpi. */
const NETS = {
	fluxer: { label: 'Fluxer', from: 'z Fluxera', col: 'fx_id', kv: 'chat_fx', max: 3900, ua: 'DodosCompanyModdingBOT (https://dodoscompany.com, 1.0)',
		on: env => !!(env.FLUXER_BOT_TOKEN && env.FLUXER_GUILD), api: env => env.FLUXER_API || 'https://api.fluxer.app/v1', token: env => env.FLUXER_BOT_TOKEN },
	discord: { label: 'Discord', from: 'z Discorda', col: 'dc_id', kv: 'chat_dc', max: 1950, ua: 'DiscordBot (https://dodoscompany.com, 1.0)',
		on: env => !!(env.DISCORD_BOT_TOKEN && /^\d{5,25}$/.test(env.DISCORD_CHAT_CHANNEL || '')), api: env => env.DISCORD_API || 'https://discord.com/api/v10', token: env => env.DISCORD_BOT_TOKEN },
};
const netsOn = env => Object.keys(NETS).filter(n => NETS[n].on(env));
async function net(env, n, method, path, payload) {
	const N = NETS[n];
	const r = await fetch(N.api(env).replace(/\/$/, '') + path, {
		method, headers: { authorization: `Bot ${N.token(env)}`, 'content-type': 'application/json', 'user-agent': N.ua },
		body: payload ? JSON.stringify(payload) : undefined,
	}).catch(() => null);
	if (!r || !r.ok) { if (r) console.warn(n, method, path.split('?')[0], r.status); return null; }
	return r.status === 204 ? {} : r.json().catch(() => null);
}
// Fluxer: kanał szukamy po nazwie (zakłada go bot z fluxer-bot/server.json) i zapamiętujemy jego id; Discord: id kanału jest w ustawieniach
async function netChannel(env, n) {
	if (n === 'discord') return env.DISCORD_CHAT_CHANNEL;
	const db = env.DB, name = (env.FLUXER_CHAT_CHANNEL || 'site-chat').toLowerCase();
	const hit = await kvGet(db, 'chat_fx_channel');
	if (hit) { const [nm, id] = hit.split('|'); if (nm === name && id) return id; }
	const list = await net(env, n, 'GET', `/guilds/${env.FLUXER_GUILD}/channels`);
	const ch = Array.isArray(list) ? list.find(c => String(c.name || '').toLowerCase() === name) : null;
	if (!ch) return null;
	await kvSet(db, 'chat_fx_channel', name + '|' + ch.id);
	return ch.id;
}
// pliki na kanałach zespołu jako odnośniki do naszej strony (same pliki nie trafiają na Discorda ani Fluxera)
const fileLines = (env, list) => (list || []).map(f => `\n📎 ${plainName(f.n)}: ${env.SITE_URL || 'https://dodoscompany.com'}/api/chat/file?k=${f.k}`).join('');
const quote = s => String(s).split('\n').map(l => '> ' + l).join('\n');
const plainName = s => String(s || '').replace(/[*_`~|>\\@#]/g, '').trim();
const who = t => `**#${t.code}** · ${t.name ? plainName(t.name) : 'Anonim'} · ${t.origin === 'modding' ? 'Dodos Modding' : 'Dodos Company'} (${t.lang.toUpperCase()})`;
const cut = (s, max) => s.length > max ? s.slice(0, max - 1) + '…' : s;
// wiadomość bota na kanale jednej sieci; msgId = wiersz rozmowy, do którego ją przypinamy (dzięki temu działa „Odpowiedz”)
async function netPost(env, n, content, msgId) {
	const N = NETS[n];
	if (!N.on(env)) return null;
	const ch = await netChannel(env, n); if (!ch) return null;
	const m = await net(env, n, 'POST', `/channels/${ch}/messages`, { content: cut(content, N.max), allowed_mentions: { parse: [] } });
	if (m?.id && msgId) await env.DB.prepare(`UPDATE chat_msgs SET ${N.col} = ?1 WHERE id = ?2 AND ${N.col} IS NULL`).bind(String(m.id), msgId).run().catch(() => { });
	// pierwsza wiadomość w ogóle: od niej zaczynamy nasłuch (żeby nie zgubić odpowiedzi wysłanej, zanim ktokolwiek odpytał czat)
	if (m?.id && !(await kvGet(env.DB, N.kv + '_after'))) await kvSet(env.DB, N.kv + '_after', String(m.id));
	return m?.id || null;
}
const relay = (env, content, msgId, skip) => Promise.all(netsOn(env).filter(n => n !== skip).map(n => netPost(env, n, content, msgId).catch(e => { console.error(e); return null; })));
// nowe wiadomości zespołu z kanałów: odpowiedzi do gości → rozmowy na stronie (i drugi kanał), reszta → drugi kanał
// pliki z odpowiedzi zespołu na Discordzie lub Fluxerze: odnośniki stamtąd wygasają, więc kopiujemy je do siebie
async function pullFiles(db, threadId, atts) {
	const files = [], bad = [];
	let left = MAX_TOTAL;
	for (const a of atts) {
		const name = String(a?.filename || 'plik');
		if (!allowed(name) || files.length >= MAX_FILES || a.size > left || !/^https:\/\//.test(a.url || '')) { bad.push(name); continue; }
		const r = await fetch(a.url).catch(() => null), blob = r?.ok && r.body ? await readLimited(r.body, left).catch(() => null) : null;
		if (!blob?.size) { bad.push(name); continue; }
		left -= blob.size; files.push({ ...fileMeta(name), size: blob.size, data: await blob.arrayBuffer() });
	}
	const list = files.length ? await storeFiles(db, threadId, files) : null;
	if (files.length && !list) bad.push(...files.map(f => f.name));
	return { list, bad };
}
let lastSync = 0;
export async function netSync(env, force = false) {
	const on = netsOn(env);
	if (!on.length) return;
	// najwyżej raz na 4 s; licznik w pamięci, nie w bazie — odpytywanie czatu nie może zużywać dziennego limitu zapisów D1
	if (!force && Date.now() - lastSync < 4000) return;
	lastSync = Date.now();
	// błąd jednej sieci nie zatrzymuje drugiej
	for (const n of on) await netPull(env, n, on.length > 1).catch(e => console.error(n, e));
}
async function netPull(env, n, bridge) {
	const db = env.DB, N = NETS[n], ch = await netChannel(env, n); if (!ch) return;
	const key = N.kv + '_after', after = await kvGet(db, key);
	const list = await net(env, n, 'GET', `/channels/${ch}/messages?limit=50${after && after !== '0' ? '&after=' + after : ''}`);
	if (!Array.isArray(list)) return;
	list.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
	// pierwsze uruchomienie: startujemy od teraz, starych wiadomości nie wciągamy (pusty kanał = od zera)
	if (!after) { await kvSet(db, key, list.length ? list[list.length - 1].id : '0'); return; }
	// znacznik przesuwamy po każdej wiadomości, a nie z góry za całą paczkę: gdy coś przerwie pracę w połowie, reszta przyjdzie następnym razem.
	// Przesunięcie jest warunkowe — gdy to samo robi równolegle drugie wywołanie, tylko jedno z nich „bierze” daną wiadomość.
	let at = after;
	const advance = async id => {
		const r = await db.prepare('UPDATE kv SET v = ?1 WHERE k = ?2 AND v = ?3').bind(String(id), key, at).run();
		if (!r.meta?.changes) return false;
		at = String(id); return true;
	};
	let seen = null; // pominięte wiadomości (boty, systemowe) — jeden zapis na końcu zamiast wielu
	for (const m of list) {
		seen = m.id;
		if (m.author?.bot || m.webhook_id || (m.type != null && ![0, 19].includes(m.type))) continue; // tylko zwykłe wiadomości i odpowiedzi ludzi
		const author = clean(m.member?.nick || m.author?.global_name || m.author?.username || 'Zespół', MAX_NAME);
		let t = null, text = String(m.content || '');
		const ref = m.message_reference?.message_id || m.referenced_message?.id;
		if (ref) t = await db.prepare(`SELECT t.* FROM chat_msgs m JOIN chat_threads t ON t.id = m.thread_id WHERE m.${N.col} = ?1`).bind(String(ref)).first();
		if (!t) { const c = /^#([A-Z2-9]{5})\b[\s:,-]*/i.exec(text); if (c) { const th = await db.prepare('SELECT * FROM chat_threads WHERE code = ?1').bind(c[1].toUpperCase()).first(); if (th) { t = th; text = text.slice(c[0].length); } } }
		if (t) { // odpowiedź do gościa: najpierw zapis (powtórka nic nie zdubluje — id wiadomości jest unikalne), dopiero potem znacznik
			text = clean(text, MAX_TEXT);
			const att = m.attachments?.length ? await pullFiles(db, t.id, m.attachments) : { list: null, bad: [] };
			if (att.bad.length) await net(env, n, 'POST', `/channels/${ch}/messages`, { content: cut(`⚠️ #${t.code}: gość nie dostał plików: ${att.bad.map(plainName).join(', ')}. Na czat przechodzą zdjęcia, PDF, dokumenty i pliki tekstowe, razem do 5 MB.`, N.max), allowed_mentions: { parse: [] } });
			if (!text && !att.list) { if (att.bad.length && !(await advance(m.id))) return; continue; }
			const ins = await db.prepare(`INSERT OR IGNORE INTO chat_msgs (thread_id, sender, author, via, body, ${N.col}, created_at, files) VALUES (?1, 's', ?2, ?3, ?4, ?5, ?6, ?7) RETURNING id`).bind(t.id, author, n, text, String(m.id), now(), att.list ? JSON.stringify(att.list) : null).first();
			if (!ins?.id && att.list) await dropFiles(db, att.list); // tę wiadomość zapisało już równoległe wywołanie
			const mine = await advance(m.id);
			if (ins?.id) {
				await db.prepare('UPDATE chat_threads SET updated_at = ?1, last_from = \'s\', staff_read_at = ?1, status = CASE WHEN status = \'closed\' THEN \'open\' ELSE status END WHERE id = ?2').bind(now(), t.id).run();
				await net(env, n, 'PUT', `/channels/${ch}/messages/${m.id}/reactions/${encodeURIComponent('✅')}/@me`); // znak dla zespołu: odpowiedź doszła na stronę
				await relay(env, `↩️ ${who(t)} — odpowiedź ${N.from} (${plainName(author)})${text ? '\n' + quote(text) : ''}${fileLines(env, att.list)}`, ins.id, n);
			}
			if (!mine) return;
			continue;
		}
		// zwykła wiadomość zespołu → drugi kanał; tu znacznik idzie pierwszy, żeby nikt nie zobaczył jej dwa razy
		const files = (m.attachments || []).map(a => a?.url).filter(u => /^https:\/\/\S+$/.test(u || '')).slice(0, 6);
		const bodyText = [text.trim(), ...files].filter(Boolean).join('\n');
		if (!bodyText || !bridge) continue;
		if (!(await advance(m.id))) return;
		await relay(env, `**${plainName(author) || 'Zespół'}** · ${N.label}\n${bodyText}`, null, n);
	}
	if (seen && String(seen) !== at) await advance(seen);
}

/* ------------------------------------------------------------------ gość */
async function threadOf(db, id, token) {
	if (!/^[\w-]{10,40}$/.test(String(id || '')) || !token) return null;
	const t = await db.prepare('SELECT * FROM chat_threads WHERE id = ?1').bind(id).first();
	return t && t.token_hash === await sha256(String(token)) ? t : null;
}

// treść wiadomości: JSON (bez plików) albo formularz z plikami → { b: pola, files } albo { error }
async function input(req) {
	if (!isMultipart(req)) return { b: await body(req), files: [] };
	const { form, error } = await readForm(req);
	if (error) return { error };
	const t = await takeFiles(form);
	return t.error ? t : { b: Object.fromEntries([...form].filter(([, v]) => typeof v === 'string')), files: t.files };
}

async function send(req, env, ctx, url) {
	if (!sameOrigin(req, url)) return err(403, 'obce_zrodlo');
	const db = env.DB, ip = await ipHash(req, env, 'chat');
	if (!(await rateOk(db, 'chat_ip:' + ip, 30, 600))) return err(429, 'za_szybko');
	// z plikami: osobne, ciaśniejsze limity, sprawdzane przed wczytaniem treści
	if (isMultipart(req) && (!(await rateOk(db, 'chat_file:' + ip, 10, 600)) || !(await rateOk(db, 'chat_fday:' + ip, 30, 86400)))) return err(429, 'za_szybko');
	const { b, files, error } = await input(req);
	if (error) return error;
	if (b.hp) return json({ ok: true }); // pułapka na automaty
	const text = clean(b.text, MAX_TEXT);
	if (!text && !files.length) return err(400, 'pusta_wiadomosc');
	let t = await threadOf(db, b.id, b.token), token = null;
	if (!t) {
		const siec = await ipHash(req, env, 'chat_new', 48);
		if (!(await rateOk(db, 'chat_new:' + siec, 5, 3600)) || !(await rateOk(db, 'chat_day:' + siec, 20, 86400))) return err(429, 'za_duzo_rozmow');
		token = randomId(24);
		t = { id: randomId(12), code: newCode(), name: clean(b.name, MAX_NAME), lang: b.lang === 'en' ? 'en' : 'pl', origin: b.origin === 'modding' ? 'modding' : 'firma', status: 'open' };
		await db.prepare('INSERT INTO chat_threads (id, code, token_hash, name, lang, origin, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)').bind(t.id, t.code, await sha256(token), t.name, t.lang, t.origin, now()).run();
	} else {
		if (t.status === 'blocked') return err(403, 'zablokowana');
		if (!(await rateOk(db, 'chat_t:' + t.id, 8, 60))) return err(429, 'za_szybko');
		const name = clean(b.name, MAX_NAME);
		if (name !== t.name && 'name' in b) { await db.prepare('UPDATE chat_threads SET name = ?1 WHERE id = ?2').bind(name, t.id).run(); t.name = name; }
	}
	const list = files.length ? await storeFiles(db, t.id, files) : null;
	if (files.length && !list) { if (token) await db.prepare('DELETE FROM chat_threads WHERE id = ?1').bind(t.id).run(); return err(507, 'brak_miejsca'); }
	const ins = await db.prepare('INSERT INTO chat_msgs (thread_id, sender, via, body, created_at, files) VALUES (?1, \'v\', \'site\', ?2, ?3, ?4) RETURNING id, created_at').bind(t.id, text, now(), list ? JSON.stringify(list) : null).first();
	await db.prepare('UPDATE chat_threads SET updated_at = ?1, last_from = \'v\', status = CASE WHEN status = \'closed\' THEN \'open\' ELSE status END WHERE id = ?2').bind(now(), t.id).run();
	ctx.waitUntil(relay(env, `💬 ${who(t)}${text ? '\n' + quote(text) : ''}${fileLines(env, list)}\n-# Odpowiedz (Reply) na tę wiadomość, żeby odpisać gościowi · panel: ${env.SITE_URL || ''}/admin/`, ins.id).catch(e => console.error(e)));
	// powiadomienie push na telefony zespołu (push.js); „g” łączy wiadomości jednej rozmowy w jedno powiadomienie
	ctx.waitUntil(pushAll(env, { t: `${t.name || 'Anonim'} · czat ${t.origin === 'modding' ? 'Dodos Modding' : 'Dodos Company'}`, b: cut(text || '📎 Załącznik', 180), u: '/admin/#czat=' + t.id, g: 'czat-' + t.id }).catch(e => console.error('push', e)));
	return json({ ok: true, id: t.id, code: t.code, ...(token ? { token } : {}), msg: { id: ins.id, s: 'v', a: '', b: text, t: ins.created_at, f: list || undefined } });
}

async function poll(req, env, ctx, url) {
	const db = env.DB, t = await threadOf(db, url.searchParams.get('id'), url.searchParams.get('token'));
	if (!t) return err(404, 'brak_rozmowy');
	await netSync(env).catch(e => console.error(e));
	const after = Math.max(0, parseInt(url.searchParams.get('after'), 10) || 0);
	const rows = await db.prepare('SELECT id, sender, author, body, created_at, files FROM chat_msgs WHERE thread_id = ?1 AND id > ?2 ORDER BY id LIMIT 200').bind(t.id, after).all();
	const st = (await db.prepare('SELECT status FROM chat_threads WHERE id = ?1').bind(t.id).first())?.status || t.status;
	return json({ code: t.code, status: st, msgs: rows.results.map(pubMsg) });
}

/* ------------------------------------------------------------------ zespół (panel administratora) */
const authCache = new Map();
async function staff(req, env) {
	const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
	if (!tok) return null;
	// konto panelu (e‑mail + hasło od właściciela) ma te same prawa do czatu co osoba z kluczem GitHub
	if (isSessionToken(tok)) { const u = await sessionUser(req, env); return u ? { name: clean(u.name || u.email.split('@')[0], MAX_NAME) } : null; }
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
	if (action.startsWith('push/')) return handlePush(req, env, url, action.slice(5), me);
	const db = env.DB;
	if (req.method === 'GET' && action === 'list') {
		await netSync(env).catch(e => console.error(e));
		const rows = await db.prepare(`SELECT t.id, t.code, t.name, t.lang, t.origin, t.status, t.last_from, t.created_at, t.updated_at, t.staff_read_at,
			(SELECT body FROM chat_msgs m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS last,
			(SELECT COUNT(*) FROM chat_msgs m WHERE m.thread_id = t.id) AS n
			FROM chat_threads t ORDER BY t.updated_at DESC LIMIT 150`).all();
		return json({ fluxer: NETS.fluxer.on(env), discord: NETS.discord.on(env), threads: rows.results.map(t => ({ id: t.id, code: t.code, name: t.name, lang: t.lang, origin: t.origin, status: t.status, n: t.n, last: String(t.last || (t.n ? '📎 Załącznik' : '')).slice(0, 140), created: t.created_at, updated: t.updated_at, unread: t.last_from === 'v' && t.updated_at > t.staff_read_at })) });
	}
	if (req.method === 'GET' && action === 'thread') {
		const t = await db.prepare('SELECT * FROM chat_threads WHERE id = ?1').bind(url.searchParams.get('id') || '').first();
		if (!t) return err(404, 'brak_rozmowy');
		await netSync(env).catch(e => console.error(e));
		const rows = await db.prepare('SELECT id, sender, author, via, body, created_at, files FROM chat_msgs WHERE thread_id = ?1 ORDER BY id LIMIT 500').bind(t.id).all();
		await db.prepare('UPDATE chat_threads SET staff_read_at = ?1 WHERE id = ?2').bind(now(), t.id).run();
		return json({ id: t.id, code: t.code, name: t.name, lang: t.lang, origin: t.origin, status: t.status, created: t.created_at, msgs: rows.results.map(m => ({ id: m.id, s: m.sender, a: m.author, via: m.via, b: m.body, t: m.created_at, f: pubFiles(m) })) });
	}
	if (req.method !== 'POST') return err(405, 'zla_metoda');
	const { b, files, error } = await input(req);
	if (error) return error;
	const t = await db.prepare('SELECT * FROM chat_threads WHERE id = ?1').bind(String(b.id || '')).first();
	if (!t) return err(404, 'brak_rozmowy');
	if (action === 'reply') {
		const text = clean(b.text, MAX_TEXT);
		if (!text && !files.length) return err(400, 'pusta_wiadomosc');
		const list = files.length ? await storeFiles(db, t.id, files) : null;
		if (files.length && !list) return err(507, 'brak_miejsca');
		const ins = await db.prepare('INSERT INTO chat_msgs (thread_id, sender, author, via, body, created_at, files) VALUES (?1, \'s\', ?2, \'panel\', ?3, ?4, ?5) RETURNING id, created_at').bind(t.id, me.name, text, now(), list ? JSON.stringify(list) : null).first();
		await db.prepare('UPDATE chat_threads SET updated_at = ?1, last_from = \'s\', staff_read_at = ?1, status = CASE WHEN status = \'closed\' THEN \'open\' ELSE status END WHERE id = ?2').bind(now(), t.id).run();
		ctx.waitUntil(relay(env, `↩️ ${who(t)} — odpowiedź z panelu (${me.name})${text ? '\n' + quote(text) : ''}${fileLines(env, list)}`, ins.id).catch(e => console.error(e)));
		return json({ ok: true, msg: { id: ins.id, s: 's', a: me.name, via: 'panel', b: text, t: ins.created_at, f: list || undefined } });
	}
	if (action === 'status') {
		const st = ['open', 'closed', 'blocked'].includes(b.status) ? b.status : null;
		if (!st) return err(400, 'zly_status');
		await db.prepare('UPDATE chat_threads SET status = ?1, staff_read_at = ?2 WHERE id = ?3').bind(st, now(), t.id).run();
		return json({ ok: true, status: st });
	}
	if (action === 'delete') {
		await db.batch([...dropThreadFiles(db, t.id), db.prepare('DELETE FROM chat_msgs WHERE thread_id = ?1').bind(t.id), db.prepare('DELETE FROM chat_threads WHERE id = ?1').bind(t.id)]);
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
	if (p === 'file' && req.method === 'GET') return serveFile(env.DB, url.searchParams.get('k'));
	if (p === 'ping') return json({ ok: true });
	if (p.startsWith('admin/')) return admin(req, env, ctx, url, p.slice(6));
	return err(404, 'nie_ma');
}

// cron co minutę: wiadomości zespołu z Fluxera i Discorda (odpowiedzi do gości i most między kanałami), także gdy nikt nie ma otwartego czatu
export async function chatTick(env) {
	if ((env.CHAT || 'on') === 'off' || !env.DB || !netsOn(env).length) return;
	await ensure(env.DB);
	await netSync(env, true);
}
// cron co godzinę: to samo + skasowanie starych rozmów
export async function chatCron(env) {
	if ((env.CHAT || 'on') === 'off' || !env.DB) return;
	await ensure(env.DB);
	await netSync(env, true).catch(e => console.error(e));
	await pushCron(env).catch(e => console.error(e));
	const old = now() - KEEP_DAYS * 86400;
	await env.DB.batch([
		...dropOldFiles(env.DB),
		env.DB.prepare('DELETE FROM chat_msgs WHERE thread_id IN (SELECT id FROM chat_threads WHERE updated_at < ?1)').bind(old),
		env.DB.prepare('DELETE FROM chat_threads WHERE updated_at < ?1').bind(old),
		env.DB.prepare('DELETE FROM rate WHERE reset_at < ?1').bind(now() - 86400),
	]);
}
