// dodoscompany.com na Cloudflare Workers: pliki strony z repozytorium + API (czat, panel, Konfigurator PC, konta).
// ACCOUNTS (zmienna w wrangler.jsonc): off  — zwykła strona, nic się nie zmienia
//                                      admin — konta działają tylko dla adminów z listy ADMINS (testy)
//                                      on    — konta dla wszystkich (publikacja)
import { handleApi, scanForNotifications } from './api.js';
import { handleChat, chatCron, chatTick } from './chat.js';
import { handlePanel, statsAuth } from './panel.js';
import { handlePc } from './pc.js';
import { handleContact } from './contact.js';
import { countClick, clickCounts } from './clicks.js';
import { cookies } from './util.js';

const ACCOUNT_V = '20261229b';

// skrypt i styl kont dokleja dopiero ten serwer — w plikach na GitHub Pages ich nie ma
class Inject {
	constructor(mode) { this.mode = mode; }
	element(el) {
		if (el.tagName === 'head') el.append(`<link rel="stylesheet" href="/assets/account.css?v=${ACCOUNT_V}">`, { html: true });
		else el.append(`<script src="/assets/account.js?v=${ACCOUNT_V}" defer data-accounts="${this.mode}"></script>`, { html: true });
	}
}

// te same zasady co w <meta> stron (admin/engine/render.js → CSP) i panelu (admin/index.html); tu nieco szersze connect-src, bo adres licznika jest w ustawieniach strony
const CSP_SITE = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https:; connect-src 'self' https://*.workers.dev https://formspree.io; form-action https://formspree.io; base-uri 'self'; object-src 'none'; frame-src https://www.youtube-nocookie.com; upgrade-insecure-requests";
const CSP_ADMIN = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https:; connect-src 'self' https://api.github.com; frame-src 'self'; base-uri 'self'; form-action 'none'; object-src 'none'";

// potwierdzenie dla Androida, że aplikacja panelu (aplikacja-panel/) należy do tej strony: bez niego otwierałaby się z paskiem adresu.
// Odcisk certyfikatu jest jawny; klucz podpisu nie jest i nie może trafić do repozytorium
const ASSETLINKS = JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'com.dodoscompany.panel', sha256_cert_fingerprints: ['2E:7E:64:49:ED:BA:CE:40:D8:EA:52:6C:0D:0F:41:5D:96:A3:E8:95:69:07:28:08:02:67:AD:B9:0F:4E:C2:6C'] } }]);

