import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDict, trDetail, trText } from '../scripts/tlumacz.mjs';
const T = loadDict(new URL('../content/tlumaczenia.json', import.meta.url));

test('znane linie po polsku, nieznane i odstępy bez zmian', () => {
	assert.equal(trText('WINTER\n\n\n- Brand new line', T.pl), 'ZIMA\n\n\n- Brand new line');
	assert.equal(trText('constructor', T.pl), 'constructor');
});
test('angielska wersja opisu nie dostaje polskich linii, drugi przebieg nic nie zmienia', () => {
	const d = { description: { en: 'BUILDINGS', pl: 'BUILDINGS' }, changelog: { en: [{ version: '1', text: 'WINTER' }], pl: [{ version: '1', text: 'WINTER' }] } };
	const a = trDetail(d, T);
	assert.deepEqual(a.description, { en: 'BUILDINGS', pl: 'BUDYNKI' });
	assert.equal(a.changelog.en[0].text, 'WINTER'); assert.equal(a.changelog.pl[0].text, 'ZIMA');
	assert.deepEqual(trDetail(a, T), a);
});
test('liczby i nazwy modów zostają takie same po tłumaczeniu', () => {
	const pick = s => [...new Set(s.match(/FS25_\w+|\d+/g) || [])].sort().join(' ');
	for (const [k, v] of Object.entries(T.pl)) assert.equal(pick(v), pick(k), k);
});
