// Formularz kontaktowy z załącznikami: sprawdzanie plików na serwerze, treść maila i pole na stronach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D1 } from './d1.mjs';
import worker from '../cloudflare/src/index.js';
import { TYPES, MAX_FILES, MAX_TOTAL } from '../cloudflare/src/contact.js';

const O = 'https://dodoscompany.com';
function setup(over = {}) {
	const sent = [];
	const env = { DB: D1(), CONTACT_TO: 'team@example.com', CONTACT_FROM: 'form@example.com', EMAIL: { send: async m => { sent.push(m); return { messageId: '1' }; } }, ...over };
	const post = async (files, fields = {}, h = {}) => {
		const f = new FormData();
		for (const [k, v] of Object.entries({ name: 'Jan', email: 'jan@example.com', subject: 'Temat', message: 'Treść', page: '/kontakt', ...fields })) f.append(k, v);
		for (const [n, b] of files) f.append('files', new Blob([b], { type: 'text/html' }), n);
		const r = await worker.fetch(new Request(O + '/api/kontakt', { method: 'POST', body: f, headers: { origin: O, 'cf-connecting-ip': '1.1.1.1', ...h } }), env, { waitUntil() { } });
		return [r.status, (await r.json()).error];
	};
	return { env, sent, post };
}

test('załącznik dochodzi bez zmian, odpowiedź idzie do nadawcy, typ ustala serwer', async () => {
	const { sent, post } = setup(), bytes = new Uint8Array([0, 255, 13, 10, 7]);
	assert.deepEqual(await post([['zdjęcie auta.JPG', bytes], ['log.txt', 'x']]), [200, undefined]);
	const m = sent[0];
	assert.equal(m.to, 'team@example.com'); assert.equal(m.replyTo, 'jan@example.com'); assert.equal(m.subject, 'Temat');
	assert.deepEqual(m.attachments.map(a => [a.filename, a.type]), [['zdjęcie auta.jpg', 'image/jpeg'], ['log.txt', 'text/plain']]);
	assert.deepEqual(new Uint8Array(m.attachments[0].content), bytes);
	assert.match(m.text, /Jan <jan@example\.com>[\s\S]*Treść/);
});

test('odrzuca za duże, za liczne, niedozwolone i brakujące pliki', async () => {
	const { sent, env } = setup();
	const p = f => setup({ EMAIL: env.EMAIL }).post(f);
	assert.deepEqual(await p([['a.pdf', new Uint8Array(MAX_TOTAL + 1)]]), [413, 'za_duze']);
	assert.deepEqual(await p([['a.pdf', new Uint8Array(MAX_TOTAL + 1e6)]]), [413, 'za_duze']);
	assert.deepEqual(await p(Array.from({ length: MAX_FILES + 1 }, (_, i) => [i + '.txt', 'x'])), [413, 'za_duzo_plikow']);
	for (const n of ['a.exe', 'a.pdf.html', 'a.svg', 'a.zip', 'bez', 'a.constructor']) assert.deepEqual(await p([[n, 'x']]), [415, 'zly_typ'], n);
	assert.deepEqual(await p([]), [400, 'brak_plikow']);
	assert.equal(sent.length, 0);
	assert.deepEqual(await p([['a.pdf', new Uint8Array(MAX_TOTAL)]]), [200, undefined]);
});

test('zły adres, obca strona, automat, limit tempa, brak ustawień i błąd wysyłki', async () => {
	const F = [['a.txt', 'x']];
	const a = setup();
	assert.deepEqual(await a.post(F, { email: 'a@b.pl, c@d.pl' }), [400, 'zle_dane']);
	assert.deepEqual(await a.post(F, {}, { origin: 'https://example.com' }), [403, 'obce_zrodlo']);
	assert.deepEqual(await a.post(F, { _gotcha: 'x' }), [200, undefined]);
	assert.equal(a.sent.length, 0);
	await a.post(F, { subject: 'A\r\nBcc: x@y.pl' });
	assert.equal(a.sent[0].subject, 'A Bcc: x@y.pl');
	await a.post(F); await a.post(F);
	assert.deepEqual(await a.post(F), [429, 'za_szybko']);
	assert.deepEqual(await setup({ EMAIL: undefined }).post(F), [503, 'nie_skonfigurowano']);
	assert.deepEqual(await setup({ EMAIL: { send: async () => { throw new Error('x'); } } }).post(F), [502, 'nie_wyslano']);
});

test('strona i serwer mają te same limity', () => {
	const js = readFileSync(new URL('../assets/site.js', import.meta.url), 'utf8');
	const m = /const ATT = \{ files: (\d+), total: ([\d* ]+), ext: \[([^\]]+)\]/.exec(js);
	assert.equal(+m[1], MAX_FILES);
	assert.equal(m[2].split('*').reduce((a, b) => a * +b, 1), MAX_TOTAL);
	assert.deepEqual(m[3].match(/\w+/g).sort(), Object.keys(TYPES).sort());
});
