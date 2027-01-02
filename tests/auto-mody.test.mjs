// Nowe mody z KingMods: same trafiają na listę w panelu, a dane dalej idą za KingMods.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptLive, applyLive } from '../admin/engine/render.js';
import { SECTIONS, validate } from '../admin/js/schema.js';

const url = id => `https://www.kingmods.net/en/fs25/mods/${id}/mod-${id}`;
const live = (id, o = {}) => ({ id: String(id), title: 'Mod ' + id, url: url(id), image: url(id) + '.jpg', downloads: 10, rating: 4, version: '1.0.0.0', date: '2026-12-0' + id + 'T10:00:00Z', categoryEn: 'Cars', ...o });
const K = (...l) => ({ mods: Object.fromEntries(l.map(x => [x.id, x])) });
const own = { title: 'Moja nazwa', url: url(1), image: 'images/uploads/a.jpg', description: { pl: 'Opis', en: '' }, date: '2026-12-01', downloads: 1, visible: true };
const ids = M => M.mods.map(m => /mods\/(\d+)/.exec(m.url)[1]).join();

test('nowe mody trafiają na górę listy od najnowszych, bez ukrytych i połączonych', () => {
	const M = { mods: [own], hiddenKingmods: ['4'], merges: [{ from: '5', into: '1' }] };
	adoptLive(M, K(live(1), live(2), live(3), live(4), live(5)));
	assert.equal(ids(M), '3,2,1');
	assert.deepEqual(M.mods[0].category, { pl: 'Samochody', en: 'Cars' });
	const once = JSON.stringify(M); adoptLive(M, K(live(1), live(2), live(3), live(4), live(5)));
	assert.equal(JSON.stringify(M), once, 'powtórka niczego nie zmienia');
	adoptLive(M, null); assert.equal(JSON.stringify(M), once, 'brak danych z KingMods niczego nie kasuje');
});

test('wpis automatyczny idzie za KingMods, a własny zachowuje nazwę i opis; pobrania obu na żywo', () => {
	const M = { mods: [structuredClone(own)] }; adoptLive(M, K(live(1), live(2)));
	const out = applyLive({ modding: M }, K(live(1, { downloads: 50 }), live(2, { downloads: 70, title: 'Nowa nazwa' }))).modding.mods;
	assert.deepEqual(out.map(m => [m.title, m.downloads]), [['Nowa nazwa', 70], ['Moja nazwa', 50]]);
});

test('strona wygląda tak samo, czy wpis jest już zapisany na liście, czy jeszcze nie', () => {
	const L = K(live(1), live(2)), M = { mods: [structuredClone(own)] }, strip = C => JSON.parse(JSON.stringify(applyLive(C, L).modding.mods)); // bez pól undefined
	const before = strip({ modding: structuredClone(M) }); adoptLive(M, L);
	assert.deepEqual(strip({ modding: M }), before);
});

test('mod usunięty z KingMods znika, jeśli nikt go nie edytował', () => {
	const M = { mods: [structuredClone(own)] }; adoptLive(M, K(live(1), live(2)));
	assert.equal(ids(applyLive({ modding: M }, K(live(3))).modding), '3,1');
});

test('mod z KingMods można opublikować bez opisu, ręczny nie', () => {
	const f = SECTIONS.find(s => s.id === 'mods').fields, M = { mods: [] }; adoptLive(M, K(live(2, { image: null, date: null })));
	assert.deepEqual(validate(M.mods[0], f), []);
	assert.deepEqual(validate({ ...M.mods[0], url: 'https://modsfire.com/x' }, f).map(e => e.k).sort(), ['date', 'description', 'image']);
});
