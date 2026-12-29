// Serwer strony (cloudflare/src) i licznik ruchu (cloudflare/stats). Uruchomienie wszystkich testów: node --test "tests/*.test.mjs"
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D1 } from './d1.mjs';
import { ipNet, ipHash, sha256, now } from '../cloudflare/src/util.js';
import { handleApi } from '../cloudflare/src/api.js';
import { handlePc } from '../cloudflare/src/pc.js';
import stats from '../cloudflare/stats/src/index.js';

const O = 'https://s.test', realFetch = globalThis.fetch;
const reply = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } });
const req = (path, { method = 'GET', ip = '1.1.1.1', body, headers = {} } = {}) => new Request(O + path, { method, headers: { origin: O, 'cf-connecting-ip': ip, ...headers }, body: body ? JSON.stringify(body) : undefined });
const ctx = { waitUntil: p => p };
afterEach(() => { globalThis.fetch = realFetch; });

test('adresy IPv6 z jednej puli to jedna osoba, IPv4 zostaje bez zmian', () => {
	assert.equal(ipNet('2001:db8:1:2::1'), ipNet('2001:db8:1:2:ffff:1:2:3'));
	assert.notEqual(ipNet('2001:db8:1:2::1'), ipNet('2001:db8:1:3::1'));
	assert.equal(ipNet('2001:db8:1:2::1', 48), ipNet('2001:db8:1:ffff::1', 48));
	assert.equal(ipNet('::1'), '0:0:0:0::/64');
	assert.equal(ipNet('::ffff:9.8.7.6'), '9.8.7.6');
	assert.equal(ipNet('9.8.7.6'), '9.8.7.6');
	assert.equal(ipNet(null), '?');
});

test('skrót adresu ma losową sól z bazy: w tej samej bazie stały, w innej inny', async () => {
	const a = { DB: D1() }, b = { DB: D1() }, r = () => req('/');
	assert.equal(await ipHash(r(), a, 'x'), await ipHash(r(), a, 'x'));
	assert.notEqual(await ipHash(r(), a, 'x'), await ipHash(r(), b, 'x'));
	assert.notEqual(await ipHash(r(), a, 'x'), await ipHash(r(), a, 'y'));
	assert.equal(await ipHash(r(), { DB: a.DB, IP_SALT: 's' }, 'x'), await ipHash(r(), { DB: b.DB, IP_SALT: 's' }, 'x'));
});

/* ---------------------------------------------------------------- pośrednik panelu */
const S = c => c.repeat(40);
// serwer pamięta, że baza jest gotowa, więc każdy test z nową bazą wczytuje moduł od nowa
const freshModule = name => import(`../cloudflare/src/${name}.js?${crypto.randomUUID()}`);
async function panel(DB = D1()) {
	const { handlePanel } = await freshModule('panel');
	const g = { head: S('a'), trees: { [S('a')]: S('1'), [S('b')]: S('2') }, patched: null };
	globalThis.fetch = async (u, o = {}) => {
		const p = String(u), m = /git\/commits\/(\w{40})$/.exec(p);
		if (p.endsWith('/git/ref/heads/main')) return reply({ object: { sha: g.head } });
		if (m) return reply({ tree: { sha: g.trees[m[1]] } });
		if (o.method === 'POST' && p.endsWith('/git/trees')) return reply({ sha: S('3') });
		if (o.method === 'POST' && p.endsWith('/git/commits')) return reply({ sha: S('c') });
		if (o.method === 'PATCH') { g.patched = JSON.parse(o.body); return reply({}); }
		return reply({}, 404);
	};
	const env = { DB, PANEL_GH_TOKEN: 'x', GITHUB_API: 'https://gh.test' }, token = 'dps_' + crypto.randomUUID().replace(/-/g, '');
	await handlePanel(req('/api/panel/x'), env, ctx, new URL(O + '/api/panel/x'));
	DB.exec(`INSERT INTO panel_users (id, email, salt, hash, iters, created_at) VALUES (1, 'a@x.pl', '', '', 1, 1)`);
	DB.exec(`INSERT INTO panel_sessions VALUES ('${await sha256(token)}', 1, 1, ${now() + 9e6})`);
	const call = async (method, path, body) => { const p = '/api/panel/gh/repos/Siemaneek/Dodo/git' + path; return (await handlePanel(req(p, { method, body, headers: { authorization: 'Bearer ' + token } }), env, ctx, new URL(O + p))).status; };
	const tree = base => call('POST', '/trees', { base_tree: base, tree: [{ path: 'index.html', mode: '100644', type: 'blob', sha: S('9') }] });
	const commit = parent => call('POST', '/commits', { message: 'm', tree: S('3'), parents: [parent] });
	const patch = () => call('PATCH', '/refs/heads/main', { sha: S('c') });
	return { g, tree, commit, patch, call };
}

