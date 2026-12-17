/* Synchronizacja z KingMods: pobiera aktualne statystyki modów Siemanka i wykrywa nowe mody.
   Uruchamiane automatycznie przez GitHub Actions (co 30 min) — .github/workflows/kingmods.yml
   Zapisuje tylko content/kingmods.json (nie dotyka treści edytowanej w panelu → brak konfliktów).
   Ręcznie: node scripts/kingmods-sync.mjs */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMod, parseProfile, modIdFromUrl } from './kingmods-parse.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'content/kingmods.json');
const PROFILE = 'https://www.kingmods.net/en/profile/siemanek';
const UA = 'Mozilla/5.0 (compatible; DodosSiteSync/1.0; +https://dodoscompany.com)';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, tries = 3) {
	for (let i = 1; i <= tries; i++) {
		try {
			const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'en' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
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
try { profile = parseProfile(await get(PROFILE)); } catch (e) { console.warn('  ' + e.message); }

// 2) lista do sprawdzenia: znane z panelu + znane z poprzednich przebiegów + nowe z profilu
const ids = new Map();
for (const m of site.modding?.mods || []) { const id = modIdFromUrl(m.url); if (id && /kingmods/i.test(m.url)) ids.set(id, m.url); }
for (const [id, m] of Object.entries(prev.mods || {})) ids.set(id, m.url);
for (const c of profile.candidates) if (!ids.has(c.id) && !notMine.has(c.id)) ids.set(c.id, c.url);

// 3) każdy mod osobno (z przerwą, żeby nie obciążać KingMods)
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
		mods[id] = { id, title: p.title, url: p.url || url, image: p.image, downloads: p.downloads, rating: p.rating, version: p.version, date: p.date, categoryEn: p.categoryEn };
		ok++;
		console.log(`  ${id}: ${p.title} — ⬇ ${p.downloads}, ★ ${p.rating ?? '-'}, v${p.version ?? '-'}`);
	} catch (e) {
		failed++;
		console.warn(`  ${id}: BŁĄD ${e.message} — zostawiam poprzednie dane`);
		if (prev.mods?.[id]) mods[id] = prev.mods[id];
	}
}

if (!ok && ids.size) { console.error('Nie udało się pobrać żadnego moda — KingMods niedostępny albo blokuje. Nic nie zmieniam.'); process.exit(1); }

const next = {
	_info: 'Dane pobierane automatycznie z KingMods (GitHub Actions co 30 min). Nie edytuj ręcznie.',
	profile: { url: PROFILE, subscribers: profile.subscribers ?? prev.profile?.subscribers ?? null },
	mods,
	notMine: [...notMine].sort(),
};
// zapis tylko przy realnej zmianie danych (bez pustych commitów co 30 min)
const sig = o => JSON.stringify({ p: o.profile, m: o.mods, n: o.notMine });
if (sig(next) === sig(prev)) { console.log('Bez zmian.'); process.exit(0); }
next.updated = new Date().toISOString();
writeFileSync(OUT, JSON.stringify(next, null, 1) + '\n');
const added = Object.keys(mods).filter(id => !prev.mods?.[id]);
console.log(`Zapisano: ${ok} modów${failed ? `, błędy: ${failed}` : ''}${added.length ? `, nowe: ${added.join(', ')}` : ''}.`);
