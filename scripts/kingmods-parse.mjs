/* Odczyt danych ze stron KingMods (czysty HTML, bez przeglądarki). Funkcje bez efektów ubocznych — łatwe do testowania. */
const AUTHOR = 'siemanek';
export const decode = s => String(s ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;/g, "'");
const strip = s => decode(String(s ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const meta = (html, prop) => { const m = new RegExp(`<meta[^>]+(?:property|name)="${prop}"[^>]+content="([^"]*)"`, 'i').exec(html) || new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${prop}"`, 'i').exec(html); return m ? decode(m[1]) : ''; };
const int = s => { const n = parseInt(String(s ?? '').replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : null; };

export const modIdFromUrl = u => (/\/mods\/(\d+)(?:\/|$)/.exec(u || '') || [])[1] || null;

export function parseProfile(html) {
	const subs = /([\d][\d\s,.]*)\s*subscribers/i.exec(strip(html));
	const ids = new Map();
	for (const m of html.matchAll(/https?:\/\/www\.kingmods\.net\/[a-z]{2}\/(fs\d{2})\/mods\/(\d+)\/([a-z0-9-]+)/g)) ids.set(m[2], `https://www.kingmods.net/en/${m[1]}/mods/${m[2]}/${m[3]}`);
	return { subscribers: subs ? int(subs[1]) : null, candidates: [...ids].map(([id, url]) => ({ id, url })) };
}

// profil innego twórcy (współpraca): subskrybenci, awatar, liczba modów
export function parseProfileMeta(html) {
	const t = strip(html);
	// liczba musi zaczynać się zaraz po tagu — inaczej cyfry z końca nicku (np. „RadeON24”) doklejały się do subskrybentów
	const subs = /(?:>|^)\s*(\d[\d\s,.]*?)\s*(?:<[^>]*>\s*)*subscribers/i.exec(html.replace(/&nbsp;|&#160;/g, ' ')) || /(?:^|[^\w])(\d[\d,.]*(?: \d{3})*)\s*subscribers/i.exec(t);
	const cnt = /\bMods\s*\(?\s*(\d[\d\s,.]*?)\s*\)?\s*Work-In-Progress/i.exec(t);
	const av = /<img[^>]+src="(https:\/\/www\.kingmods\.net\/uploads\/members\/avatars\/[^"]+)"/i.exec(html);
	const yt = /href="(https:\/\/(?:www\.)?youtube\.com\/(?!c\/KingModsNet)[^"]+)"/i.exec(html);
	return { subscribers: subs ? int(subs[1]) : null, modsCount: cnt ? int(cnt[1]) : null, avatar: av ? av[1] : null, youtube: yt ? decode(yt[1]) : null };
}
export const profileSlug = u => ((/kingmods\.net\/[a-z]{2}\/[a-z]+\/([^/?#]+)/i.exec(u || '') || [])[1] || '').toLowerCase();

export function parseMod(html) {
	const author = (/href="https?:\/\/www\.kingmods\.net\/[a-z]{2}\/profile\/([^"/?#]+)"/i.exec(html) || [])[1] || '';
	const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
	const title = (h1 && strip(h1[1])) || meta(html, 'og:title').replace(/\s+FS\d{2}\s+-\s+KingMods$/i, '').trim();
	const url = meta(html, 'og:url');
	const dl = /aria-label="([\d\s,.]+)\s+downloads"/i.exec(html);
	const rating = /aria-label="([\d.]+)\s+stars"/i.exec(html);
	const time = /<time[^>]*datetime="([^"]+)"/i.exec(html);
	const ver = />\s*V(\d+(?:\.\d+){0,3})\s*<\/div>/i.exec(html);
	const cat = /mod \((.+?)\) for (?:FS\d{2}|Farming Simulator)/i.exec(meta(html, 'og:description'));
	// marka: link do /fs25/brands/… w opisie moda (z licznikiem „N mods”), a nie z menu strony
	let brand = null;
	for (const b of html.matchAll(/<a[^>]+href="https?:\/\/www\.kingmods\.net\/[a-z]{2}\/fs\d{2}\/brands\/([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
		const txt = strip(b[2]);
		if (!/\d\s*mods?\b/i.test(txt)) continue;
		const name = txt.replace(/[\d\s,.]+mods?\s*$/i, '').replace(/^[\d\s,.]+mods?\s*/i, '').trim();
		const logo = (/<img[^>]+src="(https:\/\/www\.kingmods\.net\/uploads\/brands\/[^"]+)"/i.exec(b[2]) || [])[1] || null;
		brand = { slug: b[1].toLowerCase(), name: name || b[1].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), ...(logo ? { logo } : {}) };
		break;
	}
	return {
		id: modIdFromUrl(url),
		title, url,
		image: meta(html, 'og:image'),
		author: author.toLowerCase(),
		mine: author.toLowerCase() === AUTHOR,
		downloads: dl ? int(dl[1]) : null,
		rating: rating ? Math.round(parseFloat(rating[1]) * 10) / 10 : null,
		date: time ? time[1] : null,
		version: ver ? ver[1] : null,
		categoryEn: cat ? cat[1].split(',')[0].trim() : null,
		brand,
	};
}

/* ---------------------------------------------------------------- szczegóły moda (opis, zdjęcia, historia zmian, komentarze) */
const textOf = s => decode(String(s ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')).replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();

export function parseModDetail(html) {
	const d = /x-data="lineClamp\(12,\s*\d+\)"[^>]*>\s*<p[^>]*>([\s\S]*?)<\/p>/i.exec(html);
	// zdjęcia moda: z uploads/fs25/mods, przed pierwszym awatarem (dalej są „podobne mody”)
	const av = html.indexOf('/uploads/members/avatars/');
	const images = [...new Set([...html.slice(0, av > 0 ? av : html.length).matchAll(/https:\/\/www\.kingmods\.net\/uploads\/fs\d{2}\/mods\/[a-z0-9-]+\.(?:jpe?g|png|webp)/gi)].map(m => m[0]))].slice(0, 12);
	// historia zmian: rozwijane pozycje <li x-data="{ expanded: … }"> (tak samo w każdym języku)
	const changelog = [];
	for (const m of html.matchAll(/<li x-data="\{ expanded: (?:true|false) \}"[\s\S]*?<button[^>]*>\s*V([\d.]+)\s*<time[^>]*datetime="([^"]+)"[\s\S]*?<\/button>([\s\S]*?)<\/li>/gi)) {
		const p = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(m[3]);
		changelog.push({ version: m[1], date: m[2], text: p ? textOf(p[1]) : '' });
	}
	// autorzy: lista <ul> zaraz po nagłówku „Credits” (wcześniej na stronie jest podobna lista wymaganych modów)
	const ch = html.search(/>\s*(?:Credits|Autorzy)\s*<\/div>/), cr = ch > -1 ? html.indexOf('<ul', ch) : -1;
	const credits = cr > -1 ? [...new Set([...html.slice(cr, html.indexOf('</ul>', cr)).matchAll(/title="([^"]+)"/g)].map(m => decode(m[1])))] : [];
	// główny przycisk „Download” na KingMods — dowolny hosting (ModsFire, workupload, sharemods…), nie tylko ModsFire
	const dl = /<a href="(https:\/\/(?!(?:www\.)?kingmods\.net)[^"\s]+)"[^>]*class="btn btn-lg btn-brand/i.exec(html) || /<a href="(https:\/\/modsfire\.com\/[A-Za-z0-9]+)"[^>]*class="btn/i.exec(html) || /href="(https:\/\/modsfire\.com\/[A-Za-z0-9]+)"/i.exec(html);
	const cc = />\s*(?:Comments|Komentarze)\s*<\/div>\s*<div[^>]*>\s*(\d+)\s*</i.exec(html);
	const snapEl = [...html.matchAll(/wire:snapshot="([^"]*)"/g)].map(m => decode(m[1])).find(s => s.includes('"infinite-loading.comments"'));
	const csrf = (/data-csrf="([^"]+)"/.exec(html) || /<meta name="csrf-token" content="([^"]+)"/.exec(html) || [])[1] || null;
	// filmy YouTube przypięte do moda (galeria KingMods: medias → {type: video, youtube_video_id})
	const videos = [...new Set([...html.matchAll(/youtube_video_id(?:\\u0022|&quot;|\\?")\s*:\s*(?:\\u0022|&quot;|\\?")([\w-]{11})/g)].map(m => m[1]))].slice(0, 12);
	return { description: d ? textOf(d[1]) : '', images, videos, changelog, credits, download: dl ? dl[1] : null, commentCount: cc ? +cc[1] : 0, commentsSnapshot: snapEl || null, csrf };
}

/* ---------------------------------------------------------------- projekty „Work in progress” */
export const wipIdFromUrl = u => (/\/work-in-progress\/(\d+)(?:\/|$)/.exec(u || '') || [])[1] || null;
// komponent strony (Livewire): zapisany stan, którego KingMods wymaga przy doładowywaniu kolejnych części
export const snapshotOf = (html, name) => [...String(html || '').matchAll(/wire:snapshot="([^"]*)"/g)].map(m => decode(m[1])).find(s => s.includes(`"name":"${name}"`)) || null;
export const csrfOf = html => (/data-csrf="([^"]+)"/.exec(html) || /<meta name="csrf-token" content="([^"]+)"/.exec(html) || [])[1] || null;
export function parseWipLinks(html) {
	const ids = new Map();
	for (const m of String(html || '').matchAll(/https?:\/\/www\.kingmods\.net\/[a-z]{2}\/(fs\d{2})\/work-in-progress\/(\d+)\/([a-z0-9-]+)/g)) ids.set(m[2], `https://www.kingmods.net/en/${m[1]}/work-in-progress/${m[2]}/${m[3]}`);
	return [...ids].map(([id, url]) => ({ id, url }));
}
// wpisy z postępami (od najnowszego); na stronie są 2, reszta doładowuje się osobno
export function parseWipPosts(html) {
	const out = [], parts = String(html || '').split(/id="wip-post-(\d+)"/);
	for (let i = 1; i < parts.length; i += 2) {
		const h = parts[i + 1].split(/wire:snapshot="/)[0]; // dalej są polubienia i komentarze
		const t = /<time[^>]*datetime="([^"]+)"/i.exec(h); if (!t) continue;
		const title = /<div[^>]*>([^<]*)<\/div>\s*$/.exec(h.slice(0, t.index)), text = /x-data="lineClamp\(\d+,\s*\d+\)"[^>]*>\s*<p[^>]*>([\s\S]*?)<\/p>/i.exec(h);
		const images = [...new Set([...h.matchAll(/<img[^>]+src="(https:\/\/www\.kingmods\.net\/uploads\/fs\d{2}\/wips\/[^"\s]+)"/gi)].map(m => m[1]))];
		out.push({ id: parts[i], date: t[1], title: title ? decode(title[1]).replace(/\s+/g, ' ').trim() : '', text: text ? textOf(text[1]).replace(/\n\n/g, '\n') : '', images }); // „<br>” i nowa linia w kodzie to jedno przejście
	}
	return out;
}
export function parseWip(html) {
	const url = meta(html, 'og:url'), at = html.search(/<h1/i), top = at > -1 ? html.slice(at).split(/id="wip-post-/)[0] : ''; // nagłówek: autor, kategoria, postęp
	const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(top), pct = />\s*(\d{1,3})\s*%\s*</.exec(top);
	const cat = /<a[^>]+href="https?:\/\/www\.kingmods\.net\/[a-z]{2}\/fs\d{2}\/categories\/[^"]+"[^>]*>([\s\S]*?)<\/a>/i.exec(top);
	const author = ((/href="https?:\/\/www\.kingmods\.net\/[a-z]{2}\/profile\/([^"/?#]+)"/i.exec(top) || [])[1] || '').toLowerCase();
	return { id: wipIdFromUrl(url), title: h1 ? strip(h1[1]) : '', url, image: meta(html, 'og:image'), author, mine: author === AUTHOR, progress: pct ? Math.min(100, +pct[1]) : null, categoryEn: (cat && strip(cat[1])) || null,
		posts: parseWipPosts(html), postIds: [...new Set([...html.matchAll(/scroll-to-wip-post-id'\s*,\s*\{\s*wipPostId:\s*(\d+)/g)].map(m => m[1]))] };
}

export function parseComments(html) {
	const out = [];
	const parts = String(html || '').split(/x-data="commentItem\((\d+)\)"/);
	for (let i = 1; i < parts.length; i += 2) {
		const id = parts[i], h = parts[i + 1];
		const author = /<a href="https?:\/\/www\.kingmods\.net\/[a-z]{2}\/profile\/[^"]+">\s*([^<]+?)\s*<\/a>\s*<\/div>/i.exec(h);
		const avatar = /<img src="(https:\/\/www\.kingmods\.net\/uploads\/members\/avatars\/[^"]+)"/i.exec(h);
		const time = /<time datetime="([^"]+)"/i.exec(h);
		const text = /x-data="lineClamp\(5,\s*\d+\)"[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i.exec(h);
		const likes = /<div class="min-w-8 text-center">\s*(\d+)\s*<\/div>/i.exec(h);
		const ver = />\s*(\d+\.\d+\.\d+\.\d+)\s*</.exec(h.replace(/<p[\s\S]*?<\/p>/i, ''));
		const replies = /View (\d+) repl/i.exec(h);
		if (!author || !text) continue;
		out.push({ id, author: decode(author[1]), avatar: avatar ? avatar[1] : null, date: time ? time[1] : null, text: textOf(text[1]), likes: likes ? +likes[1] : 0, version: ver ? ver[1] : null, replies: replies ? +replies[1] : 0 });
	}
	return out;
}
