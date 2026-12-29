/* Sprawdzenie listy twórców z panelu strony, zanim bot założy im role i kanały (bez sieci — łatwe do testowania). */
const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
export const norm = s => plain(s).replace(/[^a-z0-9]+/g, ' ').trim();
export const slug = s => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// nazwy zajęte przez serwer: role, kategorie i kanały z server.json (z dawnymi nazwami) oraz wbudowane @everyone / @here
export function reservedNames(cfg) {
	const all = x => [x.name, ...(x.aliases || [])];
	return new Set(['everyone', 'here', ...(cfg.roles || []).flatMap(all), ...(cfg.categories || []).flatMap(c => [...all(c), ...(c.channels || []).flatMap(all)])].map(norm).filter(Boolean));
}

// partners: [{ name, key, … }] → { ok, rejected: [{ name, why }] }
export function checkPartners(partners, cfg) {
	const taken = reservedNames(cfg), ids = p => [...new Set([norm(p.name), norm(p.key)])];
	const uses = new Map();
	for (const p of partners) for (const i of ids(p)) uses.set(i, (uses.get(i) || 0) + 1);
	const ok = [], rejected = [];
	for (const p of partners) {
		const why = ids(p).some(i => !i) ? 'nazwa nie ma żadnej litery ani cyfry'
			: ids(p).some(i => taken.has(i)) ? 'nazwa lub profil pokrywa się z rolą albo kanałem serwera'
			: ids(p).some(i => uses.get(i) > 1) ? 'nazwa lub profil powtarza się u innego twórcy' : '';
		if (why) rejected.push({ name: p.name, why }); else ok.push(p);
	}
	return { ok, rejected };
}