export default {
	async fetch(req, env, ctx) {
		const url = new URL(req.url);

		// www → adres bez www (jeden adres strony, bez duplikatów w Google)
		if (url.hostname === 'www.dodoscompany.com') { url.hostname = 'dodoscompany.com'; return Response.redirect(url.toString(), 301); }

		if (url.pathname === '/.well-known/assetlinks.json') return new Response(ASSETLINKS, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' } });

		// licznik ruchu pod własnym adresem strony: przeglądarka nie musi łączyć się z *.workers.dev (u części osób ten adres się nie otwiera —
		// zawodny DNS albo bloker), a zapytanie jest „swoje”, więc nie potrzebuje CORS. Idzie wewnętrznym połączeniem do Workera dodos-stats.
		if (url.pathname === '/api/m/d' && req.method === 'GET') {
			try { return await clickCounts(env); }
			catch (e) { console.error(e); return new Response(JSON.stringify({ error: 'blad_serwera' }), { status: 500, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
		}
		if (url.pathname === '/api/m/v' || url.pathname === '/api/m/s') {
			// kliknięcie „Pobierz” przy modzie spoza KingMods liczymy też u siebie (w tle, nie opóźnia ani nie psuje licznika ruchu)
			if (url.pathname.endsWith('/v') && req.method === 'POST') {
				const text = await req.clone().text(); // kopia: oryginał (z krajem w req.cf) idzie dalej do licznika ruchu
				ctx.waitUntil(countClick(req, env, text).catch(e => console.error(e)));
			}
			if (!env.STATS) return new Response(JSON.stringify({ error: 'nie_ma' }), { status: 404, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
			const to = new URL(req.url); to.pathname = url.pathname.endsWith('/v') ? '/hit' : '/summary';
			try { return await env.STATS.fetch(new Request(to, url.pathname.endsWith('/s') ? await statsAuth(req, env) : req)); }
			catch (e) { console.error(e); return new Response(JSON.stringify({ error: 'licznik_niedostepny' }), { status: 502, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
		}

		// konta panelu administracyjnego (e‑mail + hasło od właściciela) i ich pośrednik do GitHuba
		if (url.pathname.startsWith('/api/panel/')) {
			try { return await handlePanel(req, env, ctx, url); }
			catch (e) { console.error(e); return new Response(JSON.stringify({ error: 'blad_serwera' }), { status: 500, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
		}

		// czat ze strony kontaktowej działa niezależnie od kont (ma własne tabele i własne zabezpieczenia)
		if (url.pathname.startsWith('/api/chat/')) {
			try { return await handleChat(req, env, ctx, url); }
			catch (e) { console.error(e); return new Response(JSON.stringify({ error: 'blad_serwera' }), { status: 500, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
		}

		// formularz kontaktowy z załącznikami (bez kont)
		if (url.pathname === '/api/kontakt') {
			try { return await handleContact(req, env, url); }
			catch (e) { console.error(e); return new Response(JSON.stringify({ error: 'blad_serwera' }), { status: 500, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
		}

		// Konfigurator PC: ceny ze sklepów i arkusz Google (bez kont)
		if (url.pathname.startsWith('/api/pc/')) {
			try { return await handlePc(req, env, ctx, url); }
			catch (e) { console.error(e); return new Response(JSON.stringify({ error: 'blad_serwera' }), { status: 500, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
		}

		// konta „w szafie”: API wyłączone, dopóki ACCOUNTS = off
		if ((env.ACCOUNTS || 'off') === 'off' && (url.pathname === '/api' || url.pathname.startsWith('/api/') || url.pathname === '/konto' || url.pathname === '/account')) { const nf = await env.ASSETS.fetch(new Request(new URL('/404.html', url.origin))); return new Response(nf.body, { status: 404, headers: nf.headers }); }

		if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
			try { return await handleApi(req, env, url); }
			catch (e) { console.error(e); return new Response(JSON.stringify({ error: 'blad_serwera' }), { status: 500, headers: { 'content-type': 'application/json' } }); }
		}

		// strona kont: /konto → strona główna modów z otwartym panelem konta
		if (url.pathname === '/konto' || url.pathname === '/account') {
			return Response.redirect(new URL((url.pathname === '/account' ? '/en/fs25-modding' : '/modding-fs25') + '?konto=1#konto', url.origin).toString(), 302);
		}

		// adresy bez „.html” (tak wyglądają adresy kanoniczne i mapa strony): /mod-85030 → plik mod-85030.html, jak na GitHub Pages.
		// Plik .html sprawdzamy PRZED samym adresem: przeglądarka, która ma stronę w pamięci, pyta z If-None-Match i dostaje 304 (nie „ok”).
		// Odwrotna kolejność myliła 304 z brakiem strony, a zapamiętaną stronę 404 potwierdzała jako aktualną.
		const get = req.method === 'GET' || req.method === 'HEAD', bare = !/\.[a-z0-9]+$/i.test(url.pathname) && !url.pathname.endsWith('/');
		if (get && bare) {
			const page = await env.ASSETS.fetch(new Request(new URL(url.pathname + '.html' + url.search, url.origin), req));
			if (page.ok || page.status === 304) return this.page(page, req, env, url);
		}
		// adresy folderów jak na GitHub Pages: / → /index.html, /en/ → /en/index.html
		const res = url.pathname.endsWith('/') ? await env.ASSETS.fetch(new Request(new URL(url.pathname + 'index.html' + url.search, url.origin), req)) : await env.ASSETS.fetch(req);
		// stary adres z „.html” → ten sam bez końcówki (301), index.html → folder; parametry zostają. Tylko istniejące strony (304 = przeglądarka ma ją
		// w pamięci); panel, 404.html i przekierowania z _redirects bez zmian
		if ((res.ok || res.status === 304) && get && url.pathname.endsWith('.html') && url.pathname !== '/404.html' && !url.pathname.startsWith('/admin/')) {
			return Response.redirect(new URL(url.pathname.replace(/(\/index)?\.html$/, (_, i) => i ? '/' : '') + url.search, url.origin).toString(), 301);
		}
		// /en (bez ukośnika) → /en/ — jak na GitHub Pages
		if (res.status === 404 && bare) {
			const idx = await env.ASSETS.fetch(new Request(new URL(url.pathname + '/index.html', url.origin)));
			if (idx.ok) { url.pathname += '/'; return Response.redirect(url.toString(), 301); }
		}
		return this.page(res, req, env, url);
	},

	// strona HTML: gdy konta są włączone, dokleja ich skrypt i styl
	page(res0, req, env, url) {
		const mode = env.ACCOUNTS || 'off';
		const type = res0.headers.get('content-type') || '';
		if (!type.includes('text/html')) return res0;
		// zasady bezpieczeństwa także w nagłówku (strony mają je w znaczniku <meta>, ale znacznik jest częścią pliku): nawet gdyby ktoś
		// z kontem panelu opublikował podmienioną stronę HTML, przeglądarka nie uruchomi na niej żadnego obcego ani wpisanego skryptu
		const res = new Response(res0.body, res0);
		res.headers.set('content-security-policy', url.pathname.startsWith('/admin/') || url.pathname === '/admin' ? CSP_ADMIN : CSP_SITE);
		if (mode === 'off') return res;
		// tryb „tylko admin”: skrypt kont dostaje tylko ktoś z ciasteczkiem sesji albo wchodzący przez /konto (#konto obsługuje skrypt)
		if (mode === 'admin' && !cookies(req).dodo_s && !url.searchParams.has('konto')) {
			const r = new Response(res.body, res); r.headers.append('vary', 'cookie'); return r;
		}
		const out = new HTMLRewriter().on('head', new Inject(mode)).on('body', new Inject(mode)).transform(res);
		const r = new Response(out.body, out);
		r.headers.set('cache-control', 'private, no-cache');
		return r;
	},

	// cron (wrangler.jsonc → triggers): powiadomienia o nowych modach i aktualizacjach
	async scheduled(event, env, ctx) {
		// co minutę: tylko most czatu (Fluxer ⇄ Discord ⇄ strona); reszta raz na godzinę
		if (event.cron === '* * * * *') { ctx.waitUntil(chatTick(env).catch(e => console.error(e))); return; }
		ctx.waitUntil(chatCron(env).catch(e => console.error(e))); // czat: odpowiedzi z Fluxera + sprzątanie starych rozmów
		if ((env.ACCOUNTS || 'off') === 'off') return; // konta wyłączone — nie ma kogo powiadamiać
		ctx.waitUntil(scanForNotifications(env, env.SITE_URL || 'https://dodoscompany.com'));
	}
};
