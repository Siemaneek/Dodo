// Dodos — licznik ruchu (Cloudflare Worker na workers.dev; strona może zostać na GitHub Pages).
// POST /hit      — strona zgłasza wyświetlenie albo kliknięcie „Pobierz” (bez ciasteczek)
// GET  /summary  — podsumowanie dla panelu; wymaga klucza GitHub osoby z prawem edycji repozytorium
// cron           — sprząta stare sole (po 2 dniach skróty odwiedzających są już nie do powiązania)

const ORIGINS = env => String(env.ORIGINS || 'https://dodoscompany.com,https://www.dodoscompany.com').split(',').map(s => s.trim()).filter(Boolean);
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|curl|wget|python|java\/|go-http|axios|node-fetch|monitor|uptime/i;

const day = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
const json = (data, status = 200, h = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001F\u007F]/g, '').slice(0, n);

async function sha(text) {
	const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}

// adres jako „sieć”: przy IPv6 liczy się początek adresu (/64), bo resztę każdy może zmieniać dowolnie
function ipNet(ip) {
	const s = String(ip || '').toLowerCase().replace(/^::ffff:(?=\d+\.)/, '');
	if (!s.includes(':')) return s;
	const [a, b] = s.split('::'), left = a ? a.split(':') : [], right = b ? b.split(':') : [];
	const all = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
	return all.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(':');
}
// najwyżej tyle zgłoszeń na dobę z jednego łącza (rodzina czy biuro za jednym adresem spokojnie się mieszczą)
const DAY_CAP = 1500;
let capReady = false;
async function underCap(db, d, h) {
	if (!capReady) { await db.prepare('CREATE TABLE IF NOT EXISTS cap (day TEXT NOT NULL, h TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, h))').run(); capReady = true; }
	const r = await db.prepare('INSERT INTO cap (day, h, n) VALUES (?, ?, 1) ON CONFLICT(day, h) DO UPDATE SET n = n + 1 RETURNING n').bind(d, h).first();
	return (r?.n || 1) <= DAY_CAP;
}
// adresy, jakie naprawdę ma strona: /, /en/, /fs25/pl/, /mod-85030.html, /en/fs25-mods (z .html albo bez)
const PAGE = /^\/(?:[a-z0-9]{2,5}\/){0,2}(?:[a-z0-9][a-z0-9-]{0,80}(?:\.html)?)?$/i;
const HOST = /^[a-z0-9.-]{1,80}(?::\d+)?$/;

async function saltFor(db, d) {
	const row = await db.prepare('SELECT v FROM salt WHERE day = ?').bind(d).first();
	if (row) return row.v;
	const v = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
	await db.prepare('INSERT OR IGNORE INTO salt (day, v) VALUES (?, ?)').bind(d, v).run();
	return (await db.prepare('SELECT v FROM salt WHERE day = ?').bind(d).first()).v;
}

