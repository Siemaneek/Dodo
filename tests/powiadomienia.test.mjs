// Powiadomienia push o czacie: szyfrowanie (przykład z RFC 8291), kto je dostaje i kiedy przestaje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D1 } from './d1.mjs';
import worker from '../cloudflare/src/index.js';
import { encrypt } from '../cloudflare/src/push.js';
import { sha256, now } from '../cloudflare/src/util.js';

const O = 'https://dodoscompany.com', FCM = 'https://fcm.googleapis.com/fcm/send/';
const b64u = b => Buffer.from(b).toString('base64url'), un = s => new Uint8Array(Buffer.from(s, 'base64url'));
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const AUTH = 'BTBZMqHH6r4Tts7J_aSIgg', UA = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';

test('szyfrowanie zgadza się co do bajtu z przykładem z RFC 8291', async () => {
	const pub = un('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
	const keys = { publicKey: await crypto.subtle.importKey('raw', pub, EC, true, []), privateKey: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33)), d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, EC, false, ['deriveBits']) };
	const out = await encrypt('When I grow up, I want to be a watermelon', UA, AUTH, { keys, salt: un('DGv6ra1nlYgDCS1FRnbzlw') });
	assert.equal(b64u(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

// jedna baza na cały plik (serwer zakłada tabele raz na proces), czyszczona przed każdym testem
const DB = D1(readFileSync(new URL('../cloudflare/schema.sql', import.meta.url), 'utf8'));
function setup() {
	for (const t of ['push_subs', 'panel_users', 'panel_sessions', 'chat_threads', 'rate']) try { DB.exec('DELETE FROM ' + t); } catch { /* jeszcze nie ma */ }
	const sent = [], tasks = [], st = { push: 201 };
	const env = { DB, SITE_URL: O, GITHUB_API: 'https://gh.test' };
	globalThis.fetch = async (u, o = {}) => {
		const url = new URL(u);
		if (url.host === 'gh.test') return new Response(JSON.stringify(url.pathname === '/user' ? { login: 'Ala' } : { permissions: { push: o.headers.authorization !== 'Bearer obcy' } }));
		sent.push({ url: String(u), h: o.headers, body: o.body }); return new Response(null, { status: st.push });
	};
	const call = async (path, b, tok, h = {}) => {
		const r = await worker.fetch(new Request(O + '/api/chat/' + path, { method: b ? 'POST' : 'GET', body: b ? JSON.stringify(b) : undefined, headers: { origin: O, 'cf-connecting-ip': '1.1.1.1', ...(tok ? { authorization: 'Bearer ' + tok } : {}), ...h } }), env, { waitUntil: p => tasks.push(p) });
		await Promise.all(tasks.splice(0)); return [r.status, await r.json()];
	};
	const sub = (n = 'a', endpoint = FCM + n) => ({ sub: { endpoint, keys: { p256dh: UA, auth: AUTH } }, device: 'Telefon' });
	return { env, DB, sent, st, call, sub };
}
const write = (x, text = 'Dzień dobry') => x.call('send', { text, name: 'Jan' });

test('wiadomość gościa trafia na włączone urządzenie i jest poprawnie podpisana', async () => {
	const x = setup();
	await write(x); assert.equal(x.sent.length, 0);
	const { key } = (await x.call('admin/push/key', null, 'gh-klucz'))[1];
	assert.equal((await x.call('admin/push/key', null, 'gh-klucz'))[1].key, key);
	assert.equal((await x.call('admin/push/on', x.sub(), 'gh-klucz'))[0], 200);
	await write(x);
	assert.equal(x.sent.length, 1); assert.equal(x.sent[0].url, FCM + 'a');
	assert.ok(!Buffer.from(x.sent[0].body).includes('Dzień')); // treść tylko zaszyfrowana
	const [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(x.sent[0].h.authorization), [h, c, s] = t.split('.');
	assert.equal(k, key);
	const pub = await crypto.subtle.importKey('raw', un(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
	assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, un(s), Buffer.from(h + '.' + c)));
	assert.equal(JSON.parse(Buffer.from(c, 'base64url')).aud, 'https://fcm.googleapis.com');
	// odpowiedź zespołu nie wysyła powiadomienia
	const id = (await x.call('admin/list', null, 'gh-klucz'))[1].threads[0].id;
	await x.call('admin/reply', { id, text: 'Hej' }, 'gh-klucz'); assert.equal(x.sent.length, 1);
});

test('odinstalowana aplikacja znika z listy, chwilowy błąd dostawcy — nie', async () => {
	const x = setup(), n = async () => (await x.call('admin/push/list', {}, 'k'))[1].devices.length;
	await x.call('admin/push/on', x.sub(), 'k');
	x.st.push = 500; assert.equal((await write(x))[0], 200); assert.equal(await n(), 1);
	x.st.push = 410; await write(x); assert.equal(await n(), 0);
});

test('bez dostępu i na obce adresy serwer nic nie wysyła', async () => {
	const x = setup();
	assert.equal((await x.call('admin/push/on', x.sub(), 'obcy'))[0], 401);
	assert.equal((await x.call('admin/push/on', x.sub()))[0], 401);
	assert.equal((await x.call('admin/push/on', x.sub(), 'k', { origin: 'https://example.com' }))[0], 403);
	for (const e of ['https://example.com/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.zly.pl/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'x']) assert.equal((await x.call('admin/push/on', x.sub('', e), 'k'))[0], 400, e);
	assert.equal((await x.call('admin/push/on', { sub: { endpoint: FCM } }, 'k'))[0], 400);
});

test('wylogowanie i wyłączenie konta panelu ucina powiadomienia; konto rusza tylko swoje urządzenia', async () => {
	const x = setup(), A = 'dps_' + 'a'.repeat(40), B = 'dps_' + 'b'.repeat(40);
	await x.call('admin/push/key', null, 'k'); // zakłada tabele
	for (const [i, tok] of [[1, A], [2, B]]) {
		await x.DB.prepare("INSERT INTO panel_users (id, email, salt, hash, iters, created_at) VALUES (?1, ?2, '', '', 1, 1)").bind(i, i + '@x.pl').run();
		await x.DB.prepare('INSERT INTO panel_sessions (token_hash, user_id, created_at, expires_at) VALUES (?1, ?2, 1, ?3)').bind(await sha256(tok), i, now() + 9e6).run();
	}
	const a = (await x.call('admin/push/on', x.sub('a'), A))[1].id; await x.call('admin/push/on', x.sub('b'), B);
	assert.equal((await x.call('admin/push/off', { id: a }, B))[0], 403);
	assert.equal((await x.call('admin/push/test', { id: a }, B))[0], 404);
	assert.equal((await x.call('admin/push/test', { id: a }, A))[0], 200); assert.equal(x.sent.length, 1);
	await write(x); assert.equal(x.sent.length, 3);
	await x.DB.prepare('UPDATE panel_users SET active = 0 WHERE id = 1').bind().run();
	await x.DB.prepare('DELETE FROM panel_sessions WHERE user_id = 2').bind().run();
	await write(x); assert.equal(x.sent.length, 3);
});
