// Formularz kontaktowy z załącznikami: sprawdzanie plików na serwerze, treść maila i pole na stronach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D1 } from './d1.mjs';
import worker from '../cloudflare/src/index.js';
import { TYPES, MAX_FILES, MAX_TOTAL } from '../cloudflare/src/files.js';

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
	for (const f of ['../assets/site.js', '../admin/js/app.js']) {
		const m = /const (?:CHAT_)?ATT = \{ files: (\d+), total: ([\d* ]+), ext: \[([^\]]+)\]/.exec(readFileSync(new URL(f, import.meta.url), 'utf8'));
		assert.equal(+m[1], MAX_FILES);
		assert.equal(m[2].split('*').reduce((a, b) => a * +b, 1), MAX_TOTAL);
		assert.deepEqual(m[3].match(/\w+/g).sort(), Object.keys(TYPES).sort());
	}
});

/* ---------------------------------------------------------------- czat */
function chat() {
	const DB = D1(readFileSync(new URL('../cloudflare/schema.sql', import.meta.url), 'utf8')), posts = [], dc = [], tasks = [], bytes = new Uint8Array(2e6).map((_, i) => i * 7);
	const env = { DB, SITE_URL: O, DISCORD_BOT_TOKEN: 'd', DISCORD_CHAT_CHANNEL: '11111', DISCORD_API: 'https://dc.test', GITHUB_API: 'https://gh.test' };
	const J = x => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
	globalThis.fetch = async (u, o = {}) => {
		const url = new URL(u);
		if (url.host === 'gh.test') return J(url.pathname === '/user' ? { login: 'Ala' } : { permissions: { push: true } });
		if (url.host === 'cdn.test') return new Response(bytes);
		if (o.method === 'POST') { posts.push(JSON.parse(o.body).content); return J({ id: String(1000 + posts.length) }); }
		if (o.method === 'PUT') return new Response(null, { status: 204 });
		return J(dc.filter(m => BigInt(m.id) > BigInt(url.searchParams.get('after') || 0)));
	};
	const call = async (path, fields, files = [], h = {}) => {
		let body; if (fields) { body = new FormData(); for (const [k, v] of Object.entries(fields)) body.append(k, v); for (const [n, b] of files) body.append('files', new Blob([b]), n); }
		const r = await worker.fetch(new Request(O + '/api/chat/' + path, { method: body ? 'POST' : 'GET', body, headers: { origin: O, 'cf-connecting-ip': '1.1.1.1', ...h } }), env, { waitUntil: t => tasks.push(t) });
		await Promise.all(tasks); return r;
	};
	return { DB, env, posts, dc, bytes, call, count: async t => (await DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first()).n };
}
const same = async (r, bytes) => assert.ok(Buffer.from(await r.arrayBuffer()).equals(Buffer.from(bytes)));

test('czat: plik gościa dochodzi do zespołu, odpowiedzi z plikiem z panelu i Discorda do gościa', async () => {
	const c = chat(), staff = { authorization: 'Bearer x' };
	const s = await (await c.call('send', { text: '', lang: 'pl' }, [['zrzut.png', c.bytes]])).json();
	assert.equal(s.msg.f[0].n, 'zrzut.png');
	const f = await c.call('file?k=' + s.msg.f[0].k);
	assert.equal(f.headers.get('content-type'), 'image/png'); assert.match(f.headers.get('content-disposition'), /^inline/); assert.match(f.headers.get('content-security-policy'), /sandbox/);
	await same(f, c.bytes);
	assert.ok(c.posts[0].includes('/api/chat/file?k=' + s.msg.f[0].k));
	assert.equal((await (await c.call('admin/list', null, [], staff)).json()).threads[0].last, '📎 Załącznik');

	const r = await (await c.call('admin/reply', { id: s.id, text: 'Oferta' }, [['ofertą.pdf', 'pdf']], staff)).json();
	assert.match((await c.call('file?k=' + r.msg.f[0].k)).headers.get('content-disposition'), /^attachment/);
	c.dc.push({ id: '2001', type: 0, content: `#${s.code}`, author: { username: 'Ala' }, attachments: [{ filename: 'foto.jpg', size: 2e6, url: 'https://cdn.test/a' }, { filename: 'gra.exe', size: 5, url: 'https://cdn.test/b' }] });
	const { netSync } = await import('../cloudflare/src/chat.js');
	await netSync(c.env, true); await netSync(c.env, true);
	const msgs = (await (await c.call(`poll?id=${s.id}&token=${s.token}`)).json()).msgs;
	assert.deepEqual(msgs.map(m => m.f?.map(x => x.n)), [['zrzut.png'], ['ofertą.pdf'], ['foto.jpg']]);
	await same(await c.call('file?k=' + msgs[2].f[0].k), c.bytes);
	assert.equal(c.posts.filter(p => /gra\.exe/.test(p)).length, 1);

	await c.call('admin/delete', { id: s.id }, [], staff);
	assert.equal(await c.count('chat_files'), 0); assert.equal(await c.count('chat_chunks'), 0);
	assert.equal((await c.call('file?k=' + s.msg.f[0].k)).status, 404);
});

test('czat: niedozwolony plik nie zakłada rozmowy, stare pliki znikają, bez uprawnień nie da się odpisać', async () => {
	const c = chat();
	assert.equal((await c.call('send', { text: 'x' }, [['a.exe', 'x']])).status, 415);
	assert.equal(await c.count('chat_threads'), 0);
	const s = await (await c.call('send', { text: 'x' }, [['a.txt', 'x']])).json();
	assert.equal((await c.call('admin/reply', { id: s.id, text: 'x' }, [['a.txt', 'x']])).status, 401);
	await c.DB.prepare('UPDATE chat_files SET created_at = created_at - 31 * 86400').run(); await c.DB.prepare('UPDATE chat_msgs SET created_at = created_at - 31 * 86400').run();
	assert.equal((await c.call('file?k=' + s.msg.f[0].k)).status, 404);
	assert.deepEqual((await (await c.call(`poll?id=${s.id}&token=${s.token}`)).json()).msgs[0].f, [{ n: 'a.txt', s: 1 }]);
	const { chatCron } = await import('../cloudflare/src/chat.js'); await chatCron(c.env);
	assert.equal(await c.count('chat_chunks'), 0); assert.equal(await c.count('chat_msgs'), 1);
	assert.equal((await c.call('file?k=../x')).status, 404);
});
