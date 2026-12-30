// Adresy bez „.html”: odnośniki na stronach i przekierowania serwera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { renderSite } from '../admin/engine/render.js';
import worker from '../cloudflare/src/index.js';

const root = new URL('../', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL('content/' + f, root), 'utf8'));
const out = renderSite(read('site.json'), read('images.json'), read('kingmods.json'));

test('strony: żaden odnośnik nie ma .html, a każdy prowadzi do istniejącej strony', () => {
	const bad = new Set();
	for (const [f, h] of Object.entries(out)) {
		if (!f.endsWith('.html')) continue;
		for (const [, u] of h.matchAll(/\s(?:href|action|content)="(?:0; url=)?([^"]*)"/g)) if (/^(?!https?:)[^\s]*\.html([?#]|$)|dodoscompany\.com\/[^\s]*\.html/.test(u)) bad.add(`${f}: ${u}`);
		for (const [, u] of h.matchAll(/<(?:a|form)\s[^>]*?(?:href|action)="([^"]*)"/g)) {
			const base = f === '404.html' ? 'https://dodoscompany.com/' : 'https://dodoscompany.com/' + f;
			const x = new URL(u.replace(/&amp;/g, '&'), base);
			if (x.origin !== 'https://dodoscompany.com' || /\.\w+$/.test(x.pathname)) continue;
			const p = decodeURI(x.pathname.slice(1)), file = p === '' || p.endsWith('/') ? p + 'index.html' : p + '.html';
			if (!out[file] && !existsSync(new URL(file, root))) bad.add(`${f}: brak ${u}`);
		}
	}
	assert.deepEqual([...bad].slice(0, 20), []);
	assert.doesNotMatch(out['sitemap.xml'], /\.html/);
	assert.doesNotMatch(out['feed.xml'], /dodoscompany\.com\/[^"<]*\.html/);
	assert.match(out['modding-fs25.html'], /rel="canonical" href="https:\/\/dodoscompany\.com\/modding-fs25"/);
	for (const p of JSON.parse(out['content/mods-index.json']).pages) assert.doesNotMatch(JSON.stringify(p.href), /\.html/);
});

const page = () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
const files = new Set(['/index.html', '/en/index.html', '/modding-fs25.html', '/en/apps.html', '/404.html', '/admin/index.html']);
const env = { ACCOUNTS: 'off', ASSETS: { fetch: async r => {
	const p = new URL(r.url).pathname;
	if (p === '/generic.html') return new Response(null, { status: 301, headers: { location: '/oferta' } });
	if (!files.has(p)) return new Response('brak', { status: 404, headers: { 'content-type': 'text/html' } });
	return r.headers.get('if-none-match') ? new Response(null, { status: 304 }) : page();
} } };
const get = (p, init) => worker.fetch(new Request('https://dodoscompany.com' + p, init), env, {});

test('serwer: stare adresy z .html przekierowują, nowe działają', async () => {
	for (const [from, to] of [['/modding-fs25.html', '/modding-fs25'], ['/modding-fs25.html?a=1&b=2', '/modding-fs25?a=1&b=2'], ['/index.html', '/'], ['/en/index.html', '/en/'], ['/en/apps.html', '/en/apps']]) {
		const r = await get(from);
		assert.equal(r.status, 301, from); assert.equal(r.headers.get('location'), 'https://dodoscompany.com' + to);
		assert.equal((await get(to)).status, 200, to);
	}
	assert.equal((await get('/modding-fs25.html', { headers: { 'if-none-match': 'x' } })).status, 301);
	assert.equal((await get('/generic.html')).headers.get('location'), '/oferta');
	assert.equal((await get('/nie-ma.html')).status, 404); assert.equal((await get('/nie-ma')).status, 404);
	assert.equal((await get('/admin/index.html')).status, 200); assert.equal((await get('/404.html')).status, 200);
});

// Cloudflare: każda odpowiedź (także strona 404) ma etag, a zgodny If-None-Match daje 304
const etagEnv = { ACCOUNTS: 'off', ASSETS: { fetch: async r => {
	const p = new URL(r.url).pathname, ok = files.has(p), etag = ok ? `"${p}"` : '"404"';
	if (r.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers: { etag } });
	return new Response('<html></html>', { status: ok ? 200 : 404, headers: { 'content-type': 'text/html', etag } });
} } };

test('serwer: ponowne wejście na stronę z pamięci przeglądarki nie daje 404', async () => {
	const ask = (p, etag) => worker.fetch(new Request('https://dodoscompany.com' + p, etag ? { headers: { 'if-none-match': etag } } : {}), etagEnv, {});
	for (const p of ['/', '/en/', '/modding-fs25', '/en/apps']) {
		const first = await ask(p);
		assert.equal(first.status, 200, p);
		assert.equal((await ask(p, first.headers.get('etag'))).status, 304, p + ' z pamięci');
		assert.equal((await ask(p, '"stara-wersja"')).status, 200, p + ' po zmianie strony');
		assert.equal((await ask(p, '"404"')).status, 200, p + ' po zapamiętanym błędzie 404');
	}
	assert.equal((await ask('/nie-ma')).status, 404);
	assert.equal((await ask('/en')).headers.get('location'), 'https://dodoscompany.com/en/');
	assert.equal((await ask('/admin')).headers.get('location'), 'https://dodoscompany.com/admin/');
});
