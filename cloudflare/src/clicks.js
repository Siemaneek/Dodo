// Kliknięcia „Pobierz” dla modów spoza KingMods (np. FS15 na ModsFire): ich hosting nie podaje botom liczby pobrań,
// więc strona dolicza własne kliknięcia do liczby startowej z panelu. Jedna osoba = jedno kliknięcie na mod na dobę,
// bez obsługi strony i botów. Zgłoszenie jest to samo, które idzie do licznika ruchu (/api/m/v).
// Odczyt: GET /api/m/d → {"mods":{"15000001":12}}; bierze go scripts/kingmods-sync.mjs i zapisuje w content/kingmods.json.
import { json, rateOk, sha256 } from './util.js';

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|go-http|axios|node-fetch/i;
const OWN_ID = /^\d{8,9}$/; // numer strony moda spoza KingMods (pole pageId)
const SCHEMA = 'CREATE TABLE IF NOT EXISTS mod_clicks (mod TEXT PRIMARY KEY, n INTEGER NOT NULL)';

export async function countClick(req, env, text) {
	if (!env.DB || req.method !== 'POST') return false;
	let b; try { b = JSON.parse(text.slice(0, 2000)); } catch { return false; }
	const mod = String(b?.m ?? ''), ua = req.headers.get('user-agent') || '';
	if (b?.t !== 'dl' || b.k !== 'user' || !OWN_ID.test(mod) || !ua || BOT.test(ua)) return false;
	if (req.headers.get('origin') !== new URL(req.url).origin) return false;
	// tylko mody, które naprawdę są na stronie
	if (!(await env.ASSETS.fetch(new Request(new URL(`/content/mods/${mod}.json`, req.url)))).ok) return false;
	const who = (await sha256(`${mod}|${req.headers.get('cf-connecting-ip') || ''}`)).slice(0, 32);
	if (!(await rateOk(env.DB, 'dl:' + who, 1, 86400))) return false;
	await env.DB.prepare(SCHEMA).run();
	await env.DB.prepare('INSERT INTO mod_clicks (mod, n) VALUES (?1, 1) ON CONFLICT(mod) DO UPDATE SET n = n + 1').bind(mod).run();
	return true;
}

export async function clickCounts(env) {
	if (!env.DB) return json({ error: 'brak_bazy' }, 503);
	await env.DB.prepare(SCHEMA).run();
	const { results } = await env.DB.prepare('SELECT mod, n FROM mod_clicks').all();
	return json({ mods: Object.fromEntries(results.map(r => [r.mod, r.n])) });
}
