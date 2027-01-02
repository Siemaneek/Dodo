/* Synchronizacja z KingMods: pobiera aktualne statystyki modów Siemanka i wykrywa nowe mody.
   Uruchamiane automatycznie przez GitHub Actions (co 30 min) — .github/workflows/kingmods.yml
   Zapisuje tylko content/kingmods.json (nie dotyka treści edytowanej w panelu → brak konfliktów).
   Ręcznie: node scripts/kingmods-sync.mjs */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { loadDict, trDetail, trDir } from './tlumacz.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMod, parseProfile, parseProfileMeta, profileSlug, modIdFromUrl, parseModDetail, parseComments, parseWip, parseWipPosts, parseWipLinks, snapshotOf, csrfOf } from './kingmods-parse.mjs';
import { fetchLs, lsDue } from './lsportal.mjs';
import { countMiss, dataSig, checkedStale, CHECK_EVERY } from './kingmods-rules.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'content/kingmods.json');
const PROFILE = 'https://www.kingmods.net/en/profile/siemanek';
const UA = 'Mozilla/5.0 (compatible; DodosSiteSync/1.0; +https://dodoscompany.com)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DETAIL_DIR = join(ROOT, 'content/mods');

// ciasteczka sesji KingMods (potrzebne do pobrania komentarzy, które strona doładowuje osobno)
const jar = new Map();
const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
function keepCookies(r) {
	for (const c of r.headers.getSetCookie?.() || []) { const [kv] = c.split(';'); const i = kv.indexOf('='); if (i > 0) jar.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim()); }
}

async function get(url, tries = 3) {
	for (let i = 1; i <= tries; i++) {
		try {
			const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'en', ...(jar.size ? { Cookie: cookieHeader() } : {}) }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
			keepCookies(r);
			if (r.ok) return await r.text();
			if (r.status === 404) return null;
			console.warn(`  ${url} → HTTP ${r.status} (próba ${i}/${tries})`);
		} catch (e) { console.warn(`  ${url} → ${e.message} (próba ${i}/${tries})`); }
		await sleep(2000 * i);
	}
	throw new Error(`Nie udało się pobrać ${url}`);
}

const site = JSON.parse(readFileSync(join(ROOT, 'content/site.json'), 'utf8'));
const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { mods: {}, notMine: [] };
const notMine = new Set(prev.notMine || []);

// 1) profil: subskrybenci + mody z kanału aktywności (tu pojawiają się nowe)
console.log('Profil:', PROFILE);
let profile = { subscribers: prev.profile?.subscribers ?? null, candidates: [] };
let profileHtml = '';
try { const ph = profileHtml = await get(PROFILE); profile = { ...parseProfile(ph), avatar: parseProfileMeta(ph).avatar }; } catch (e) { console.warn('  ' + e.message); }

// 2) lista do sprawdzenia: znane z panelu + znane z poprzednich przebiegów + nowe z profilu
const ids = new Map();
for (const m of site.modding?.mods || []) { const id = modIdFromUrl(m.url); if (id && /kingmods/i.test(m.url)) ids.set(id, m.url); }
for (const [id, m] of Object.entries(prev.mods || {})) ids.set(id, m.url);
for (const c of profile.candidates) if (!ids.has(c.id) && !notMine.has(c.id)) ids.set(c.id, c.url);

// 3) każdy mod osobno (z przerwą, żeby nie obciążać KingMods)
// doładowanie części strony, tak jak robi to przeglądarka przy przewijaniu; referer: strona, z której pochodzi „snapshot”
async function livewire(snapshot, csrf, method, referer) {
	const r = await fetch('https://www.kingmods.net/livewire/update', {
		method: 'POST', signal: AbortSignal.timeout(20000),
		headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Livewire': '', 'Origin': 'https://www.kingmods.net', ...(referer ? { Referer: referer } : {}), Cookie: cookieHeader() },
		body: JSON.stringify({ _token: csrf, components: [{ snapshot, updates: {}, calls: [{ path: '', method, params: [] }] }] }),
	});
	keepCookies(r);
	if (!r.ok) throw new Error(`doładowanie (${method}): HTTP ${r.status}`);
	const c = (await r.json()).components?.[0];
	return { html: c?.effects?.html || '', snapshot: c?.snapshot || null };
}
async function fetchComments(detail) {
	if (!detail.commentsSnapshot || !detail.csrf) return null;
	return parseComments((await livewire(detail.commentsSnapshot, detail.csrf, 'unlock')).html);
}
const readJson = p => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch (_) { return null; } };
mkdirSync(DETAIL_DIR, { recursive: true });
let detailsChanged = 0;
const TLUM = loadDict(join(dirname(OUT), 'tlumaczenia.json')); // polskie wersje linii, których autor nie przetłumaczył na KingMods

