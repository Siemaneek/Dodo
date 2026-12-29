// Boty: synchronizacja z KingMods (scripts/) i serwer Fluxer (fluxer-bot/). Bez internetu — odpowiedzi są podstawione.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countMiss, withoutDownloads } from '../scripts/kingmods-rules.mjs';
import { checkPartners } from '../fluxer-bot/partners.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), run = promisify(execFile);
const H = 36e5;

test('mod znika dopiero po 3 odczytach i 12 godzinach', () => {
	const t0 = Date.parse('2026-01-01T00:00:00Z');
	let r = countMiss(undefined, t0); assert.equal(r.gone, false);
	r = countMiss(r.miss, t0 + H); assert.equal(r.gone, false);
	r = countMiss(r.miss, t0 + 2 * H); assert.equal(r.gone, false);
	assert.deepEqual(countMiss(r.miss, t0 + 3 * H).miss, r.miss);
	assert.equal(countMiss(r.miss, t0 + 13 * H).gone, true);
	assert.equal(countMiss({ n: 1, since: new Date(t0).toISOString() }, t0 + 13 * H).gone, false);
});

/* ---------------------------------------------------------------- cała synchronizacja na podstawionych stronach */
const modPage = (id, { author = 'siemanek', dl = 100 } = {}) => `<meta property="og:url" content="https://www.kingmods.net/en/fs25/mods/${id}/x"><h1>Mod ${id}</h1>${author ? `<a href="https://www.kingmods.net/en/profile/${author}">a</a>` : ''}<span aria-label="${dl} downloads"></span><time datetime="2020-01-01T00:00:00Z"></time>`;
function syncDir(kingmods, { mods = [], partners = [] } = {}) {
	const dir = mkdtempSync(join(tmpdir(), 'dodo-'));
	cpSync(join(ROOT, 'scripts'), join(dir, 'scripts'), { recursive: true }); mkdirSync(join(dir, 'content'));
	writeFileSync(join(dir, 'content/site.json'), JSON.stringify({ modding: { mods, partners } }));
	writeFileSync(join(dir, 'content/kingmods.json'), JSON.stringify(kingmods));
	writeFileSync(join(dir, 'mock.mjs'), `import { readFileSync } from 'node:fs';
		const st = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...a) => st(f, Math.min(ms, 1), ...a);
		globalThis.fetch = async u => { const P = JSON.parse(readFileSync(new URL('./pages.json', import.meta.url), 'utf8')); const m = /mods\\/(\\d+)/.exec(u); const h = m ? P[m[1]] : /profile/.test(u) ? '<p>' : null; return h == null ? new Response('', { status: 404 }) : new Response(h); };`);
	const go = async pages => {
		writeFileSync(join(dir, 'pages.json'), JSON.stringify(pages));
		await run('node', ['--import', join(dir, 'mock.mjs'), join(dir, 'scripts/kingmods-sync.mjs')], { cwd: dir });
		return JSON.parse(readFileSync(join(dir, 'content/kingmods.json'), 'utf8'));
	};
	const edit = f => { const p = join(dir, 'content/kingmods.json'), k = JSON.parse(readFileSync(p, 'utf8')); f(k); writeFileSync(p, JSON.stringify(k)); };
	return { go, edit, done: () => rmSync(dir, { recursive: true }) };
}
const known = id => ({ id, title: 'Mod ' + id, url: `https://www.kingmods.net/en/fs25/mods/${id}/x`, downloads: 90 });

