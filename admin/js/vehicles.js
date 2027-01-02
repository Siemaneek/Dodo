/* Aktualizacja pojazdów z nowej wersji pliku moda: co się zgadza, co doszło, czego brakuje (bez DOM, testowane w tests/pojazdy.test.mjs) */

/* Dopasowanie po kluczu (marka + nazwa z moda). Klucz może się powtarzać w jednym modzie, więc pary idą po kolei. */
export function planUpdate(old, fresh) {
	const rest = [...old], pairs = [], added = [];
	for (const f of fresh) {
		const i = rest.findIndex(o => o.key === f.key);
		if (i >= 0) pairs.push([rest.splice(i, 1)[0], f]); else added.push(f);
	}
	return { pairs, added, missing: rest };
}

/* Nowe dane z moda + wszystko, co było ustawione ręcznie w panelu */
const carry = (o, f, renamed) => ({
	...f, name: renamed ? f.name : o.name, thumb: (o.ownIcon && o.thumb) || f.thumb || o.thumb || null, spin: o.spin || null, configs: o.configs || [],
	...(o.ownIcon ? { ownIcon: true } : {}), ...(o.hidden ? { hidden: true } : {}), ...(o.spinLabel ? { spinLabel: o.spinLabel } : {})
});

/* choice[i] dla plan.missing[i]: 'keep' (zostaje na liście), 'drop' (usuń) albo numer pojazdu z plan.added (to ten sam, tylko zmienił nazwę) */
export function applyUpdate(fresh, plan, choice = []) {
	const from = new Map(plan.pairs.map(([o, f]) => [f, [o, false]]));
	plan.missing.forEach((o, i) => { const f = plan.added[choice[i]]; if (f && !from.has(f)) from.set(f, [o, true]); });
	const used = new Set([...from.values()].map(x => x[0]));
	return [
		...fresh.map(f => from.has(f) ? carry(from.get(f)[0], f, from.get(f)[1]) : f),
		...plan.missing.filter((o, i) => !used.has(o) && choice[i] !== 'drop')
	];
}

/* Plik ikony wskazany w XML moda. Dokładna ścieżka wygrywa z kopiami w innych folderach (np. stare/store_x.dds), potem najkrótsza ścieżka; .dds przed .png jak w grze */
export function pickIcon(keys, imagePath) {
	const base = imagePath.replace(/\\/g, '/').replace(/^\$moddir\$/i, '').replace(/^\/+/, '').toLowerCase().replace(/\.(png|dds)$/i, '');
	const near = end => keys.filter(k => k.endsWith(end)).sort((a, b) => a.length - b.length)[0];
	for (const find of [ext => keys.find(k => k === 'bin:' + base + ext), ext => near('/' + base + ext), ext => near('/' + base.split('/').pop() + ext)])
		for (const ext of ['.dds', '.png']) { const k = find(ext); if (k) return k; }
	return null;
}
