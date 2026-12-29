// Konfigurator PC (wersja online): odczyt ceny ze strony produktu i wczytanie arkusza Google udostępnionego linkiem.
//   POST /api/pc/cena    {url} → {cena, nazwa, obraz} albo {blad: kod}
//   POST /api/pc/arkusz  {id}  → plik XLSX
// Zasady: tylko sklepy z listy, jedno pobranie na kliknięcie gościa, wynik trzymany 30 minut, przedstawiamy się prawdziwą nazwą.
// Gdy sklep nie chce wpuścić automatu, nie obchodzimy tego: gość dostaje informację i wpisuje cenę sam (albo używa aplikacji).
import { wyciagnij, czyBlokada } from '../../assets/pc-parse.js';
import { sha256, json, err, body, rateOk, sameOrigin, ipHash } from './util.js';

const SKLEPY = ['x-kom.pl', 'morele.net', 'komputronik.pl', 'ceneo.pl', 'olx.pl', 'allegrolokalnie.pl', 'allegro.pl', 'amazon.pl', 'amazon.de',
	'mediaexpert.pl', 'euro.com.pl', 'proline.pl', 'sferis.pl', 'pcprojekt.pl', 'oleole.pl', 'neonet.pl', 'mediamarkt.pl', 'al.to', 'senetic.pl', 'zadowolenie.pl', 'vobis.pl', 'empik.com', 'erli.pl'];
const UA = 'DodosKonfiguratorPC/1.0 (+https://dodoscompany.com/konfigurator-pc.html)';
const MAX_HTML = 2_500_000, MAX_XLSX = 6_000_000;

const naLiscie = (host, lista) => lista.some(d => host === d || host.endsWith('.' + d));

function adres(tekst, lista) {
	let u; try { u = new URL(String(tekst)); } catch { return null; }
	if (u.protocol === 'http:') u.protocol = 'https:';
	if (u.protocol !== 'https:' || u.port || u.username || u.password || !naLiscie(u.hostname.toLowerCase(), lista)) return null;
	u.hash = '';
	return u;
}

// przekierowania sprawdzamy same: każdy kolejny adres też musi być na liście
async function pobierz(u, lista, accept) {
	for (let i = 0; i < 6; i++) {
		const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(15000), headers: { 'user-agent': UA, accept, 'accept-language': 'pl-PL,pl;q=0.9,en;q=0.6' } });
		if (r.status < 300 || r.status > 399 || !r.headers.get('location')) return r;
		await r.body?.cancel();
		const dalej = adres(new URL(r.headers.get('location'), u), lista);
		if (!dalej) return null;
		u = dalej;
	}
	return null;
}

async function bajty(r, max) {
	const cz = r.body?.getReader(), kawalki = []; let n = 0;
	if (!cz) return new Uint8Array();
	for (;;) {
		const { done, value } = await cz.read();
		if (done) break;
		n += value.length;
		if (n > max) { await cz.cancel(); return null; }
		kawalki.push(value);
	}
	const w = new Uint8Array(n); let p = 0;
	for (const k of kawalki) { w.set(k, p); p += k.length; }
	return w;
}

// limity prawdziwych pobrań: najpierw na osobę (przy IPv6 na całą pulę /48), dopiero potem wspólny na dobę —
// jedna osoba nie może wyczerpać wspólnego limitu, a błędne adresy i wyniki z pamięci w ogóle go nie ruszają
const wolnoPobrac = async (req, env) => await rateOk(env.DB, 'pc_day:' + await ipHash(req, env, 'pc_day', 48), 300, 86400) && await rateOk(env.DB, 'pc_all', 4000, 86400);

async function cena(req, env, ctx, url) {
	const u = adres(String((await body(req)).url || '').slice(0, 1500), SKLEPY);
	if (!u) return json({ blad: 'sklep' });
	if (u.pathname === '/') return json({ blad: 'brak_ceny' }); // strona główna sklepu to nie produkt
	const klucz = new Request(url.origin + '/api/pc/_cache/' + await sha256(u.href)), pamiec = caches.default;
	const juz = await pamiec.match(klucz);
	if (juz) return json(await juz.json());
	if (!(await wolnoPobrac(req, env))) return json({ blad: 'limit' }, 429);

	let w;
	try {
		const r = await pobierz(u, SKLEPY, 'text/html,application/xhtml+xml');
		if (!r) return json({ blad: 'polaczenie' });
		if (r.status === 404 || r.status === 410) { await r.body?.cancel(); return json({ blad: 'nie_ma' }); }
		if (!r.ok) { await r.body?.cancel(); return json({ blad: r.status >= 500 && r.status !== 503 ? 'polaczenie' : 'blokada' }); }
		const b = await bajty(r, MAX_HTML);
		if (!b) return json({ blad: 'brak_ceny' });
		const zestaw = /charset=([\w-]+)/i.exec(r.headers.get('content-type') || '')?.[1] || 'utf-8';
		let html; try { html = new TextDecoder(zestaw).decode(b); } catch { html = new TextDecoder().decode(b); }
		w = wyciagnij(html, u.href);
		if (w.cena == null) return json({ blad: czyBlokada(html) ? 'blokada' : 'brak_ceny', ...(czyBlokada(html) ? {} : { nazwa: w.nazwa, obraz: w.obraz }) });
	} catch (e) { return json({ blad: 'polaczenie' }); }
	ctx.waitUntil(pamiec.put(klucz, new Response(JSON.stringify(w), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=1800' } })));
	return json(w);
}

async function arkusz(req, env) {
	const id = String((await body(req)).id || '');
	if (!/^[\w-]{20,120}$/.test(id)) return json({ blad: 'arkusz' });
	if (!(await wolnoPobrac(req, env))) return json({ blad: 'limit' }, 429);
	const G = ['docs.google.com', 'googleusercontent.com'];
	try {
		const r = await pobierz(new URL('https://docs.google.com/spreadsheets/d/' + id + '/export?format=xlsx'), G, '*/*');
		if (!r?.ok) return json({ blad: 'arkusz' }); // brak dostępu = przekierowanie do logowania (poza listą)
		const b = await bajty(r, MAX_XLSX);
		if (!b || b[0] !== 0x50 || b[1] !== 0x4b) return json({ blad: 'arkusz' });
		return new Response(b, { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
	} catch { return json({ blad: 'arkusz' }); }
}

export async function handlePc(req, env, ctx, url) {
	if (req.method !== 'POST') return err(405, 'metoda');
	if (!sameOrigin(req, url)) return err(403, 'obce_zrodlo');
	const akcja = { '/api/pc/cena': cena, '/api/pc/arkusz': arkusz }[url.pathname];
	if (!akcja) return err(404, 'nie_ma');
	if (!(await rateOk(env.DB, 'pc_ip:' + await ipHash(req, env, 'pc'), 60, 600))) return json({ blad: 'limit' }, 429);
	return akcja(req, env, ctx, url);
}
