/* Wyszukiwanie, filtry i sortowanie list w panelu (bez DOM, testowane w tests/filtry-panelu.test.mjs).
   Zmieniają tylko widok: kolejność na stronie i treść zostają takie, jakie są. */

// bez polskich znaków i wielkości liter, każde słowo musi pasować (tytuł, kategoria, marka, link, wersja)
export const normQ = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9.]+/g, ' ').trim();
export const matchQ = (q, ...parts) => { const words = normQ(q).split(' ').filter(Boolean); if (!words.length) return true; const hay = normQ(parts.flat().map(x => x && typeof x === 'object' ? [x.pl, x.en, x.name, x.slug].filter(Boolean).join(' ') : x).join(' ')); return words.every(w => hay.includes(w)); };

export const isActive = f => Object.values(f).some(Boolean);

const byText = (a, b) => String(a || '').localeCompare(String(b || ''), 'pl', { numeric: true, sensitivity: 'base' });
// brak danych (np. ocena albo moc) zawsze na końcu, niezależnie od kierunku
const byNum = (k, dir) => (a, b) => (a[k] == null) - (b[k] == null) || dir * (a[k] - b[k]);
const byDate = dir => (a, b) => !a.date - !b.date || dir * String(a.date || '').localeCompare(String(b.date || ''));
const ORDER = {
	new: byDate(-1), old: byDate(1), name: (a, b) => byText(a.title, b.title),
	downloads: byNum('downloads', -1), rating: byNum('rating', -1), power: byNum('power', -1), powerAsc: byNum('power', 1),
};
export const sortRows = (rows, key) => ORDER[key] ? [...rows].sort(ORDER[key]) : rows;

/* ---------- Mody ---------- */
export const MOD_SORTS = [['', 'Jak na stronie'], ['new', 'Od najnowszych'], ['old', 'Od najstarszych'], ['downloads', 'Najwięcej pobrań'], ['rating', 'Najwyższa ocena'], ['name', 'Nazwa A–Z']];
export const MOD_STATES = [['on', 'Widoczne na stronie'], ['off', 'Niewidoczne na stronie'], ['auto', 'Nowe z KingMods'], ['changed', 'Zmienione, nieopublikowane'], ['merged', 'Połączone duplikaty']];
export const MOD_3D = [['veh', 'Z pojazdami'], ['noveh', 'Bez pojazdów'], ['spin', 'Z obrotem 3D'], ['nospin', 'Pojazdy bez obrotu 3D']];
const has3d = v => !!v.spin || (v.configs || []).some(c => c.spin);
/* x: { title, text, who, cat, group, date, downloads, rating, on, auto, changed, merged, vehicles } */
export function modPass(x, f) {
	const vs = x.vehicles || [];
	return matchQ(f.q, x.title, x.who, x.cat, x.text || [])
		&& (!f.who || x.who === f.who)
		&& (!f.cat || (f.cat.startsWith('g:') ? x.group === f.cat.slice(2) : x.cat === f.cat))
		&& (!f.state || (f.state === 'off' ? !x.on : !!x[f.state]))
		&& (!f.d3 || { veh: vs.length > 0, noveh: !vs.length, spin: vs.some(has3d), nospin: vs.some(v => !has3d(v)) }[f.d3]);
}

/* ---------- Pojazdy i 3D ---------- */
export const VEH_SORTS = [['', 'Kolejność domyślna'], ['new', 'Najnowsze mody'], ['name', 'Nazwa A–Z'], ['power', 'Moc: od największej'], ['powerAsc', 'Moc: od najmniejszej']];
export const VEH_STATES = [['on', 'Widoczne na stronie'], ['off', 'Ukryte'], ['own', 'Z własną ikoną'], ['noicon', 'Bez ikony'], ['cfg', 'Z konfiguracjami']];
export const VEH_3D = [['yes', 'Z obrotem 3D'], ['no', 'Bez obrotu 3D']];
const VEH_CATS = { tractorsS: 'Małe ciągniki', tractorsM: 'Średnie ciągniki', tractorsL: 'Duże ciągniki', weights: 'Obciążniki', trailers: 'Przyczepy', pallets: 'Palety', forageHarvesters: 'Sieczkarnie', harvesters: 'Kombajny', cars: 'Samochody', trucks: 'Ciężarówki', misc: 'Inne' };
export const vehCat = v => VEH_CATS[v.category] || v.category || 'Inne';
export const vehBrand = v => v.brand && v.brand !== 'None' ? v.brand : 'Bez marki';
export const vehPower = v => Math.max(0, ...(v.models || []).map(m => +m.hp || 0)) || +v.power || null;
export function vehPass(v, mod, f) {
	return matchQ(f.q, mod.title, mod.who, mod.id, mod.zip, v.brand, v.name, vehCat(v), (v.models || []).map(m => m.name), (v.configs || []).map(c => c.name))
		&& (!f.who || mod.who === f.who)
		&& (!f.brand || vehBrand(v) === f.brand)
		&& (!f.cat || vehCat(v) === f.cat)
		&& (!f.d3 || has3d(v) === (f.d3 === 'yes'))
		&& (!f.state || { on: !v.hidden, off: !!v.hidden, own: !!v.ownIcon, noicon: !v.thumb, cfg: (v.configs || []).length > 0 }[f.state]);
}
/* mods: [{ id, title, who, zip, date, vehicles }] → te same mody z samymi pasującymi pojazdami (list), bez pustych */
export function vehView(mods, f) {
	const only = f.brand || f.cat || f.d3 || f.state; // filtr dotyczy pojazdu, więc mod bez pojazdów nie pasuje
	const out = mods.map(m => {
		const list = m.vehicles.filter(v => vehPass(v, m, f));
		const rows = ['name', 'power', 'powerAsc'].includes(f.sort) ? sortRows(list.map(v => ({ v, title: `${v.brand} ${v.name}`, power: vehPower(v) })), f.sort).map(r => r.v) : list;
		const hp = list.map(vehPower).filter(Boolean);
		return { ...m, list: rows, power: hp.length ? (f.sort === 'powerAsc' ? Math.min(...hp) : Math.max(...hp)) : null };
	}).filter(m => m.list.length || (!m.vehicles.length && !only && (!f.who || m.who === f.who) && matchQ(f.q, m.title, m.who, m.id, m.zip)));
	return sortRows(out, f.sort);
}

/* opcje listy rozwijanej z liczbą pozycji: [[wartość, „Ursus (22)”]] alfabetycznie */
export function countOptions(values) {
	const n = new Map(); for (const v of values) if (v) n.set(v, (n.get(v) || 0) + 1);
	return [...n].sort((a, b) => byText(a[0], b[0])).map(([v, c]) => [v, `${v} (${c})`]);
}
