// Kliknięcia „Pobierz” przy modach spoza KingMods: zliczanie na serwerze i liczba na karcie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { renderSite, applyLive } from '../admin/engine/render.js';
import worker from '../cloudflare/src/index.js';

const read = f => JSON.parse(readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
const ID = '15000001';

function setup() {
	const sql = new DatabaseSync(':memory:');
	sql.exec('CREATE TABLE rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL)');
	const stmt = (q, a = []) => ({ bind: (...x) => stmt(q, x), run: async () => sql.prepare(q).run(...a), first: async () => sql.prepare(q).get(...a) ?? null, all: async () => ({ results: sql.prepare(q).all(...a) }) });
	const stats = [], bg = [];
	const env = { DB: { prepare: q => stmt(q) }, STATS: { fetch: async r => { stats.push(await r.json()); return new Response(null, { status: 204 }); } },
		ASSETS: { fetch: async r => new Response('', { status: new URL(r.url).pathname === `/content/mods/${ID}.json` ? 200 : 404 }) } };
	const ctx = { waitUntil: p => bg.push(p) };
	const hit = async (b, ip = '1.1.1.1', h = {}) => {
		const r = await worker.fetch(new Request('https://dodoscompany.com/api/m/v', { method: 'POST', body: JSON.stringify({ k: 'user', t: 'dl', m: ID, ...b }), headers: { origin: 'https://dodoscompany.com', 'user-agent': 'Mozilla/5.0', 'cf-connecting-ip': ip, ...h } }), env, ctx);
		await Promise.all(bg); return r.status;
	};
	const counts = async () => (await (await worker.fetch(new Request('https://dodoscompany.com/api/m/d'), env, ctx)).json()).mods;
	return { hit, counts, stats };
}

test('serwer: jedna osoba liczy się raz, a zgłoszenie dalej trafia do licznika ruchu', async () => {
	const { hit, counts, stats } = setup();
	assert.deepEqual(await counts(), {});
	assert.equal(await hit({}), 204); await hit({}); await hit({}, '2.2.2.2');
	assert.deepEqual(await counts(), { [ID]: 2 });
	assert.equal(stats.length, 3); assert.equal(stats[0].m, ID);
});

test('serwer: nie liczy obsługi, botów, odsłon, obcych stron ani nieistniejących modów', async () => {
	const { hit, counts } = setup();
	await hit({ k: 'owner' }); await hit({ k: 'staff' }); await hit({ t: 'pv' }); await hit({ m: '85030' }); await hit({ m: '15999999' });
	await hit({}, '3.3.3.3', { 'user-agent': 'Googlebot' }); await hit({}, '3.3.3.3', { origin: 'https://example.com' });
	assert.deepEqual(await counts(), {});
});

test('karta: liczba z panelu + kliknięcia; mody z KingMods bez zmian', () => {
	const C = read('site.json'), K = { ...read('kingmods.json'), lsportal: null }; // bez pobrań z LS-Portal, które też się doliczają i rosną
	const m = C.modding.mods.find(x => x.pageId === ID); m.downloads = 3;
	const dl = k => applyLive(C, k).modding.mods.map(x => [x.url, x.downloads]);
	const a = dl({ ...K, clicks: {} }), b = dl({ ...K, clicks: { [ID]: 1234 } });
	assert.deepEqual(b, a.map(([u, n]) => [u, u === m.url ? 1237 : n]));
	const out = renderSite(C, read('images.json'), { ...K, clicks: { [ID]: 4 } });
	assert.match(out['mody-fs15.html'], /class="km-dl">(?:<svg.*?<\/svg>)? 7</);
});