// szczegóły do podglądu moda na stronie: opis PL/EN, zdjęcia, historia zmian, komentarze
// filmy z KingMods dopisujemy do zapisanych szczegółów bez pobierania opisu PL i komentarzy od nowa
function patchVideos(id, videos) {
	const dPath = join(DETAIL_DIR, `${id}.json`), old = readJson(dPath);
	if (!old || JSON.stringify(old.videos || []) === JSON.stringify(videos || [])) return;
	writeFileSync(dPath, JSON.stringify({ ...old, videos: videos || [] }, null, 1) + '\n'); detailsChanged++;
}
async function saveDetail(id, url, p, en) {
	const dPath = join(DETAIL_DIR, `${id}.json`), old = readJson(dPath) || {};
	let pl = null, comments = old.comments || [];
	try { await sleep(700); pl = parseModDetail(await get(`https://www.kingmods.net/pl/${(/\/(fs\d{2})\/mods\//.exec(url || '') || [])[1] || 'fs25'}/mods/${id}/x`)); } catch (e) { console.warn(`  ${id}: opis PL — ${e.message}`); }
	try { await sleep(700); comments = (await fetchComments(en)) ?? comments; } catch (e) { console.warn(`  ${id}: ${e.message} — zostawiam poprzednie komentarze`); }
	const detail = trDetail({
		id, title: p.title, url: p.url || url, download: en.download, images: en.images.length ? en.images : [p.image].filter(Boolean), videos: en.videos || [],
		rating: p.rating, version: p.version, date: p.date, downloads: p.downloads, categoryEn: p.categoryEn, credits: en.credits,
		description: { en: en.description, pl: pl?.description || old.description?.pl || '' },
		changelog: { en: en.changelog, pl: pl?.changelog?.length ? pl.changelog : (old.changelog?.pl || []) },
		commentCount: en.commentCount, comments,
	}, TLUM);
	const strip = o => JSON.stringify({ ...o, updated: undefined });
	if (strip(detail) !== strip(old)) { detail.updated = new Date().toISOString(); writeFileSync(dPath, JSON.stringify(detail, null, 1) + '\n'); detailsChanged++; }
}

const mods = {}, missing = {};
let ok = 0, failed = 0;
for (const [id, url] of ids) {
	await sleep(700);
	try {
		const html = await get(url);
		const p = html ? parseMod(html) : null;
		if (p && !p.author) throw new Error('strona bez autora (przerwa techniczna albo zmienił się wygląd KingMods?)');
		if (!p || !p.mine) {
			const why = p ? `autor ${p.author}` : 'nie istnieje';
			if (prev.mods?.[id]) { // mamy ten mod: jeden taki odczyt to za mało, żeby zniknął ze strony
				const { gone, miss } = countMiss(prev.missing?.[id]);
				if (!gone) { mods[id] = prev.mods[id]; missing[id] = miss; console.log(`  ${id}: ${why} — zostawiam poprzednie dane (odczyt ${miss.n}, od ${miss.since})`); continue; }
			}
			if (p) notMine.add(id);
			console.log(`  ${id}: ${why}, pomijam`); continue;
		}
		notMine.delete(id);
		if (p.downloads == null) throw new Error('nie znaleziono liczby pobrań (zmienił się wygląd KingMods?)');
		const en = parseModDetail(html);
		mods[id] = { id, title: p.title, url: p.url || url, image: p.image, downloads: p.downloads, rating: p.rating, version: p.version, date: p.date, categoryEn: p.categoryEn, brand: p.brand, download: en.download, comments: en.commentCount, versions: en.changelog.length || null, first: en.changelog.at(-1)?.date || null };
		await saveDetail(id, url, p, en);
		ok++;
		console.log(`  ${id}: ${p.title} — ⬇ ${p.downloads}, ★ ${p.rating ?? '-'}, v${p.version ?? '-'}`);
	} catch (e) {
		failed++;
		console.warn(`  ${id}: BŁĄD ${e.message} — zostawiam poprzednie dane`);
		if (prev.mods?.[id]) mods[id] = prev.mods[id];
	}
}

