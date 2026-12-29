// Ceny (assets/pc-parse.js), publikowanie z panelu (admin/js/github.js) i budowanie stron (admin/engine).
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { naLiczbe, wyciagnij } from '../assets/pc-parse.js';
import { GitHub } from '../admin/js/github.js';
import { renderSite } from '../admin/engine/render.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

test('ceny wpisane jako tekst', () => {
	const cases = { '1.299': 1299, '1.299 zł': 1299, '12.499': 12499, '1,299': 1299, '1 299,00 zł': 1299, '1.299,99': 1299.99, '1,299.99': 1299.99, '1299.00': 1299, '1299,5': 1299.5, '49.99': 49.99, '49,9': 49.9, '1.234.567': 1234567, '1234.567': 1234.57, '0.500': 0.5, '1299,000': 1299, '': null, 'brak': null };
	for (const [t, v] of Object.entries(cases)) assert.equal(naLiczbe(t), v, t);
	assert.equal(naLiczbe(1299.5), 1299.5); assert.equal(naLiczbe(null), null);
});

test('ceny z danych strony sklepu', () => {
	const cena = p => wyciagnij(`<script type="application/ld+json">{"@type":"Product","name":"X","offers":{"@type":"Offer","price":${JSON.stringify(p)}}}</script>`, 'https://www.x-kom.pl/p/1').cena;
	for (const [t, v] of [['1299.00', 1299], ['99.000', 99], ['49.990', 49.99], ['1.299', 1299], ['1299', 1299], [1299.5, 1299.5]]) assert.equal(cena(t), v, String(t));
	assert.equal(wyciagnij('<span class="a-offscreen">1.299,00 zł</span>', 'https://www.amazon.pl/dp/1').cena, 1299);
});

test('uszkodzony znak na stronie sklepu nie przerywa odczytu', () => {
	const w = wyciagnij('<title>Karta &#99999999; RTX &#x41;</title><meta property="product:price:amount" content="2499.00">', 'https://www.x-kom.pl/p/1');
	assert.equal(w.cena, 2499); assert.equal(w.nazwa, 'Karta RTX A');
});

/* ---------------------------------------------------------------- publikowanie z panelu */
const blob = t => createHash('sha1').update(`blob ${Buffer.byteLength(t)}\0${t}`).digest('hex');
function fakeGitHub(files, { onTree = () => { } } = {}) {
	globalThis.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
	const g = { files: { ...files }, head: 'h0', n: 0, trees: {}, commits: {}, log: [] };
	g.push = change => { Object.assign(g.files, change); g.head = 'bot' + (++g.n); };
	const R = (x, status = 200) => new Response(JSON.stringify(x), { status });
	globalThis.fetch = async (u, o = {}) => {
		const p = String(u).split('/repos/Siemaneek/Dodo')[1], b = o.body ? JSON.parse(o.body) : null;
		if (p === '/git/ref/heads/main') return R({ object: { sha: g.head } });
		if (p.startsWith('/git/commits/')) return R({ tree: { sha: 't-' + p.split('/').pop() } });
		if (p.startsWith('/git/trees/')) return R({ tree: Object.entries(g.files).map(([path, t]) => ({ path, type: 'blob', sha: blob(t) })) });
		if (p === '/git/blobs') { g.trees[blob(Buffer.from(b.content, 'base64').toString())] = Buffer.from(b.content, 'base64').toString(); return R({}); }
		if (p === '/git/trees') { onTree(g); g.pending = b.tree; return R({ sha: 'nt' }); }
		if (p === '/git/commits') { g.commits['c' + (++g.n)] = { parent: b.parents[0], tree: g.pending }; return R({ sha: 'c' + g.n }); }
		if (p === '/git/refs/heads/main') { const c = g.commits[b.sha]; if (c.parent !== g.head) return R({ message: 'Update is not a fast forward' }, 422); for (const f of c.tree) g.files[f.path] = g.trees[f.sha]; g.head = b.sha; return R({}); }
		throw new Error('nieznane zapytanie ' + p);
	};
	return g;
}
const site = 'content/site.json';

test('publikacja: zapis bota w trakcie nie jest konfliktem i nie ginie', async () => {
	let once = true;
	const g = fakeGitHub({ [site]: 'A', 'content/kingmods.json': '1' }, { onTree: g => { if (once) { once = false; g.push({ 'content/kingmods.json': '2' }); } } });
	const r = await new GitHub('t').commitFiles([{ path: site, text: 'B' }], 'm', { expect: { [site]: blob('A') } });
	assert.deepEqual(g.files, { [site]: 'B', 'content/kingmods.json': '2' });
	assert.equal(r.sha, g.head); assert.equal(r.blobs[site], blob('B'));
});

test('publikacja: zmiana treści przez inną osobę zatrzymuje zapis', async () => {
	const g = fakeGitHub({ [site]: 'cudza zmiana' });
	await assert.rejects(new GitHub('t').commitFiles([{ path: site, text: 'B' }], 'm', { expect: { [site]: blob('A') } }), e => e.kind === 'stale');
	assert.equal(g.files[site], 'cudza zmiana');
});

/* ---------------------------------------------------------------- budowanie stron */
test('strony: polityka prywatności istnieje w obu językach i prowadzą do niej formularze i czat', () => {
	const read = f => JSON.parse(readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
	const out = renderSite(read('site.json'), read('images.json'), read('kingmods.json'));
	for (const [page, priv] of [['kontakt.html', 'polityka-prywatnosci'], ['kontakt-modding.html', 'polityka-prywatnosci'], ['en/contact.html', 'privacy-policy'], ['en/modding-contact.html', 'privacy-policy']]) {
		const main = out[page].split('<footer')[0];
		assert.equal(main.split(`${priv}"`).length - 1, 2, page);
		assert.doesNotMatch(main, /bez pośredników|no middlemen/);
	}
	assert.match(out['polityka-prywatnosci.html'], /hreflang="en"/);
	assert.match(out['polityka-prywatnosci.html'], /Administratorem danych jest Dominik/);
	assert.match(out['en/privacy-policy.html'], /data controller is Dominik/);
	assert.match(out['sitemap.xml'], /polityka-prywatnosci/);
	for (const [f, html] of Object.entries(out)) if (f.endsWith('.html')) assert.doesNotMatch(html, /\bundefined\b|\[object Object\]/, f);
});