test('panel: zwykła publikacja przechodzi', async () => {
	const { g, tree, commit, patch } = await panel();
	assert.deepEqual([await tree(S('1')), await commit(S('a')), await patch()], [200, 200, 200]);
	assert.equal(g.patched.sha, S('c')); assert.equal(g.patched.force, false);
});

test('panel: drzewo ze starszego stanu nie trafi na nowszy', async () => {
	const { g, tree, commit, patch } = await panel();
	assert.equal(await tree(S('1')), 200);
	g.head = S('b');
	assert.equal(await commit(S('b')), 409);
	assert.equal(await commit(S('a')), 409);
	assert.equal(await tree(S('2')), 200);
	assert.equal(await commit(S('b')), 200);
	g.head = S('a');
	assert.equal(await patch(), 409);
	assert.equal(g.patched, null);
});

test('panel: nie przepuszcza nieznanych drzew ani plików spoza treści strony', async () => {
	const { commit, patch, call } = await panel();
	assert.equal(await commit(S('a')), 403);
	assert.equal(await patch(), 403);
	for (const path of ['cloudflare/src/index.js', 'assets/site.js', '.github/workflows/x.yml', 'content/../admin/index.html', 'admin/index.html'])
		assert.equal(await call('POST', '/trees', { base_tree: S('1'), tree: [{ path, mode: '100644', type: 'blob', sha: S('9') }] }), 403, path);
});

test('panel: działająca baza ze starą tabelą dostaje nową kolumnę', async () => {
	const DB = D1(`CREATE TABLE panel_ok (sha TEXT PRIMARY KEY, exp INTEGER NOT NULL); INSERT INTO panel_ok VALUES ('${S('3')}', ${now() + 3600})`);
	await (await freshModule('panel')).handlePanel(req('/api/panel/x'), { DB }, ctx, new URL(O + '/api/panel/x'));
	assert.equal((await DB.prepare('SELECT base FROM panel_ok').first()).base, '');
});

/* ---------------------------------------------------------------- konta: e‑mail */
async function accounts() {
	const DB = D1(readFileSync(new URL('../cloudflare/schema.sql', import.meta.url), 'utf8')), t = now();
	DB.exec(`INSERT INTO users (id, name, created_at) VALUES ('ofiara', 'O', ${t}), ('obcy', 'X', ${t})`);
	DB.exec(`INSERT INTO identities VALUES ('discord', '1', 'ofiara', 'o', 1), ('discord', '2', 'obcy', 'x', 1)`);
	DB.exec(`INSERT INTO sessions VALUES ('${await sha256('so')}', 'ofiara', 1, ${t + 9e5}), ('${await sha256('sx')}', 'obcy', 1, ${t + 9e5})`);
	const box = {}; globalThis.fetch = async (u, o) => { box.html = JSON.parse(o.body).html; return reply({}); };
	const env = { DB, ACCOUNTS: 'on', RESEND_API_KEY: 'k', MAIL_FROM: 'm' };
	const call = (path, o = {}) => handleApi(req(path, o), env, new URL(O + path));
	await call('/api/auth/email/start', { method: 'POST', headers: { cookie: 'dodo_s=sx' }, body: { email: 'obcy@x.pl', link: true } });
	return { DB, call, link: /href="([^"]+)"/.exec(box.html)[1].replace(O, ''), emails: async () => (await DB.prepare("SELECT user_id FROM identities WHERE provider = 'email'").all()).results.map(r => r.user_id) };
}