test('synchronizacja: chwilowe błędy KingMods nie usuwają modów na stałe', async () => {
	const s = syncDir({ mods: { 11111: known('11111'), 22222: known('22222'), 33333: known('33333'), 44444: known('44444') }, notMine: [] });
	const bad = { 11111: modPage(11111), 22222: '<h1>Just a moment...</h1>', 44444: modPage(44444, { author: 'ktos-inny' }) }; // 33333 → 404
	let k = await s.go(bad);
	assert.deepEqual(Object.keys(k.mods).sort(), ['11111', '22222', '33333', '44444']);
	assert.equal(k.mods[11111].downloads, 100); assert.deepEqual(k.notMine, []);
	assert.deepEqual(Object.keys(k.missing), ['33333', '44444']);
	// wrócił: licznik znika
	k = await s.go({ ...bad, 33333: modPage(33333) }); assert.deepEqual(Object.keys(k.missing), ['44444']);
	// brak przez dłuższy czas: dopiero teraz znika
	s.edit(k => { k.missing = { 33333: { n: 3, since: '2020-01-01T00:00:00Z' }, 44444: { n: 3, since: '2020-01-01T00:00:00Z' } }; });
	k = await s.go(bad); s.done();
	assert.deepEqual(Object.keys(k.mods).sort(), ['11111', '22222']);
	assert.deepEqual(k.notMine, ['44444']); assert.equal(k.missing, undefined);
});

test('synchronizacja: bez zmian w danych plik zostaje nietknięty', async () => {
	const partners = [{ name: 'Ala', profile: 'https://www.kingmods.net/en/profile/ala', mods: ['https://www.kingmods.net/en/fs25/mods/55555/x'] }];
	const s = syncDir({ mods: { 11111: known('11111') }, notMine: [] }, { partners });
	const pages = { 11111: modPage(11111), 55555: modPage(55555, { author: 'ala' }) };
	const a = await s.go(pages);
	assert.ok(a.partners.ala.mods[55555].checked);
	s.edit(k => { k.partners.ala.mods[55555].checked = new Date(Date.now() - 7 * H).toISOString(); });
	const b = await s.go(pages); // minęło 6 godzin: zapisuje się nowy czas sprawdzenia
	assert.ok(Date.now() - Date.parse(b.partners.ala.mods[55555].checked) < 6e4);
	const c = await s.go(pages); s.done();
	assert.equal(c.updated, b.updated);
});

test('strony modów: zapisujemy je tylko, gdy zmieniło się coś poza liczbą pobrań', () => {
	const page = (dl, ver) => `<span class="fact"><b>v${ver}</b></span><span class="fact"><b>${dl}</b><small>pobrań</small></span>\r\n<span class="km-dl"><svg><path d="M1 2"/></svg> ${dl}</span>\r\n`;
	assert.equal(withoutDownloads(page('13 594', '1.0')), withoutDownloads(page('13 601', '1.0')));
	assert.notEqual(withoutDownloads(page('13 594', '1.0')), withoutDownloads(page('13 594', '1.1')));
	const dir = mkdtempSync(join(tmpdir(), 'dodo-')), git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' });
	const put = (f, t) => writeFileSync(join(dir, f), t), days = (...d) => put('content/stats-history.json', JSON.stringify({ days: d }));
	mkdirSync(join(dir, 'content')); cpSync(join(ROOT, 'scripts'), join(dir, 'scripts'), { recursive: true });
	git('init', '-q'); git('config', 'core.autocrlf', 'false');
	days('d1'); put('mod-1.html', page('10', '1.0')); put('mod-2.html', page('10', '1.0')); put('mody.html', '10'); git('add', '-A'); git('commit', '-qm', 'x');
	const change = () => { put('mod-1.html', page('11', '1.0')); put('mod-2.html', page('11', '2.0')); put('mody.html', '11'); };
	const trim = () => { execFileSync('node', ['scripts/kingmods-trim.mjs'], { cwd: dir }); return git('diff', '--name-only', '--', '*.html').trim().split('\n'); };
	change(); assert.deepEqual(trim(), ['mod-2.html', 'mody.html']);
	change(); days('d1', 'd2'); assert.deepEqual(trim(), ['mod-1.html', 'mod-2.html', 'mody.html']);
	rmSync(dir, { recursive: true });
});

