/* Synchronizacja z KingMods: pobiera aktualne statystyki modów Siemanka i wykrywa nowe mody.
   Uruchamiane automatycznie przez GitHub Actions (co 30 min) — .github/workflows/kingmods.yml
   Zapisuje tylko content/kingmods.json (nie dotyka treści edytowanej w panelu → brak konfliktów).
   Ręcznie: node scripts/kingmods-sync.mjs */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode as decodeHtml, parseMod, parseProfile, parseProfileMeta, profileSlug, modIdFromUrl, parseModDetail, parseComments } from './kingmods-parse.mjs';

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
try { const ph = await get(PROFILE); profile = { ...parseProfile(ph), avatar: parseProfileMeta(ph).avatar }; } catch (e) { console.warn('  ' + e.message); }

// 2) lista do sprawdzenia: znane z panelu + znane z poprzednich przebiegów + nowe z profilu
const ids = new Map();
for (const m of site.modding?.mods || []) { const id = modIdFromUrl(m.url); if (id && /kingmods/i.test(m.url)) ids.set(id, m.url); }
for (const [id, m] of Object.entries(prev.mods || {})) ids.set(id, m.url);
for (const c of profile.candidates) if (!ids.has(c.id) && !notMine.has(c.id)) ids.set(c.id, c.url);

// 3) każdy mod osobno (z przerwą, żeby nie obciążać KingMods)
async function fetchComments(detail) {
	if (!detail.commentsSnapshot || !detail.csrf) return null;
	const r = await fetch('https://www.kingmods.net/livewire/update', {
		method: 'POST', signal: AbortSignal.timeout(20000),
		headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Livewire': '', 'Origin': 'https://www.kingmods.net', Cookie: cookieHeader() },
		body: JSON.stringify({ _token: detail.csrf, components: [{ snapshot: detail.commentsSnapshot, updates: {}, calls: [{ path: '', method: 'unlock', params: [] }] }] }),
	});
	keepCookies(r);
	if (!r.ok) throw new Error(`komentarze: HTTP ${r.status}`);
	const j = await r.json();
	return parseComments(j.components?.[0]?.effects?.html || '');
}
// pełna lista modów z profilu: KingMods doładowuje ją przy przewijaniu (Livewire: „unlock”, potem „loadNextPage”) — wołamy to samo, strona po stronie
async function fullModList(html) {
	const csrf = (/data-csrf="([^"]+)"/.exec(html) || /<meta name="csrf-token" content="([^"]+)"/.exec(html) || [])[1];
	let snap = [...html.matchAll(/wire:snapshot="([^"]*)"/g)].map(m => decodeHtml(m[1])).find(s => s.includes('"infinite-loading.user-profile.mods"'));
	const seen = new Map(parseProfile(html).candidates.map(c => [c.id, c.url]));
	if (!csrf || !snap) { console.warn('  pełna lista: nie znaleziono listy na profilu (zmienił się wygląd KingMods?)'); return { list: [...seen].map(([id, url]) => ({ id, url })), complete: false }; }
	let complete = false;
	for (let page = 0; page < 40 && snap; page++) {
		await sleep(900);
		const r = await fetch('https://www.kingmods.net/livewire/update', {
			method: 'POST', signal: AbortSignal.timeout(20000),
			headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Livewire': '', 'Origin': 'https://www.kingmods.net', Cookie: cookieHeader() },
			body: JSON.stringify({ _token: csrf, components: [{ snapshot: snap, updates: {}, calls: [{ path: '', method: page ? 'loadNextPage' : 'unlock', params: [] }] }] }), // „unlock” = pierwsza strona, potem kolejne
		});
		keepCookies(r);
		if (!r.ok) { const t = (await r.text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200); console.warn(`  pełna lista: HTTP ${r.status} na stronie ${page + 1} (komponent ${(/"name":"([^"]+)"/.exec(snap) || [])[1] || '?'}): ${t}`); break; }
		const c = (await r.json()).components?.[0]; if (!c) break;
		const before = seen.size;
		for (const x of parseProfile(c.effects?.html || '').candidates) seen.set(x.id, x.url);
		snap = c.snapshot;
		if (page && seen.size === before) { complete = true; break; } // koniec listy
	}
	return { list: [...seen].map(([id, url]) => ({ id, url })), complete };
}
const readJson = p => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch (_) { return null; } };
mkdirSync(DETAIL_DIR, { recursive: true });
let detailsChanged = 0;

