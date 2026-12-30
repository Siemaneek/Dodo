/* Dane modów Siemanka z LS-Portal (pobrania, link do strony moda). LS-Portal nie ma API dla twórców, więc czytamy publiczny profil:
   dwie strony listy co 3 godziny, z przerwą 6 s (robots.txt LS-Portal: Crawl-delay 5, profil twórcy nie jest zabroniony).
   Mody są te same co na KingMods, dlatego nie tworzymy z nich nowych wpisów: liczba pobrań i link dochodzą do moda, który już mamy. */
export const LS_PROFILE = 'https://ls-portal.eu/pl/creator/siemanek/';
export const LS_EVERY = 3 * 36e5, LS_DELAY = 6000, LS_MAX_PAGES = 10;

/* Mody, których adres na LS-Portal różni się od adresu na KingMods: adres → numer strony moda u nas. */
export const LS_SAME = {
	'fs2011-hud-style-addon-for-zasty-hud': '83764', // starsza nazwa „FS 2011 / 2013 / 15 / 17, Modern & Arcade HUD”
	'first-person-camera-and-fov': '15000001', // FS15, u nas z linkiem ModsFire
};

const text = s => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&#0?39;|&#8217;/g, "'").replace(/&#8211;/g, '–').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/* Jedna strona profilu → { mods, next }. Karta bez liczby pobrań = zmienił się wygląd strony, więc błąd zamiast złych danych. */
export function parseLsPage(html) {
	const mods = [];
	const cards = String(html || '').match(/<a\b[^>]*class="mod-card [\s\S]*?<\/a>/g) || [];
	for (const c of cards) {
		const url = (/^<a\b[^>]*\bhref="(https:\/\/ls-portal\.eu\/pl\/([a-z0-9-]+)\/)"/.exec(c) || []);
		const n = /class="mod-card-downloads">(?:(?!mod-card-comments)[\s\S])*?class="mod-card-meta-value">([\d\s.,\u00a0\u202f]+)</.exec(c);
		if (!url[2] || !n) throw new Error('LS-Portal: nieznany wygląd karty moda');
		mods.push({ slug: url[2], url: url[1], title: text((/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(c) || [])[1]), downloads: Number(n[1].replace(/\D/g, '')) });
	}
	const next = (/<a\b[^>]*rel="next"[^>]*href="(https:\/\/ls-portal\.eu\/pl\/creator\/siemanek\/page\/\d{1,2}\/)"/.exec(html) || [])[1] || null;
	return { mods, next };
}

/* Numer moda u nas dla adresu z LS-Portal. known: Map(numer → adres KingMods). Bez pewnego dopasowania: null. */
export function lsMatch(slug, known) {
	const flat = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
	const find = s => [...known].filter(([, url]) => flat((/\/mods\/\d+\/([^/?#]+)/.exec(url || '') || [])[1]) === flat(s)).map(([id]) => id);
	if (Object.hasOwn(LS_SAME, slug)) return LS_SAME[slug];
	const a = find(slug); if (a.length) return a.length === 1 ? a[0] : null;
	const b = /-\d$/.test(slug) ? find(slug.replace(/-\d$/, '')) : []; // „…-2” dopisuje LS-Portal, gdy adres był zajęty
	return b.length === 1 ? b[0] : null;
}

/* Czy pora na odczyt: 3 godziny od ostatniej próby, także nieudanej (nie dobijamy się co rundę, gdy portal odmawia). */
export const lsDue = (ls, now = Date.now()) => ![ls?.checked, ls?.tried].some(t => t && now - Date.parse(t) < LS_EVERY);

/* get(url) → HTML. Zwraca nowe dane albo rzuca błąd (wtedy zostają poprzednie). */
export async function fetchLs(get, known, sleep = ms => new Promise(r => setTimeout(r, ms))) {
	const all = new Map();
	let url = LS_PROFILE;
	for (let i = 0; url; i++) {
		if (i >= LS_MAX_PAGES) throw new Error('LS-Portal: za dużo stron profilu');
		if (i) await sleep(LS_DELAY);
		const p = parseLsPage(await get(url));
		if (!p.mods.length) throw new Error('LS-Portal: brak modów na stronie profilu');
		for (const m of p.mods) all.set(m.slug, m);
		url = p.next;
	}
	const mods = {}, unmatched = [];
	for (const m of all.values()) {
		const id = lsMatch(m.slug, known);
		if (!id) { unmatched.push(m.slug); continue; }
		// ten sam mod wrzucony tam dwa razy: pobrania razem, link do popularniejszego
		const was = mods[id];
		mods[id] = was ? { url: was.downloads >= m.downloads ? was.url : m.url, downloads: was.downloads + m.downloads } : { url: m.url, downloads: m.downloads };
	}
	return { profile: LS_PROFILE, checked: new Date().toISOString(), mods, ...(unmatched.length ? { unmatched } : {}) };
}
