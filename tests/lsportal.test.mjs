// LS-Portal: odczyt profilu, dopasowanie do modów z KingMods i sumowanie pobrań bez dublowania.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLsPage, lsMatch, fetchLs, lsDue, LS_PROFILE, LS_SAME } from '../scripts/lsportal.mjs';
import { dataSig, checkedStale, withoutDownloads } from '../scripts/kingmods-rules.mjs';
import { applyLive, renderSite, modIdOf } from '../admin/engine/render.js';

const read = f => JSON.parse(readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
const card = (slug, n) => `<a id="post-1" class="mod-card post-1 post" href="https://ls-portal.eu/pl/${slug}/" title="x">
<h3 class="mod-card-title">Mod &#8211; ${slug}</h3><span class="mod-card-downloads"><span class="i">download</span>
<span class="mod-card-meta-value">${n}</span></span><span class="mod-card-comments"><span class="mod-card-meta-value">7</span></span></a>`;
const next = '<a class="page-numbers next" rel="next" aria-label="x" href="https://ls-portal.eu/pl/creator/siemanek/page/2/">2</a>';
const K = 'https://www.kingmods.net/en/fs25/mods/';
const known = new Map([['1', K + '1/ursus-1674-forte'], ['2', K + '2/ursus-c-31203130'], ['3', K + '3/bjornholm-fs15-remake'], ['4', K + '4/bjornholm-fs15-remake-rcs']]);

test('strona profilu: adres, pobrania (nie komentarze), następna strona', () => {
	const p = parseLsPage(card('a-b', '22 188') + card('c', '4') + next);
	assert.deepEqual(p.mods.map(m => [m.slug, m.downloads]), [['a-b', 22188], ['c', 4]]);
	assert.equal(p.next, LS_PROFILE + 'page/2/');
	assert.throws(() => parseLsPage(card('a', 'dużo')));
});

test('dopasowanie: inny zapis adresu, dopisek -2, podobne nazwy, nieznany mod', () => {
	assert.equal(lsMatch('ursus-c-3120-3130', known), '2');
	assert.equal(lsMatch('ursus-1674-forte-2', known), '1');
	assert.equal(lsMatch('bjornholm-fs15-remake', known), '3');
	assert.equal(lsMatch('bjornholm-fs15-remake-rcs', known), '4');
	assert.equal(lsMatch('cos-nowego', known), null);
});

test('pobieranie: wszystkie strony z przerwą; pusta strona = błąd, nie skasowanie danych', async () => {
	const waits = [], pages = { [LS_PROFILE]: card('ursus-1674-forte', 10) + next, [LS_PROFILE + 'page/2/']: card('ursus-1674-forte-2', 5) + card('nowy', 1) };
	const r = await fetchLs(async u => pages[u], known, async ms => waits.push(ms));
	assert.deepEqual(r.mods, { 1: { url: 'https://ls-portal.eu/pl/ursus-1674-forte/', downloads: 15 } });
	assert.deepEqual(r.unmatched, ['nowy']); assert.ok(waits.length === 1 && waits[0] >= 5000);
	await assert.rejects(fetchLs(async () => '<html></html>', known, async () => {}));
});

test('strona: ta sama lista modów, pobrania zsumowane, link do LS-Portal', () => {
	const C = read('site.json'), live = read('kingmods.json'); delete live.lsportal;
	const id = '78705', url = 'https://ls-portal.eu/pl/ursus-6-cylinder-pack/';
	const L = { ...live, lsportal: { mods: { [id]: { url, downloads: 1000 }, 15000001: { url: 'https://ls-portal.eu/pl/first-person-camera-and-fov/', downloads: 4 }, 999: { url, downloads: 9 } } } };
	const a = applyLive(C, live).modding.mods, b = applyLive(C, L).modding.mods;
	assert.deepEqual(b.map(m => m.url), a.map(m => m.url));
	b.forEach((m, i) => assert.equal(m.downloads - a[i].downloads, { [id]: 1000, 15000001: 4 }[modIdOf(m)] || 0));
	const out = renderSite(C, read('images.json'), L);
	for (const f of [`mod-${id}.html`, `en/mod-${id}.html`]) assert.ok(out[f].includes(`href="${url}"`));
	const m = JSON.parse(out['content/mods-index.json']).mods.find(x => x.id === id);
	assert.equal(m.dl, live.mods[id].downloads + 1000); assert.equal(m.ls.dl, 1000);
	const M = n => withoutDownloads(renderSite(C, read('images.json'), { ...L, lsportal: { mods: { [id]: { url, downloads: n } } } })[`mod-${id}.html`]);
	assert.equal(M(1000), M(2345)); // sama zmiana liczb nie zapisuje strony moda co rundę
});

test('ręczne dopasowania wskazują mody, które są na stronie', () => {
	const have = new Set(applyLive(read('site.json'), read('kingmods.json')).modding.mods.map(modIdOf));
	for (const id of Object.values(LS_SAME)) assert.ok(have.has(id), id);
});

test('zapis: czas odczytu zapisuje się, ale nie liczy się jako zmiana danych', () => {
	const o = t => ({ mods: {}, lsportal: { checked: t, mods: { 1: { downloads: 1 } } } });
	assert.equal(dataSig(o('2026-01-01T00:00:00Z')), dataSig(o('2026-01-01T03:00:00Z')));
	assert.ok(checkedStale(o('2026-01-01T00:00:00Z'), o('2026-01-01T03:00:00Z')));
	assert.ok(!checkedStale(o('2026-01-01T00:00:00Z'), o('2026-01-01T00:00:00Z')));
});

test('nieudana próba: następna dopiero po 3 godzinach, liczby zostają', () => {
	const now = Date.parse('2026-01-02T12:00:00Z');
	assert.ok(lsDue({}, now)); assert.ok(lsDue(null, now));
	assert.ok(!lsDue({ checked: '2026-01-01T00:00:00Z', tried: '2026-01-02T10:00:00Z' }, now));
	assert.ok(lsDue({ checked: '2026-01-01T00:00:00Z', tried: '2026-01-02T09:00:00Z' }, now));
	const o = tried => ({ mods: {}, lsportal: { mods: {}, tried } });
	assert.equal(dataSig(o('a')), dataSig(o('b'))); assert.ok(checkedStale(o('a'), o('b')));
});

test('zapisane liczby: każdy mod jest na stronie i ma link', () => {
	const have = new Set(applyLive(read('site.json'), read('kingmods.json')).modding.mods.map(modIdOf)), S = read('lsportal.json');
	for (const [id, m] of Object.entries(S.mods)) { assert.ok(have.has(id), id); assert.match(m.url, /^https:\/\/ls-portal\.eu\/pl\//); assert.ok(m.downloads > 0); }
});
