/* Odczyt danych ze stron KingMods (czysty HTML, bez przeglądarki). Funkcje bez efektów ubocznych — łatwe do testowania. */
const AUTHOR = 'siemanek';
const decode = s => String(s ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x27;/g, "'");
const strip = s => decode(String(s ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const meta = (html, prop) => { const m = new RegExp(`<meta[^>]+(?:property|name)="${prop}"[^>]+content="([^"]*)"`, 'i').exec(html) || new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${prop}"`, 'i').exec(html); return m ? decode(m[1]) : ''; };
const int = s => { const n = parseInt(String(s ?? '').replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : null; };

export const modIdFromUrl = u => (/\/mods\/(\d+)(?:\/|$)/.exec(u || '') || [])[1] || null;

export function parseProfile(html) {
	const subs = /([\d][\d\s,.]*)\s*subscribers/i.exec(strip(html));
	const ids = new Map();
	for (const m of html.matchAll(/https?:\/\/www\.kingmods\.net\/[a-z]{2}\/fs25\/mods\/(\d+)\/([a-z0-9-]+)/g)) ids.set(m[1], `https://www.kingmods.net/en/fs25/mods/${m[1]}/${m[2]}`);
	return { subscribers: subs ? int(subs[1]) : null, candidates: [...ids].map(([id, url]) => ({ id, url })) };
}

export function parseMod(html) {
	const author = (/href="https?:\/\/www\.kingmods\.net\/[a-z]{2}\/profile\/([^"/?#]+)"/i.exec(html) || [])[1] || '';
	const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
	const title = (h1 && strip(h1[1])) || meta(html, 'og:title').replace(/\s+FS25\s+-\s+KingMods$/i, '').trim();
	const url = meta(html, 'og:url');
	const dl = /aria-label="([\d\s,.]+)\s+downloads"/i.exec(html);
	const rating = /aria-label="([\d.]+)\s+stars"/i.exec(html);
	const time = /<time[^>]*datetime="([^"]+)"/i.exec(html);
	const ver = />\s*V(\d+(?:\.\d+){0,3})\s*<\/div>/i.exec(html);
	const cat = /mod \((.+?)\) for FS25/i.exec(meta(html, 'og:description'));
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
	};
}
