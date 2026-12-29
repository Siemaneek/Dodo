/* Polskie opisy modów, których autor nie przetłumaczył na KingMods.
   content/tlumaczenia.json: { "pl": { "linia z KingMods": "linia po polsku" }, "en": { … } }.
   Tłumaczymy linia po linii, więc po aktualizacji opisu na KingMods zostają tłumaczenia wszystkich linii,
   które się nie zmieniły, a nowe pokazują się tak, jak wpisał je autor. Opis z panelu i tak ma pierwszeństwo. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const loadDict = p => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.warn('Tłumaczenia: ' + e.message); return {}; } };
export const trText = (text, dict) => String(text ?? '').split('\n').map(l => { const k = l.trim(); return k && Object.hasOwn(dict || {}, k) ? dict[k] : l; }).join('\n');

export function trDetail(d, T) {
	const out = { ...d };
	for (const lang of ['pl', 'en']) {
		if (!T?.[lang]) continue;
		if (out.description?.[lang]) out.description = { ...out.description, [lang]: trText(out.description[lang], T[lang]) };
		if (out.changelog?.[lang]?.length) out.changelog = { ...out.changelog, [lang]: out.changelog[lang].map(c => c.text ? { ...c, text: trText(c.text, T[lang]) } : c) };
	}
	return out;
}
// zapisane już szczegóły (mody, których bot w tej rundzie nie pobierał); zwraca liczbę zmienionych plików
export function trDir(dir, T) {
	let n = 0;
	for (const f of readdirSync(dir).filter(x => x.endsWith('.json'))) {
		const p = join(dir, f), raw = readFileSync(p, 'utf8');
		let d; try { d = JSON.parse(raw); } catch { continue; }
		const next = JSON.stringify(trDetail(d, T), null, 1) + '\n';
		if (JSON.stringify(JSON.parse(next)) !== JSON.stringify(d)) { writeFileSync(p, next); n++; }
	}
	return n;
}
