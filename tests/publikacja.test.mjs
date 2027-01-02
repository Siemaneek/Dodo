// Publikacja z panelu: gdy GitHub skasował pliki z przerwanej próby, panel sam je dosyła
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
const realTimeout = setTimeout; globalThis.setTimeout = (fn, ms) => realTimeout(fn, Math.min(ms, 1)); // bez czekania w testach
const { GitHub } = await import('../admin/js/github.js');

const KEY = 'dodo-admin-sent-blobs';
const sha = t => createHash('sha1').update(`blob ${Buffer.byteLength(t)}\0${t}`).digest('hex');
/* udawany GitHub: drzewo przechodzi tylko wtedy, gdy ma wszystkie pliki */
function fake({ lag = 0, refuse = '' } = {}) {
	const has = new Set(), log = { posts: 0, trees: 0 };
	globalThis.fetch = async (url, o = {}) => {
		const p = new URL(url).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, ''), ok = b => new Response(JSON.stringify(b)), body = o.body && JSON.parse(o.body);
		if (p.startsWith('/git/ref/')) return ok({ object: { sha: 'h' } });
		if (p === '/git/commits/h') return ok({ tree: { sha: 't' } });
		if (p === '/git/trees/t') return ok({ tree: [] });
		if (p === '/git/blobs') { log.posts++; has.add(sha(Buffer.from(body.content, 'base64').toString())); return ok({}); }
		if (p === '/git/trees') { log.trees++; if (refuse || lag-- > 0 || body.tree.some(f => !has.has(f.sha))) return new Response(JSON.stringify({ message: refuse || 'GitRPC::BadObjectState' }), { status: 422 }); return ok({ sha: 't2' }); }
		if (p === '/git/commits') return ok({ sha: 'c2' });
		return ok({});
	};
	return log;
}
const files = [{ path: 'a.txt', text: 'aaa' }, { path: 'b.txt', text: 'bbb' }];
const seed = age => store.set(KEY, JSON.stringify({ [sha('aaa')]: Date.now() - age }));

test('plik zniknął z GitHuba: panel dosyła go sam i publikuje', async () => {
	seed(0); const log = fake();
	assert.equal((await new GitHub('x').commitFiles(files, 'm')).sha, 'c2');
	assert.deepEqual(log, { posts: 2, trees: 2 });
	assert.equal(store.has(KEY), false);
});
test('stare wpisy i stary format pamięci są pomijane od razu', async () => {
	for (const put of [() => seed(7 * 3600e3), () => store.set(KEY, JSON.stringify([sha('aaa')]))]) {
		put(); const log = fake(); await new GitHub('x').commitFiles(files, 'm');
		assert.deepEqual(log, { posts: 2, trees: 1 });
	}
});
test('GitHub chwilę nie widzi świeżych plików: ponawia bez wysyłania od nowa', async () => {
	store.clear(); const log = fake({ lag: 2 }); await new GitHub('x').commitFiles(files, 'm');
	assert.deepEqual(log, { posts: 2, trees: 3 });
});
test('trwały błąd: kończy i pokazuje prawdziwy powód', async () => {
	store.clear(); const log = fake({ refuse: 'tree.path zła nazwa' });
	await assert.rejects(new GitHub('x').commitFiles(files, 'm'), /tree\.path zła nazwa/);
	assert.equal(log.trees, 4);
});