// szczegóły do podglądu moda na stronie: opis PL/EN, zdjęcia, historia zmian, komentarze
async function saveDetail(id, url, p, en) {
	const dPath = join(DETAIL_DIR, `${id}.json`), old = readJson(dPath) || {};
	let pl = null, comments = old.comments || [];
	try { await sleep(700); pl = parseModDetail(await get(`https://www.kingmods.net/pl/fs25/mods/${id}/x`)); } catch (e) { console.warn(`  ${id}: opis PL — ${e.message}`); }
	try { await sleep(700); comments = (await fetchComments(en)) ?? comments; } catch (e) { console.warn(`  ${id}: ${e.message} — zostawiam poprzednie komentarze`); }
	const detail = {
		id, title: p.title, url: p.url || url, download: en.download, images: en.images.length ? en.images : [p.image].filter(Boolean),
		rating: p.rating, version: p.version, date: p.date, downloads: p.downloads, categoryEn: p.categoryEn, credits: en.credits,
		description: { en: en.description, pl: pl?.description || old.description?.pl || '' },
		changelog: { en: en.changelog, pl: pl?.changelog?.length ? pl.changelog : (old.changelog?.pl || []) },
		commentCount: en.commentCount, comments,
	};
	const strip = o => JSON.stringify({ ...o, updated: undefined });
	if (strip(detail) !== strip(old)) { detail.updated = new Date().toISOString(); writeFileSync(dPath, JSON.stringify(detail, null, 1) + '\n'); detailsChanged++; }
}