function cors(req, env) {
	const o = req.headers.get('origin') || '';
	const ok = ORIGINS(env).includes(o);
	return ok ? { 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400', vary: 'origin' } : {};
}

// panel: tylko osoby z prawem edycji repozytorium strony (ten sam klucz GitHub, którym logują się do panelu)
const authCache = new Map();
async function canRead(req, env) {
	// test lokalny (wrangler dev): DEV_NOAUTH=1 tylko na localhost
	if (env.DEV_NOAUTH === '1' && ['localhost', '127.0.0.1'].includes(new URL(req.url).hostname)) return true;
	const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
	if (!tok) return false;
	const k = await sha(tok), hit = authCache.get(k);
	if (hit && hit.t > Date.now()) return hit.ok;
	const r = await fetch(`https://api.github.com/repos/${env.REPO || 'Siemaneek/Dodo'}`, { headers: { authorization: `Bearer ${tok}`, 'user-agent': 'dodos-stats', accept: 'application/vnd.github+json' } }).catch(() => null);
	const repo = r && r.ok ? await r.json() : null;
	const ok = !!(repo?.permissions && (repo.permissions.push || repo.permissions.admin || repo.permissions.maintain));
	authCache.set(k, { ok, t: Date.now() + 10 * 60e3 });
	return ok;
}

async function hit(req, env) {
	const h = cors(req, env);
	if (!h['access-control-allow-origin']) return new Response(null, { status: 204 }); // obce strony: ciche zignorowanie
	let b = {}; try { b = JSON.parse((await req.text()).slice(0, 2000)); } catch { return new Response(null, { status: 204, headers: h }); }
	const ua = req.headers.get('user-agent') || '';
	let kind = ['owner', 'staff'].includes(b.k) ? b.k : 'user';
	if (b.k === 'bot' || !ua || BOT.test(ua)) kind = 'bot';
	const type = b.t === 'dl' ? 'dl' : 'pv';
	const path = clip(b.p, 160).replace(/[?#].*$/, '') || '/';
	if (!PAGE.test(path)) return new Response(null, { status: 204, headers: h });
	const host = s => { const v = clip(s, 80).toLowerCase().replace(/^www\./, ''); return HOST.test(v) ? v : ''; };
	const ref = host(b.r);
	const country = clip(req.cf?.country || '', 2);
	const d = day(), db = env.DB, salt = await saltFor(db, d), ip = req.headers.get('cf-connecting-ip') || '';
	if (!(await underCap(db, d, await sha(`cap|${salt}|${ipNet(ip)}`)))) return new Response(null, { status: 204, headers: h });
	const ops = [db.prepare(`INSERT INTO hits (day, kind, type, path, ref, country, n) VALUES (?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT(day, kind, type, path, ref, country) DO UPDATE SET n = n + 1`).bind(d, kind, type, type === 'dl' ? clip(b.m ? `/mod-${String(b.m).replace(/\D/g, '')}.html` : path, 160) : path, type === 'dl' ? host(b.h) : ref, country)];
	if (type === 'pv') {
		const hh = await sha(`${salt}|${ip}|${ua}`);
		ops.push(db.prepare('INSERT OR IGNORE INTO uniq (day, h, kind) VALUES (?, ?, ?)').bind(d, hh, kind));
	}
	await db.batch(ops);
	return new Response(null, { status: 204, headers: h });
}

async function summary(req, env, url) {
	const h = cors(req, env);
	if (!(await canRead(req, env))) return json({ error: 'brak_dostepu' }, 401, h);
	const days = Math.min(400, Math.max(1, Number(url.searchParams.get('days')) || 30));
	const from = day(Date.now() - (days - 1) * 864e5), db = env.DB;
	const q = (sql, ...a) => db.prepare(sql).bind(from, ...a).all().then(r => r.results);
	const [daily, uniq, pages, refs, countries, dls] = await Promise.all([
		q("SELECT day, kind, SUM(n) AS n FROM hits WHERE day >= ? AND type = 'pv' GROUP BY day, kind ORDER BY day"),
		q('SELECT day, kind, COUNT(*) AS n FROM uniq WHERE day >= ? GROUP BY day, kind ORDER BY day'),
		q("SELECT path, SUM(n) AS n FROM hits WHERE day >= ? AND type = 'pv' AND kind = 'user' GROUP BY path ORDER BY n DESC LIMIT 25"),
		q("SELECT ref, SUM(n) AS n FROM hits WHERE day >= ? AND type = 'pv' AND kind = 'user' GROUP BY ref ORDER BY n DESC LIMIT 15"),
		q("SELECT country, SUM(n) AS n FROM hits WHERE day >= ? AND type = 'pv' AND kind = 'user' GROUP BY country ORDER BY n DESC LIMIT 12"),
		q("SELECT path, ref AS host, SUM(n) AS n FROM hits WHERE day >= ? AND type = 'dl' AND kind = 'user' GROUP BY path, ref ORDER BY n DESC LIMIT 40")
	]);
	return json({ from, to: day(), daily, uniq, pages, refs, countries, downloads: dls }, 200, h);
}

export default {
	async fetch(req, env) {
		const url = new URL(req.url);
		if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req, env) });
		try {
			if (url.pathname === '/hit' && req.method === 'POST') return await hit(req, env);
			if (url.pathname === '/summary' && req.method === 'GET') return await summary(req, env, url);
			if (url.pathname === '/health') return json({ ok: true });
		} catch (e) { console.error(e); return json({ error: 'blad' }, 500, cors(req, env)); }
		return json({ error: 'nie_ma' }, 404);
	},
	async scheduled(ev, env) {
		const keep = [day(), day(Date.now() - 864e5)];
		await env.DB.prepare('DELETE FROM salt WHERE day NOT IN (?, ?)').bind(...keep).run();
		await env.DB.prepare('DELETE FROM cap WHERE day NOT IN (?, ?)').bind(...keep).run().catch(() => { }); // tabela powstaje przy pierwszym zgłoszeniu
		await env.DB.prepare('DELETE FROM uniq WHERE day < ?').bind(day(Date.now() - 400 * 864e5)).run();
		await env.DB.prepare('DELETE FROM hits WHERE day < ?').bind(day(Date.now() - 400 * 864e5)).run();
	}
};
