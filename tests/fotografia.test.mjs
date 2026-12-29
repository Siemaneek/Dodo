// Podstrona „Fotografia”: obie wersje, znak wodny na każdym zdjęciu, brak metadanych EXIF (data, aparat, miejsce).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderSite } from '../admin/engine/render.js';

const root = new URL('../', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL('content/' + f, root), 'utf8'));
const site = read('site.json'), images = read('images.json');
const out = renderSite(site, images, read('kingmods.json'));

test('fotografia: strony PL i EN, odnośnik z kafelka i mapa strony', () => {
	for (const f of ['fotografia.html', 'en/photography.html']) {
		assert.equal((out[f].match(/data-lightbox=/g) || []).length, site.photos.length);
		assert.doesNotMatch(out[f], /undefined|\[object Object\]/);
	}
	assert.match(out['index.html'], /media-card[^>]*href="fotografia"/);
	assert.match(out['en/index.html'], /media-card[^>]*href="photography"/);
	assert.match(out['sitemap.xml'], /\/en\/photography</);
});

test('fotografia: każde zdjęcie ma znak wodny, a pliki nie mają EXIF', () => {
	for (const { image } of site.photos) {
		const e = images.images[image];
		assert.equal(e?.wm, 1, image);
		for (const f of [image, ...e.variants.map(v => v[1])]) assert.ok(!readFileSync(new URL(f, root)).includes('Exif'), f);
	}
});
