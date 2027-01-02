/* Decyzje synchronizacji z KingMods bez sieci i plików (łatwe do testowania). */

/* Mod, który już mamy, nie znika po jednym złym odczycie: KingMods bywa chwilowo niedostępny albo pokazuje inną stronę.
   Usuwamy go dopiero, gdy brakuje go w co najmniej 3 odczytach z rzędu i mija co najmniej 12 godzin od pierwszego.
   was: poprzedni wpis { n, since } → { gone, miss } */
export const MISS_ROUNDS = 3, MISS_HOURS = 12;
export function countMiss(was, now = Date.now()) {
	const since = was?.since || new Date(now).toISOString();
	const n = Math.min(MISS_ROUNDS, (was?.n || 0) + 1); // licznik nie rośnie dalej, żeby nie zapisywać pliku co rundę
	return { gone: n >= MISS_ROUNDS && now - Date.parse(since) >= MISS_HOURS * 36e5, miss: { n, since } };
}

/* Podpis danych: czy jest co zapisywać. Czas sprawdzenia („checked”) to nie zmiana danych. */
export const dataSig = o => JSON.stringify({ p: o.profile, m: o.mods, n: o.notMine, x: o.missing || {}, w: o.partners || {}, c: o.clicks || {}, ...(o.wip ? { i: o.wip, j: o.wipMissing || {} } : {}), ...(o.lsportal ? { l: o.lsportal } : {}) }, (k, v) => k === 'checked' || k === 'tried' ? undefined : v);

/* Starsze mody sprawdzamy co 6 godzin. Czas sprawdzenia trzeba czasem zapisać także bez zmian w danych,
   inaczej po 6 godzinach bot pytałby o nie w każdej rundzie. */
export const CHECK_EVERY = 6 * 36e5;
const lsStale = (prev, next) => ['checked', 'tried'].some(k => next.lsportal?.[k] && next.lsportal[k] !== prev.lsportal?.[k]);
export const checkedStale = (prev, next) => lsStale(prev, next) || Object.entries(next.partners || {}).some(([slug, p]) => Object.entries(p.mods || {}).some(([id, m]) => {
	const old = prev.partners?.[slug]?.mods?.[id]?.checked;
	return m.checked && (!old || Date.parse(m.checked) - Date.parse(old) >= CHECK_EVERY);
}));

/* Strona moda bez liczb pobrań — do porównania, czy zmieniło się na niej coś jeszcze. */
export const withoutDownloads = html => String(html).replace(/\r\n/g, '\n')
	.replace(/(<span class="km-dl">(?:<svg[\s\S]*?<\/svg>)?\s*)[\d\s.,\u00a0\u202f]+(<\/span>)/g, '$1#$2')
	.replace(/(<small class="dl-src">)[^<]*(<\/small>)/g, '$1#$2')
	.replace(/(<b>)[\d\s.,\u00a0\u202f]+(<\/b><small>(?:pobrań|downloads)<\/small>)/g, '$1#$2');
