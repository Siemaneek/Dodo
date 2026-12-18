// Dodos Modding na Cloudflare Workers — serwuje te same pliki co GitHub Pages + API kont.
// ACCOUNTS (zmienna w wrangler.jsonc): off  — zwykła strona, nic się nie zmienia
//                                      admin — konta działają tylko dla adminów z listy ADMINS (testy)
//                                      on    — konta dla wszystkich (publikacja)
import { handleApi, scanForNotifications } from './api.js';
import { cookies } from './util.js';

const ACCOUNT_V = '20261218b';

// skrypt i styl kont dokleja dopiero ten serwer — w plikach na GitHub Pages ich nie ma
class Inject {
	constructor(mode) { this.mode = mode; }
	element(el) {
		if (el.tagName === 'head') el.append(`<link rel="stylesheet" href="/assets/account.css?v=${ACCOUNT_V}">`, { html: true });
		else el.append(`<script src="/assets/account.js?v=${ACCOUNT_V}" defer data-accounts="${this.mode}"></script>`, { html: true });
	}
}

export default {
	async fetch(req, env, ctx) {
		const url = new URL(req.url);

		if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
			try { return await handleApi(req, env, url); }
			catch (e) { console.error(e); return new Response(JSON.stringify({ error: 'blad_serwera' }), { status: 500, headers: { 'content-type': 'application/json' } }); }
		}

		// strona kont: /konto → strona główna modów z otwartym panelem konta
		if (url.pathname === '/konto' || url.pathname === '/account') {
			return Response.redirect(new URL((url.pathname === '/account' ? '/en/fs25-modding.html' : '/modding-fs25.html') + '?konto=1#konto', url.origin).toString(), 302);
		}

		const res = await env.ASSETS.fetch(req);
		const mode = env.ACCOUNTS || 'off';
		const type = res.headers.get('content-type') || '';
		if (mode === 'off' || !type.includes('text/html')) return res;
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
		ctx.waitUntil(scanForNotifications(env, env.SITE_URL || 'https://mods.dodoscompany.com'));
	}
};
