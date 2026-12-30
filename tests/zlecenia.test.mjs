// Strona moddingu: sekcja „Zlecenia na mody” (PL/EN), a po wyczyszczeniu nagłówka w panelu znika razem z przyciskiem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderSite } from '../admin/engine/render.js';

const read = f => JSON.parse(readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
const site = read('site.json'), render = s => renderSite(s, read('images.json'), read('kingmods.json'));

test('zlecenia: sekcja, przycisk i temat w kontakcie', () => {
	const out = render(site);
	assert.match(out['modding-fs25.html'], /id="zlecenia"/); assert.match(out['modding-fs25.html'], /href="#zlecenia"/);
	assert.match(out['en/fs25-modding.html'], /id="orders"/); assert.match(out['en/fs25-modding.html'], /href="#orders"/);
	assert.match(out['modding-fs25.html'], /kontakt-modding\?temat=Zlecenie%20na%20mod#kontakt/);
	assert.match(out['kontakt-modding.html'], /Zlecenie na mod/); assert.match(out['en/modding-contact.html'], /Mod commission/);
});

test('zlecenia: pusty nagłówek usuwa sekcję i przycisk', () => {
	const s = structuredClone(site); s.modding.orders.title = { pl: '', en: '' };
	assert.doesNotMatch(render(s)['modding-fs25.html'], /zlecenia/);
});