test('link dodający e‑mail działa tylko na koncie, które o niego poprosiło', async () => {
	const a = await accounts();
	const r = await a.call(a.link, { headers: { cookie: 'dodo_s=so' } });
	assert.match(r.headers.get('location'), /konto=inne_konto/);
	assert.deepEqual(await a.emails(), []);
	const b = await accounts();
	await b.call(b.link, { headers: { cookie: 'dodo_s=sx' } });
	assert.deepEqual(await b.emails(), ['obcy']);
});

test('nie da się odłączyć wszystkich metod logowania naraz', async () => {
	const { DB, call } = await accounts();
	DB.exec(`INSERT INTO identities VALUES ('email', 'a@x.pl', 'ofiara', 'a', 1), ('email', 'b@x.pl', 'ofiara', 'b', 1); DELETE FROM identities WHERE provider = 'discord' AND user_id = 'ofiara'`);
	const del = p => call('/api/me/identities/' + p, { method: 'DELETE', headers: { cookie: 'dodo_s=so' } });
	assert.equal((await del('email')).status, 400);
	DB.exec(`INSERT INTO identities VALUES ('discord', '1', 'ofiara', 'o', 1)`);
	assert.equal((await del('email')).status, 200);
	assert.equal((await DB.prepare("SELECT COUNT(*) AS n FROM identities WHERE user_id = 'ofiara'").first()).n, 1);
});

/* ---------------------------------------------------------------- Konfigurator PC */
test('Konfigurator: jedna osoba nie wyczerpie wspólnego limitu', async () => {
	const DB = D1('CREATE TABLE rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL)');
	globalThis.caches = { default: { match: async () => undefined, put: async () => { } } };
	globalThis.fetch = async () => new Response('<script type="application/ld+json">{"@type":"Product","offers":{"@type":"Offer","price":"1299.00"}}</script>');
	const call = (path, ip, body) => handlePc(req(path, { method: 'POST', ip, body }), { DB }, ctx, new URL(O + path));
	const all = async () => (await DB.prepare("SELECT n FROM rate WHERE k = 'pc_all'").first())?.n || 0;
	assert.equal((await call('/api/pc/zzz', '9.9.9.9')).status, 404);
	await call('/api/pc/cena', '9.9.9.9', { url: 'https://zly.example/x' });
	await call('/api/pc/arkusz', '9.9.9.9', { id: 'x' });
	assert.equal(await all(), 0, 'błędne zapytania nie ruszają wspólnego limitu');
	let last;
	for (let i = 0; i < 400; i++) last = await call('/api/pc/cena', `2001:db8:1:${i.toString(16)}::1`, { url: 'https://www.x-kom.pl/p/' + i });
	assert.equal(last.status, 429);
	assert.equal(await all(), 300);
	assert.equal((await (await call('/api/pc/cena', '5.5.5.5', { url: 'https://www.x-kom.pl/p/1' })).json()).cena, 1299);
});

/* ---------------------------------------------------------------- czat i mosty */
async function chat() {
	const DB = D1(), env = { DB, DISCORD_BOT_TOKEN: 'd', DISCORD_CHAT_CHANNEL: '11111', DISCORD_API: 'https://dc.test', FLUXER_BOT_TOKEN: 'f', FLUXER_GUILD: 'g', FLUXER_API: 'https://fx.test' };
	const net = { dc: [], fx: [], sent: [], next: 1000 };
	globalThis.fetch = async (u, o = {}) => {
		const url = new URL(u), side = url.host === 'dc.test' ? 'dc' : 'fx';
		if (url.pathname.endsWith('/channels')) return reply([{ id: '22222', name: 'site-chat' }]);
		if (o.method === 'POST') { const id = String(++net.next); net.sent.push({ side, text: JSON.parse(o.body).content }); return reply({ id }); }
		if (o.method === 'PUT') return new Response(null, { status: 204 });
		const after = BigInt(url.searchParams.get('after') || 0);
		return reply(net[side].filter(m => BigInt(m.id) > after));
	};
	const fresh = await freshModule('chat');
	const p = '/api/chat/send', tasks = [];
	const r = await (await fresh.handleChat(req(p, { method: 'POST', body: { text: 'Dzień dobry' } }), env, { waitUntil: t => tasks.push(t) }, new URL(O + p))).json();
	await Promise.all(tasks); net.sent.length = 0;
	const replies = async () => (await DB.prepare("SELECT body FROM chat_msgs WHERE sender = 's' ORDER BY id").all()).results.map(x => x.body);
	const say = (id, content) => ({ id: String(id), type: 0, content, author: { username: 'Ala' } });
	return { DB, env, net, code: r.code, replies, say, sync: () => fresh.netSync(env, true) };
}