// 4) twórcy, z którymi współpracujemy: ich profil + mody wybrane w panelu (Modding FS25 → Współpraca)
const partners = {};
for (const pt of site.modding?.partners || []) {
	if (pt.visible === false) continue; // ukryty twórca (np. wycofał się) — nie pobieramy jego danych
	const slug = profileSlug(pt.profile); if (!slug) continue;
	const before = prev.partners?.[slug] || {};
	const out = { profile: pt.profile, subscribers: before.subscribers ?? null, modsCount: before.modsCount ?? null, avatar: before.avatar ?? null, youtube: before.youtube ?? null, mods: {} };
	const lost = {}; // mody, których tym razem nie udało się potwierdzić
	console.log('Współpraca:', pt.name || slug);
	try { await sleep(700); const m = parseProfileMeta(await get(pt.profile.replace(/\/[a-z]{2}\/[a-z]+\//i, '/en/profile/'))); for (const k of ['subscribers', 'modsCount', 'avatar', 'youtube']) if (m[k] != null) out[k] = m[k]; }
	catch (e) { console.warn('  profil: ' + e.message); }
	// nowe mody twórcy: pierwsza strona profilu (12 ostatnio wydanych lub zaktualizowanych) — dochodzą same,
	// chyba że ukryto je w panelu; próg „mody od…” sprawdza strona (po datach wersji)
	const listed = new Set((pt.mods || []).map(it => modIdFromUrl(typeof it === 'string' ? it : it.url)).filter(Boolean));
	const hiddenIds = new Set((pt.hiddenMods || []).map(String));
	const auto = new Map(Object.values(before.mods || {}).filter(x => x.auto && !listed.has(x.id) && !hiddenIds.has(x.id)).map(x => [x.id, x.url]));
	try {
		await sleep(700);
		const html = await get(pt.profile.replace(/\/[a-z]{2}\/[a-z]+\/([^/?#]+).*$/i, '/en/profile/$1?tab=mods'));
		// pierwsza strona: ostatnio wydane i zaktualizowane — wszystkie (aktualizacja starszego moda też się liczy)
		for (const c of parseProfile(html).candidates) if (!listed.has(c.id) && !hiddenIds.has(c.id)) auto.set(c.id, c.url);
	} catch (e) { console.warn('  lista modów z profilu: ' + e.message); }
	const queue = [...(pt.mods || []).map(it => typeof it === 'string' ? it : it.url), ...[...auto.values()]];
	for (const url of queue) {
		const id = modIdFromUrl(url); if (!id) continue;
		const isAuto = !listed.has(id);
		// starsze mody (bez zmian od ponad 30 dni) odświeżamy co 6 godzin, nowsze co przebieg
		const prevM = before.mods?.[id];
		if (prevM?.checked && Date.now() - Date.parse(prevM.checked) < CHECK_EVERY && Date.now() - Date.parse(prevM.date || 0) > 30 * 864e5) { out.mods[id] = prevM; continue; }
		await sleep(700);
		try {
			const html = await get(url);
			const p = html ? parseMod(html) : null;
			if (p && !p.author) throw new Error('strona bez autora');
			if (!p || (isAuto && p.author !== slug)) {
				const why = p ? `${p.title} — na profilu, ale wrzucił ${p.author}` : 'nie istnieje';
				if (prevM) {
					const { gone, miss } = countMiss(before.missing?.[id]);
					if (!gone) { out.mods[id] = prevM; lost[id] = miss; console.log(`  ${id}: ${why} — zostawiam poprzednie dane (odczyt ${miss.n})`); continue; }
				}
				console.log(`  ${id}: ${why}, pomijam`); continue;
			}
			if (p.downloads == null) throw new Error('brak liczby pobrań');
			const en = parseModDetail(html);
			out.mods[id] = { ...(isAuto ? { auto: true } : {}), checked: new Date().toISOString(), id, title: p.title, url: p.url || url, image: p.image, downloads: p.downloads, rating: p.rating, version: p.version, date: p.date, categoryEn: p.categoryEn, brand: p.brand, author: p.author, download: en.download, comments: en.commentCount, versions: en.changelog.length || null, first: en.changelog.at(-1)?.date || null };
			// opis PL i komentarze (2 dodatkowe zapytania) tylko gdy coś się zmieniło — przy ponad 100 modach współtwórców oszczędzamy KingMods
			const old = before.mods?.[id];
			if (!old || old.version !== p.version || old.comments !== en.commentCount || old.date !== p.date || old.image !== p.image || !existsSync(join(DETAIL_DIR, `${id}.json`))) await saveDetail(id, url, p, en);
			else patchVideos(id, en.videos);
			console.log(`  ${id}: ${p.title} — ⬇ ${p.downloads}${isAuto ? ' (nowy z profilu)' : ''}${p.author !== slug ? ` (wrzucił: ${p.author})` : ''}`);
		} catch (e) { console.warn(`  ${id}: BŁĄD ${e.message}`); if (before.mods?.[id]) out.mods[id] = before.mods[id]; }
	}
	if (Object.keys(lost).length) out.missing = lost;
	partners[slug] = out;
}

if (!ok && ids.size) { console.error('Nie udało się pobrać żadnego moda — KingMods niedostępny albo blokuje. Nic nie zmieniam.'); process.exit(1); }

// 5) projekty „Work in progress” z profilu Siemanka → strona „W budowie”
async function wipPosts(html, url, ids, known) {
	const posts = new Map(parseWipPosts(html).map(p => [p.id, p]));
	let snapshot = snapshotOf(html, 'infinite-loading.wips.show.posts');
	// starsze wpisy doładowujemy tylko wtedy, gdy któregoś jeszcze nie mamy
	for (let i = 0; i < 15 && snapshot && ids.some(id => !posts.has(id) && !known.has(id)); i++) {
		await sleep(700);
		const r = await livewire(snapshot, csrfOf(html), 'loadNextPage', url), more = parseWipPosts(r.html);
		if (!more.length) break;
		for (const p of more) posts.set(p.id, p);
		snapshot = r.snapshot;
	}
	return posts;
}
const wip = {}, wipMissing = {};
{
	const list = new Map(Object.values(prev.wip || {}).map(w => [w.id, w.url]));
	for (const c of parseWipLinks(profileHtml)) list.set(c.id, c.url);
	try {
		const s = snapshotOf(profileHtml, 'infinite-loading.user-profile.wips');
		if (s) for (const c of parseWipLinks((await livewire(s, csrfOf(profileHtml), 'unlock', PROFILE)).html)) list.set(c.id, c.url);
	} catch (e) { console.warn('  lista Work in progress: ' + e.message); }
	for (const [id, url] of list) {
		const old = prev.wip?.[id];
		try {
			await sleep(700);
			const html = await get(url), p = html ? parseWip(html) : null;
			if (p && (!p.author || !p.title)) throw new Error('strona bez autora albo tytułu (zmienił się wygląd KingMods?)');
			if (!p || !p.mine) { // profil pokazuje też cudze projekty, które Siemanek komentował
				if (old) { const { gone, miss } = countMiss(prev.wipMissing?.[id]); if (!gone) { wip[id] = old; wipMissing[id] = miss; } }
				console.log(`  WIP ${id}: ${p ? `autor ${p.author}` : 'nie istnieje'}${wip[id] ? ' — zostawiam poprzednie dane' : ', pomijam'}`); continue;
			}
			const known = new Map((old?.posts || []).map(x => [x.id, x])), ids = p.postIds.length ? p.postIds : [...new Set([...p.posts.map(x => x.id), ...known.keys()])];
			let en = new Map(p.posts.map(x => [x.id, x])), pl = new Map();
			try { en = await wipPosts(html, url, ids, known); } catch (e) { console.warn(`  WIP ${id}: starsze wpisy — ${e.message}`); }
			try { await sleep(700); const u = url.replace('/en/', '/pl/'), h = await get(u); if (h) pl = await wipPosts(h, u, ids, known); } catch (e) { console.warn(`  WIP ${id}: wersja PL — ${e.message}`); }
			const posts = ids.map(pid => {
				const e = en.get(pid), k = known.get(pid), l = pl.get(pid); if (!e) return k;
				return { id: pid, date: e.date, title: { en: e.title, pl: l ? l.title : k?.title?.pl || e.title }, text: { en: e.text, pl: l ? l.text : k?.text?.pl || e.text }, images: e.images };
			}).filter(Boolean).sort((a, b) => String(b.date).localeCompare(String(a.date)));
			wip[id] = { id, title: p.title, url: p.url || url, image: p.image, categoryEn: p.categoryEn, progress: p.progress, date: posts[0]?.date || old?.date || null, posts };
			console.log(`  WIP ${id}: ${p.title} — ${p.progress ?? '-'}%, wpisów: ${posts.length}/${ids.length}`);
		} catch (e) { console.warn(`  WIP ${id}: BŁĄD ${e.message} — zostawiam poprzednie dane`); if (old) wip[id] = old; }
	}
}

// kliknięcia „Pobierz” przy modach spoza KingMods (cloudflare/src/clicks.js); gdy serwer nie odpowie, zostają poprzednie
let clicks = prev.clicks || {};
try {
	const r = await fetch('https://dodoscompany.com/api/m/d', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
	if (!r.ok) throw new Error('HTTP ' + r.status);
	clicks = { ...clicks, ...Object.fromEntries(Object.entries((await r.json()).mods || {}).filter(([id, n]) => /^\d{8,9}$/.test(id) && Number.isSafeInteger(n) && n > 0)) };
} catch (e) { console.warn(`Kliknięcia „Pobierz”: ${e.message} — zostają poprzednie.`); }

// LS-Portal: te same mody na drugim portalu — pobrania i link doliczamy do modów, które już mamy; błąd = zostają poprzednie
// (na początek: liczby odczytane ręcznie, content/lsportal.json)
let lsportal = prev.lsportal?.mods ? prev.lsportal : { ...readJson(join(dirname(OUT), 'lsportal.json')), ...prev.lsportal };
delete lsportal._info;
if (lsDue(lsportal)) {
	try {
		lsportal = await fetchLs(async url => {
			const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html' }, signal: AbortSignal.timeout(30000) });
			if (!r.ok) throw new Error('HTTP ' + r.status);
			return r.text();
		}, new Map(Object.values(mods).map(m => [m.id, m.url])));
		console.log(`LS-Portal: ${Object.keys(lsportal.mods).length} modów, ⬇ ${Object.values(lsportal.mods).reduce((a, m) => a + m.downloads, 0)}`);
		if (lsportal.unmatched) console.warn(`  bez odpowiednika na stronie (dopisz do LS_SAME w scripts/lsportal.mjs): ${lsportal.unmatched.join(', ')}`);
	} catch (e) { lsportal = { ...lsportal, tried: new Date().toISOString() }; console.warn(`LS-Portal: ${e.message} — zostają poprzednie dane.`); }
}

const next = {
	_info: 'Dane pobierane automatycznie z KingMods (GitHub Actions co 30 min). Nie edytuj ręcznie.',
	profile: { url: PROFILE, subscribers: profile.subscribers ?? prev.profile?.subscribers ?? null, avatar: profile.avatar ?? prev.profile?.avatar ?? null },
	mods,
	partners,
	wip,
	...(Object.keys(wipMissing).length ? { wipMissing } : {}),
	clicks,
	lsportal,
	notMine: [...notMine].sort(),
	...(Object.keys(missing).length ? { missing } : {}),
};
// historia pobrań: jedna wartość dziennie dla każdego moda (ostatni odczyt danego dnia), do wykresów w panelu
{
	const HP = join(dirname(OUT), 'stats-history.json');
	const H = readJson(HP) || { _info: 'Dzienna liczba pobrań modów (zapisuje bot KingMods). Nie edytuj ręcznie.', days: [], mods: {} };
	const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' }); // RRRR-MM-DD
	if (H.days.at(-1) !== today) { H.days.push(today); for (const k of Object.keys(H.mods)) H.mods[k].push(null); }
	const i = H.days.length - 1;
	const put = (id, n, who) => { if (n == null) return; const k = String(id); if (!H.mods[k]) H.mods[k] = Array(H.days.length).fill(null); H.mods[k][i] = n; (H.who ||= {})[k] = who; };
	for (const m of Object.values(mods)) put(m.id, m.downloads, 'siemanek');
	for (const [slug, pt] of Object.entries(partners)) for (const m of Object.values(pt.mods || {})) put(m.id, m.downloads, slug);
	const KEEP = 400; // ok. 13 miesięcy
	if (H.days.length > KEEP) { const cut = H.days.length - KEEP; H.days = H.days.slice(cut); for (const k of Object.keys(H.mods)) H.mods[k] = H.mods[k].slice(cut); }
	writeFileSync(HP, JSON.stringify(H) + '\n');
}
detailsChanged += trDir(DETAIL_DIR, TLUM); // także mody, których w tej rundzie nie pobieraliśmy
// zapis tylko przy realnej zmianie danych (bez pustych commitów co 30 min)
if (dataSig(next) === dataSig(prev) && !checkedStale(prev, next)) { console.log(detailsChanged ? `Zaktualizowano szczegóły ${detailsChanged} modów.` : 'Bez zmian.'); process.exit(0); }
next.updated = new Date().toISOString();
writeFileSync(OUT, JSON.stringify(next, null, 1) + '\n');
const added = Object.keys(mods).filter(id => !prev.mods?.[id]);
console.log(`Zapisano: ${ok} modów${failed ? `, błędy: ${failed}` : ''}${added.length ? `, nowe: ${added.join(', ')}` : ''}.`);
