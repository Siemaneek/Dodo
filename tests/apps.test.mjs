// Podstrona „Aplikacje na zamówienie”: obie wersje językowe, odnośniki i zrzuty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { renderSite } from '../admin/engine/render.js';

const root = new URL('../', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL('content/' + f, root), 'utf8'));
const out = renderSite(read('site.json'), read('images.json'), read('kingmods.json'));

test('aplikacje: strony PL i EN istnieją, wskazują na siebie i są w ofercie oraz mapie strony', () => {
	const pl = out['aplikacje.html'], en = out['en/apps.html'];
	assert.match(pl, /class="lang" href="en\/apps\.html"/); assert.match(en, /class="lang" href="\.\.\/aplikacje\.html"/);
	assert.match(out['oferta.html'], /app-teaser[^>]*href="aplikacje\.html"/); assert.match(out['en/services.html'], /app-teaser[^>]*href="apps\.html"/);
	assert.match(out['sitemap.xml'], /\/aplikacje</); assert.match(out['sitemap.xml'], /\/en\/apps</);
	for (const h of [pl, en]) assert.doesNotMatch(h, /undefined|\[object Object\]/);
});

test('aplikacje: wszystkie zrzuty i style istnieją na dysku', () => {
	for (const [f, n] of [['aplikacje.html', 20], ['en/apps.html', 20], ['oferta.html', 4], ['en/services.html', 4]]) {
		const files = new Set([...out[f].matchAll(/(?:\.\.\/)?(images\/apps\/[\w-]+\.webp|assets\/apps\.css)/g)].map(m => m[1]));
		assert.equal(files.size, n + 1, f);
		for (const x of files) assert.ok(existsSync(new URL(x, root)), x);
		if (f.startsWith('en/')) assert.doesNotMatch(out[f], /(?:src|href|srcset)="(?:images|assets)\/|, images\//);
	}
});