test('czat: awaria w połowie nie gubi odpowiedzi zespołu ani ich nie dubluje', async () => {
	const { DB, env, net, code, replies, say, sync } = await chat();
	net.dc.push(say(2001, `#${code} pierwsza`), say(2002, `#${code} druga`), say(2003, 'do zespołu'));
	const prepare = DB.prepare; let broken = true;
	env.DB = { ...DB, prepare: sql => { if (broken && /INSERT OR IGNORE INTO chat_msgs/.test(sql) && net.sent.length) throw new Error('baza niedostępna'); return prepare(sql); } };
	const quiet = console.error; console.error = () => { };
	await sync(); console.error = quiet;
	assert.deepEqual(await replies(), ['pierwsza']);
	broken = false; await sync(); await sync();
	assert.deepEqual(await replies(), ['pierwsza', 'druga']);
	assert.equal(net.sent.filter(s => /do zespołu/.test(s.text)).length, 1);
	assert.equal(net.sent.filter(s => /pierwsza/.test(s.text)).length, 1);
});

test('czat: dwa odczyty naraz nie dublują wiadomości', async () => {
	const { net, code, replies, say, sync } = await chat();
	for (let i = 0; i < 6; i++) net.dc.push(say(3000 + i, i % 2 ? `#${code} odp ${i}` : `ogłoszenie ${i}`));
	await Promise.all([sync(), sync(), sync()]); await sync();
	assert.deepEqual(await replies(), ['odp 1', 'odp 3', 'odp 5']);
	assert.equal(net.sent.length, 6);
	assert.equal(new Set(net.sent.map(s => s.text)).size, 6);
});

/* ---------------------------------------------------------------- licznik ruchu */
test('licznik: limit na jedno łącze i tylko adresy istniejące na stronie', async () => {
	const DB = D1(readFileSync(new URL('../cloudflare/stats/schema.sql', import.meta.url), 'utf8'));
	const hit = (body, ip = '1.1.1.1') => stats.fetch(new Request('https://x/hit', { method: 'POST', headers: { origin: 'https://dodoscompany.com', 'user-agent': 'Mozilla', 'cf-connecting-ip': ip }, body: JSON.stringify(body) }), { DB });
	const n = async w => (await DB.prepare(`SELECT COALESCE(SUM(n), 0) AS n FROM hits WHERE ${w}`).first()).n;
	for (const p of ['/', '/en/', '/mod-85030.html', '/fs25/pl/', '/404', '/en/fs25-mods.html']) await hit({ p });
	assert.equal(await n('1'), 6);
	for (const p of ['/a/b/c/d', '/<b>', '/x y', '/' + 'a'.repeat(120)]) await hit({ p });
	assert.equal(await n('1'), 6);
	await hit({ p: '/', r: 'kup teraz!!' }); assert.equal(await n("ref <> ''"), 0);
	for (let i = 0; i < 1600; i++) await hit({ p: '/oferta.html' }, `2001:db8::${i.toString(16)}`);
	assert.equal(await n("path = '/oferta.html'"), 1500);
	await hit({ p: '/kontakt.html' }, '7.7.7.7'); assert.equal(await n("path = '/kontakt.html'"), 1);
	await stats.scheduled({}, { DB });
});