/* ---------------------------------------------------------------- Fluxer */
const CFG = JSON.parse(readFileSync(join(ROOT, 'fluxer-bot/server.json'), 'utf8'));

test('Fluxer: twórca nie może przejąć roli ani kanału serwera', () => {
	const p = (name, key = name) => ({ name, key });
	const { ok, rejected } = checkPartners([p('Agro Kamilos', 'agro-kamilos'), p('everyone', 'x1'), p('Zły', 'site-chat'), p('Zarząd  Dodos', 'x2'), p('🔒 staff', 'x3'), p('!!!', 'x4'), p('Ala', 'ala'), p('Ola', 'ala')], CFG);
	assert.deepEqual(ok.map(x => x.name), ['Agro Kamilos']);
	assert.equal(rejected.length, 7);
	const site = JSON.parse(readFileSync(join(ROOT, 'content/site.json'), 'utf8')).modding.partners;
	assert.equal(checkPartners(site.map(x => p(x.name, x.profile.split('/').pop())), CFG).rejected.length, 0);
});

test('Fluxer: synchronizacja zakłada kanał twórcy, a obcych kanałów nie rusza', async () => {
	const dir = mkdtempSync(join(tmpdir(), 'dodo-')); let id = 10;
	cpSync(join(ROOT, 'fluxer-bot'), join(dir, 'fluxer-bot'), { recursive: true }); mkdirSync(join(dir, 'content'));
	const prof = s => 'https://www.kingmods.net/en/profile/' + s;
	writeFileSync(join(dir, 'content/site.json'), JSON.stringify({ modding: { partners: [{ name: 'everyone', profile: prof('site-chat') }, { name: 'Obcy', profile: prof('tajny') }, { name: 'Ala', profile: prof('ala') }] } }));
	const chs = [], roles = [{ id: CFG.guild, name: '@everyone', permissions: '0' }];
	for (const c of CFG.categories) { const cid = String(id++); chs.push({ id: cid, type: 4, name: c.name }); for (const x of c.channels) chs.push({ id: String(id++), type: { voice: 2, announcement: 5 }[x.type] || 0, name: x.name, parent_id: cid, topic: x.topic }); }
	const secret = { id: '777', type: 0, name: 'tajny', parent_id: chs[0].id }; chs.push(secret);
	const calls = [];
	const srv = createServer((q, s) => { let b = ''; q.on('data', d => b += d).on('end', () => {
		const body = b ? JSON.parse(b) : null, isRoles = q.url.endsWith('/roles'); let out = isRoles ? roles : chs;
		if (q.method !== 'GET') { calls.push([q.method, q.url, body]); out = { id: String(id++), ...body }; if (q.method === 'POST') (isRoles ? roles : chs).push(out); }
		s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(out));
	}); });
	await new Promise(r => srv.listen(0, r));
	const { stdout } = await run('node', [join(dir, 'fluxer-bot/bot.mjs'), 'sync'], { env: { ...process.env, FLUXER_API: `http://localhost:${srv.address().port}`, FLUXER_BOT_TOKEN: 'x' } });
	srv.close(); rmSync(dir, { recursive: true });
	const V = 1n << 10n, siteChat = chs.find(c => c.name === 'site-chat').id, ala = chs.find(c => c.name === 'ala'), alaRole = roles.find(r => r.name === 'Ala').id;
	assert.equal(calls.filter(([, u]) => u.startsWith('/channels/777')).length, 0);
	assert.ok(!calls.some(([m, u, b]) => m === 'PUT' && u.endsWith('/permissions/' + CFG.guild) && u.includes(`/${siteChat}/`) && BigInt(b.allow) & V));
	assert.equal(calls.filter(([, u]) => u.includes(`/channels/${ala.id}/permissions/${alaRole}`)).length, 1);
	assert.match(stdout, /Pomijam twórcę „everyone”/);
});
