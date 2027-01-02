// Projekty „Work in progress” z KingMods: odczyt, strona „W budowie”, ukrywanie w panelu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adoptLive, applyLive, renderSite } from '../admin/engine/render.js';
import { parseWip, parseWipLinks, snapshotOf } from '../scripts/kingmods-parse.mjs';
import { dataSig } from '../scripts/kingmods-rules.mjs';
import { SECTIONS } from '../admin/js/schema.js';

const json = p => JSON.parse(readFileSync(new URL('../content/' + p, import.meta.url)));
const url = 'https://www.kingmods.net/en/fs25/work-in-progress/2194/ursus-1934', img = n => `https://www.kingmods.net/uploads/fs25/wips/${n}.jpg`;
const post = (id, title, text, imgs) => `<div id="wip-post-${id}" class="x"><div><div class="t">${title}</div>\n<time datetime="2027-01-0${id}T10:00:00Z">dziś</time></div>
	<div x-data="lineClamp(12,19)"><p x-bind="expandable">${text}</p></div>${imgs.map(i => `<img @click="a" src="${img(i)}" alt="">`).join('')}
	<div wire:snapshot="{&quot;memo&quot;:{&quot;name&quot;:&quot;like&quot;}}"></div><time datetime="2020-01-01T00:00:00Z">komentarz</time></div>`;
const page = `<meta property="og:url" content="${url}"><meta property="og:image" content="${img('a')}"><h1 class="h"> Ursus 1934 </h1>
	<a href="https://www.kingmods.net/en/profile/siemanek" title="Siemanek">Siemanek</a><a href="https://www.kingmods.net/en/fs25/categories/tractors/medium-tractors"><img src="x"> Medium Tractors </a>
	<div><svg></svg> 24% </div><div wire:snapshot="{&quot;memo&quot;:{&quot;name&quot;:&quot;infinite-loading.wips.show.posts&quot;}}">${post(2, 'Nowa &amp; lepsza', 'Opis.<br />\n<br />\n- jeden<br />\n- dwa<br />\nKoniec &lt;b&gt;', ['a', 'b'])}${post(1, '', 'Start', ['c'])}</div>
	<button @click="$dispatch('scroll-to-wip-post-id', { wipPostId: 1})"></button><button @click="$dispatch('scroll-to-wip-post-id', { wipPostId: 2})"></button>
	<aside><a href="https://www.kingmods.net/en/profile/obcy">Obcy</a><div>100%</div></aside>`;
const live = (o = {}) => { const p = parseWip(page); return { id: p.id, title: p.title, url: p.url, image: p.image, categoryEn: p.categoryEn, progress: p.progress, date: p.posts[0].date, posts: p.posts.map(x => ({ ...x, title: { en: x.title, pl: x.title }, text: { en: x.text, pl: x.text } })), ...o }; };
const K = (...w) => ({ mods: {}, wip: Object.fromEntries(w.map(x => [x.id, x])) });

test('odczyt strony projektu: autor, postęp, kategoria i wpisy', () => {
	const p = parseWip(page);
	assert.deepEqual([p.id, p.title, p.mine, p.progress, p.categoryEn, p.postIds], ['2194', 'Ursus 1934', true, 24, 'Medium Tractors', ['1', '2']]);
	assert.deepEqual(p.posts.map(x => [x.id, x.title, x.date, x.images.length]), [['2', 'Nowa & lepsza', '2027-01-02T10:00:00Z', 2], ['1', '', '2027-01-01T10:00:00Z', 1]]);
	assert.equal(p.posts[0].text, 'Opis.\n\n- jeden\n- dwa\nKoniec <b>');
	assert.equal(parseWip(page.replace('profile/siemanek', 'profile/ktos')).mine, false);
	assert.deepEqual(parseWipLinks(`<a href="${url}">a</a><a href="${url}">b</a>`), [{ id: '2194', url }]);
	assert.ok(snapshotOf(page, 'infinite-loading.wips.show.posts')); assert.equal(snapshotOf(page, 'brak'), null);
});

test('projekt dochodzi sam, w panelu da się go ukryć, a po zniknięciu z KingMods odpada', () => {
	const M = { mods: [], wip: [{ id: 'rt', name: 'FS25 RayTracing', visible: true }] };
	adoptLive(M, K(live()));
	assert.deepEqual(M.wip.map(w => [w.name, !!w.auto, w.visible]), [['FS25 RayTracing', false, true], ['Ursus 1934', true, true]]);
	assert.equal(M.wip[1].pl, undefined, 'treść nie jest kopiowana do panelu');
	M.wip[1].visible = false; const once = JSON.stringify(M); adoptLive(M, K(live())); assert.equal(JSON.stringify(M), once);
	assert.equal(applyLive({ modding: M }, K(live({ progress: 50 }))).modding.wip[1].progress, 50);
	adoptLive(M, { mods: {} }); assert.equal(JSON.stringify(M), once, 'stare dane bez WIP niczego nie kasują');
	adoptLive(M, K()); assert.deepEqual(M.wip.map(w => w.name), ['FS25 RayTracing']);
});

test('projekt opisany ręcznie nie dubluje się z KingMods', () => {
	for (const own of [{ name: 'FS25 URSUS 1934' }, { name: 'Mój Ursus', kingmods: url }]) assert.equal(applyLive({ modding: { mods: [], wip: [own] } }, K(live())).modding.wip.length, 1);
});

test('strony: projekt z KingMods ma treść i zdjęcia, a ukryty prowadzi do wydanego moda', () => {
	const C = json('site.json'), L = json('kingmods.json'); L.wip = { 2194: live() };
	const b = C.modding.wip.find(w => w.id === 'fs25-bjornholm'); b.visible = false;
	const out = renderSite(C, json('images.json'), L), h = out['wip-2194.html'];
	assert.match(h, /24%/); assert.match(h, /<ul><li>jeden<\/li><li>dwa<\/li><\/ul>/); assert.match(h, /Koniec &lt;b&gt;/); assert.match(h, /Średnie ciągniki/);
	assert.doesNotMatch(h, /0 z 0|<h2>Etapy/);
	assert.match(out['w-budowie.html'], /href="wip-2194"/); assert.doesNotMatch(out['w-budowie.html'], /wip-fs25-bjornholm|Bjornholm FS15 Remake/);
	assert.match(out['wip-fs25-bjornholm.html'], /url=https:\/\/dodoscompany\.com\/mod-86085"/); assert.match(out['en/wip-fs25-bjornholm.html'], /\/en\/mod-86085"/);
	for (const [f, x] of Object.entries(out)) if (!/wip-fs25-bjornholm/.test(f)) assert.ok(!x.includes('wip-fs25-bjornholm'), `link do ukrytego projektu w ${f}`);
	b.visible = true; assert.match(renderSite(C, json('images.json'), L)['w-budowie.html'], /wip-fs25-bjornholm/);
});

test('zmiana w projekcie zapisuje dane, a panel ma listę „W budowie”', () => {
	assert.notEqual(dataSig(K(live())), dataSig(K(live({ progress: 30 }))));
	const s = SECTIONS.find(x => x.id === 'wip'); assert.equal(s.path, 'modding.wip');
	assert.equal(s.itemThumb({ images: [{ src: 'images/wip/a' }] }), 'images/wip/a-320.webp');
});
