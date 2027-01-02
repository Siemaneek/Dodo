// Miniaturki modów: po aktualizacji na KingMods strona pokazuje nowe zdjęcie, a własne zdjęcie z panelu zostaje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyLive, liveThumb } from '../admin/engine/render.js';

const U = 'https://www.kingmods.net/uploads/fs25/mods/', url = 'https://www.kingmods.net/en/fs25/mods/85095/sdf-series-7';
const thumb = (image, live) => applyLive({ modding: { mods: [{ url, image }] } }, { mods: { 85095: { id: '85095', url, image: live } } }).modding.mods[0].image;

test('stara miniaturka z KingMods zapisana w panelu ustępuje nowej', () => {
	assert.equal(thumb(U + 'sdf-fs25-stara.jpg', U + 'sdf-fs25-nowa.jpg'), U + 'sdf-fs25-nowa.jpg');
	assert.equal(thumb('', U + 'sdf-fs25-nowa.jpg'), U + 'sdf-fs25-nowa.jpg');
});

test('własne zdjęcie zostaje, a brak danych z KingMods niczego nie kasuje', () => {
	assert.equal(thumb('images/uploads/moje.jpg', U + 'nowa.jpg'), 'images/uploads/moje.jpg');
	assert.equal(thumb(U + 'stara.jpg', null), U + 'stara.jpg');
	assert.equal(liveThumb('', undefined), '');
});