const mods = {};
let ok = 0, failed = 0;
for (const [id, url] of ids) {
	await sleep(700);
	try {
		const html = await get(url);
		if (!html) { console.log(`  ${id}: nie istnieje (usunięty z KingMods?)`); continue; }
		const p = parseMod(html);
		if (!p.mine) { notMine.add(id); console.log(`  ${id}: ${p.title} — autor ${p.author}, pomijam`); continue; }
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
	console.log('Współpraca:', pt.name || slug);
	try { await sleep(700); const m = parseProfileMeta(await get(pt.profile.replace(/\/[a-z]{2}\/[a-z]+\//i, '/en/profile/'))); for (const k of ['subscribers', 'modsCount', 'avatar', 'youtube']) if (m[k] != null) out[k] = m[k]; }
	catch (e) { console.warn('  profil: ' + e.message); }
	// nowe mody twórcy: pierwsza strona profilu (12 ostatnio wydanych lub zaktualizowanych) — dochodzą same,
	// chyba że ukryto je w panelu; próg „mody od…” sprawdza strona (po datach wersji)
	const listed = new Set((pt.mods || []).map(it => modIdFromUrl(typeof it === 'string' ? it : it.url)).filter(Boolean));
	const hiddenIds = new Set((pt.hiddenMods || []).map(String));
	const auto = new Map(Object.values(before.mods || {}).filter(x => x.auto && !listed.has(x.id) && !hiddenIds.has(x.id)).map(x => [x.id, x.url]));
	const minId = Number(modIdFromUrl(pt.since)) || 0;
	out.listScanAt = before.listScanAt || null;
	try {
		await sleep(700);
		const html = await get(pt.profile.replace(/\/[a-z]{2}\/[a-z]+\/([^/?#]+).*$/i, '/en/profile/$1?tab=mods'));
		// pierwsza strona: ostatnio wydane i zaktualizowane — wszystkie (aktualizacja starszego moda też się liczy)
		for (const c of parseProfile(html).candidates) if (!listed.has(c.id) && !hiddenIds.has(c.id)) auto.set(c.id, c.url);
		// cała lista (doładowywana przy przewijaniu, Livewire) — raz na 6 godzin; tylko mody od progu „mody od…”
		if (!out.listScanAt || Date.now() - Date.parse(out.listScanAt) > 6 * 36e5) {
			const { list: all, complete } = await fullModList(html);
			let n = 0;
			for (const c of all) if ((!minId || Number(c.id) >= minId) && !listed.has(c.id) && !hiddenIds.has(c.id) && !auto.has(c.id)) { auto.set(c.id, c.url); n++; }
			if (complete) out.listScanAt = new Date().toISOString(); // przy błędzie spróbuje znowu za 30 min
			console.log(`  pełna lista modów z profilu: ${all.length}, nowych do sprawdzenia: ${n}`);
		}
	} catch (e) { console.warn('  lista modów z profilu: ' + e.message); }
	const queue = [...(pt.mods || []).map(it => typeof it === 'string' ? it : it.url), ...[...auto.values()]];
	for (const url of queue) {
		const id = modIdFromUrl(url); if (!id) continue;
		const isAuto = !listed.has(id);
		await sleep(700);
		try {
			const html = await get(url);
			if (!html) { console.log(`  ${id}: nie istnieje`); continue; }
			const p = parseMod(html);
			if (p.downloads == null) throw new Error('brak liczby pobrań');
			if (isAuto && p.author !== slug) { console.log(`  ${id}: ${p.title} — na profilu, ale wrzucił ${p.author}, pomijam`); continue; }
			const en = parseModDetail(html);
			out.mods[id] = { ...(isAuto ? { auto: true } : {}), id, title: p.title, url: p.url || url, image: p.image, downloads: p.downloads, rating: p.rating, version: p.version, date: p.date, categoryEn: p.categoryEn, brand: p.brand, author: p.author, download: en.download, comments: en.commentCount, versions: en.changelog.length || null, first: en.changelog.at(-1)?.date || null };
			await saveDetail(id, url, p, en);
			console.log(`  ${id}: ${p.title} — ⬇ ${p.downloads}${isAuto ? ' (nowy z profilu)' : ''}${p.author !== slug ? ` (wrzucił: ${p.author})` : ''}`);
		} catch (e) { console.warn(`  ${id}: BŁĄD ${e.message}`); if (before.mods?.[id]) out.mods[id] = before.mods[id]; }
	}
	partners[slug] = out;
}

if (!ok && ids.size) { console.error('Nie udało się pobrać żadnego moda — KingMods niedostępny albo blokuje. Nic nie zmieniam.'); process.exit(1); }

const next = {
	_info: 'Dane pobierane automatycznie z KingMods (GitHub Actions co 30 min). Nie edytuj ręcznie.',
	profile: { url: PROFILE, subscribers: profile.subscribers ?? prev.profile?.subscribers ?? null, avatar: profile.avatar ?? prev.profile?.avatar ?? null },
	mods,
	partners,
	notMine: [...notMine].sort(),
};
// zapis tylko przy realnej zmianie danych (bez pustych commitów co 30 min)
const sig = o => JSON.stringify({ p: o.profile, m: o.mods, n: o.notMine, w: o.partners || {} });
if (sig(next) === sig(prev)) { console.log(detailsChanged ? `Zaktualizowano szczegóły ${detailsChanged} modów.` : 'Bez zmian.'); process.exit(0); }
next.updated = new Date().toISOString();
writeFileSync(OUT, JSON.stringify(next, null, 1) + '\n');
const added = Object.keys(mods).filter(id => !prev.mods?.[id]);
console.log(`Zapisano: ${ok} modów${failed ? `, błędy: ${failed}` : ''}${added.length ? `, nowe: ${added.join(', ')}` : ''}.`);
