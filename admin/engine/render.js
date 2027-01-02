/* Dodos Company — generator stron.
   Z danych (content/site.json + content/images.json) tworzy gotowe pliki HTML strony.
   Działa w przeglądarce (panel /admin) i w Node (testy). Nie wymaga żadnych bibliotek. */
import { ICONS as I } from './icons.js';

const SITE = 'https://dodoscompany.com/';
const K = 'https://www.kingmods.net';

/* ------------------------------------------------------------------ pomocnicze */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// tekst: **pogrubienie**, nowa linia -> <br>
export const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
// tytuł: dodatkowo *tekst* -> gradient
export const title = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<span class="grad">$1</span>').replace(/[ \t]*\n[ \t]*/g, ' <br>'); // spacja przed <br>: na telefonie złamanie linii jest ukryte (h2 br { display: none }), a słowa nie mogą się skleić
const plain = s => String(s ?? '').replace(/\*\*?/g, '').replace(/\n/g, ' ');
const num = (n, lang) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'pl' ? ' ' : ',');
export const dateFmt = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : esc(iso || ''); };
const tr = (v, lang) => (v && typeof v === 'object') ? (v[lang] || v.pl || v.en || '') : (v ?? '');
const ic = (name, color = '') => `<div class="icon ${esc(color)}">${I[name] || I.spark}</div>`;
const ext = (url, inner, cls = '') => `<a href="${esc(url)}"${cls ? ` class="${cls}"` : ''} target="_blank" rel="noopener noreferrer">${inner}</a>`;
const safeUrl = u => /^(https?:\/\/|mailto:|tel:|#|\/|[a-z0-9._-]+(\.html|\/)?)/i.test(u || '') && !/^\s*javascript:/i.test(u || '') ? u : '#';

/* ------------------------------------------------------------------ adresy */
const PAIR = { 'index.html': 'en/index.html', 'oferta.html': 'en/services.html', 'modding-fs25.html': 'en/fs25-modding.html', 'detailing.html': 'en/detailing.html', 'galeria-fs25.html': 'en/fs25-gallery.html', 'prawa-autorskie.html': 'en/copyright.html', 'polityka-prywatnosci.html': 'en/privacy-policy.html', 'wspolpraca-fs25.html': 'en/fs25-collabs.html', 'mody-fs25.html': 'en/fs25-mods.html', 'kontakt-modding.html': 'en/modding-contact.html', 'kontakt.html': 'en/contact.html', 'narzedzia-fs25.html': 'en/fs25-tools.html', 'w-budowie.html': 'en/work-in-progress.html', 'konfigurator-pc.html': 'en/pc-configurator.html' };
for (const [a, b] of Object.entries({ ...PAIR })) PAIR[b] = a;
const urlOf = f => SITE + (f.endsWith('index.html') ? f.slice(0, -10) : f.replace(/\.html$/, '')); // adresy bez .html: dodoscompany.com/modding-fs25
// Pliki dalej nazywają się *.html, ale odnośniki na stronie są bez końcówki (serwer: cloudflare/src/index.js). Zmienia tylko adresy u nas:
// względne, od „/” i pełne z naszą domeną; index.html → sam folder.
const cleanLinks = html => html.replace(/((?:\shref|\saction|\scontent)="(?:0; url=)?)(https:\/\/dodoscompany\.com\/|\/)?((?:\.{1,2}\/|[\w-]+\/)*)([\w-]+)\.html(?=["?#])/g,
	(_, attr, root = '', dir, name) => attr + (name === 'index' ? root + dir || './' : root + dir + name));
function rel(from, to) {
	const up = from.includes('/') ? '../' : '';
	const to2 = to.endsWith('index.html') ? to.slice(0, -10) : to;
	if (from.includes('/') && to.startsWith('en/')) return to2.slice(3) || './';
	return (up + to2) || './';
}
const PAGES = {
	pl: { home: 'index.html', plan: 'oferta.html', mod: 'modding-fs25.html', det: 'detailing.html', gal: 'galeria-fs25.html', law: 'prawa-autorskie.html', priv: 'polityka-prywatnosci.html', collab: 'wspolpraca-fs25.html', mods: 'mody-fs25.html', mcontact: 'kontakt-modding.html', contact: 'kontakt.html', tools: 'narzedzia-fs25.html', wip: 'w-budowie.html', pc: 'konfigurator-pc.html', nav: ['Start', 'Oferta', 'Modding FS25', 'Kontakt', 'Konfigurator PC'] },
	en: { home: 'index.html', plan: 'services.html', mod: 'fs25-modding.html', det: 'detailing.html', gal: 'fs25-gallery.html', law: 'copyright.html', priv: 'privacy-policy.html', collab: 'fs25-collabs.html', mods: 'fs25-mods.html', mcontact: 'modding-contact.html', contact: 'contact.html', tools: 'fs25-tools.html', wip: 'work-in-progress.html', pc: 'pc-configurator.html', nav: ['Home', 'Services', 'FS25 Modding', 'Contact', 'PC Configurator'] },
};
const UI = {
	pl: { menu: 'Menu', contactH: 'Zacznijmy od jednej rzeczy.', contactP: 'Nie musisz od razu podpisywać dużego kontraktu. Opowiedz nam, co chcesz osiągnąć — odpiszemy najszybciej, jak się da.', addr: 'Adres', phone: 'Telefon', email: 'E-mail', fName: 'Imię lub nazwa firmy', fMail: 'Adres e-mail', fMsg: 'Opisz, czego potrzebujesz', fSubj: 'Temat (opcjonalnie)', fSend: 'Wyślij wiadomość', fNote: 'Wiadomość trafia bezpiecznie przez szyfrowane połączenie HTTPS.', fSending: 'Wysyłanie…', fOk: 'Dzięki! Wiadomość dotarła — odezwiemy się wkrótce.', fErr: 'Nie udało się wysłać. Spróbuj ponownie albo napisz na ', rights: 'Wszelkie prawa zastrzeżone.', close: 'Zamknij' },
	en: { menu: 'Menu', contactH: "Let's start with just one thing.", contactP: "No need to sign a massive contract right away. Tell us what you want to achieve — we'll get back to you as soon as we can.", addr: 'Address', phone: 'Phone', email: 'Email', fName: 'Name or company', fMail: 'Email address', fMsg: 'Tell us what you need', fSubj: 'Subject (optional)', fSend: 'Send message', fNote: 'Your message is sent securely over an encrypted HTTPS connection.', fSending: 'Sending…', fOk: "Thanks! Your message arrived — we'll be in touch soon.", fErr: 'Could not send. Please try again or email ', rights: 'All rights reserved.', close: 'Close' },
};
// wersja plików CSS/JS w adresach (…/site.css?v=…): podbij po każdej zmianie w assets/, żeby przeglądarki nie trzymały starych plików
export const ASSET_V = '20270102-wip';
// licznik ruchu (Cloudflare Worker na workers.dev) — pusty adres = strona nic nie wysyła
let STATS_URL = '';
let MODS_THEME = ''; // motyw startowy części modderskiej (Ustawienia w panelu); gość może wybrać własny
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https:; connect-src 'self' https://formspree.io; form-action https://formspree.io; base-uri 'self'; object-src 'none'; frame-src https://www.youtube-nocookie.com; upgrade-insecure-requests";

// podstrona „Aplikacje na zamówienie” (dopisana osobno, żeby nie zmieniać długich list wyżej)
PAGES.pl.apps = 'aplikacje.html'; PAGES.en.apps = 'apps.html';
PAGES.pl.photo = 'fotografia.html'; PAGES.en.photo = 'photography.html';
PAIR['fotografia.html'] = 'en/photography.html'; PAIR['en/photography.html'] = 'fotografia.html';
PAIR['aplikacje.html'] = 'en/apps.html'; PAIR['en/apps.html'] = 'aplikacje.html';

/* ------------------------------------------------------------------ obrazy (srcset z rejestru) */
function imgTag(src, alt, { cls = '', sizes = '(max-width: 760px) 92vw, (max-width: 1180px) 50vw, 640px', lazy = false, extra = '', high = false, IMG = {} } = {}) {
	const a = [`src="${esc(src)}"`];
	const d = IMG[src];
	if (d && d.variants && d.variants.length) {
		const v = d.variants;
		const best = (v.find(x => x[0] >= 960) || v[v.length - 1])[1];
		a[0] = `src="${esc(best)}"`;
		a.push(`srcset="${v.map(([w, p]) => `${esc(p)} ${w}w`).join(', ')}"`, `sizes="${sizes}"`, `width="${d.w}"`, `height="${d.h}"`);
		if (!high) a.push('decoding="async"');
	} else if (/^https?:/i.test(src)) { a.push('referrerpolicy="no-referrer"'); if (!high) a.push('decoding="async"'); }
	if (cls) a.unshift(`class="${cls}"`);
	if (extra) a.unshift(extra);
	a.push(`alt="${esc(alt)}"`);
	if (lazy) a.push('loading="lazy"');
	if (high) a.push('fetchpriority="high"');
	return `<img ${a.join(' ')}>`;
}

/* ------------------------------------------------------------------ szkielet strony */
function shell(C, lang, fname, active, pageTitle, desc, body, ogImg = 'images/og/dodos-company.jpg', extraHead = '') {
	const p = PAGES[lang], u = UI[lang], S = C.settings;
	const pre = fname.includes('/') ? 'en/' : '';
	const hrefs = [p.home, p.plan, p.mod, p.contact, p.pc]; // „Kontakt” otwiera osobną stronę: formularz + czat z zespołem
	// serwis modderski (katalog, strony modów, współprace): jak osobna strona w stylu KingMods — w nagłówku tylko
	// „Dodos Company” (powrót na stronę firmy), bez menu reszty strony; stroną główną części modderskiej jest „Dodos Modding”
	const modsSite = active === 'mods';
	const links = modsSite ? '' : [0, 1, 2, 4, 3].map(i => `<a href="${hrefs[i]}"${i === active ? ' class="active" aria-current="page"' : ''}>${p.nav[i]}</a>`).join('');
	const other = rel(fname, PAIR[fname]);
	const plF = lang === 'pl' ? fname : PAIR[fname], enF = lang === 'en' ? fname : PAIR[fname];
	// serwis modderski: bez telefonu, adresu i e-maila właściciela (także w danych dla wyszukiwarek)
	const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: active === 'mods' ? 'Dodos Modding' : 'Dodos Company', url: SITE, logo: SITE + 'images/brand/icon-512.png', ...(active === 'mods' ? {} : { email: S.email, telephone: S.phone.replace(/\s/g, ''), address: { '@type': 'PostalAddress', streetAddress: S.address.split(',')[0], addressCountry: 'PL' } }), sameAs: [S.instagram, S.kingmodsProfile, S.modsfireProfile, S.github].filter(Boolean) }).replace(/</g, '\\u003c');
	// strona główna: nazwa serwisu dla Google (pokazywana nad wynikiem obok ikony)
	const ldSite = fname === 'index.html' ? `\n\t<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Dodos Company', alternateName: ['Dodos', 'dodoscompany.com'], url: SITE })}</script>` : '';
	return `<!DOCTYPE html>
<html lang="${lang}" class="no-js"${modsSite ? ` data-site="mods"${MODS_THEME ? ` data-look="${MODS_THEME}" data-theme="${MODS_THEME}"` : ''}` : ''}>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
	<meta http-equiv="Content-Security-Policy" content="${STATS_URL ? CSP.replace("connect-src 'self'", `connect-src 'self' ${new URL(STATS_URL).origin}`) : CSP}">${STATS_URL ? `
	<meta name="dodo-stats" content="${esc(STATS_URL)}">` : ''}
	<meta name="referrer" content="strict-origin-when-cross-origin">
	<meta name="color-scheme" content="dark light">
	<meta name="theme-color" content="#05060a">
	<title>${esc(pageTitle)}</title>
	<meta name="description" content="${esc(desc)}">
	<link rel="canonical" href="${urlOf(fname)}">
	<link rel="alternate" hreflang="pl" href="${urlOf(plF)}">
	<link rel="alternate" hreflang="en" href="${urlOf(enF)}">
	<link rel="alternate" hreflang="x-default" href="${urlOf(plF)}">${active === 'mods' ? `
	<link rel="alternate" type="application/atom+xml" title="${lang === 'pl' ? 'Nowe mody — Dodos Modding' : 'New mods — Dodos Modding'}" href="${SITE}${lang === 'pl' ? '' : 'en/'}feed.xml">` : ''}
	<meta property="og:type" content="website">
	<meta property="og:title" content="${esc(pageTitle)}">
	<meta property="og:description" content="${esc(desc)}">
	<meta property="og:image" content="${/^https?:/.test(ogImg) ? esc(ogImg) : SITE + esc(ogImg)}">
	<meta property="og:url" content="${urlOf(fname)}">
	<link rel="icon" href="favicon.ico" sizes="48x48">
	<link rel="icon" type="image/png" sizes="32x32" href="images/brand/icon-32.png">
	<link rel="icon" type="image/png" sizes="192x192" href="images/brand/icon-192.png">
	<link rel="apple-touch-icon" href="images/brand/apple-touch-icon.png">
	<link rel="manifest" href="site.webmanifest">
	<meta property="og:site_name" content="Dodos Company">
	<meta property="og:locale" content="${lang === 'pl' ? 'pl_PL' : 'en_US'}">
	<meta name="twitter:card" content="summary_large_image">
	<meta name="twitter:image" content="${/^https?:/.test(ogImg) ? esc(ogImg) : SITE + esc(ogImg)}">${extraHead}${modsSite && !extraHead.includes('rel="preconnect"') ? `\n\t<link rel="preconnect" href="${K}">` : ''}
	<script type="application/ld+json">${ld}</script>${ldSite}
	<script src="assets/boot.js?v=${ASSET_V}"></script>
	<link rel="stylesheet" href="assets/site.css?v=${ASSET_V}">
	<script src="assets/site.js?v=${ASSET_V}" defer></script>
	<script src="assets/glass.js?v=${ASSET_V}" defer></script>
	<script src="assets/mods-look.js?v=${ASSET_V}" defer></script>
</head>
<body>
	<a class="skip-link" href="#tresc">${lang === 'pl' ? 'Przejdź do treści' : 'Skip to content'}</a>
	<div class="aurora" aria-hidden="true"><span></span><span></span><span></span></div>
	<div class="grain" aria-hidden="true"></div>

	<header class="nav glass">
		${modsSite
			// część modderska: w górnym pasku od razu „Dodos Modding” (jeden nagłówek zamiast dwóch); Dodos Company jest w stopce
			? `<a class="brand" href="${p.mod}"><img src="images/brand/dodo-logo.png" alt="" width="30" height="30">Dodos Modding<img class="km-fs" src="${FS25_LOGO}" alt="FS25" width="20" height="20"></a>`
			: `<a class="brand" href="${p.home}"><img src="images/brand/dodo-logo.png" alt="" width="30" height="30">Dodos Company</a>`}
		${modsSite ? '' : `<nav class="nav-links" aria-label="Menu"><span class="nav-pill" aria-hidden="true"></span>${links}</nav>`}
		<div class="nav-actions">
			${modsSite ? `<a class="nav-contact nav-home" href="${p.home}" aria-label="${lang === 'pl' ? 'Strona główna Dodos Company' : 'Dodos Company home page'}" title="dodoscompany.com"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 11 8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6"/></svg><span>Dodos Company</span></a><a class="nav-contact" href="${p.mcontact}"${fname.endsWith(p.mcontact) ? ' aria-current="page"' : ''} aria-label="${lang === 'pl' ? 'Kontakt i czat z zespołem' : 'Contact and chat with the team'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>${lang === 'pl' ? 'Kontakt' : 'Contact'}</span></a>` : ''}
			<button class="look-btn" type="button" aria-label="${lang === 'pl' ? 'Wygląd strony' : 'Appearance'}" title="${lang === 'pl' ? 'Motyw i tryb jasny / ciemny' : 'Theme and light / dark mode'}" aria-haspopup="dialog" aria-expanded="false" aria-controls="look-panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A3.6 3.6 0 0 0 21 10.8C21 6.5 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15.5" cy="7.5" r="1"/></svg></button>
			<a class="lang" href="${other}" title="${lang === 'pl' ? 'English version' : 'Wersja polska'}" hreflang="${lang === 'pl' ? 'en' : 'pl'}">${lang === 'pl' ? 'EN' : 'PL'}</a>
			${modsSite ? '' : `<button class="menu-btn" aria-label="${u.menu}" aria-expanded="false"><span></span><span></span><span></span></button>`}
		</div>
	</header>

	<main id="tresc"${modsSite ? ' class="mods-site"' : ''}>
${body}
${modsSite || active === 3 ? '' : contact(C, lang, fname.endsWith(p.det) ? DET_FORM[lang] : {})}
	</main>

	<footer class="site">
		<div class="wrap">
			<span>&copy; <span data-year>${new Date().getFullYear()}</span> Dodos Company. ${u.rights}<br>${lang === 'pl' ? 'Strona zbudowana z pomocą AI.' : 'Website built with the help of AI.'}</span>
			<nav>${modsSite
				? `<a href="${p.mod}">Dodos Modding</a><a href="${p.mods}">${lang === 'pl' ? 'Wszystkie mody' : 'All mods'}</a><a href="${p.collab}">${lang === 'pl' ? 'Współprace' : 'Collabs'}</a><a href="${p.wip}">${lang === 'pl' ? 'W budowie' : 'In progress'}</a><a href="${p.tools}">${lang === 'pl' ? 'Narzędzia' : 'Tools'}</a><a href="${p.mcontact}">${lang === 'pl' ? 'Kontakt' : 'Contact'}</a><a href="feed.xml" type="application/atom+xml">RSS</a><a href="${p.home}">Dodos Company</a>`
				: [0, 1, 2, 4].map(i => `<a href="${hrefs[i]}">${p.nav[i]}</a>`).join('')}<a href="${p.law}">${lang === 'pl' ? 'Prawa autorskie' : 'Copyright'}</a><a href="${p.priv}">${lang === 'pl' ? 'Prywatność' : 'Privacy'}</a></nav>
			<div class="social">
				${S.instagram ? `<a href="${esc(S.instagram)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram">${I.insta}</a>` : ''}
				${S.github ? `<a href="${esc(S.github)}" target="_blank" rel="noopener noreferrer" aria-label="GitHub">${I.github}</a>` : ''}
				${modsSite && /^https:\/\//.test(S.youtube || '') ? `<a href="${esc(S.youtube)}" target="_blank" rel="noopener noreferrer" aria-label="YouTube">${I.play}</a>` : ''}
			</div>
		</div>
	</footer>

	<div class="lightbox" inert role="dialog" aria-modal="true" aria-label="${lang === 'pl' ? 'Podgląd zdjęcia' : 'Photo viewer'}">
		<button class="lb-close" aria-label="${u.close}">&times;</button>
		<button class="lb-nav prev" aria-label="${lang === 'pl' ? 'Poprzednie zdjęcie' : 'Previous photo'}">${I.chevL}</button>
		<figure><div class="lb-frame"><img alt="" draggable="false"><span class="lb-shield" aria-hidden="true"></span><span class="lb-wm" aria-hidden="true"></span></div><figcaption><b></b><span></span></figcaption></figure>
		<button class="lb-nav next" aria-label="${lang === 'pl' ? 'Następne zdjęcie' : 'Next photo'}">${I.chevR}</button>
	</div>
</body>
</html>
`;
}

// załączniki w formularzu: obsługa w assets/site.js, wysyłka przez cloudflare/src/contact.js. Bez JavaScriptu pole jest ukryte, a sam formularz działa jak dotąd.
// Pole pliku celowo nie ma „name”: Formspree nie przyjmuje plików w darmowym planie.
const CLIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 11.5-8.8 8.8a5.5 5.5 0 0 1-7.8-7.8l9-9a3.7 3.7 0 0 1 5.2 5.2l-9 9a1.8 1.8 0 0 1-2.6-2.6l8.3-8.3"/></svg>';
const attachField = lang => `<div class="attach" data-attach hidden>
						<button class="btn small" type="button">${CLIP}${lang === 'pl' ? 'Dodaj załącznik' : 'Attach a file'}</button>
						<small>${lang === 'pl' ? 'Zdjęcia, PDF, dokumenty lub logi. Do 5 plików, razem maks. 5 MB.' : 'Photos, PDFs, documents or logs. Up to 5 files, 5 MB in total.'}</small>
						<input type="file" multiple hidden>
						<ul class="attach-list"></ul>
					</div>`;

// formularz mailowy strony firmowej (na dole każdej podstrony i na stronie „Kontakt”)
function contactForm(C, lang, over = {}) {
	const u = { ...UI[lang], ...over }, S = C.settings;
	return `				<form class="glass reveal" action="${esc(S.formspree)}" method="POST" data-ajax data-sending="${u.fSending}" data-ok="${esc(u.fOk)}" data-err="${esc(u.fErr + S.email + '.')}">
					<div class="field"><input id="f-name" name="name" type="text" placeholder=" " required maxlength="120" autocomplete="name"><label for="f-name">${u.fName}</label></div>
					<div class="field"><input id="f-mail" name="email" type="email" placeholder=" " required maxlength="200" autocomplete="email"><label for="f-mail">${u.fMail}</label></div>
					<div class="field"><input id="f-subj" name="subject" type="text" placeholder=" " maxlength="160"${u.subject ? ` value="${esc(u.subject)}"` : ''}><label for="f-subj">${u.fSubj}</label></div>
					<input type="hidden" name="_subject" value="">
					<div class="field"><textarea id="f-msg" name="message" placeholder=" " required maxlength="5000"></textarea><label for="f-msg">${u.fMsg}</label></div>
					${attachField(lang)}
					<div class="hp" aria-hidden="true"><input type="text" name="_gotcha" tabindex="-1" autocomplete="off"></div>
					<button class="btn primary" type="submit">${u.fSend} ${I.arrow}</button>
					<p class="form-status" role="status" aria-live="polite"></p>
					<p class="form-note">🔒 ${u.fNote} ${privNote(lang, 'form')}</p>
				</form>`;
}

/* okienko czatu z zespołem (strona „Kontakt” firmy i kontakt Dodos Modding — ta sama skrzynka).
   Działa w assets/chat.js; zaplecze: cloudflare/src/chat.js. Gość pisze bez konta: podaje nazwę albo zostaje anonimowy. */
// zdanie z odnośnikiem do polityki prywatności (pod formularzami i czatem)
const privNote = (lang, kind) => `${kind === 'form' ? (lang === 'pl' ? 'Wysyłkę obsługuje Formspree, a wiadomości z załącznikami Cloudflare.' : 'Delivery is handled by Formspree, or by Cloudflare for messages with attachments.') + ' ' : ''}<a class="law-mail" href="${PAGES[lang].priv}">${lang === 'pl' ? 'Jak dbamy o Twoje dane' : 'How we handle your data'}</a>`;
function chatCard(lang, origin) {
	const pl = lang === 'pl';
	return `<div class="glass chat reveal" id="czat" data-chat data-origin="${origin}" data-lang="${lang}">
					<div class="chat-head">
						<span class="chat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg></span>
						<div><b>${pl ? 'Czat z zespołem' : 'Chat with the team'}</b><small>${pl ? 'Support · moderacja · administracja' : 'Support · moderation · administration'}</small></div>
						<button type="button" class="link-btn chat-new" hidden>${pl ? 'Nowa rozmowa' : 'New conversation'}</button>
					</div>
					<div class="chat-log" role="log" aria-live="polite" aria-label="${pl ? 'Rozmowa' : 'Conversation'}" tabindex="0"></div>
					<form class="chat-form" novalidate>
						<div class="chat-who">
							<button type="button" class="chat-anon" role="switch" aria-checked="true"><span class="sw" aria-hidden="true"></span>${pl ? 'Piszę anonimowo' : 'Stay anonymous'}</button>
							<input class="chat-name" name="name" type="text" maxlength="40" placeholder="${pl ? 'Twoja nazwa lub nick' : 'Your name or nickname'}" aria-label="${pl ? 'Twoja nazwa lub nick' : 'Your name or nickname'}" autocomplete="nickname" hidden>
						</div>
						<div class="chat-row">
							<button class="chat-clip" type="button" hidden aria-label="${pl ? 'Dodaj załącznik (do 5 plików, razem maks. 5 MB)' : 'Attach a file (up to 5 files, 5 MB in total)'}" title="${pl ? 'Dodaj załącznik (razem maks. 5 MB)' : 'Attach a file (5 MB in total)'}">${CLIP}</button>
							<input class="chat-file" type="file" multiple hidden>
							<textarea name="text" rows="1" maxlength="1500" placeholder="${pl ? 'Napisz wiadomość…' : 'Write a message…'}" aria-label="${pl ? 'Wiadomość' : 'Message'}" required></textarea>
							<button class="btn primary chat-go" type="submit" aria-label="${pl ? 'Wyślij' : 'Send'}">${I.arrow}</button>
						</div>
						<ul class="attach-list"></ul>
						<div class="hp" aria-hidden="true"><input type="text" name="hp" tabindex="-1" autocomplete="off"></div>
						<p class="chat-status" role="status" aria-live="polite"></p>
						<p class="form-note">${pl ? 'Wiadomość trafia do naszego zespołu: do panelu strony i na nasze prywatne kanały na Discordzie i Fluxerze. Rozmowę zobaczysz w tej przeglądarce także po powrocie na stronę. Załączniki (razem do 5 MB) kasujemy po 30 dniach. Nie podawaj haseł ani danych kart.' : 'Your message goes to our team: to the site panel and to our private channels on Discord and Fluxer. You can close the page and come back to this conversation in the same browser. Attachments (up to 5 MB in total) are deleted after 30 days. Never share passwords or card details.'} ${privNote(lang)}</p>
					</form>
					<noscript><p class="form-note">${pl ? 'Czat wymaga włączonego JavaScript — skorzystaj z formularza.' : 'The chat needs JavaScript — please use the form.'}</p></noscript>
				</div>`;
}
const CHAT_JS = () => `
	<script src="assets/chat.js?v=${ASSET_V}" defer></script>`;

/* ------------------------------------------------------------------ strona „Kontakt” (firma): czat + formularz + dane kontaktowe */
function contactPage(C, lang) {
	const u = UI[lang], S = C.settings, p = PAGES[lang], pl = lang === 'pl';
	const fname = (pl ? '' : 'en/') + p.contact;
	const body = `		<section class="page-hero contact-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>${p.nav[3]}</span>
				<h1 data-split>${pl ? 'Napisz do nas — <span class="grad">na czacie albo mailem</span>' : 'Talk to us — <span class="grad">by chat or by email</span>'}</h1>
				<p class="lead reveal">${pl ? 'Na czacie odpisuje bezpośrednio nasz zespół. Jeśli wolisz dłuższą wiadomość albo odpowiedź na skrzynkę, użyj formularza.' : 'On the chat you talk directly to our team. If you prefer a longer message or a reply to your inbox, use the form.'}</p>
			</div>
		</section>
		<section id="kontakt" class="contact-page">
			<div class="wrap">
				<div class="contact-grid">
				${chatCard(lang, 'firma')}
${contactForm(C, lang)}
				</div>
				<div class="glass contact-strip reveal">
					${C.home.team && tr(C.home.team.name, lang) ? `<div class="info-row">${ic('person', 'orange')}<div><small>${pl ? 'Prowadzi' : 'Run by'}</small>${esc(tr(C.home.team.name, lang))}</div></div>` : ''}
					<div class="info-row">${ic('pin', 'blue')}<div><small>${u.addr}</small>${esc(S.address)}</div></div>
					<div class="info-row">${ic('phone', 'green')}<div><small>${u.phone}</small><a href="tel:${esc(S.phone.replace(/[^+\d]/g, ''))}">${esc(S.phone)}</a></div></div>
					<div class="info-row">${ic('mail', 'violet')}<div><small>${u.email}</small><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></div></div>
				</div>
			</div>
		</section>`;
	return [fname, shell(C, lang, fname, 3, pl ? 'Kontakt — Dodos Company' : 'Contact — Dodos Company', pl ? 'Napisz do Dodos Company: czat z zespołem albo formularz mailowy. Adres, telefon i e-mail.' : 'Contact Dodos Company: chat with the team or send an email form. Address, phone and email.', body, undefined, CHAT_JS())];
}

// Detailing jeszcze nie ruszył: własny tekst przy formularzu i gotowy temat zamiast ogólnego tekstu dla firm
const DET_FORM = {
	pl: { contactH: 'Damy znać, gdy ruszymy.', contactP: 'Detailing dopiero przygotowujemy, więc nie umawiamy jeszcze terminów. Zostaw kontakt i napisz, jakie masz auto i co chcesz przy nim zrobić. Odezwiemy się, gdy zaczniemy przyjmować zlecenia.', fName: 'Imię', fMsg: 'Jakie auto i co trzeba zrobić?', subject: 'Detailing: daj znać, gdy ruszycie' },
	en: { contactH: "We'll let you know when we start.", contactP: "We're still preparing our detailing service, so we can't book appointments yet. Leave your contact details and tell us about your car and what it needs. We'll get back to you once we start taking jobs.", fName: 'Name', fMsg: 'Which car, and what needs doing?', subject: 'Detailing: let me know when you start' },
};
function contact(C, lang, over = {}) {
	const u = { ...UI[lang], ...over }, S = C.settings, p = PAGES[lang];
	return `		<section id="kontakt">
			<div class="wrap contact">
				<div class="glass contact-info reveal">
					<span class="eyebrow glass"><i></i>${p.nav[3]}</span>
					<h2>${u.contactH}</h2>
					<p class="muted">${u.contactP}</p>
					<div class="info-row">${ic('pin', 'blue')}<div><small>${u.addr}</small>${esc(S.address)}</div></div>
					<div class="info-row">${ic('phone', 'green')}<div><small>${u.phone}</small><a href="tel:${esc(S.phone.replace(/[^+\d]/g, ''))}">${esc(S.phone)}</a></div></div>
					<div class="info-row">${ic('mail', 'violet')}<div><small>${u.email}</small><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></div></div>
				</div>
${contactForm(C, lang, over)}
			</div>
		</section>`;
}

const card = (cls, icon, color, t, text, { href, more, tag, extra = '' } = {}) => {
	const tg = tag ? `<span class="tag ${tag[0]}">${tag[1]}</span>` : '';
	const m = more ? `<span class="more">${more} ${I.arrow}</span>` : '';
	const inner = `${ic(icon, color)}${tg}<h3>${fmt(t)}</h3><p>${fmt(text)}</p>${extra}${m}`;
	return href ? `\t\t\t\t<a class="glass card reveal ${cls}" href="${href}">${inner}</a>\n` : `\t\t\t\t<div class="glass card reveal ${cls}">${inner}</div>\n`;
};
const TAGS = { new: ['new', { pl: 'Nowość', en: 'New' }], upd: ['upd', { pl: 'Aktualizacja', en: 'Updated' }], soon: ['soon', { pl: 'Wkrótce', en: 'Coming soon' }] };

/* ------------------------------------------------------------------ dane na żywo z KingMods (content/kingmods.json) */
const CAT_EN = {
	'small tractors': ['Małe ciągniki', 'tractor'], 'medium tractors': ['Średnie ciągniki', 'tractor'], 'large tractors': ['Duże ciągniki', 'tractor'],
	'tractors': ['Ciągniki', 'tractor'], 'weights': ['Obciążniki', 'tractor'], 'trailers': ['Przyczepy', 'tractor'], 'harvesters': ['Kombajny', 'tractor'], 'combines': ['Kombajny', 'tractor'],
	'scripts': ['Skrypty', 'script'], 'i3d': ['Narzędzia i3D', 'script'], 'maps': ['Mapy', 'map'], 'other buildings': ['Budynki', 'map'], 'buildings': ['Budynki', 'map'],
	'plows': ['Pługi', 'tractor'], 'cultivators': ['Kultywatory', 'tractor'], 'seeders': ['Siewniki', 'tractor'], 'planters': ['Sadzarki', 'tractor'], 'fertilizer spreaders': ['Rozsiewacze nawozu', 'tractor'],
	'sprayers': ['Opryskiwacze', 'tractor'], 'forage harvesters': ['Sieczkarnie', 'tractor'], 'mowers': ['Kosiarki', 'tractor'], 'balers': ['Prasy', 'tractor'], 'tedders': ['Przetrząsacze', 'tractor'],
	'windrowers': ['Zgrabiarki', 'tractor'], 'disc harrows': ['Brony talerzowe', 'tractor'], 'harrows': ['Brony', 'tractor'], 'power harrows': ['Brony aktywne', 'tractor'], 'rollers': ['Wały', 'tractor'],
	'front loaders': ['Ładowacze czołowe', 'tractor'], 'loaders': ['Ładowarki', 'tractor'], 'trucks': ['Ciężarówki', 'tractor'], 'cars': ['Samochody', 'tractor'], 'forestry': ['Leśnictwo', 'tractor'],
	'animal pens': ['Budynki dla zwierząt', 'map'], 'sheds': ['Wiaty', 'map'], 'silos': ['Silosy', 'map'], 'farmhouses': ['Domy', 'map'], 'fences': ['Ogrodzenia', 'map'], 'objects': ['Obiekty', 'map'],
	'other decorations': ['Dekoracje', 'map'], 'decorations': ['Dekoracje', 'map'], 'productions': ['Produkcje', 'map'], 'placeables': ['Obiekty', 'map'],
	'european maps': ['Mapy europejskie', 'map'], 'north american maps': ['Mapy północnoamerykańskie', 'map'], 'south american maps': ['Mapy południowoamerykańskie', 'map'], 'asian maps': ['Mapy azjatyckie', 'map'], 'other maps': ['Inne mapy', 'map'],
	'houses': ['Domy', 'map'], 'combine harvesters': ['Kombajny zbożowe', 'tractor'], 'cutter headers': ['Hedery', 'tractor'], 'corn headers': ['Hedery do kukurydzy', 'tractor'], 'headers': ['Hedery', 'tractor'],
	'feed mixers': ['Paszowozy', 'tractor'], 'other mods': ['Inne mody', 'tractor'], 'other': ['Inne', 'tractor'], 'bale flatbed trailers': ['Przyczepy do bel', 'tractor'], 'bale loaders': ['Ładowacze bel', 'tractor'],
	'other animals': ['Inne zwierzęta', 'map'], 'pigs': ['Świnie', 'map'], 'cows': ['Krowy', 'map'], 'sheep': ['Owce', 'map'], 'chickens': ['Kury', 'map'], 'horses': ['Konie', 'map'], 'goats': ['Kozy', 'map'], 'animals': ['Zwierzęta', 'map'],
	'wardrobe': ['Garderoba', 'map'], 'slurry tanks': ['Beczki na gnojowicę', 'tractor'], 'manure spreaders': ['Rozrzutniki obornika', 'tractor'], 'silos & extensions': ['Silosy i rozbudowy', 'map'],
	'beet harvesters': ['Kombajny do buraków', 'tractor'], 'potato harvesters': ['Kombajny do ziemniaków', 'tractor'], 'round balers': ['Prasy zwijające', 'tractor'], 'square balers': ['Prasy kostkujące', 'tractor'],
	'water tanks': ['Beczki na wodę', 'tractor'], 'low loaders': ['Przyczepy niskopodwoziowe', 'tractor'], 'wheel loaders': ['Ładowarki kołowe', 'tractor'], 'telehandlers': ['Ładowarki teleskopowe', 'tractor'], 'skid steers': ['Miniładowarki', 'tractor'],
	'front loader tools': ['Osprzęt do ładowaczy', 'tractor'], 'subsoilers': ['Głębosze', 'tractor'], 'mulchers': ['Mulczery', 'tractor'], 'weeders': ['Chwastowniki', 'tractor'], 'forage wagons': ['Przyczepy samozbierające', 'tractor'], 'auger wagons': ['Przyczepy przeładowcze', 'tractor'],
	'greenhouses': ['Szklarnie', 'map'], 'generators': ['Generatory', 'map'], 'factories': ['Fabryki', 'map'], 'selling points': ['Punkty sprzedaży', 'map'], 'trees': ['Drzewa', 'map'], 'lights': ['Oświetlenie', 'map'], 'tools': ['Narzędzia', 'script'],
};
/* skraca tekst do n znaków na granicy słowa (opisy w Google i w podglądzie linku) */
const cutText = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/[\s,;:–—-]+$/, '') + '…';
export const catOf = en => { const k = String(en || '').toLowerCase(); if (CAT_EN[k]) return CAT_EN[k]; return [en || 'Mod', /pen|shed|build|silo|barn|house|fence|decor|place|product|sty|stable|tree|map/.test(k) ? 'map' : /script|tool|i3d/.test(k) ? 'script' : 'tractor']; };
/* ikony kategorii z KingMods: /uploads/fs25/categories/<slug>.png (np. „Small Tractors” → small-tractors.png) */
export const catIcon = en => { const k = String(en || '').toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return k ? `https://www.kingmods.net/uploads/fs25/categories/${k}.png` : null; };
/* nazwy kategorii jak na KingMods: każde słowo wielką literą („Medium Tractors”), i3D bez zmian */
const catTitle = en => String(en || '').trim().split(/\s+/).map(w => /^i3d$/i.test(w) ? 'i3D' : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const catKey = m => String(m.categoryEn || m.category?.en || '').toLowerCase().trim();
const catName = (m, lang) => { const k = catKey(m); return lang === 'pl' ? (CAT_EN[k]?.[0] || tr(m.category, 'pl') || m.categoryEn || '') : (m.categoryEn || tr(m.category, 'en') || ''); };
export const profSlug = u => ((/kingmods\.net\/[a-z]{2}\/[a-z]+\/([^/?#]+)/i.exec(u || '') || [])[1] || '').toLowerCase();
// mod spoza KingMods (np. FS15 na ModsFire) dostaje własną stronę szczegółów po numerze „pageId” i pliku content/mods/<pageId>.json
export const modIdOf = m => kmId(m?.url) || (/^\d{8,9}$/.test(String(m?.pageId || '')) ? String(m.pageId) : null);
export const kmId = u => (/kingmods\.net\/.*\/mods\/(\d+)(?:\/|$)/.exec(u || '') || [])[1] || null;
/* Miniaturka własnego moda: link do zdjęcia z KingMods zawsze ustępuje aktualnej miniaturce stamtąd (po aktualizacji moda
   zdjęcia mają nowe adresy). Własne zdjęcie wgrane w panelu (images/…) albo z innej strony zostaje. */
export const liveThumb = (own, live) => live && (!own || /^https?:\/\/(?:www\.)?kingmods\.net\/uploads\//i.test(own)) ? live : own || '';
const recentDay = d => !!d && (Date.now() - Date.parse(d)) < 30 * 864e5;
/* wpis na liście modów zrobiony z danych KingMods. „auto: true” = nikt go jeszcze nie edytował w panelu, więc cały idzie za KingMods */
const autoEntry = x => {
	const c = CAT_EN[String(x.categoryEn || '').toLowerCase()] || [x.categoryEn || 'Mod', 'tractor'];
	return { title: x.title, category: { pl: c[0], en: x.categoryEn || c[0] }, filter: c[1], date: (x.date || '').slice(0, 10), downloads: x.downloads || 0, url: x.url, image: x.image || '', description: { pl: '', en: '' }, badge: recentDay(x.date) ? 'new' : '', visible: true, auto: true };
};
/* nowe mody z KingMods, których nie ma na liście ani wśród ukrytych, od najnowszych */
const newLive = (M, K) => { const have = new Set((M.mods || []).map(m => kmId(m.url))), hidden = new Set((M.hiddenKingmods || []).map(String)); return Object.values(K.mods).filter(x => !have.has(String(x.id)) && !hidden.has(String(x.id))).sort((a, b) => String(b.date).localeCompare(String(a.date))); };
/* wpisy „auto”: świeże dane, a mod usunięty z KingMods znika */
const syncAuto = (M, K) => { M.mods = (M.mods || []).filter(m => !m.auto || K.mods[kmId(m.url)]); for (const m of M.mods) if (m.auto) Object.assign(m, autoEntry(K.mods[kmId(m.url)]), { visible: m.visible !== false }); };
/* panel: dopisuje nowe mody z KingMods na górę listy (połączonych duplikatów nie), a nieedytowane odświeża */
export function adoptLive(M, K) {
	if (!M || !K?.mods) return;
	syncAuto(M, K);
	const mg = mergesOf(M);
	M.mods.unshift(...newLive(M, K).filter(x => !mg.has(String(x.id))).map(autoEntry));
	if (K.wip) M.wip = mergeWips(M, K).map(w => w.auto ? { name: w.name, kingmods: w.kingmods, images: w.images.slice(0, 1), visible: w.visible, auto: true } : w);
}
/* projekty „Work in progress” z KingMods (K.wip): dochodzą same za projektami z modding.wip. Ten sam projekt opisany ręcznie
   (pole „kingmods” z linkiem albo ta sama nazwa) ma pierwszeństwo. W panelu wpis „auto: true” pamięta tylko kolejność i ukrycie,
   a treść zawsze idzie za KingMods; projekt usunięty z KingMods znika. */
export const wipId = u => (/kingmods\.net\/.*\/work-in-progress\/(\d+)(?:\/|$)/.exec(u || '') || [])[1] || null;
const wipKey = s => String(s || '').toLowerCase().replace(/\bfs\s?\d{2}\b/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
// zdjęcia ze wszystkich wpisów, od najnowszych; podpis = tytuł wpisu
const wipShots = x => {
	const seen = new Set(), all = (x.posts || []).flatMap(q => (q.images || []).map(src => ({ src, pl: q.title?.pl || '', en: q.title?.en || '' }))).filter(i => !seen.has(i.src) && seen.add(i.src));
	return (all.length ? all : [{ src: x.image }]).filter(i => /^https:\/\/www\.kingmods\.net\/uploads\//.test(i.src || '')).slice(0, 14);
};
function liveWips(M, K) {
	const own = (M.wip || []).filter(w => !w.auto), ids = new Set(own.map(w => wipId(w.kingmods))), names = new Set(own.map(w => wipKey(w.name)));
	return Object.values(K.wip || {}).filter(x => x.title && !ids.has(String(x.id)) && !names.has(wipKey(x.title)))
		.sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id)
		.map(x => {
			const L = lang => {
				const v = o => String(o?.[lang] || o?.en || '').trim();
				// wpis: akapity, a linie od myślnika jako lista — w kolejności z KingMods
				const blocks = txt => txt.split(/\n+/).map(t => t.trim()).filter(Boolean).reduce((a, t) => { const li = /^[-•*]\s+(.+)/.exec(t); if (!li) a.push(t); else if (Array.isArray(a.at(-1))) a.at(-1).push(li[1]); else a.push([li[1]]); return a; }, []);
				const posts = x.posts || [], lead = blocks(v(posts[0]?.text)).find(b => typeof b === 'string') || '';
				return { tag: [`FS${(/\/fs(\d{2})\//.exec(x.url) || [])[1] || '25'}`, x.categoryEn && (lang === 'pl' ? catOf(x.categoryEn)[0] : x.categoryEn)].filter(Boolean).join(' · '), lead: cutText(lead, 220), stages: [], article: posts.map(q => ({ h: v(q.title) || (lang === 'pl' ? 'Postępy' : 'Progress update'), date: q.date, blocks: blocks(v(q.text)) })) };
			};
			return { id: String(x.id), name: x.title, visible: true, auto: true, kingmods: x.url, date: x.date, progress: x.progress, images: wipShots(x), pl: L('pl'), en: L('en') };
		});
}
/* lista projektów: kolejność i ukrycie z panelu + świeże dane; nowe na końcu */
function mergeWips(M, K) {
	const live = new Map(liveWips(M, K).map(w => [w.id, w])), out = [];
	for (const w of M.wip || []) {
		if (!w.auto) { out.push(w); continue; }
		const id = wipId(w.kingmods), x = live.get(id);
		if (x) { out.push({ ...x, visible: w.visible !== false }); live.delete(id); }
	}
	return [...out, ...live.values()];
}
/* Łączy treść z panelu z aktualnymi danymi z KingMods. Treść z panelu (nazwa, opis, kolejność) ma pierwszeństwo,
   a liczby (pobrania, ocena, wersja, data) są brane na żywo. Mody wykryte na KingMods, których nie ma w panelu, dochodzą automatycznie. */
export function applyLive(C, K) {
	if (!K || !K.mods) return C.modding?.wip?.some(w => w.auto) ? { ...C, modding: { ...C.modding, wip: C.modding.wip.filter(w => !w.auto) } } : C;
	const out = JSON.parse(JSON.stringify(C)), M = out.modding;
	syncAuto(M, K);
	const autos = newLive(M, K).map(x => ({ ...autoEntry(x), rating: x.rating, version: x.version, categoryEn: x.categoryEn, brand: x.brand, dateFull: x.date, versions: x.versions, first: x.first, live: true }));
	for (const m of M.mods) {
		const id = kmId(m.url), live = id && K.mods[id];
		// mod spoza KingMods: liczba z panelu + kliknięcia „Pobierz” na naszej stronie
		if (!id) { const c = Number(K.clicks?.[modIdOf(m)]) || 0; if (c) m.downloads = (Number(m.downloads) || 0) + c; }
		if (!live) continue;
		if (live.downloads != null) m.downloads = live.downloads;
		if (live.rating != null) m.rating = live.rating;
		if (live.version) m.version = live.version;
		if (live.date) { m.date = live.date.slice(0, 10); m.dateFull = live.date; }
		if (live.versions) m.versions = live.versions;
		if (live.first) m.first = live.first;
		m.image = liveThumb(m.image, live.image);
		if (live.brand) m.brand = live.brand;
		if (live.categoryEn) m.categoryEn = live.categoryEn;
		m.live = true;
	}
	M.mods = [...autos, ...M.mods];
	M.wip = mergeWips(M, K);
	if (K.profile?.subscribers != null) M.subscribers = K.profile.subscribers;
	if (K.profile?.avatar) M.ownAvatar = K.profile.avatar;
	// współpracujący twórcy: dane z ich profilu i wybranych modów
	for (const pt of M.partners || []) {
		const slug = profSlug(pt.profile), L = K.partners?.[slug];
		// prośba twórcy: tylko mody od wskazanego — nowsze od niego albo zaktualizowane (nowa wersja) po jego ostatniej wersji
		// nowe mody z profilu twórcy (bot dodaje je sam), o ile nie ukryto ich w panelu
		if (L?.mods) { const have = new Set((pt.mods || []).map(x => kmId(x.url))), hid = new Set((pt.hiddenMods || []).map(String));
			for (const x of Object.values(L.mods)) if (x.auto && !have.has(x.id) && !hid.has(x.id)) (pt.mods ||= []).push({ url: x.url, title: '', visible: true, auto: true }); }
		// starsze mody wracają po aktualizacji: po dacie „sinceUpdated” (ustawionej w panelu), a bez niej — po ostatniej wersji moda progowego
		const min = Number(kmId(pt.since)) || 0, minDate = String(pt.sinceUpdated || L?.mods?.[String(min)]?.date || '').slice(0, 10);
		// umowa z twórcą: tylko mapy (własna kategoria z panelu albo kategoria z KingMods)
		if (pt.onlyMaps) pt.mods = (pt.mods || []).filter(x => { const d = L?.mods?.[kmId(x.url)]; return x.filter === 'map' || (!x.filter && /\bmaps?\b/i.test(d?.categoryEn || '')); });
		if (min) pt.mods = (pt.mods || []).filter(x => { const id = Number(kmId(x.url)) || 0, d = (L?.mods?.[String(id)]?.date || '').slice(0, 10); return id >= min || !minDate || (d && (pt.sinceUpdated ? d > minDate : d >= minDate)); });
		if (!L) continue;
		pt.live = { subscribers: L.subscribers, modsCount: L.modsCount, avatar: L.avatar, youtube: L.youtube };
		pt.mods = (pt.mods || []).map(x => { const id = kmId(x.url), d = id && L.mods?.[id]; return d ? { ...x, title: x.title || d.title, image: x.image || d.image, downloads: (Number(d.downloads) || 0) + (Number(x.extraDownloads) || 0), ...(Number(x.extraDownloads) > 0 ? { downloadsOwn: Number(d.downloads) || 0 } : {}), rating: d.rating, version: d.version, date: (d.date || '').slice(0, 10), dateFull: d.date, versions: d.versions, first: d.first, categoryEn: (x.category?.pl && (x.category.en || x.category.pl)) || d.categoryEn, brand: d.brand } : x; }); // własna kategoria z panelu zastępuje tę z KingMods (nazwa, filtr, grupowanie w katalogu)
	}
	// pobrania spoza KingMods doliczone przy łączeniu (np. mod był najpierw u nas z linkiem ModsFire, potem trafił na KingMods)
	for (const m of M.mods || []) if (m.live && Number(m.extraDownloads) > 0) { m.downloadsOwn = Number(m.downloads) || 0; m.downloads = m.downloadsOwn + Number(m.extraDownloads); }
	// te same mody na LS-Portal: pobrania się sumują, a mod zostaje jednym wpisem (dopasowuje scripts/lsportal.mjs)
	for (const m of M.mods || []) {
		const ls = K.lsportal?.mods?.[modIdOf(m)]; if (!ls || !/^https:\/\/ls-portal\.eu\//.test(ls.url || '')) continue;
		m.ls = { url: ls.url, dl: Number(ls.downloads) || 0 };
		m.downloadsOwn ??= Number(m.downloads) || 0;
		m.downloads = (Number(m.downloads) || 0) + m.ls.dl;
	}
	// połączone mody (ten sam mod opublikowany dwa razy): duplikat znika z list, jego pobrania doliczają się do moda, który zostaje
	const MG = mergesOf(M);
	if (MG.size) {
		const liveAny = id => K.mods?.[id] || Object.values(K.partners || {}).map(p => p.mods?.[id]).find(Boolean) || null;
		const lists = () => [M, ...(M.partners || [])];
		const find = id => { for (const o of lists()) { const e = (o.mods || []).find(x => kmId(x.url) === id); if (e) return e; } return null; };
		for (const [from, g] of MG) {
			const t = find(g.into); if (!t) continue; // mod docelowy ukryty albo usunięty — duplikat zostaje, jak był
			const src = find(from), L = liveAny(from);
			for (const o of lists()) if (o.mods) o.mods = o.mods.filter(x => kmId(x.url) !== from);
			if (g.sum !== false) { const add = Number(L?.downloads ?? src?.downloads) || 0; t.downloadsOwn ??= Number(t.downloads) || 0; t.downloads = (Number(t.downloads) || 0) + add; }
			const f = L?.first || src?.first || L?.date || ''; if (f && (!t.first || f < t.first)) t.first = f;
			(t.merged ||= []).push(from);
		}
	}
	if (K.updated && (!M.updated || K.updated.slice(0, 10) > M.updated)) M.updated = K.updated.slice(0, 10);
	return out;
}
/* połączenia modów z panelu: Map(duplikat → { into, sum }); pomija pętle i łańcuchy (A→B→C staje się A→C) */
export function mergesOf(M) {
	const raw = new Map();
	for (const g of M?.merges || []) { const from = String(g?.from || ''), into = String(g?.into || ''); if (/^\d+$/.test(from) && /^\d+$/.test(into) && from !== into && !raw.has(from)) raw.set(from, { into, sum: g.sum !== false }); }
	const out = new Map();
	for (const [from, g] of raw) { let into = g.into, n = 0; while (raw.has(into) && n++ < 10) into = raw.get(into).into; if (into !== from && !raw.has(into)) out.set(from, { into, sum: g.sum }); }
	return out;
}
/* zmiany strony moda z panelu (pełny opis, zdjęcia, link pobierania, autorzy) nałożone na dane z KingMods.
   Zdjęcia: zapisana kolejność + nowe zdjęcia, które twórca dodał na KingMods już po zapisaniu; usunięte z KingMods znikają. */
export const YTID = /^[\w-]{11}$/;
// id filmu z dowolnego linku YouTube (watch, youtu.be, shorts, embed) albo samego id
export const ytId = u => { const s = String(u || '').trim(); if (YTID.test(s)) return s; const m = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(s); return m ? m[1] : ''; };
export function pageEdit(C, id, D = {}) {
	const E = C?.modding?.modEdits?.[id]; if (!E) return null;
	const out = {}, ok = u => /^https:\/\//.test(u || '') || /^images\/[\w./-]+$/.test(u || '');
	const dp = String(E.description?.pl || '').trim(), de = String(E.description?.en || '').trim();
	if (dp || de) out.description = { pl: dp || D.description?.pl || '', en: de || D.description?.en || (dp && !D.description?.en ? dp : '') };
	if (Array.isArray(E.images?.order)) {
		const src = (D.images || []).filter(ok), seen = new Set(E.images.seen || []), has = new Set(src);
		const list = E.images.order.filter(u => ok(u) && (!seen.has(u) || has.has(u) || !src.length));
		out.images = [...list, ...src.filter(u => !seen.has(u) && !list.includes(u))];
	}
	if (Array.isArray(E.videos?.order)) {
		const src = (D.videos || []).filter(v => YTID.test(v)), seen = new Set(E.videos.seen || []), has = new Set(src);
		const list = E.videos.order.filter(v => YTID.test(v) && (!seen.has(v) || has.has(v) || !src.length));
		out.videos = [...list, ...src.filter(v => !seen.has(v) && !list.includes(v))];
	}
	if (/^https:\/\//.test(E.download || '')) out.download = E.download;
	if (Array.isArray(E.credits) && E.credits.length) out.credits = E.credits.map(x => String(x).slice(0, 80)).slice(0, 20);
	return Object.keys(out).length ? out : null;
}

/* ------------------------------------------------------------------ statystyki modów */
export function modStats(C) {
	const mods = (C.modding.mods || []).filter(m => m.visible !== false);
	return { count: mods.length, downloads: mods.reduce((a, m) => a + (Number(m.downloads) || 0), 0) };
}
const fill = (s, C, lang) => { const st = modStats(C); return String(s).replace(/\{mody\}/g, st.count).replace(/\{pobrania\}/g, num(st.downloads, lang)); };

/* „Kto za tym stoi” (Strona główna w panelu); puste imię = sekcji nie ma */
function teamSection(C, lang, IMG) {
	const M = C.home.team, T = v => tr(v, lang), pl = lang === 'pl';
	if (!M || !T(M.name)) return '';
	return `
		<section id="kto">
			<div class="wrap">
				<div class="glass card team reveal">
					<div class="team-pic">${imgTag(M.image || 'images/brand/dodo-logo.png', M.image ? plain(T(M.name)) : '', { IMG })}</div>
					<div class="body">
						<span class="eyebrow glass"><i></i>${esc(T(M.eyebrow))}</span>
						<h2>${esc(T(M.name))}</h2>
						<p>${fmt(T(M.text))}</p>
						<a class="more" href="${PAGES[lang].contact}">${pl ? 'Napisz do nas' : 'Get in touch'} ${I.arrow}</a>
					</div>
				</div>
			</div>
		</section>
`;
}
/* ------------------------------------------------------------------ strona główna */
function home(C, lang, IMG) {
	const p = PAGES[lang], H = C.home, T = v => tr(v, lang), pl = lang === 'pl';
	const mq = (H.marquee || []).map(w => `<span><b>${esc(T(w))}</b> ·</span>`).join('');
	const sizes = { large: 'span-3', small: 'span-2' };
	const services = (H.services || []).map(s => card(sizes[s.size] || 'span-2', s.icon, s.color, T(s.title), T(s.text), s.link === 'aplikacje' ? { href: p.apps, more: pl ? 'Zobacz aplikacje na zamówienie' : 'See custom apps' } : { href: p.plan, more: s.size === 'large' ? (pl ? 'Dowiedz się więcej' : 'Learn more') : (pl ? 'Więcej' : 'More') })).join('');
	const studio = (H.studio || []).map(s => {
		const tag = s.tag && TAGS[s.tag] ? `<span class="tag ${TAGS[s.tag][0]}">${T(TAGS[s.tag][1])}</span>` : '';
		const href = s.link === 'fotografia' ? p.photo : s.link === 'detailing' ? p.det : s.link === 'modding' ? p.mod : s.link === 'oferta' ? p.plan : (s.link ? safeUrl(s.link) : '');
		if (s.image) {
			const inner = `<div class="media">${imgTag(s.image, plain(T(s.title)), { IMG })}</div><div class="body">${tag}<h3>${fmt(T(s.title))}</h3><p>${fmt(T(s.text))}</p>${href ? `<span class="more">${s.link === 'fotografia' ? (pl ? 'Zobacz zdjęcia' : 'See the photos') : pl ? 'Więcej' : 'More'} ${I.arrow}</span>` : ''}</div>`;
			return href ? `<a class="glass card media-card reveal" href="${esc(href)}">${inner}</a>` : `<div class="glass card media-card reveal">${inner}</div>`;
		}
		const inner = `${ic(s.icon || 'spark', s.color || 'blue')}${tag}<h3>${fmt(T(s.title))}</h3><p>${fmt(T(s.text))}</p>${href ? `<span class="more">${pl ? 'Więcej' : 'More'} ${I.arrow}</span>` : ''}`;
		return href ? `<a class="glass card reveal" href="${esc(href)}">${inner}</a>` : `<div class="glass card reveal">${inner}</div>`;
	}).join('\n\t\t\t\t\t');
	const MC = H.moddingCard;
	const body = `		<section class="hero">
			<div class="wrap hero-inner">
				<div>
					<span class="eyebrow glass reveal"><i></i>${esc(T(H.eyebrow))}</span>
					<h1 data-split>${title(T(H.title))}</h1>
					<p class="lead reveal">${fmt(T(H.lead))}</p>
					<div class="actions reveal">
						<a class="btn primary" href="${p.plan}">${esc(T(H.buttonPrimary))} ${I.arrow}</a>
						<a class="btn" href="${p.contact}">${esc(T(H.buttonSecondary))}</a>
					</div>
				</div>
				<div class="orb-wrap reveal" aria-hidden="true">
					<div class="orb glass">${imgTag('images/brand/dodo-logo.png', '', { IMG })}</div>
					<div class="orb-ring"></div>
				</div>
			</div>
			<div class="scroll-hint" aria-hidden="true"></div>
		</section>

		<div class="marquee" aria-hidden="true"><div class="marquee-track">${mq}${mq}</div></div>

		<section id="uslugi">
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>${esc(T(H.servicesEyebrow))}</span>
					<h2>${title(T(H.servicesTitle))}</h2>
					<p class="lead">${fmt(T(H.servicesLead))}</p>
				</div>
				<div class="bento">
${services}				</div>
			</div>
		</section>

${appsWork(lang)}${pcTeaser(C, lang)}
		<section id="studio">
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>Studio</span>
					<h2>${title(T(H.studioTitle))}</h2>
				</div>
				<a class="glass card feature media-card reveal" href="${p.mod}">
					<div class="media">${MC.imageLight
						// osobna, jasna wersja grafiki dla trybu jasnego; przeglądarka pobiera tylko tę, która jest widoczna (loading="lazy")
						? imgTag(MC.image, 'Siemanek × Dodos Company', { IMG, cls: 'only-dark', lazy: true }) + imgTag(MC.imageLight, 'Siemanek × Dodos Company', { IMG, cls: 'only-light', lazy: true })
						: imgTag(MC.image, 'Siemanek × Dodos Company', { IMG })}</div>
					<div class="body">
						<span class="tag new">${esc(T(MC.tag))}</span>
						<h3>${fmt(T(MC.title))}</h3>
						<p>${fmt(fill(T(MC.text), C, lang))}</p>
						<span class="more">${pl ? 'Zobacz projekty' : 'See the projects'} ${I.arrow}</span>
					</div>
				</a>
				<div class="mods" id="studio-grid">
					${studio}
				</div>
			</div>
		</section>

${teamSection(C, lang, IMG)}
		<section>
			<div class="wrap">
				<div class="glass cta reveal">
					<h2>${title(T(H.cta.title))}</h2>
					<p class="lead">${fmt(T(H.cta.text))}</p>
					<div class="actions"><a class="btn primary" href="#kontakt">${esc(T(H.cta.button))} ${I.arrow}</a></div>
				</div>
			</div>
		</section>
`;
	const fname = (pl ? '' : 'en/') + p.home;
	return [fname, shell(C, lang, fname, 0, T(H.seoTitle), T(H.seoDescription), body, MC.image, APPS_CSS)];
}

/* ------------------------------------------------------------------ Konfigurator PC: wersja online + pobieranie aplikacji */
// Działanie narzędzia: assets/konfigurator.js, ceny ze sklepów: cloudflare/src/pc.js. Wersje do pobrania są w ustawieniach (C.pcapp.downloads);
// system bez linku pokazuje się jako „Wkrótce”.
const PC_OS = {
	windows: ['Windows', '<path d="M4 5.5 11 4.5v7H4zM13 4.2 20 3v8.5h-7zM4 13.5h7v7l-7-1zM13 13.5h7V22l-7-1.200z"/>'],
	linux: ['Linux', '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M12.5 15.5H17"/>'],
	mac: ['macOS', '<rect x="5" y="5" width="14" height="10" rx="2"/><path d="M2.5 19h19M9.5 16.5h5"/>'],
	android: ['Android', '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'],
};
const pcSvg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const pcLink = d => (/^https:\/\//i.test(d.url || '') ? d.url : '');
const pcInst = d => (d.os === 'windows' && pcLink(d) && /^https:\/\//i.test(d.installerUrl || '') ? d.installerUrl : ''); // drugi plik na Windowsa: „Pobierz” pyta wtedy o wersję
function pcPage(C, lang) {
	const p = PAGES[lang], pl = lang === 'pl', A = C.pcapp || {}, T = v => tr(v, lang), t = (a, b) => (pl ? a : b);
	const fname = (pl ? '' : 'en/') + p.pc;
	const cards = (A.downloads || []).filter(d => PC_OS[d.os]).map(d => {
		const [name, svg] = PC_OS[d.os], url = pcLink(d), info = [d.version || (url ? A.version : ''), d.size].filter(Boolean).join(' · ');
		return `<div class="glass pc-os reveal">${pcSvg(svg)}<h3>${name}</h3><p>${[info ? esc(info) : '', esc(T(d.note) || '')].filter(Boolean).join('<br>')}</p>${url
			? `<a class="btn primary" href="${esc(url)}"${pcInst(d) ? ' data-pc-wybor aria-haspopup="dialog"' : ''} target="_blank" rel="noopener noreferrer">${t('Pobierz', 'Download')} ${I.dl}</a>`
			: `<span class="tag soon">${t('Wkrótce', 'Coming soon')}</span>`}</div>`;
	}).join('\n\t\t\t\t\t');
	const win = (A.downloads || []).find(pcInst);
	const wersja = (nazwa, opis, url, rozmiar) => `<a class="pc-wersja" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><b>${nazwa}</b>${rozmiar ? `<small>${esc(rozmiar)}</small>` : ''}<span>${opis}</span>${I.dl}</a>`;
	const wybor = win ? `
				<dialog class="pc-dlg pc-wybor" aria-labelledby="pc-wybor-t">
					<h2 id="pc-wybor-t">${t('Którą wersję pobrać?', 'Which version do you want?')}</h2>
					<p>${t('Obie mają te same funkcje i zapisują listy na komputerze w tym samym miejscu.', 'Both have the same features and save your lists in the same place on the computer.')}</p>
					${wersja(t('Instalator', 'Installer'), t('Do częstego używania. Instaluje się raz, dodaje skrót w menu Start i szybciej się uruchamia.', 'For regular use. Installs once, adds a Start menu shortcut and starts faster.'), win.installerUrl, win.installerSize)}
					${wersja('Portable', t('Jeden plik bez instalacji, na przykład na pendrive. Rozpakowuje się przy każdym uruchomieniu, więc startuje wolniej.', 'A single file with no installation, for example for a USB stick. It unpacks on every launch, so it starts slower.'), win.url, win.size)}
					<p class="pc-wybor-u">${t('Pliki nie mają podpisu, więc Windows może ostrzec o nieznanym wydawcy.', 'The files are unsigned, so Windows may warn about an unknown publisher.')}</p>
					<form method="dialog" class="pc-dst"><button class="btn small">${t('Anuluj', 'Cancel')}</button></form>
				</dialog>` : '';
	const li = a => a.map(x => `<li>${pcSvg('<path d="m5 12.5 4.5 4.5L19 7.5"/>')}<span>${x}</span></li>`).join('');
	const body = `		<section class="page-hero pc-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>${t('Darmowe narzędzie', 'Free tool')}</span>
				<h1 data-split>${title(T(A.title))}</h1>
				<p class="lead reveal">${fmt(T(A.lead))}</p>
				<div class="actions reveal"><a class="btn primary" href="#konfigurator">${t('Złóż zestaw online', 'Build online')} ${I.arrow}</a><a class="btn" href="#pobierz">${t('Pobierz aplikację', 'Get the app')}</a></div>
			</div>
		</section>
		<section id="konfigurator" aria-label="${t('Konfigurator online', 'Online configurator')}">
			<div class="wrap">
				<div class="glass pc" data-pc>
					<div class="pc-gl">
						<form class="pc-dodaj" autocomplete="off" novalidate>
							<select name="kategoria" aria-label="${t('Kategoria', 'Category')}"><option value="auto">${t('Auto kategoria', 'Auto category')}</option></select>
							<input name="tekst" type="text" maxlength="1500" placeholder="${t('Wklej link do części albo wpisz nazwę', 'Paste a link to a part or type its name')}" aria-label="${t('Link do części albo nazwa', 'Link to a part or its name')}">
							<input name="cena" type="text" inputmode="decimal" maxlength="20" placeholder="${t('Cena', 'Price')}" aria-label="${t('Cena (opcjonalnie)', 'Price (optional)')}">
							<button class="btn primary" type="submit">${t('Dodaj', 'Add')}</button>
						</form>
						<div class="pc-narzedzia">
							<button type="button" data-a="import">${pcSvg('<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3"/>')}${t('Importuj', 'Import')}</button>
							<button type="button" data-a="odswiez">${pcSvg('<path d="M20 11a8 8 0 0 0-14.5-4L4 9m0-5v5h5M4 13a8 8 0 0 0 14.5 4L20 15m0 5v-5h-5"/>')}${t('Odśwież ceny', 'Refresh prices')}</button>
							<details><summary>${pcSvg('<path d="M12 15V3m0 0 4 4m-4-4L8 7M4 14v6h16v-6"/>')}${t('Udostępnij', 'Share')}</summary><div class="pc-menu">
								<button type="button" data-a="wyslij">${t('Kopiuj link do zestawu', 'Copy build link')}<small>${t('Otworzy się na tej stronie', 'Opens on this page')}</small></button>
								<button type="button" data-a="html">${t('Plik HTML', 'HTML file')}<small>${t('Do wysłania albo wydruku', 'To send or print')}</small></button>
								<button type="button" data-a="csv">${t('Plik CSV', 'CSV file')}<small>${t('Do arkusza albo aplikacji na komputer', 'For a spreadsheet or the desktop app')}</small></button>
							</div></details>
							<button type="button" data-a="wyczysc">${pcSvg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>')}${t('Wyczyść', 'Clear')}</button>
						</div>
						<p class="pc-msg" role="status" aria-live="polite"></p>
						<div class="pc-lista" aria-label="${t('Części w zestawie', 'Parts in the build')}" role="region"><noscript><p>${t('Konfigurator wymaga włączonego JavaScript.', 'The configurator needs JavaScript.')}</p></noscript></div>
					</div>
					<aside class="pc-bok" aria-label="${t('Podsumowanie', 'Summary')}">
						<small>${t('Suma zestawu', 'Build total')}</small>
						<div class="pc-suma">0</div>
						<div class="pc-liczba"></div>
						<div class="pc-udzialy" aria-hidden="true"></div>
						<ul class="pc-legenda"></ul>
						<label class="pc-pole pc-budzet"><span>${t('Budżet', 'Budget')}</span><input type="text" inputmode="decimal" maxlength="20" placeholder="${t('np. 6000', 'e.g. 6000')}"></label>
						<div class="pc-pasek" hidden><i></i></div>
						<div class="pc-zostaje"></div>
						<div class="pc-braki"></div>
					</aside>
					<dialog class="pc-dlg" aria-label="${t('Importuj zestaw', 'Import a build')}">
						<h2>${t('Importuj zestaw', 'Import a build')}</h2>
						<div class="pc-dwybor">
							<section><h3>Link</h3><p>${t('Arkusz Google udostępniony linkiem albo zestaw skopiowany z tej strony.', 'A Google Sheet shared by link, or a build copied from this page.')}</p>
								<form novalidate><input name="link" type="text" inputmode="url" placeholder="https://docs.google.com/spreadsheets/…" aria-label="${t('Link do arkusza albo zestawu', 'Sheet or build link')}"><button class="btn primary small" type="submit">${t('Wczytaj', 'Load')}</button></form></section>
							<section><h3>${t('Plik XLSX albo CSV', 'XLSX or CSV file')}</h3><p>${t('Tabela z kolumnami: Kategoria, Podzespół, Link, Cena, Ilość.', 'A table with columns: Category, Part, Link, Price, Quantity.')}</p>
								<label class="btn small pc-plik">${t('Wybierz plik…', 'Choose a file…')}<input type="file" accept=".xlsx,.csv,.tsv" aria-label="${t('Plik z zestawem', 'Build file')}"></label></section>
						</div>
						<div class="pc-dpyt" hidden><p></p><div class="pc-dst"><button class="btn small" type="button" data-a="dopisz">${t('Dopisz do mojego', 'Add to mine')}</button><button class="btn primary small" type="button" data-a="zastap">${t('Zastąp mój', 'Replace mine')}</button></div></div>
						<p class="pc-dmsg zly" role="status"></p>
						<div class="pc-dst"><button class="btn small" type="button" data-a="zamknij">${t('Zamknij', 'Close')}</button></div>
					</dialog>
				</div>
				<p class="pc-uwaga">${t('Zestaw zapisuje się tylko w tej przeglądarce. Ceny są orientacyjne, przed zakupem sprawdź je w sklepie. Automatyczny odczyt działa m.in. dla MediaMarkt, Ceneo, OLX i Amazona. x-kom, Morele, Komputronik i Allegro go blokują: link i nazwa się dodadzą, a cenę wpisujesz sam.', 'Your build is saved only in this browser. Prices are indicative, so check them in the shop before buying. Automatic reading works for shops such as MediaMarkt, Ceneo, OLX and Amazon. x-kom, Morele, Komputronik and Allegro block it: the link and name are added, and you enter the price yourself.')}</p>
			</div>
		</section>
		<section id="pobierz">
			<div class="wrap">
				<div class="section-head reveal"><h2>${t('Aplikacja na <span class="grad">Twoje urządzenie</span>', 'The app for <span class="grad">your device</span>')}</h2>
					<p class="lead">${fmt(T(A.appLead))}</p></div>
				<div class="pc-pob">
					${cards}
				</div>${wybor}
				${/^https:\/\/(www\.)?paypal\.(com|me)\//i.test(C.settings.paypal || '') ? `<div class="glass pc-wes reveal"><p>${t('Aplikacja jest darmowa. Jeśli Ci się przydała, możesz wesprzeć jej autora.', 'The app is free. If you find it useful, you can support its author.')}</p>${ext(C.settings.paypal, `${I.heart} ${t('Wesprzyj przez PayPal', 'Support on PayPal')}`, 'btn support')}</div>` : ''}
				<div class="pc-por">
					<div class="glass reveal"><h3>${t('W wersji online', 'In the online version')}</h3><ul>${li(pl ? ['Suma, budżet i podział kosztów na części', 'Odczyt cen ze sklepów, które na to pozwalają', 'Import z arkusza Google, XLSX i CSV', 'Link do zestawu, który wyślesz znajomemu'] : ['Total, budget and cost split by part', 'Prices read from shops that allow it', 'Import from Google Sheets, XLSX and CSV', 'A build link you can send to a friend'])}</ul></div>
					<div class="glass reveal"><h3>${t('Dodatkowo w aplikacji', 'Extra in the app')}</h3><ul>${li(pl ? ['Import list i koszyków z x-kom, Morele i Komputronika', 'Cena odczytana z otwartego okna sklepu, gdy automat nie wystarcza', 'Podgląd zestawu w 3D w BuildCores', 'Lista zakupów podzielona na sklepy, z odhaczaniem kupionych części', 'Koszty dostawy i podpowiedzi, gdzie taniej kupić razem', 'Szukanie tej samej części w innych sklepach', 'Kilka zapisanych list, które można udostępniać'] : ['Import lists and carts from x-kom, Morele and Komputronik', 'Price read from an open shop window when automatic reading fails', '3D view of the build in BuildCores', 'Shopping list split by shop, where you tick off what you bought', 'Delivery costs and tips on where buying together is cheaper', 'Search for the same part in other shops', 'Several saved lists that you can share'])}</ul></div>
				</div>
			</div>
		</section>`;
	const head = `
	<link rel="stylesheet" href="assets/konfigurator.css?v=${ASSET_V}">
	<script src="assets/konfigurator.js?v=${ASSET_V}" type="module"></script>`;
	return [fname, shell(C, lang, fname, 4, t('Konfigurator PC online i aplikacja — Dodos Company', 'PC Configurator online and app — Dodos Company'), T(A.seoDescription), body, `images/og/konfigurator-${lang}.jpg`, head)];
}
// kafelek na stronie głównej
function pcTeaser(C, lang) {
	const p = PAGES[lang], pl = lang === 'pl', A = C.pcapp; if (!A) return '';
	const row = (d, w, n) => `<li>${pcSvg(d)}<span>${n}</span><i class="w${w}"></i></li>`;
	const os = (A.downloads || []).filter(d => PC_OS[d.os]).map(d => `<span class="tag${pcLink(d) ? ' new' : ''}">${PC_OS[d.os][0]}${pcLink(d) ? '' : pl ? ' wkrótce' : ' soon'}</span>`).join('');
	return `		<section id="konfigurator-pc">
			<div class="wrap">
				<div class="glass card feature pc-teaser reveal">
					<div class="body">
						<span class="tag new">${pl ? 'Nowość' : 'New'}</span>
						<h3>${pl ? 'Konfigurator PC' : 'PC Configurator'}</h3>
						<p>${fmt(tr(A.lead, lang))}</p>
						<div class="actions"><a class="btn primary" href="${p.pc}#konfigurator">${pl ? 'Otwórz online' : 'Open online'} ${I.arrow}</a><a class="btn" href="${p.pc}#pobierz">${pl ? 'Pobierz aplikację' : 'Get the app'}</a></div>
						<div class="pc-tags">${os}</div>
					</div>
					<ul class="pc-mini" aria-hidden="true">${row('<path d="M3 7h17v9H3zM3 5v14M7 16v2.5h7V16"/><circle cx="8.5" cy="11.5" r="2.2"/><circle cx="15" cy="11.5" r="2.2"/>', 88, pl ? 'Karta graficzna' : 'Graphics card')}${row('<path d="M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>', 56, pl ? 'Procesor' : 'CPU')}${row('<path d="M4 4h16v16H4zM8 8h5v5H8zM16 7v7M8 16.5h8"/>', 38, pl ? 'Płyta główna' : 'Motherboard')}${row('<path d="M3 8h18v7H3zM6 15v2.5M10 15v2.5M14 15v2.5M18 15v2.5"/>', 30, pl ? 'Pamięć RAM' : 'RAM')}${row('<path d="M3 9h18v6H3zM6 12h4M13 12h2M18 9v6"/>', 24, pl ? 'Dysk SSD' : 'SSD')}</ul>
				</div>
			</div>
		</section>
`;
}

/* ------------------------------------------------------------------ oferta */
function offer(C, lang) {
	const p = PAGES[lang], O = C.offer, T = v => tr(v, lang), pl = lang === 'pl';
	const sizes = { large: 'span-3', small: 'span-2' };
	const services = (O.services || []).map(s => {
		let extra = '';
		if ((s.chips || []).length) extra += `<div class="chips">${s.chips.map(c => `<span>${esc(T(c))}</span>`).join('')}</div>`;
		if ((s.bullets || []).length) extra += `<ul class="clean">${s.bullets.map(b => `<li>${fmt(T(b))}</li>`).join('')}</ul>`;
		return card(sizes[s.size] || 'span-2', s.icon, s.color, T(s.title), T(s.text), { extra });
	}).join('');
	const steps = (O.steps || []).map((s, i) => `<div class="glass step reveal"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${fmt(T(s.title))}</h3><p>${fmt(T(s.text))}</p></div>`).join('');
	const body = `		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>${p.nav[1]}</span>
				<h1 data-split>${title(T(O.title))}</h1>
				<p class="lead reveal">${fmt(T(O.lead))}</p>
			</div>
		</section>

		<section>
			<div class="wrap">
				<h2 class="sr-only">${pl ? 'Usługi' : 'Services'}</h2>
				<div class="bento">
${services}				</div>
			</div>
		</section>

${appsTeaser(lang)}		<section>
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>${pl ? 'Proces' : 'Process'}</span>
					<h2>${title(T(O.stepsTitle))}</h2>
				</div>
				<div class="steps">${steps}</div>
			</div>
		</section>

		<section>
			<div class="wrap">
				<div class="glass cta reveal">
					<h2>${title(T(O.ctaTitle))}</h2>
					<p class="lead">${fmt(T(O.ctaText))}</p>
					<div class="quotes">${(O.quotes || []).map(q => `<div class="glass quote">${fmt(T(q))}</div>`).join('')}</div>
					<p class="muted">${fmt(T(O.ctaAfter))}</p>
					<div class="actions"><a class="btn primary" href="#kontakt">${pl ? 'Opisz swoją potrzebę' : 'Tell us your challenge'} ${I.arrow}</a></div>
				</div>
			</div>
		</section>

		<section>
			<div class="wrap center">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>${pl ? 'Zespół' : 'Team'}</span>
					<h2>${title(T(O.teamTitle))}</h2>
					<p class="lead">${fmt(T(O.teamText))}</p>
					<div class="chips reveal center-chips">${(O.teamSkills || []).map(c => `<span>${esc(T(c))}</span>`).join('')}</div>
				</div>
			</div>
		</section>
`;
	const fname = (pl ? '' : 'en/') + p.plan;
	return [fname, shell(C, lang, fname, 1, pl ? 'Oferta — Dodos Company' : 'Services — Dodos Company', T(O.seoDescription), body, undefined, APPS_CSS)];
}

/* ------------------------------------------------------------------ aplikacje na zamówienie (podstrona oferty) */
const APPS_CSS = `\n\t<link rel="stylesheet" href="assets/apps.css?v=${ASSET_V}">`;
const APPS = {
	pl: {
		eyebrow: 'Aplikacje na zamówienie', h1: 'Budujemy programy *pod Twoją firmę.*',
		lead: 'Gdy gotowe narzędzie nie pasuje do tego, jak pracujesz, robimy własne. Niżej jeden z naszych programów: Menedżer Ofert dla sprzedawców na Allegro.',
		ask: 'Opisz swój pomysł', see: 'Zobacz program', whatH: 'Co możemy dla Ciebie zbudować',
		what: [
			['code', 'violet', 'Programy na komputer', 'Jedno okno zamiast kilku arkuszy i otwartych kart. Z kontami dla pracowników i historią zmian.'],
			['globe', 'teal', 'Narzędzia w przeglądarce', 'Konfiguratory, kalkulatory i panele, które działają bez instalacji. Przykład: nasz **Konfigurator PC**.', 'Otwórz konfigurator'],
			['bolt', 'blue', 'Połączenia i automatyzacje', 'Łączymy sklep, magazyn, arkusze i serwisy sprzedażowe, żeby nikt nie przepisywał danych ręcznie.'],
		],
		ours: 'Nasz program', name: 'Menedżer Ofert',
		text: 'Program na Windows do prowadzenia sprzedaży na Allegro. Łączysz go ze swoim kontem i sklepem, a potem pracujesz na własnych produktach, cenach i zasadach.',
		zoom: 'Powiększ',
		rows: [
			['magazyn', 1290, 'Magazyn', 'Produkty ze sklepu ze stanem, ceną i liczbą ofert. Od razu widać, czego jeszcze nie wystawiono.'],
			['wystawianie', 1290, 'Wystawianie', 'Zaznaczasz produkty, a program przygotowuje cenę, zdjęcia i opis. Przed wysłaniem pokazuje braki i podgląd.'],
			['oferty', 1290, 'Oferty z kilku kont', 'Jedna lista dla wszystkich kont. Szukasz, edytujesz, kończysz i wznawiasz oferty bez przelogowywania.'],
			['kalkulator', 870, 'Kalkulator marży', 'Liczy, co zostaje po prowizji, dostawie i VAT. Działa też w drugą stronę: podajesz marżę, dostajesz cenę.'],
			['zamowienia', 1290, 'Zamówienia', 'Zamówienia ze wszystkich kont w jednym miejscu, ze statusem i listą rzeczy do spakowania.'],
		],
		demo: 'Produkty, marki, ceny i klienci na zrzutach są zmyślone.',
		fitH: 'Co dopasowujemy do Ciebie', fitP: 'Podstawa jest gotowa, a resztę ustawiamy pod Twoją firmę. Zakres i koszt poznajesz przed startem prac.',
		chips: ['Twoje konta Allegro', 'Twój sklep i magazyn', 'zasady liczenia cen', 'wzory opisów', 'role pracowników', 'logo i kolory'],
		askH: 'Chcesz taki program albo zupełnie inny?', askP: 'Napisz, co dziś robicie ręcznie. Sprawdzimy, czy da się to zamknąć w jednym narzędziu.',
		write: 'Napisz do nas', how: 'Jak pracujemy',
		legal: 'Menedżer Ofert to niezależny program. Nie jesteśmy powiązani z Allegro. Allegro jest znakiem towarowym swojego właściciela.',
		desc: 'Aplikacje i programy na zamówienie dla firm. Zobacz Menedżera Ofert do sprzedaży na Allegro i opisz, czego potrzebujesz.',
		teaserP: 'Robimy programy pod konkretną firmę. Zobacz przykład: Menedżer Ofert do sprzedaży na Allegro.', teaserMore: 'Zobacz aplikacje',
		work: 'Nasza praca', workP: 'Program na Windows, który zbudowaliśmy do sprzedaży na Allegro. Magazyn, wystawianie, oferty z kilku kont, kalkulator marży i zamówienia są w jednym miejscu.', workNote: 'Dane na zrzucie są zmyślone. Program jest niezależny od Allegro.',
	},
	en: {
		eyebrow: 'Custom apps', h1: 'We build software *around your business.*',
		lead: 'When an off-the-shelf tool does not fit the way you work, we make one that does. Below is one of our programs: Offer Manager (Menedżer Ofert) for sellers on Allegro, the Polish marketplace.',
		ask: 'Describe your idea', see: 'See the program', whatH: 'What we can build for you',
		what: [
			['code', 'violet', 'Desktop programs', 'One window instead of several spreadsheets and open tabs. With staff accounts and a change history.'],
			['globe', 'teal', 'Browser tools', 'Configurators, calculators and dashboards that work without installing anything. Example: our **PC Configurator**.', 'Open the configurator'],
			['bolt', 'blue', 'Integrations and automation', 'We connect your shop, warehouse, spreadsheets and sales platforms so that nobody retypes data by hand.'],
		],
		ours: 'Our program', name: 'Offer Manager',
		text: 'A Windows program for running your sales on Allegro. You connect it to your account and shop, then work with your own products, prices and rules.',
		zoom: 'Enlarge',
		rows: [
			['magazyn', 1290, 'Warehouse', 'Products from your shop with stock, price and number of offers. You can see at once what has not been listed yet.'],
			['wystawianie', 1290, 'Listing', 'You select products and the program prepares the price, photos and description. Before sending, it shows what is missing and a preview.'],
			['oferty', 1290, 'Offers from several accounts', 'One list for all accounts. Search, edit, end and resume offers without switching logins.'],
			['kalkulator', 870, 'Margin calculator', 'Works out what is left after commission, delivery and VAT. It also works the other way: enter a margin, get a price.'],
			['zamowienia', 1290, 'Orders', 'Orders from all accounts in one place, with their status and a list of items to pack.'],
		],
		demo: 'The products, brands, prices and customers in the screenshots are made up. The screenshots show the Polish interface.',
		fitH: 'What we adapt to you', fitP: 'The core is ready and we set up the rest for your business. You know the scope and cost before work starts.',
		chips: ['your Allegro accounts', 'your shop and warehouse', 'pricing rules', 'description templates', 'staff roles', 'logo and colours'],
		askH: 'Want a program like this, or something completely different?', askP: 'Tell us what you do by hand today. We will check whether one tool can handle it.',
		write: 'Write to us', how: 'How we work',
		legal: 'Offer Manager is an independent program. We are not affiliated with Allegro. Allegro is a trademark of its owner.',
		desc: 'Custom apps and software for businesses. See Offer Manager for selling on Allegro and tell us what you need.',
		teaserP: 'We make programs for a specific business. See an example: Offer Manager for selling on Allegro.', teaserMore: 'See the apps',
		work: 'Our work', workP: 'A Windows program we built for selling on Allegro. Stock, listing, offers from several accounts, a margin calculator and orders are all in one place.', workNote: 'The data in the screenshot is made up. The program is independent of Allegro.',
	},
};
// zrzut w wersji ciemnej i jasnej (assets/apps.css pokazuje tę, która pasuje do trybu strony); lazy = ukryta wersja się nie pobiera
const appShot = (id, h, alt, sizes, wrap) => ['', '-light'].map(m => {
	const src = `images/apps/menedzer-${id}${m}`;
	return wrap(m ? 'only-light' : 'only-dark', `${src}.webp`, `src="${src}-1080.webp" srcset="${src}-1080.webp 1080w, ${src}.webp 2160w" sizes="${sizes}" width="2160" height="${h}" decoding="async" loading="lazy" alt="${esc(alt)}"`);
}).join('');
function appsTeaser(lang) {
	const L = APPS[lang];
	return `		<section>
			<div class="wrap">
				<a class="glass card app-teaser reveal" href="${PAGES[lang].apps}">
					<div class="body"><h2>${L.eyebrow}</h2><p>${esc(L.teaserP)}</p><span class="more">${L.teaserMore} ${I.arrow}</span></div>
					<div class="app-frame">${appShot('magazyn', 1290, `${L.name}: ${L.rows[0][2]}`, '(max-width: 860px) 88vw, 620px', (c, full, a) => `<img class="${c}" ${a}>`)}</div>
				</a>
			</div>
		</section>

`;
}
// prawdziwa realizacja na stronie głównej (te same zrzuty i teksty co na podstronie aplikacji)
function appsWork(lang) {
	const L = APPS[lang];
	return `		<section id="realizacja">
			<div class="wrap">
				<a class="glass card app-teaser reveal" href="${PAGES[lang].apps}#menedzer">
					<div class="body"><span class="eyebrow glass"><i></i>${L.work}</span><h2>${L.name}</h2><p>${esc(L.workP)}</p><span class="more">${L.see} ${I.arrow}</span><small class="muted">${esc(L.workNote)}</small></div>
					<div class="app-frame">${appShot('magazyn', 1290, `${L.name}: ${L.rows[0][2]}`, '(max-width: 860px) 88vw, 620px', (c, full, a) => `<img class="${c}" ${a}>`)}</div>
				</a>
			</div>
		</section>

`;
}
function appsPage(C, lang) {
	const p = PAGES[lang], L = APPS[lang];
	const what = L.what.map(([icon, color, t, text, more]) => card('span-2', icon, color, t, text, more ? { href: p.pc, more } : {})).join('');
	const rows = L.rows.map(([id, h, t, text]) => `					<li class="app-row reveal"><div class="app-text"><h3>${esc(t)}</h3><p>${esc(text)}</p></div>${appShot(id, h, `${L.name}: ${t}`, '(max-width: 860px) 92vw, 780px', (c, full, a) => `<a class="app-frame ${c}" href="${full}" data-lightbox="${esc(`${L.name}: ${t}`)}" aria-label="${esc(`${L.zoom}: ${t}`)}"><img ${a}></a>`)}</li>`).join('\n');
	const body = `		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>${L.eyebrow}</span>
				<h1 data-split>${title(L.h1)}</h1>
				<p class="lead reveal">${esc(L.lead)}</p>
				<div class="actions center reveal"><a class="btn primary" href="#kontakt">${L.ask} ${I.arrow}</a><a class="btn" href="#menedzer">${L.see}</a></div>
			</div>
		</section>

		<section>
			<div class="wrap">
				<div class="section-head reveal"><h2>${L.whatH}</h2></div>
				<div class="bento">
${what}				</div>
			</div>
		</section>

		<section id="menedzer">
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>${L.ours}</span>
					<h2>${L.name}</h2>
					<p class="lead">${esc(L.text)}</p>
				</div>
				<ul class="app-rows">
${rows}
				</ul>
				<p class="muted app-note">${esc(L.demo)}</p>
			</div>
		</section>

		<section>
			<div class="wrap">
				<div class="glass cta reveal">
					<h2>${L.fitH}</h2>
					<p class="lead">${esc(L.fitP)}</p>
					<div class="chips center-chips">${L.chips.map(c => `<span>${esc(c)}</span>`).join('')}</div>
					<h3 class="app-ask">${esc(L.askH)}</h3>
					<p class="muted">${esc(L.askP)}</p>
					<div class="actions"><a class="btn primary" href="#kontakt">${L.write} ${I.arrow}</a><a class="btn" href="${p.plan}">${L.how}</a></div>
				</div>
				<p class="muted app-note">${esc(L.legal)}</p>
			</div>
		</section>
`;
	const fname = (lang === 'pl' ? '' : 'en/') + p.apps;
	return [fname, shell(C, lang, fname, 1, `${L.eyebrow} — Dodos Company`, L.desc, body, 'images/apps/menedzer-magazyn.webp', APPS_CSS)];
}

/* ------------------------------------------------------------------ fotografia: zdjęcia z panelu (C.photos), każde ze znakiem „© Dodos Company” */
function photoPage(C, lang, IMG) {
	const p = PAGES[lang], pl = lang === 'pl', T = v => tr(v, lang);
	const all = (C.photos || []).filter(g => g.image);
	const items = all.map((g, i) => {
		const cap = T(g.caption) || (pl ? 'Zdjęcie Dodos Company' : 'Photo by Dodos Company');
		const big = IMG[g.image]?.variants?.slice(-1)[0]?.[1] || g.image;
		return `<a href="${esc(big)}" data-lightbox="${esc(cap)}">${imgTag(g.image, cap, { lazy: i > 2, high: i === 0, IMG, sizes: '(max-width: 760px) 46vw, (max-width: 1180px) 46vw, 400px' })}</a>`;
	}).join('\n\t\t\t\t\t');
	const body = `		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>Dodos Company</span>
				<h1 data-split>${pl ? '<span class="grad">Fotografia</span>' : '<span class="grad">Photography</span>'}</h1>
				<p class="lead reveal">${pl ? 'Nasze własne zdjęcia: miasto, architektura i przyroda. Kliknij zdjęcie, żeby je powiększyć.' : 'Our own photos: the city, architecture and nature. Click a photo to enlarge it.'}</p>
			</div>
		</section>
		<section class="tight">
			<div class="wrap">
				<div class="photo-wall protected" data-group data-own>
					${items}
				</div>
				<p class="form-note center copy-note">${pl ? '© Dodos Company. Zdjęcia są chronione prawem autorskim i mają znak wodny. Chcesz użyć któregoś albo zamówić własne? <a href="#kontakt">Napisz do nas</a>.' : '© Dodos Company. The photos are protected by copyright and carry a watermark. Want to use one or order your own? <a href="#kontakt">Write to us</a>.'}</p>
			</div>
		</section>
`;
	const fname = (pl ? '' : 'en/') + p.photo;
	return [fname, shell(C, lang, fname, -1, pl ? 'Fotografia — Dodos Company' : 'Photography — Dodos Company', pl ? 'Zdjęcia Dodos Company: miasto, architektura i przyroda.' : 'Photos by Dodos Company: the city, architecture and nature.', body, all[0]?.image || 'images/collab/siemanek-x-dodos.jpg', '\n\t<meta name="robots" content="index, follow, noai, noimageai">')];
}

/* ------------------------------------------------------------------ modding */
/* ------------------------------------------------------------------ wszystkie mody na stronie (Siemanek + współprace) — jak ogłoszenia z KingMods */
/* odsłony gry: fs25, fs22, fs19, fs17, fs15… — z pola „Wersja gry” w panelu albo z adresu moda na KingMods (…/fs22/mods/…) */
export const gameOf = m => (/^fs\d{2}$/.test(m?.game || '') ? m.game : (/kingmods\.net\/[a-z]{2}\/(fs\d{2})\//.exec(m?.url || '') || [])[1]) || 'fs25';
const gameLogo = g => `https://www.kingmods.net/uploads/games/farming-simulator-${g.slice(2)}/${g}-logo-small.png`;
const gameName = g => 'Farming Simulator ' + g.slice(2);
const gamePage = (g, lang) => lang === 'pl' ? `mody-${g}.html` : `${g}-mods.html`; // każda odsłona ma własną listę, jak na KingMods (/fs22/new-mods)
let GAMES = []; // [{ g, n }] od najnowszej; tylko odsłony, do których mamy mody
const gameTabs = (lang, cur) => GAMES.length < 2 ? '' : `<nav class="km-games" aria-label="${lang === 'pl' ? 'Wersja gry' : 'Game version'}">${GAMES.map(x => `<a href="${gamePage(x.g, lang)}"${x.g === cur ? ' aria-current="page"' : ''} title="${gameName(x.g)}"><img src="${gameLogo(x.g)}" alt="" width="24" height="24" referrerpolicy="no-referrer"><span>${x.g.toUpperCase()}</span><small>${x.n}</small></a>`).join('')}</nav>`;
export const FS25_LOGO = gameLogo('fs25');
const fsBadge = g => `<img class="km-fs" src="${gameLogo(g || 'fs25')}" alt="${(g || 'fs25').toUpperCase()}" width="28" height="28" loading="lazy" referrerpolicy="no-referrer">`;
const brandName = b => String(b?.name || '').replace(/^[\d\s,.]+mods?\s*/i, '').replace(/[\d\s,.]+mods?\s*$/i, '').trim() || b?.slug || '';
const titleOf = m => m.title || ((/\/mods\/\d+\/([a-z0-9-]+)/i.exec(m.url || '') || [])[1] || 'Mod').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
export function allMods(C, details = {}) {
	const M = C.modding, partners = (M.partners || []).filter(x => x.visible !== false && x.name);
	const own = (M.mods || []).filter(m => m.visible !== false).map(m => ({ ...m, author: 'Siemanek', authorKey: 'siemanek', avatar: M.ownAvatar || null }));
	const seen = new Set(own.map(m => kmId(m.url)).filter(Boolean));
	const theirs = partners.flatMap(x => (x.mods || []).filter(m => m.visible !== false && m.url && m.image && !seen.has(kmId(m.url)))
		.map(m => ({ ...m, author: x.name, authorKey: profSlug(x.profile) || 'partner', avatar: (/^images\//.test(x.avatar || '') || /^https:/.test(x.avatar || '') ? x.avatar : x.live?.avatar) || null, partner: true })));
	const now = Date.now(), recent = d => d && now - Date.parse(d) < 30 * 864e5;
	const list = [...own, ...theirs].map(m => {
		const id = modIdOf(m), d = details[id] || {}, c = m.category ? null : catOf(m.categoryEn);
		const cat0 = m.category || { pl: c[0], en: m.categoryEn || c[0] };
		const cat = { pl: cat0.pl, en: catTitle(m.categoryEn || cat0.en) };
		const full = m.dateFull || (m.date ? m.date + 'T12:00:00Z' : '');
		const upd = m.badge === 'upd' || (!m.badge && (m.versions > 1) && recent(full));
		const isNew = !upd && (m.badge === 'new' || (!m.badge && recent(m.first || full)));
		const ed = id ? pageEdit(C, id, d.d || {}) : null;
		const desc = { pl: tr(m.description, 'pl') || ed?.description?.pl || d.pl || '', en: tr(m.description, 'en') || ed?.description?.en || d.en || tr(m.description, 'pl') || '' };
		return { id, url: m.url, ...(gameOf(m) !== 'fs25' ? { game: gameOf(m) } : {}), title: titleOf(m), image: m.image || '', author: m.author, a: m.authorKey, avatar: m.avatar, partner: !!m.partner,
			cat, ck: String(m.categoryEn || cat.en || '').toLowerCase().trim(), ci: catIcon(m.categoryEn || cat.en), type: m.filter || (c ? c[1] : catOf(cat.en)[1]),
			brand: m.brand?.slug ? { slug: m.brand.slug, name: brandName(m.brand), ...(/^https:\/\/www\.kingmods\.net\/uploads\//.test(m.brand.logo || '') ? { logo: m.brand.logo } : {}) } : null,
			dl: Number(m.downloads) || 0, rating: m.rating ?? null, version: m.version || '', date: full, upd: !!upd, isNew: !!isNew, ...trendOf(id, Number(m.downloadsOwn ?? m.downloads) || 0), ...(ed ? { ed } : {}), ...(m.ls ? { ls: m.ls } : {}), ...(m.merged?.length ? { merged: m.merged } : {}),
			desc: { pl: plain(desc.pl).slice(0, 240), en: plain(desc.en).slice(0, 240) } };
	}).sort((a, b) => String(b.date).localeCompare(String(a.date)));
	// zestawy (np. Bjornholm: mapa + budynki + drzewa…): części nie zaśmiecają list, są w środku moda głównego
	const B = bundlesOf(C), have = new Set(list.map(m => String(m.id)));
	for (const m of list) {
		const mainId = B.partOf.get(String(m.id));
		if (mainId && have.has(mainId)) m.in = mainId;
		const bd = B.main.get(String(m.id));
		if (bd) { m.parts = bd.parts.filter(x => have.has(x)); if (bd.wip) m.wip = bd.wip; }
	}
	return list;
}
// zestawy modów z panelu (Modding FS25 → Zestawy): mod główny + części; adresy KingMods albo mod-<id>.html
const bundleId = u => kmId(u) || ((/^mod-(\d+)\.html/.exec(String(u || '')) || [])[1]) || (/^\d+$/.test(String(u || '')) ? String(u) : null);
function bundlesOf(C) {
	const main = new Map(), partOf = new Map();
	for (const b of C.modding?.bundles || []) {
		if (b.visible === false) continue;
		const id = bundleId(b.main); if (!id) continue;
		const parts = (b.parts || []).map(x => bundleId(typeof x === 'string' ? x : x.url)).filter(x => x && x !== id);
		main.set(id, { parts, wip: /^[a-z0-9-]+\.html$/.test(b.wip || '') && !(C.modding?.wip || []).some(w => w.visible === false && wipFile('pl', w) === b.wip) ? b.wip : '' });
		for (const x of parts) partOf.set(x, id);
	}
	return { main, partOf };
}
// mody wyróżnione w „Co nowego na farmie” (projekt prowadzi do mod-<id>.html) — nie powtarzamy ich w „Najnowszych modach”
const featuredIds = C => new Set((C.modding?.projects || []).filter(x => x.visible !== false).map(x => (/^mod-(\d+)\.html/.exec(x.url || '') || [])[1]).filter(Boolean));
const relTime = (iso, lang) => {
	const t = Date.parse(iso); if (!t) return '';
	const pl = lang === 'pl', s = Math.max(0, (Date.now() - t) / 1000);
	const pf = (n, one, few, many) => n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? few : many;
	if (s < 3600) { const n = Math.max(1, Math.round(s / 60)); return pl ? `${n} ${pf(n, 'minutę', 'minuty', 'minut')} temu` : `${n} minute${n > 1 ? 's' : ''} ago`; }
	if (s < 86400) { const n = Math.round(s / 3600); return pl ? `${n} ${pf(n, 'godzinę', 'godziny', 'godzin')} temu` : `${n} hour${n > 1 ? 's' : ''} ago`; }
	if (s < 7 * 86400) { const n = Math.round(s / 86400); return pl ? (n === 1 ? 'wczoraj' : `${n} dni temu`) : (n === 1 ? 'yesterday' : `${n} days ago`); }
	return new Date(t).toLocaleDateString(pl ? 'pl-PL' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Warsaw' });
};
const starsHtml = r => r == null ? '' : `<span class="km-stars" role="img" aria-label="${Number(r).toFixed(1)} / 5">${[1, 2, 3, 4, 5].map(i => `<i class="${r >= i - .25 ? 'f' : r >= i - .75 ? 'h' : ''}"></i>`).join('')}</span>`;
// karta jak na KingMods: zdjęcie 16:9, tytuł na zdjęciu, pobrania, gwiazdki, czas; u nas jeszcze autor
function kmCard(m, lang, IMG, first = 0) { // first: 2 = pierwsza karta listy (wysoki priorytet), 1 = widoczna od razu (bez lazy)
	const pl = lang === 'pl';
	return `<a class="km-card" href="${m.id ? `mod-${m.id}.html` : esc(safeUrl(m.url))}"${m.id ? ` data-mod="${m.id}"` : ' target="_blank" rel="noopener noreferrer"'} data-a="${esc(m.a)}">
						${imgTag(m.image, m.title, { lazy: !first, high: first === 2, IMG, sizes: '(max-width: 760px) 92vw, 560px', cls: 'km-img' })}
						${fsBadge(m.game)}
						<span class="km-shade">
							<span class="km-tags">${m.upd ? `<span class="km-badge upd">${I.refresh} ${pl ? 'Zaktualizowano' : 'Updated'}</span>` : m.isNew ? `<span class="km-badge new">${pl ? 'Nowość' : 'New'}</span>` : ''}<span class="km-by${m.partner ? ' partner' : ''}">${esc(m.author)}</span></span>
							${m.parts?.length ? `<span class="km-badge set">${pl ? `Zestaw · ${m.parts.length + 1} części` : `Bundle · ${m.parts.length + 1} parts`}</span>` : ''}<b class="km-title">${esc(m.title)}</b>
							<span class="km-meta"><span class="km-dl">${I.dl || '⬇'} ${num(m.dl, lang)}</span>${starsHtml(m.rating)}<time datetime="${esc(m.date)}">${relTime(m.date, lang)}</time></span>
						</span>
					</a>`;
}
// pasek kategorii pod wyszukiwarką, jak na KingMods: „Nowe” + najczęstsze kategorie → katalog z filtrem
let CATBAR = { pl: '', en: '' };
const buildCatBar = (C, lang) => {
	const pl = lang === 'pl', p = PAGES[lang], cnt = new Map();
	for (const m of allMods(C, DETAILS)) if (m.ck && !m.in && !m.game) { const e = cnt.get(m.ck) || { n: 0, m }; e.n++; cnt.set(m.ck, e); }
	const top = [...cnt.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 9);
	const name = (k, m) => pl ? (CAT_EN[k]?.[0] || m.cat?.pl || k) : catTitle(m.cat?.en || k);
	const item = (href, label, icon, n) => `<a class="km-cat glass" href="${href}">${icon}<span>${esc(label)}</span>${n ? `<small>${n}</small>` : ''}</a>`;
	return `
				<nav class="km-cats" aria-label="${pl ? 'Kategorie modów' : 'Mod categories'}">
					${item(p.mods, pl ? 'Nowe' : 'New', `<i class="km-cat-new" aria-hidden="true">✦</i>`, 0)}
					${(C.modding?.wip || []).some(w => w.visible !== false) ? item(p.wip, pl ? 'W budowie' : 'In progress', `<i class="km-cat-new wip" aria-hidden="true">⚙</i>`, 0) : ''}
					${(C.modding?.tools || []).length ? item(p.tools, pl ? 'Narzędzia' : 'Tools', `<i class="km-cat-new tools" aria-hidden="true">${I.code}</i>`, 0) : ''}
					${GAMES.filter(x => x.g !== 'fs25').map(x => item(gamePage(x.g, lang), x.g.toUpperCase(), `<img src="${gameLogo(x.g)}" alt="" width="22" height="22" loading="lazy" referrerpolicy="no-referrer">`, x.n)).join('')}
					${top.map(([k, e]) => item(`${p.mods}?${pl ? 'kategoria' : 'category'}=${encodeURIComponent(k)}`, name(k, e.m), e.m.ci ? `<img src="${esc(e.m.ci)}" alt="" width="22" height="22" loading="lazy" referrerpolicy="no-referrer">` : '', e.n)).join('\n\t\t\t\t\t')}
				</nav>`;
};
const modTop = lang => `				<div class="km-top">
					${searchBox(lang, 'wide')}
				</div>${CATBAR[lang] || ''}`;
// wyszukiwarka jak na KingMods: pole z podpowiedziami (działa w assets/mods-browser.js)
// rozsuwane menu producentów w polu wyszukiwania (jak „All brands” na KingMods) → katalog z filtrem marki
let BRANDS = [];
const brandMenu = lang => {
	if (!BRANDS.length) return '';
	const pl = lang === 'pl', p = PAGES[lang];
	return `<details class="km-brands">
						<summary aria-label="${pl ? 'Producenci — wybierz' : 'Brands — choose'}"><span>${pl ? 'Producenci' : 'Brands'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>
						<div class="km-brands-panel" role="menu">
							${BRANDS.map(b => `<a role="menuitem" href="${p.mods}?${pl ? 'marka' : 'brand'}=${encodeURIComponent(b.slug)}">${b.logo ? `<img src="${esc(b.logo)}" alt="" width="28" height="28" loading="lazy" referrerpolicy="no-referrer">` : '<i></i>'}<span>${esc(b.name)}</span><small>${b.n}</small></a>`).join('')}
						</div>
					</details>`;
};
const searchBox = (lang, cls = '') => `<form class="km-search ${cls}" action="${PAGES[lang].mods}" method="get" role="search" data-ms>
					${brandMenu(lang)}
					<input type="search" name="q" placeholder="${lang === 'pl' ? 'Szukaj modów…' : 'Search mods...'}" autocomplete="off" aria-label="${lang === 'pl' ? 'Szukaj modów' : 'Search mods'}" role="combobox" aria-autocomplete="list" aria-expanded="false">
					<button type="button" class="km-clear" aria-label="${lang === 'pl' ? 'Wyczyść' : 'Clear'}" hidden>×</button>
					<button type="submit" class="km-go" aria-label="${lang === 'pl' ? 'Szukaj' : 'Search'}">${I.search || '⌕'}</button>
					<div class="km-suggest" role="listbox" hidden></div>
				</form>`;
const creatorChips = (C, lang, active = 'all') => {
	const pl = lang === 'pl', partners = (C.modding.partners || []).filter(x => x.visible !== false && x.name);
	if (!partners.length) return '';
	const list = [['all', pl ? 'Wszyscy twórcy' : 'All creators', null], ['siemanek', 'Siemanek', C.modding.ownAvatar], ...partners.map(x => [profSlug(x.profile) || 'partner', x.name, (/^images\/|^https:/.test(x.avatar || '') ? x.avatar : x.live?.avatar)])];
	return `<div class="filters authors glass reveal" role="group" aria-label="${pl ? 'Twórca' : 'Creator'}">${list.map(([k, n, av]) => `<button type="button" data-a="${esc(k)}"${k === active ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${/^https:\/\//.test(av || '') ? `<img src="${esc(av)}" alt="" width="20" height="20" loading="lazy" referrerpolicy="no-referrer">` : ''}${esc(n)}</button>`).join('')}</div>`;
};

function modCard(m, lang, IMG) {
	const T = v => tr(v, lang), pl = lang === 'pl';
	if (!m.title) { const sl = (/\/mods\/\d+\/([a-z0-9-]+)/i.exec(m.url || '') || [])[1] || 'Mod'; m = { ...m, title: sl.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) }; }
	if (!m.category && m.categoryEn) { const c = catOf(m.categoryEn); m = { ...m, category: { pl: c[0], en: m.categoryEn }, filter: m.filter || c[1] }; }
		const chip = m.badge && TAGS[m.badge] ? `<span class="chip tl ${m.badge}"><i></i>${T(TAGS[m.badge][1])}</span>` : '';
		const stars = m.rating != null ? `<span class="chip br" title="${pl ? 'Średnia ocena na KingMods' : 'Average rating on KingMods'}">★ ${Number(m.rating).toFixed(1)}</span>` : '';
		// opis tylko prawdziwy — bez sztucznego „<kategoria> do Farming Simulator 25.”, które powtarzało kategorię z góry karty
		const desc = T(m.description);
		const by = m.author ? `<span class="by${m.partner ? ' partner' : ''}">${pl ? 'Autor' : 'By'}: <b>${esc(m.author)}</b></span>` : '';
		return `					<a class="glass card media-card reveal" data-cat="${esc(m.filter || 'tractor')}"${m.authorKey ? ` data-a="${esc(m.authorKey)}"` : ''}${catKey(m) ? ` data-k="${esc(catKey(m))}"` : ''}${m.brand?.slug ? ` data-b="${esc(m.brand.slug)}"` : ''}${modIdOf(m) ? ` data-mod="${modIdOf(m)}" href="mod-${modIdOf(m)}.html"` : ` href="${esc(safeUrl(m.url))}" target="_blank" rel="noopener noreferrer"`}>
						<div class="media">${imgTag(m.image, m.title, { lazy: true, IMG, sizes: '(max-width: 760px) 92vw, (max-width: 1180px) 46vw, 380px' })}${chip}<span class="chip bl">⬇ ${num(m.downloads, lang)}</span>${stars}</div>
						<div class="body">
							<div class="meta"><span>${esc(catName(m, lang) || T(m.category))}</span><span>·</span><span>${dateFmt(m.date)}</span>${m.version ? `<span>·</span><span>v${esc(m.version)}</span>` : ''}</div>
							${by}<h3>${esc(m.title)}</h3>
							${desc ? `<p>${fmt(desc)}</p>` : ''}

						</div>
					</a>
`;
}
/* współpracujący twórcy: karta z profilem, linkami i wybranymi modami */
// na stronie współprac tylko najnowsze mody każdego twórcy (przy ponad 100 modach strona ładowałaby się bardzo długo); resztę pokazuje katalog z filtrem
const PARTNER_SHOW = 6;
function partnerCards(M, lang, IMG) {
	const pl = lang === 'pl', T = v => tr(v, lang);
	const list = (M.partners || []).filter(p => p.visible !== false && p.name);
	const httpsOnly = u => /^https:\/\//i.test(u || '') ? u : '';
	const cards = list.map(p => {
		const L = p.live || {}, ms = (p.mods || []).filter(m => m.url && m.visible !== false);
		const dls = ms.reduce((a, m) => a + (Number(m.downloads) || 0), 0);
		// ręcznie ustawione w panelu ma pierwszeństwo przed danymi z KingMods (zdjęcie wgrane do panelu albo link)
		const avatar = (/^images\//.test(p.avatar || '') ? p.avatar : httpsOnly(p.avatar)) || L.avatar;
		const yt = httpsOnly(p.youtube) || L.youtube;
		const support = httpsOnly(p.support);
		const refs = (p.links || []).filter(r => httpsOnly(r.url) && T(r.label));
		const stats = [
			L.subscribers != null ? [num(L.subscribers, lang), pl ? 'subskrybentów' : 'subscribers'] : null,
			L.modsCount != null ? [num(L.modsCount, lang), pl ? 'modów na KingMods' : 'mods on KingMods'] : null,
			dls ? [num(dls, lang), pl ? 'pobrań wybranych modów' : 'downloads of featured mods'] : null,
		].filter(Boolean);
		return `				<article class="glass card partner reveal" id="${esc(profSlug(p.profile) || 'partner')}">
					<div class="partner-head">
						${avatar ? `<img class="partner-avatar" src="${esc(avatar)}" alt="" width="96" height="96" loading="lazy" referrerpolicy="no-referrer">` : `<div class="partner-avatar empty">${esc((p.name || '?').slice(0, 1))}</div>`}
						<div class="partner-id">
							<span class="eyebrow glass"><i></i>${pl ? 'Oficjalna współpraca' : 'Official collab'}</span>
							<h2>${esc(p.name)} <span class="x" aria-hidden="true">×</span> <span class="partner-with">Dodos Company</span></h2>
							${T(p.intro) ? `<p>${fmt(T(p.intro))}</p>` : ''}
						</div>
					</div>
					${stats.length ? `<div class="partner-stats">${stats.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>` : ''}
					<div class="actions">
						${httpsOnly(p.profile) ? ext(p.profile, 'KingMods ' + I.ext, 'btn primary') : ''}
						${yt ? ext(yt, 'YouTube ' + I.ext, 'btn') : ''}
						${refs.map(r => ext(r.url, esc(T(r.label)) + ' ' + I.ext, 'btn')).join('')}
						${support ? ext(support, `${I.heart} ${pl ? 'Wesprzyj twórcę' : 'Support the creator'}`, 'btn support') : ''}
					</div>
					${ms.length ? `<div class="mods partner-mods">
${[...ms.filter(m => m.pinned), ...[...ms.filter(m => !m.pinned)].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))].slice(0, Math.max(PARTNER_SHOW, ms.filter(m => m.pinned).length)).map(m => modCard(m, lang, IMG)).join('')}					</div>` : ''}
					<div class="actions center"><a class="btn" href="${PAGES[lang].mods}?${pl ? 'tworca' : 'creator'}=${esc(profSlug(p.profile) || 'partner')}">${pl ? `Wszystkie mody ${esc(p.name)} na naszej stronie` : `All mods by ${esc(p.name)} on our site`}${ms.length > PARTNER_SHOW ? ` (${ms.length})` : ''} ${I.arrow}</a></div>
				</article>
`;
	}).join('');
	return cards;
}
function modding(C, lang, IMG) {
	const p = PAGES[lang], M = C.modding, S = C.settings, T = v => tr(v, lang), pl = lang === 'pl';
	const st = modStats(C), sep = pl ? ' ' : ',';
	// wszystkie mody razem: Siemanek + współpracujący twórcy (z dopiskiem autora), od najnowszych
	const partners = (M.partners || []).filter(x => x.visible !== false && x.name);
	const own = (M.mods || []).filter(m => m.visible !== false).map(m => ({ ...m, author: partners.length ? 'Siemanek' : '', authorKey: 'siemanek' }));
	const seenIds = new Set(own.map(m => kmId(m.url)).filter(Boolean));
	const theirs = partners.flatMap(x => (x.mods || []).filter(m => m.visible !== false && m.url && m.image && !seenIds.has(kmId(m.url)))
		.map(m => ({ ...m, author: x.name, authorKey: profSlug(x.profile) || 'partner', partner: true })));
	const mixed = [...own, ...theirs].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
	const feat = featuredIds(C), catalogAll = allMods(C, DETAILS).filter(m => !m.in), latest = catalogAll.filter(m => !feat.has(String(m.id))).slice(0, 12);
	// statystyki łączne dla wszystkich twórców
	const allSubs = (Number(M.subscribers) || 0) + partners.reduce((a, x) => a + (Number(x.live?.subscribers) || 0), 0);
	const allCount = st.count + partners.reduce((a, x) => a + (Number(x.live?.modsCount) || (x.mods || []).length), 0);
	const allDl = mixed.reduce((a, m) => a + (Number(m.downloads) || 0), 0);
	const projects = (M.projects || []).filter(x => x.visible !== false).map((x, i) => {
		const k = TAGS[x.status] ? x.status : 'new';
		const media = `<div class="media">${imgTag(x.image, plain(T(x.title)), { IMG })}${T(x.chip) ? `<span class="chip lens tl ${k}"><i></i>${esc(T(x.chip))}</span>` : ''}${T(x.imageLabel) ? `<span class="chip lens bl">${esc(T(x.imageLabel))}</span>` : ''}</div>`;
		const bodyH = `<div class="body">
						<span class="tag ${k}">${esc(T(x.tag))}</span>
						<h3>${fmt(T(x.title))}</h3>
						<p>${fmt(T(x.text))}</p>
						${x.url ? `<div class="actions">${/^[a-z0-9-]+\.html(#[a-z0-9-]*)?$/i.test(x.url) ? `<a class="${x.primary ? 'btn primary' : 'btn'}" href="${esc(x.url)}">${esc(T(x.button) || (pl ? 'Zobacz' : 'View'))} ${I.arrow}</a>` : ext(safeUrl(x.url), esc(T(x.button) || (pl ? 'Zobacz' : 'View')) + ' ' + I.ext, x.primary ? 'btn primary' : 'btn')}</div>` : ''}
					</div>`;
		return i % 2 === 0
			? `				<div class="glass card feature media-card reveal">\n					${media}\n					${bodyH}\n				</div>`
			: `				<div class="glass card feature media-card reveal flip">\n					${bodyH}\n					${media}\n				</div>`;
	}).join('\n');
	const all = sortedGallery(M);
	const gal = all.slice(0, 9).map(g => galItem(g, IMG, lang)).join('');
	const body = `		<section class="mods-bar"><div class="wrap">
${modTop(lang)}
		</div></section>
		<section class="page-hero">
			<div class="wrap">
				<div class="glass collab">
					<span class="eyebrow glass"><i></i>${pl ? 'Oficjalna współpraca' : 'Official collab'}</span>
					<div class="collab-logos">
						${imgTag('images/brand/siemanek-logo.png', 'Siemanek', { cls: 'siem', IMG, sizes: '(max-width: 760px) 80vw, 440px', high: true })}
						<span class="x" aria-hidden="true">×</span>
						<div class="dodo"><img src="images/brand/dodo-logo.png" alt=""><b>DODOS COMPANY</b></div>
					</div>
					<h1 class="sr-only">${pl ? 'Modding gier — Siemanek × Dodos Company' : 'Game modding — Siemanek × Dodos Company'}</h1>
					<p class="lead">${fmt(T(M.lead))}</p>
					<div class="actions">
						${ext(S.kingmodsProfile, 'KingMods ' + I.ext, 'btn primary')}
						${ext(S.modsfireProfile, 'ModsFire ' + I.ext, 'btn')}
						${ext(ytUrl(C), `${I.play} YouTube`, 'btn yt')}
						${S.paypal && /^https:\/\/(www\.)?paypal\.(com|me)\//i.test(S.paypal) ? ext(S.paypal, `${I.heart} ${pl ? 'Wesprzyj przez PayPal' : 'Support on PayPal'}`, 'btn support') : ''}
					</div>
					${partners.length || T(M.orders?.title) ? `<div class="actions collab-more">${T(M.orders?.title) ? `<a class="btn" href="#${pl ? 'zlecenia' : 'orders'}">${pl ? 'Zamów mod' : 'Order a mod'} ${I.arrow}</a>` : ''}${partners.length ? `<a class="btn more-collabs" href="${p.collab}">${I.users || ''} ${pl ? 'Więcej współprac' : 'More collabs'} <span class="n">${partners.length}</span> ${I.arrow}</a>` : ''}</div>` : ''}
					<p class="sub">${esc(M.subline)}</p>
				</div>
			</div>
		</section>

		<section class="tight">
			<div class="wrap">
				<div class="stats">
					<div class="glass stat reveal"><b data-count="${allCount}">${allCount}</b><span>${pl ? 'modów na KingMods' : 'mods on KingMods'}${partners.length ? (pl ? ' (wszyscy twórcy)' : ' (all creators)') : ''}</span></div>
					<div class="glass stat reveal"><b data-count="${allDl}" data-sep="${sep}">${num(allDl, lang)}</b><span>${partners.length ? (pl ? 'pobrań modów z tej strony' : 'downloads of mods listed here') : (pl ? 'pobrań na KingMods' : 'downloads on KingMods')}</span></div>
					${partners.length ? statCell(partners.length + 1, pl ? 'twórców we współpracy' : 'creators working together', lang) : ''}
					${statCell(partners.length ? allSubs : M.subscribers, partners.length ? (pl ? 'subskrybentów łącznie' : 'subscribers in total') : (pl ? 'subskrybentów' : 'subscribers'), lang)}
				</div>
			</div>
		</section>

		<section>
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>${pl ? 'Najnowsze projekty' : 'Latest projects'}</span>
					<h2>${title(T(M.projectsTitle))}</h2>
				</div>
${projects}
			</div>
		</section>

		<section id="${pl ? 'mody' : 'mods'}" data-latest>
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>KingMods</span>
					<h2>${pl ? 'Najnowsze mody' : 'Latest mods'}</h2>
				</div>
				${gameTabs(lang)}
				${creatorChips(C, lang)}
				<div class="km-grid" data-grid>
					${latest.map(m => kmCard(m, lang, IMG)).join('\n\t\t\t\t\t')}
				</div>
				<div class="actions center km-more reveal"><a class="btn primary" href="${p.mods}" data-more>${pl ? 'Więcej — wszystkie mody FS25' : 'More — all FS25 mods'} <span class="n">${catalogAll.filter(m => gameOf(m) === 'fs25').length}</span> ${I.arrow}</a></div>
				<p class="form-note center">${pl ? 'Stan na' : 'As of'} ${dateFmt(M.updated)}</p>
			</div>
		</section>


		<section>
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>${pl ? 'Galeria' : 'Gallery'}</span>
					<h2>${title(T(M.galleryTitle))}</h2>
				</div>
				<div class="gallery protected" data-group>${gal}</div>
				<p class="form-note center copy-note">${copyNote(lang)}</p>
				${all.length > 9 ? `<div class="actions center reveal"><a class="btn primary" href="${p.gal}">${pl ? `Zobacz całą galerię (${all.length})` : `See the full gallery (${all.length})`} ${I.arrow}</a></div>` : ''}
			</div>
		</section>
${T(M.orders?.title) ? `
		<section id="${pl ? 'zlecenia' : 'orders'}">
			<div class="wrap">
				<div class="glass card collab-join reveal">
					<h2>${title(T(M.orders.title))}</h2>
					<p>${fmt(T(M.orders.text))}</p>
					<div class="actions center"><a class="btn primary" href="${p.mcontact}?temat=${encodeURIComponent(pl ? 'Zlecenie na mod' : 'Mod commission')}#kontakt">${pl ? 'Opisz swój mod' : 'Describe your mod'} ${I.arrow}</a></div>
				</div>
			</div>
		</section>
` : ''}${modSheet(lang)}`;
	const fname = (pl ? '' : 'en/') + p.mod;
	const L = IMG['images/brand/siemanek-logo.png'];
	const head = `
	<link rel="preconnect" href="${K}">
	<script src="assets/mod-sheet.js?v=${ASSET_V}" defer></script>
	<script src="assets/mods-browser.js?v=${ASSET_V}" defer></script>` + (L ? `
	<link rel="preload" as="image" href="${L.variants[L.variants.length - 1][1]}" imagesrcset="${L.variants.map(([w, f]) => `${f} ${w}w`).join(', ')}" imagesizes="(max-width: 760px) 80vw, 440px" fetchpriority="high">` : '');
	const desc = fill(plain(T(M.seoDescription)), C, lang);
	return [fname, shell(C, lang, fname, 'mods', pl ? 'Modding FS25 — Siemanek × Dodos Company' : 'FS25 Modding — Siemanek × Dodos Company', desc, body, 'images/collab/siemanek-x-dodos.jpg', head)];
}
/* ------------------------------------------------------------------ wszystkie mody: kopia „New FS25 Mods” z KingMods (strony po 12, filtry, sortowanie, wyszukiwarka) */
function modsPage(C, lang, IMG, game = 'fs25') {
	const G = game.toUpperCase();
	const p = { ...PAGES[lang], mods: gamePage(game, lang) }, pl = lang === 'pl', all = allMods(C, DETAILS).filter(m => !m.in && gameOf(m) === game), PER = 12, pages = Math.max(1, Math.ceil(all.length / PER));
	const top = [...all].sort((a, b) => b.dl - a.dl).slice(0, 6);
	const tally = (key, name) => { const mp = new Map(); for (const m of all) { const k = key(m); if (!k) continue; const e = mp.get(k) || { k, name: name(m), n: 0 }; e.n++; mp.set(k, e); } return [...mp.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, lang)); };
	const pics = {};
	for (const m of all) { if (m.avatar) pics['a:' + m.a] = m.avatar; if (m.brand?.logo) pics['b:' + m.brand.slug] = m.brand.logo; if (m.ci) pics['k:' + m.ck] = m.ci; }
	const groups = [
		['a', pl ? 'Twórcy' : 'Creators', tally(m => m.a, m => m.author)],
		['k', pl ? 'Kategorie' : 'Categories', tally(m => m.ck, m => pl ? (CAT_EN[m.ck]?.[0] || m.cat.pl) : (m.cat.en || m.ck))],
		['b', pl ? 'Marki' : 'Brands', tally(m => m.brand?.slug, m => m.brand?.name)],
	].filter(g => g[2].length > 1);
	const pic = (k, v) => pics[k + ':' + v] ? `<img class="km-pic${k === 'b' ? ' logo' : k === 'k' ? ' cat' : ''}" src="${esc(pics[k + ':' + v])}" alt="" width="24" height="24" loading="lazy" referrerpolicy="no-referrer">` : '';
	const pagination = n => `<nav class="km-pages" aria-label="${pl ? 'Strony' : 'Pages'}">${Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map(i => i === n ? `<span aria-current="page">${i}</span>` : `<a href="${p.mods}?page=${i}" data-page="${i}">${i}</a>`).join('')}${pages > 7 ? `<span class="dots">…</span><a href="${p.mods}?page=${pages}" data-page="${pages}">${pages}</a>` : ''}${n < pages ? `<a class="next" href="${p.mods}?page=${n + 1}" data-page="${n + 1}" aria-label="${pl ? 'Następna strona' : 'Next page'}">${I.chevR}</a>` : ''}</nav>`;
	const body = `		<section class="km-page" data-catalog data-game="${game}" data-per="${PER}">
			<div class="wrap">
${modTop(lang)}
				<div class="km-layout">
					<div class="km-main">
						${gameTabs(lang, game)}
						<div class="km-head">
							<h1 data-title>${pl ? `Nowe mody ${G}` : `New ${G} Mods`}</h1>
							<span class="km-pill" data-pill>${pl ? 'Strona 1' : 'Page 1'}</span>
						</div>
						<div class="km-active" data-active hidden></div>
						<div class="km-grid" data-grid>
							${all.slice(0, PER).map((m, i) => kmCard(m, lang, IMG, i === 0 ? 2 : i < 2 ? 1 : 0)).join('\n\t\t\t\t\t\t\t')}
						</div>
						<p class="mods-empty center muted" data-empty hidden>${pl ? 'Nic nie znaleziono. Spróbuj innych słów albo wyczyść filtry.' : 'Nothing found. Try other words or clear the filters.'} <button type="button" class="link-btn" data-reset>${pl ? 'Wyczyść filtry' : 'Clear filters'}</button></p>
						<div data-pages>${pages > 1 ? pagination(1) : ''}</div>
					</div>
					<aside class="km-side"><details class="km-filters"><summary class="btn">${pl ? 'Filtry i sortowanie' : 'Filters & sorting'}</summary><div class="km-side-in">
						<div class="km-box glass">
							<h2>${pl ? 'Sortuj' : 'Sort by'}</h2>
							<div class="km-sort" role="group">
								<button type="button" data-sort="rel" hidden>${pl ? 'Trafność' : 'Relevance'}</button>
								<button type="button" data-sort="new" class="on">${pl ? 'Najnowsze' : 'Newest'}</button>
								<button type="button" data-sort="old">${pl ? 'Najstarsze' : 'Oldest'}</button>
								<button type="button" data-sort="top">${pl ? 'Popularne' : 'Popular'}</button>
								<button type="button" data-sort="trend">${pl ? 'Na czasie' : 'Trending'}</button>
								<button type="button" data-sort="rate">${pl ? 'Ocena' : 'Rating'}</button>
							</div>
						</div>
						${groups.map(([k, label, list]) => `<div class="km-box glass">
							<h2>${label}</h2>
							<ul class="km-checks">${list.map(x => `<li><label><input type="checkbox" data-f="${k}" value="${esc(x.k)}">${pic(k, x.k)}<span>${esc(x.name)}</span><em>${x.n}</em></label></li>`).join('')}</ul>
						</div>`).join('\n\t\t\t\t\t\t')}
						</div></details>
						<div class="km-box glass km-popular">
							<h2>${pl ? 'Najpopularniejsze' : 'Most popular'}</h2>
							<ul class="km-top-list">${top.map(m => `<li><a href="${m.id ? `mod-${m.id}.html` : esc(safeUrl(m.url))}"${m.id ? ` data-mod="${m.id}"` : ' target="_blank" rel="noopener noreferrer"'}><img src="${esc(IMG[m.image]?.variants?.[0]?.[1] || m.image)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span><b>${esc(m.title)}</b><small>${I.dl} ${num(m.dl, lang)} ${starsHtml(m.rating)}</small></span></a></li>`).join('')}</ul>
						</div>
					</aside>
				</div>
			</div>
		</section>
${modSheet(lang)}`;
	const fname = (pl ? '' : 'en/') + p.mods;
	const head = `
	<link rel="preconnect" href="${K}">
	<script src="assets/mod-sheet.js?v=${ASSET_V}" defer></script>
	<script src="assets/mods-browser.js?v=${ASSET_V}" defer></script>`;
	return [fname, shell(C, lang, fname, 'mods', pl ? `Mody ${G} — Siemanek × Dodos Company` : `${G} mods — Siemanek × Dodos Company`,
		pl ? `Wszystkie mody do ${gameName(game)} na naszej stronie (${all.length}) — Siemanek i twórcy, z którymi współpracujemy. Szukaj, filtruj i pobieraj.` : `All ${gameName(game)} mods on our site (${all.length}) — Siemanek and the creators we work with. Search, filter and download.`, body, 'images/collab/siemanek-x-dodos.jpg', head)];
}
/* ------------------------------------------------------------------ współprace: osobny profil każdego twórcy */
function collabPage(C, lang, IMG) {
	const p = PAGES[lang], M = C.modding, pl = lang === 'pl';
	const list = (M.partners || []).filter(x => x.visible !== false && x.name);
	const body = `		<section class="mods-bar"><div class="wrap">
${modTop(lang)}
		</div></section>
		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>Siemanek × Dodos Company</span>
				<h1 data-split>${pl ? 'Nasze <span class="grad">współprace</span>' : 'Our <span class="grad">collabs</span>'}</h1>
				<p class="lead reveal">${pl ? 'Twórcy modów do Farming Simulator 25, z którymi współpracujemy. Każdy ma tu swój profil, linki i wybrane mody — kliknij mod, żeby zobaczyć szczegóły.' : 'Farming Simulator 25 modders we work with. Each one has a profile, links and featured mods here — click a mod for details.'}</p>
			</div>
		</section>
		<section class="tight">
			<div class="wrap">
${list.length ? partnerCards(M, lang, IMG) : `				<p class="center muted">${pl ? 'Wkrótce.' : 'Coming soon.'}</p>`}
				<div class="glass card collab-join reveal">
					<h2>${pl ? 'Robisz mody? <span class="grad">Dołącz</span>' : 'Making mods? <span class="grad">Join us</span>'}</h2>
					<p>${pl ? 'Dostajesz własny profil na tej stronie, podglądy i ikony modów, interaktywny podgląd 3D pojazdów i film na YouTube.' : 'You get your own profile here, mod previews and icons, an interactive 3D preview of your vehicles and a YouTube video.'}</p>
					<div class="actions center"><a class="btn primary" href="${p.mcontact}?temat=${encodeURIComponent(pl ? 'Współpraca — mody FS25' : 'Collab — FS25 mods')}#kontakt">${pl ? 'Napisz do nas' : 'Get in touch'} ${I.arrow}</a></div>
				</div>
			</div>
		</section>
${modSheet(lang)}`;
	const fname = (pl ? '' : 'en/') + p.collab;
	const head = `
	<link rel="preconnect" href="${K}">
	<script src="assets/mod-sheet.js?v=${ASSET_V}" defer></script>
	<script src="assets/mods-browser.js?v=${ASSET_V}" defer></script>`;
	const names = list.map(x => x.name).join(', ');
	return [fname, shell(C, lang, fname, 'mods', pl ? 'Współprace FS25 — Siemanek × Dodos Company' : 'FS25 collabs — Siemanek × Dodos Company',
		pl ? `Twórcy modów FS25, z którymi współpracujemy${names ? ': ' + names : ''}.` : `FS25 modders we work with${names ? ': ' + names : ''}.`, body, 'images/collab/siemanek-x-dodos.jpg', head)];
}
/* ------------------------------------------------------------------ galeria */
// najnowsze na górze: data modyfikacji pliku (taken), a bez niej kolejność z panelu
export function sortedGallery(M) {
	return (M.gallery || []).filter(g => g.image && g.visible !== false).map((g, i) => ({ g, i }))
		.sort((a, b) => (b.g.taken || '').localeCompare(a.g.taken || '') || a.i - b.i).map(x => x.g);
}
function galItem(g, IMG, lang, i = 99) {
	const v = IMG[g.image]?.variants;
	const big = v && v.length ? v[v.length - 1][1] : g.image; // do podglądu największy wariant WebP zamiast ciężkiego oryginału
	const when = g.taken ? dateFmt(g.taken.slice(0, 10)) : '';
	const wm = !!IMG[g.image]?.wm; // znak wodny wtopiony w plik; bez niego logo Siemanek leży nad zdjęciem
	const cls = [i > 2 ? 'reveal' : '', wm ? '' : 'wm-over'].filter(Boolean).join(' ');
	return `<a${cls ? ` class="${cls}"` : ''} href="${esc(big)}" data-lightbox="${esc(g.caption || '')}"${when ? ` data-date="${esc(when)}"` : ''}${wm ? '' : ' data-wm="0"'}>${imgTag(g.image, g.caption || '', { lazy: i > 2, high: i === 0, IMG, extra: 'data-g', sizes: '(max-width: 760px) 48vw, (max-width: 1180px) 46vw, 400px' })}<span class="chip bl" aria-hidden="true">${esc(g.caption || '')}</span></a>`;
}
function galleryPage(C, lang, IMG) {
	const p = PAGES[lang], M = C.modding, T = v => tr(v, lang), pl = lang === 'pl';
	const all = sortedGallery(M);
	const body = `		<section class="mods-bar"><div class="wrap">
${modTop(lang)}
		</div></section>
		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>Siemanek × Dodos Company</span>
				<h1 data-split>${pl ? 'Galeria <span class="grad">FS25</span>' : '<span class="grad">FS25</span> gallery'}</h1>
				<p class="lead reveal">${pl ? `${all.length} ${all.length === 1 ? 'zdjęcie' : 'zdjęć'} z naszych modów — od najnowszych. Kliknij zdjęcie, a potem przewijaj strzałkami.` : `${all.length} shots from our mods — newest first. Click a photo and browse with the arrow keys.`}</p>
			</div>
		</section>
		<section class="tight">
			<div class="wrap">
				<div class="gallery full protected" data-group>${all.map((g, i) => galItem(g, IMG, lang, i)).join('')}</div>
				<p class="form-note center copy-note">${copyNote(lang)}</p>
			</div>
		</section>
`;
	const fname = (pl ? '' : 'en/') + p.gal;
	// informacja o prawach autorskich dla wyszukiwarek (Google Grafika pokazuje autora i zastrzeżenie)
	const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ImageGallery', name: pl ? 'Galeria FS25' : 'FS25 gallery', url: urlOf(fname),
		image: all.slice(0, 30).map(g => ({ '@type': 'ImageObject', contentUrl: SITE + (IMG[g.image]?.variants?.slice(-1)[0]?.[1] || g.image), caption: g.caption || '', creditText: 'Siemanek × Dodos Company',
			creator: { '@type': 'Organization', name: 'Siemanek × Dodos Company' }, copyrightNotice: '© Siemanek × Dodos Company', ...(g.taken ? { dateCreated: g.taken } : {}) })) }).replace(/</g, '\\u003c');
	const head = `
	<meta name="robots" content="index, follow, noai, noimageai">
	<script type="application/ld+json">${ld}</script>
	<script src="assets/mods-browser.js?v=${ASSET_V}" defer></script>`;
	return [fname, shell(C, lang, fname, 'mods', pl ? 'Galeria FS25 — Siemanek × Dodos Company' : 'FS25 gallery — Siemanek × Dodos Company', pl ? `Galeria zdjęć z modów Farming Simulator 25 od Siemanka i Dodos Company — ${all.length} zdjęć.` : `Screenshots from Siemanek × Dodos Company Farming Simulator 25 mods — ${all.length} photos.`, body, all[0]?.image || 'images/collab/siemanek-x-dodos.jpg', head)];
}

const copyNote = lang => lang === 'pl'
	? `© Siemanek × Dodos Company. Zdjęcia są chronione prawem autorskim — kopiowanie i publikowanie bez naszej zgody jest zabronione. <a href="${PAGES.pl.law}">Zasady korzystania</a>`
	: `© Siemanek × Dodos Company. Photos are protected by copyright — copying or republishing without our permission is prohibited. <a href="${PAGES.en.law}">Terms of use</a>`;

/* ------------------------------------------------------------------ podgląd moda (wypełniany w przeglądarce danymi z content/mods/<id>.json) */
function modSheet(lang, pageId = '') {
	const pl = lang === 'pl';
	return `		<div class="sheet" inert role="dialog" aria-modal="true" aria-labelledby="sheet-title" data-root="${pl ? '' : '../'}"${pageId ? ` data-mod-page="${esc(pageId)}"` : ''}>
			<div class="sheet-scrim" data-close></div>
			<article class="sheet-panel glass">
				<button class="sheet-close" data-close aria-label="${pl ? 'Zamknij' : 'Close'}">&times;</button>
				<div class="sheet-body"></div>
			</article>
		</div>
`;
}

function statCell(v, label, lang) {
	const s = String(v ?? ''), m = /^([\d\s.,]+)([^\d]*)$/.exec(s.trim());
	if (m) {
		const n = Number(m[1].replace(/[\s,]/g, '').replace(/\.(?=\d{3}\b)/g, ''));
		if (!isNaN(n)) return `<div class="glass stat reveal"><b data-count="${n}"${m[2] ? ` data-suffix="${esc(m[2])}"` : ''}${m[2] ? '' : ` data-sep="${lang === 'pl' ? ' ' : ','}"`}>${m[2] ? esc(s) : num(n, lang)}</b><span>${label}</span></div>`;
	}
	return `<div class="glass stat reveal"><b>${esc(s)}</b><span>${label}</span></div>`;
}

/* ------------------------------------------------------------------ detailing */
/* ------------------------------------------------------------------ prawa autorskie */
const LAW = {
	pl: {
		title: 'Prawa autorskie', h1: 'Prawa autorskie i <span class="grad">znaki wodne</span>',
		lead: 'Nasze mody, rendery i zdjęcia to wiele godzin pracy. Chętnie się nimi dzielimy — poniżej piszemy prosto, co wolno, czego nie wolno i jak poprosić o zgodę.',
		updated: 'Stan na',
		sections: [
			['Do kogo należą prawa', [
				'Mody Siemanka, ich modele, tekstury, skrypty i opisy oraz zdjęcia, rendery i grafiki w galerii tej strony są utworami chronionymi prawem autorskim. Prawa do nich mają ich twórcy — Siemanek i Dodos Company — oraz współautorzy wymienieni przy danym modzie na KingMods.',
				'Farming Simulator 25 i jego oryginalne elementy należą do GIANTS Software. Nazwy i logotypy marek maszyn (np. Ursus, CLAAS, Deutz-Fahr, SAME, Lamborghini) należą do ich właścicieli i są używane wyłącznie do opisu modeli.']],
			['Znaki wodne', [
				'Zdjęcia w naszej galerii mają znak wodny: logo Siemanek, wzór „dodoscompany.com” i dodo. Znak wodny informuje, kto jest autorem i skąd pochodzi zdjęcie.',
				'Nie wolno go usuwać, zamazywać, wycinać, zasłaniać ani zmieniać — także przez przycięcie zdjęcia, retusz lub narzędzia AI. Polska ustawa o prawie autorskim (art. 79 ust. 6) pozwala dochodzić roszczeń także za samo usunięcie lub zmianę informacji o autorze i prawach oraz za świadome rozpowszechnianie utworów, z których je usunięto.']],
			['Co możesz robić bez pytania', [
				'• oglądać zdjęcia i mody na tej stronie oraz udostępniać linki do nich,',
				'• pobierać mody z oficjalnych stron (KingMods i link do pobrania podany na KingMods) i grać nimi — także na serwerach multiplayer i na streamach,',
				'• nagrywać filmy i robić własne zrzuty ekranu z gry z naszymi modami i je publikować, jeśli podasz nazwę moda i autora,',
				'• pokazać pojedyncze zdjęcie z galerii w recenzji lub artykule o naszym modzie — z nienaruszonym znakiem wodnym, z podaniem autora i linkiem do tej strony (prawo cytatu, art. 29 ustawy).']],
			['Czego nie wolno', [
				'• publikować naszych modów na innych stronach i hostingach (reupload), w paczkach modów ani z innymi linkami do pobrania,',
				'• przerabiać modów i publikować przeróbek, podpisywać ich jako własne ani usuwać autorów z opisu,',
				'• sprzedawać modów, zdjęć ani dostępu do nich, także w płatnych paczkach i za „premium” linkami,',
				'• kopiować zdjęć z galerii na inne strony, do sklepów, reklam, miniaturek czy social mediów jako własnych,',
				'• usuwać lub zasłaniać znaku wodnego, przerabiać zdjęć tak, żeby go ukryć,',
				'• używać naszych zdjęć i modów do trenowania modeli AI ani do masowego pobierania.']],
			['Jak uzyskać zgodę', [
				'Chcesz użyć zdjęcia bez znaku wodnego, opublikować mod na innej platformie, zrobić konwersję albo współpracować? Napisz do nas — zwykle się dogadamy. Podaj, co chcesz wykorzystać (link), gdzie i w jakim celu.']],
			['Zgłaszanie naruszeń', [
				'Widzisz nasz mod lub zdjęcie na obcej stronie albo bez znaku wodnego? Daj nam znać e-mailem i dołącz link. Naruszenia zgłaszamy administratorom stron i platform, a w razie potrzeby dochodzimy roszczeń przewidzianych w art. 79 ustawy o prawie autorskim i prawach pokrewnych (m.in. zaprzestania naruszeń, usunięcia ich skutków i naprawienia szkody).']],
		],
		contact: 'Napisz w sprawie zgody', note: 'Ta strona opisuje nasze zasady korzystania z prac. Nie jest poradą prawną.',
	},
	en: {
		title: 'Copyright', h1: 'Copyright and <span class="grad">watermarks</span>',
		lead: 'Our mods, renders and photos take many hours of work. We are happy to share them — here is, in plain words, what you can do, what you cannot, and how to ask for permission.',
		updated: 'Last updated',
		sections: [
			['Who owns the rights', [
				"Siemanek's mods with their models, textures, scripts and descriptions, as well as the photos, renders and graphics in this site's gallery, are protected by copyright. They belong to their creators — Siemanek and Dodos Company — and to the co-authors credited for each mod on KingMods.",
				'Farming Simulator 25 and its original content belong to GIANTS Software. Machine brand names and logos (e.g. Ursus, CLAAS, Deutz-Fahr, SAME, Lamborghini) belong to their owners and are used only to describe the models.']],
			['Watermarks', [
				'Photos in our gallery carry a watermark: the Siemanek logo, a “dodoscompany.com” pattern and the dodo. The watermark identifies the author and the source of the photo.',
				'Do not remove, blur, crop out, cover or alter it — including by cropping, retouching or AI tools. Under Polish copyright law (Article 79(6) of the Copyright and Related Rights Act), removing or altering rights-management information, and knowingly distributing works from which it was removed, gives rise to claims as well.']],
			['What you can do without asking', [
				'• view the photos and mods on this site and share links to them,',
				'• download the mods from the official pages (KingMods and the download link given on KingMods) and play with them — including on multiplayer servers and streams,',
				'• record videos and take your own in-game screenshots with our mods and publish them, naming the mod and its author,',
				'• show a single gallery photo in a review or article about our mod — with the watermark intact, crediting the author and linking to this site (quotation right).']],
			["What you can't do", [
				'• republish our mods on other sites or file hosts (reuploads), in mod packs or with other download links,',
				'• edit our mods and publish the edits, claim them as your own or remove the credits,',
				'• sell our mods, photos or access to them, including in paid packs or behind “premium” links,',
				'• copy gallery photos to other sites, shops, ads, thumbnails or social media as your own,',
				'• remove or cover the watermark, or edit photos to hide it,',
				'• use our photos and mods to train AI models or for bulk downloading.']],
			['How to get permission', [
				'Want to use a photo without the watermark, publish a mod on another platform, make a conversion or collaborate? Write to us — we can usually work something out. Tell us what you want to use (a link), where and for what purpose.']],
			['Reporting infringements', [
				'Found our mod or photo on someone else\'s site or without the watermark? Let us know by email and include the link. We report infringements to site and platform operators and, where needed, pursue the claims available under Polish copyright law (Article 79), including stopping the infringement, removing its effects and compensation for damage.']],
		],
		contact: 'Ask for permission', note: 'This page describes our terms of use for our work. It is not legal advice.',
	},
};
/* polityka prywatności: opisuje to, co strona naprawdę robi. Po zmianie w czacie, formularzu, liczniku lub Konfiguratorze popraw też ten tekst i datę. */
const PRIV_DATE = '2026-12-30';
const PRIV = {
	pl: {
		h1: 'Polityka <span class="grad">prywatności</span>',
		lead: 'Piszemy prosto, jakie dane trafiają do nas przez tę stronę, po co, gdzie i na jak długo. Nie sprzedajemy danych, nie pokazujemy reklam i nie śledzimy Cię między stronami.',
		sections: [
			['Kto odpowiada za dane', S => [
				`Administratorem danych jest Dominik „Dodo” Kapała, ${S.address}. Dodos Company to projekt siedmiu osób, a nie zarejestrowana firma. W sprawach danych napisz na adres e-mail poniżej albo zadzwoń: ${S.phone}.`], 'mail'],
			['Czat z zespołem', () => [
				'Zapisujemy treść rozmowy, nazwę lub nick (jeśli je podasz), język, stronę, z której piszesz, i datę. Możesz pisać anonimowo.',
				'Rozmowę widzi nasz zespół w panelu strony. Wiadomości trafiają też na nasze prywatne kanały na Discordzie i Fluxerze, żebyśmy mogli szybciej odpisać.',
				'Pliki, które dołączysz, zapisujemy w bazie strony i kasujemy po 30 dniach. Na kanały zespołu trafia tylko odnośnik do pliku. Otworzy go każdy, kto ma ten odnośnik.',
				'Rozmowy bez nowych wiadomości przez 180 dni usuwamy z bazy strony. Kopie na kanałach zespołu nie znikają same. Jeśli chcesz, żebyśmy usunęli je wcześniej, napisz do nas i podaj kod rozmowy.']],
			['Formularz i e-mail', () => [
				'Z formularza dostajemy imię lub nick, adres e-mail, temat, treść wiadomości i pliki, jeśli je dołączysz. Wysyłkę obsługuje Formspree, a gdy są załączniki, Cloudflare. Wiadomość trafia na naszą skrzynkę pocztową, a załączników nie zapisujemy na serwerze strony.',
				'Przechowujemy ją tak długo, jak to potrzebne, żeby załatwić Twoją sprawę i mieć ślad ustaleń.']],
			['Licznik odwiedzin', () => [
				'Liczymy wyświetlenia stron i kliknięcia „Pobierz”: adres strony, domenę, z której ktoś przyszedł, i kraj. Robimy to bez ciasteczek.',
				'Adresu IP nie zapisujemy. Żeby policzyć unikalne osoby, tworzymy z niego skrót z losowym dodatkiem, który zmienia się codziennie i jest kasowany po 2 dniach. Po tym czasie skrótu nie da się z nikim powiązać. Statystyki trzymamy do 400 dni.']],
			['Konfigurator PC', () => [
				'Zestaw zapisuje się tylko w Twojej przeglądarce. Gdy pobierasz cenę lub arkusz Google, link trafia na nasz serwer, który pobiera stronę sklepu albo arkusz zamiast Ciebie.',
				'Odczytaną cenę pamiętamy 30 minut, bez informacji, kto o nią pytał.']],
			['Co zapisuje się w Twojej przeglądarce', () => [
				'W pamięci przeglądarki trzymamy tylko to, co potrzebne do działania strony: wybrany wygląd, dostęp do Twojej rozmowy na czacie, zestaw z Konfiguratora i datę ostatniej wizyty na liście modów.',
				'Usuniesz to w ustawieniach przeglądarki, czyszcząc dane tej strony. Nie używamy ciasteczek reklamowych ani śledzących.']],
			['Zabezpieczenia', () => [
				'Żeby chronić czat, formularz z załącznikami, Konfigurator i licznik pobrań przed automatami, liczymy, ile zapytań przychodzi z jednego łącza. Używamy do tego skrótu adresu IP z tajnym dodatkiem, a nie samego adresu. Te liczniki kasujemy po kilku dniach.']],
			['Kto nam w tym pomaga', () => [
				'• Cloudflare: serwer strony, wysyłka wiadomości z załącznikami i baza danych (baza czatu jest w Unii Europejskiej),',
				'• Formspree: wysyłka formularza,',
				'• Google: skrzynka e-mail,',
				'• Discord i Fluxer: prywatne kanały naszego zespołu.',
				'Część tych firm działa także poza Unią Europejską, między innymi w USA.']],
			['Treści z innych stron', () => [
				'Część zdjęć modów wczytuje się z KingMods, więc KingMods widzi wtedy Twój adres IP, tak jak przy zwykłej wizycie. Film z YouTube wczytuje się dopiero, gdy go klikniesz.',
				'Po przejściu do innego serwisu, na przykład KingMods, ModsFire czy PayPal, obowiązują jego zasady.']],
			['Podstawa i Twoje prawa', () => [
				'Dane z czatu i formularza przetwarzamy, żeby odpowiedzieć na Twoją wiadomość i przygotować ewentualną współpracę lub umowę (art. 6 ust. 1 lit. b i f RODO). Licznik i zabezpieczenia opieramy na prawnie uzasadnionym interesie: chcemy wiedzieć, co jest przydatne, i chronić stronę (art. 6 ust. 1 lit. f RODO). Podanie danych jest dobrowolne.',
				'Możesz poprosić o dostęp do swoich danych, ich kopię, poprawienie, usunięcie lub ograniczenie przetwarzania, a także wnieść sprzeciw. Masz też prawo złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych. Nie podejmujemy decyzji automatycznie i nie tworzymy profili.'], 'mail'],
		],
		updated: 'Stan na',
	},
	en: {
		h1: 'Privacy <span class="grad">policy</span>',
		lead: 'In plain words: what data reaches us through this site, why, where it goes and how long we keep it. We do not sell data, show ads or track you across websites.',
		sections: [
			['Who is responsible', S => [
				`The data controller is Dominik “Dodo” Kapała, ${S.address}. Dodos Company is a project run by seven people, not a registered company. For anything about your data, write to the email address below or call ${S.phone}.`], 'mail'],
			['Chat with the team', () => [
				'We store the conversation, your name or nickname (if you give one), the language, the page you write from and the date. You can write anonymously.',
				'Our team sees the conversation in the site panel. Messages are also copied to our private channels on Discord and Fluxer so that we can reply faster.',
				'Files you attach are stored in the site database and deleted after 30 days. The team channels only get a link to the file. Anyone who has that link can open it.',
				'Conversations with no new messages for 180 days are deleted from the site database. Copies in the team channels do not disappear on their own. If you want them removed earlier, write to us and give the conversation code.']],
			['Form and email', () => [
				'The form sends us your name or nickname, email address, subject, message and any files you attach. Delivery is handled by Formspree, or by Cloudflare when there are attachments. The message arrives in our mailbox and we do not store attachments on the site server.',
				'We keep it for as long as needed to deal with your request and keep a record of what was agreed.']],
			['Visit counter', () => [
				'We count page views and clicks on “Download”: the page address, the domain a visitor came from and the country. We do this without cookies.',
				'We do not store IP addresses. To count unique visitors we turn the address into a hash with a random value that changes daily and is deleted after 2 days. After that the hash cannot be linked to anyone. Statistics are kept for up to 400 days.']],
			['PC Configurator', () => [
				'Your build is saved only in your browser. When you fetch a price or a Google sheet, the link goes to our server, which downloads the shop page or the sheet for you.',
				'We remember the price for 30 minutes, without any information about who asked for it.']],
			['What is saved in your browser', () => [
				'The browser storage holds only what the site needs to work: the chosen look, access to your chat conversation, your Configurator build and the date of your last visit to the mod list.',
				'You can remove it in your browser settings by clearing the data of this site. We do not use advertising or tracking cookies.']],
			['Protection against abuse', () => [
				'To protect the chat, the form with attachments, the Configurator and the download counter from bots, we count how many requests come from one connection. We use a hash of the IP address with a secret value, not the address itself. These counters are deleted after a few days.']],
			['Who helps us', () => [
				'• Cloudflare: site server, delivery of messages with attachments and database (the chat database is in the European Union),',
				'• Formspree: form delivery,',
				'• Google: mailbox,',
				'• Discord and Fluxer: private channels of our team.',
				'Some of these companies also operate outside the European Union, including in the USA.']],
			['Content from other sites', () => [
				'Some mod images load from KingMods, so KingMods sees your IP address, just as it would on a normal visit. A YouTube video loads only after you click it.',
				'Once you go to another service, such as KingMods, ModsFire or PayPal, its own rules apply.']],
			['Legal basis and your rights', () => [
				'We process chat and form data to answer your message and prepare possible cooperation or a contract (Article 6(1)(b) and (f) GDPR). The counter and the protection against abuse rely on our legitimate interest in knowing what is useful and keeping the site safe (Article 6(1)(f) GDPR). Giving us data is voluntary.',
				'You can ask for access to your data, a copy, correction, deletion or restriction, and you can object to processing. You can also lodge a complaint with the Polish supervisory authority (Prezes Urzędu Ochrony Danych Osobowych). We make no automated decisions and build no profiles.'], 'mail'],
		],
		updated: 'Last updated',
	},
};
function privacyPage(C, lang) {
	const p = PAGES[lang], L = PRIV[lang], pl = lang === 'pl', S = C.settings;
	const icons = ['mail', 'shield', 'checkC', 'flag'], cols = ['blue', 'violet', 'green', 'pink', 'orange', 'teal'];
	const mail = `<p><a class="law-mail" href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>`;
	const body = `		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>Dodos Company</span>
				<h1 data-split>${L.h1}</h1>
				<p class="lead reveal">${esc(L.lead)}</p>
			</div>
		</section>
		<section class="tight">
			<div class="wrap law">
${L.sections.map(([t, ps, m], i) => `				<article class="glass card law-card reveal">${ic(icons[i % icons.length], cols[i % cols.length])}<h2>${esc(t)}</h2>${ps(S).map(x => `<p>${esc(x)}</p>`).join('')}${m ? mail : ''}</article>`).join('\n')}
				<p class="form-note center">${L.updated} ${dateFmt(PRIV_DATE)}.</p>
			</div>
		</section>
`;
	const fname = (pl ? '' : 'en/') + p.priv;
	return [fname, shell(C, lang, fname, -1, (pl ? 'Polityka prywatności' : 'Privacy policy') + ' — Dodos Company', pl ? 'Jakie dane zbiera strona dodoscompany.com, po co, gdzie trafiają i jak długo je przechowujemy.' : 'What data dodoscompany.com collects, why, where it goes and how long we keep it.', body)];
}

function lawPage(C, lang) {
	const p = PAGES[lang], L = LAW[lang], pl = lang === 'pl', S = C.settings;
	const icons = ['copyright', 'shield', 'checkC', 'ban', 'mail', 'flag'], cols = ['blue', 'violet', 'green', 'pink', 'orange', 'teal'];
	const subjText = pl ? 'Prośba o zgodę na wykorzystanie prac' : 'Permission request to use your work';
	const msgHint = pl ? 'Co chcę wykorzystać (link):\nGdzie i w jakim celu:\n' : 'What I want to use (link):\nWhere and for what purpose:\n';
	const toForm = (inner, cls) => `<a${cls ? ` class="${cls}"` : ''} href="#kontakt" data-subject="${esc(subjText)}" data-message="${esc(msgHint)}">${inner}</a>`;
	const body = `		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>© Siemanek × Dodos Company</span>
				<h1 data-split>${L.h1}</h1>
				<p class="lead reveal">${esc(L.lead)}</p>
				<div class="actions reveal">${toForm(`${esc(L.contact)} ${I.arrow}`, 'btn primary')}<a class="btn" href="${p.gal}">${pl ? 'Galeria' : 'Gallery'}</a></div>
			</div>
		</section>
		<section class="tight">
			<div class="wrap law">
${L.sections.map(([t, ps], i) => `				<article class="glass card law-card reveal">${ic(icons[i], cols[i])}<h2>${esc(t)}</h2>${ps.map(x => `<p>${esc(x)}</p>`).join('')}${i === 4 ? `<p>${toForm(esc(pl ? 'Wypełnij formularz zgody' : 'Fill in the permission form') + ' ' + I.arrow, 'law-mail')} · <a class="law-mail" href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>` : i === 5 ? `<p><a class="law-mail" href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>` : ''}</article>`).join('\n')}
				<p class="form-note center">${esc(L.note)} ${L.updated} ${dateFmt('2026-12-17')}.</p>
			</div>
		</section>
`;
	const fname = (pl ? '' : 'en/') + p.law;
	return [fname, shell(C, lang, fname, -1, (pl ? 'Prawa autorskie i znaki wodne' : 'Copyright and watermarks') + ' — Siemanek × Dodos Company', pl ? 'Zasady korzystania z modów, zdjęć i renderów Siemanek × Dodos Company: znaki wodne, co wolno, czego nie wolno i jak uzyskać zgodę.' : 'Terms of use for Siemanek × Dodos Company mods, photos and renders: watermarks, what is allowed and how to get permission.', body)];
}

function detailing(C, lang) {
	const p = PAGES[lang], D = C.detailing, T = v => tr(v, lang), pl = lang === 'pl';
	const body = `		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>${esc(T(D.status))}</span>
				<h1 data-split>${title(T(D.title))}</h1>
				<p class="lead reveal">${fmt(T(D.lead))}</p>
				<div class="actions reveal"><a class="btn primary" href="#kontakt">${esc(T(D.button))} ${I.arrow}</a><a class="btn" href="${p.home}">${pl ? 'Strona główna' : 'Home'}</a></div>
			</div>
		</section>
		<section>
			<div class="wrap">
				<div class="bento">
${(D.services || []).map(s => card('span-2', s.icon, s.color, T(s.title), T(s.text))).join('')}				</div>
			</div>
		</section>
`;
	const fname = (pl ? '' : 'en/') + p.det;
	return [fname, shell(C, lang, fname, -1, pl ? 'Detailing samochodowy — Dodos Company' : 'Car detailing — Dodos Company', plain(T(D.seoDescription || D.lead)).slice(0, 200), body, `images/og/detailing-${lang}.jpg`)];
}

function notFound(C) {
	// cztery wersje tekstu; assets/site.js pokazuje właściwą wg adresu (/en/… → angielska, /mod-123 → „tego moda już tu nie ma”)
	const v = (key, hidden, h1, lead, btns) => `				<div data-404="${key}"${hidden ? ' hidden' : ''}>
					<h1${hidden ? '' : ' data-split'}>${h1}</h1>
					<p class="lead reveal">${lead}</p>
					<div class="actions reveal">${btns.map(([href, t], n) => `<a class="btn${n ? '' : ' primary'}" href="${href}">${t}${n ? '' : ' ' + I.arrow}</a>`).join('')}</div>
				</div>`;
	const P = PAGES.pl, E = PAGES.en;
	const body = `		<section class="page-hero">
			<div class="wrap center">
				<span class="eyebrow glass reveal"><i></i>404</span>
${v('pl', false, 'Ups — <span class="grad">tej strony nie ma.</span>', 'Strona mogła zostać przeniesiona albo usunięta.', [['/', 'Strona główna'], ['/' + P.mod, 'Modding FS25'], ['/en/', 'English']])}
${v('en', true, 'Oops — <span class="grad">this page doesn’t exist.</span>', 'It may have been moved or removed.', [['/en/', 'Home'], ['/en/' + E.mod, 'FS25 Modding'], ['/', 'Polski']])}
${v('pl-mod', true, 'Tego moda <span class="grad">już tu nie ma.</span>', 'Mógł zostać ukryty albo usunięty przez twórcę. Zajrzyj do aktualnej listy modów.', [['/' + P.mods, 'Wszystkie mody'], ['/' + P.mod, 'Dodos Modding'], ['/' + P.collab, 'Twórcy']])}
${v('en-mod', true, 'This mod <span class="grad">is no longer here.</span>', 'It may have been hidden or removed by its creator. Check the current list of mods.', [['/en/' + E.mods, 'All mods'], ['/en/' + E.mod, 'Dodos Modding'], ['/en/' + E.collab, 'Creators']])}
			</div>
		</section>
`;
	let h = shell(C, 'pl', 'index.html', -1, '404 — Dodos Company', 'Nie znaleziono strony.', body);
	h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n\t<base href="/">\n\t<meta name="robots" content="noindex">').replace(`\t<link rel="canonical" href="${SITE}">\n`, '');
	return h;
}

/* ------------------------------------------------------------------ strony w podfolderze en/: zasoby o poziom wyżej */
function fixPaths(fname, html) {
	if (!fname.includes('/')) return html;
	return html
		.replace(/(src|href|srcset)="(images|assets)\//g, '$1="../$2/')
		.replace(/(, )(images\/)/g, '$1../$2')
		.replace(/imagesrcset="images\//g, 'imagesrcset="../images/')
		.replace('href="site.webmanifest"', 'href="../site.webmanifest"')
		.replace('href="favicon.ico"', 'href="../favicon.ico"');
}

/* ------------------------------------------------------------------ pojazdy w modach (dla podglądu moda na stronie) */
// te same nazwy w różnych markach (np. obciążniki PAC-750 Deutz-Fahr / SAME / Lamborghini) = jedna pozycja z listą marek
export function vehiclesData(C) {
	const out = {};
	for (const [id, m] of Object.entries(C.modding?.vehicles || {})) {
		const groups = [];
		for (const v of m.vehicles || []) {
			if (v.hidden) continue;
			const configs = (v.configs || []).filter(c => c.spin && c.spin.angles?.length).map(c => ({ name: c.name, spin: c.spin, thumb: c.thumb || null }));
			const g = !v.spin && !configs.length && groups.find(x => x.name === v.name && x.category === v.category && !x.spin && !x.configs.length);
			if (g) { if (!g.brands.includes(v.brand)) g.brands.push(v.brand); continue; }
			groups.push({ key: v.key, brands: [v.brand], name: v.name, category: v.category, power: v.power ?? null, maxSpeed: v.maxSpeed ?? null,
				models: v.models || [], thumb: v.thumb || null, spin: v.spin && v.spin.angles?.length ? v.spin : null,
				spinLabel: v.spinLabel || null, configs });
		}
		const has3d = x => !!(x.spin || x.configs.length);
		groups.sort((a, b) => has3d(b) - has3d(a)); // pojazdy z podglądem 3D na początku listy
		if (groups.length) out[id] = groups;
	}
	// połączone mody: pojazdy i 3D wgrane do duplikatu pokazują się przy modzie, który został (o ile sam ich nie ma)
	for (const [from, g] of mergesOf(C.modding)) if (out[from] && !out[g.into]) out[g.into] = out[from];
	return out;
}


/* ------------------------------------------------------------------ osobna strona każdego moda: mod-<id>.html (PL) i en/mod-<id>.html (EN)
   Link do udostępnienia (podgląd ze zdjęciem na Fluxerze, Discordzie, Facebooku) i do Google. W przeglądarce od razu otwiera się pełny podgląd moda. */
const modFile = (lang, id) => (lang === 'pl' ? '' : 'en/') + `mod-${id}.html`;
function richHtml(t) {
	return String(t || '').replace(/\r/g, '').split(/\n{2,}/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</p>`).join('\n\t\t\t\t\t\t');
}
function modDetailPage(C, lang, m, all) {
	const p = PAGES[lang], pl = lang === 'pl', D = { ...((DETAILS[m.id] || {}).d || {}), ...(m.ed || {}) };
	const fname = modFile(lang, m.id), other = modFile(pl ? 'en' : 'pl', m.id);
	PAIR[fname] = other; PAIR[other] = fname;
	const desc = (pl ? D.description?.pl : D.description?.en) || D.description?.en || D.description?.pl || (pl ? m.desc.pl : m.desc.en) || '';
	const imgs = (D.images || []).filter(u => /^https:\/\//.test(u) || /^images\/[\w./-]+$/.test(u));
	if (!imgs.length && m.image) imgs.push(m.image);
	const changes = ((pl && D.changelog?.pl?.length ? D.changelog.pl : D.changelog?.en) || []).slice(0, 5);
	const day = iso => { const t = Date.parse(iso); return t ? new Date(t).toLocaleDateString(pl ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Warsaw' }) : ''; };
	const catUrl = (k, v) => `${gamePage(gameOf(m), lang)}?${{ a: pl ? 'tworca' : 'creator', k: pl ? 'kategoria' : 'category', b: pl ? 'marka' : 'brand' }[k]}=${encodeURIComponent(v)}`;
	const chip = (k, v, pic, text, cls) => `<a class="sheet-tag glass ${cls}" href="${esc(catUrl(k, v))}">${pic ? `<img src="${esc(pic)}" alt="" width="22" height="22" loading="lazy" referrerpolicy="no-referrer">` : ''}${esc(text)}</a>`;
	const catName = pl ? (m.cat.pl || m.cat.en) : (m.cat.en || m.cat.pl);
	const vehs = (vehiclesData(C)[m.id] || []).length; // pojazdy w modzie i podgląd 3D: kafelki dokłada assets/mod-sheet.js
	const more = all.filter(x => x.id !== m.id && !x.in && !(m.parts || []).includes(String(x.id)) && (x.a === m.a || (m.brand && x.brand?.slug === m.brand.slug))).slice(0, 4);
	const plainDesc = desc.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
	// opis w Google: zawsze zaczyna się od nazwy moda (opisy z KingMods bywają samą listą parametrów)
	const named = plainDesc.toLowerCase().includes(String(m.title).toLowerCase().slice(0, 18)) ? '' : `${m.title}${catName ? ` (${catName})` : ''} — `;
	const by = pl ? `Mod do ${gameName(gameOf(m))} — ${m.author}.` : `${gameName(gameOf(m))} mod by ${m.author}.`;
	const metaDesc = named + (plainDesc ? cutText(plainDesc, Math.max(40, 158 - named.length - by.length)) + ' ' : '') + by;
	const body = `		<section class="mod-page">
			<div class="wrap">
${modTop(lang)}
				<nav class="crumbs" aria-label="${pl ? 'Ścieżka' : 'Breadcrumb'}"><a href="${p.mod}">Dodos Modding</a><span aria-hidden="true">›</span><a href="${p.mods}">${pl ? 'Wszystkie mody' : 'All mods'}</a><span aria-hidden="true">›</span><span aria-current="page">${esc(m.title)}</span></nav>
				<article class="glass card mod-static">
					<div class="mod-top">
						${imgs[0] || vehs ? `<div class="mod-media">${imgs[0] ? `<div class="mod-stage"><img class="mod-hero" src="${esc(imgs[0])}" alt="${esc(m.title)}" referrerpolicy="no-referrer" fetchpriority="high"></div>` : ''}${vehs ? '<div class="mod-veh"></div>' : ''}</div>` : ''}
						<div class="mod-top-info">
						<div class="sheet-tags">${m.ck ? chip('k', m.ck, m.ci, catName, 'cat') : ''}${m.brand?.slug ? chip('b', m.brand.slug, m.brand.logo, m.brand.name, 'brand') : ''}${m.a ? chip('a', m.a, m.avatar, m.author, 'who') : ''}</div>
						<h1>${esc(m.title)}</h1>
						${(() => { const mainM = m.in && all.find(x => String(x.id) === String(m.in)); return mainM ? `<p class="mod-partof">${pl ? 'Część zestawu' : 'Part of the bundle'} <a href="mod-${esc(mainM.id)}.html">${esc(mainM.title)}</a></p>` : ''; })()}
						<div class="sheet-facts">${m.rating != null ? `<span class="fact">${starsHtml(m.rating)}<b>${Number(m.rating).toFixed(1)}</b></span>` : ''}${m.version ? `<span class="fact"><small>${pl ? 'Wersja' : 'Version'}</small><b>v${esc(m.version)}</b></span>` : ''}<span class="fact"><b>${num(m.dl, lang)}</b><small>${pl ? 'pobrań' : 'downloads'}</small>${m.ls?.dl ? `<small class="dl-src">${pl ? 'w tym' : 'incl.'} LS-Portal: ${num(m.ls.dl, lang)}</small>` : ''}</span>${m.date ? `<span class="fact"><small>${pl ? 'Aktualizacja' : 'Updated'}</small><b>${day(m.date)}</b></span>` : ''}</div>
						<div class="actions">
							${/^https:\/\//.test(D.download || '') ? `<a class="btn primary" href="${esc(D.download)}" target="_blank" rel="noopener noreferrer">${I.dl || ''} ${pl ? 'Pobierz' : 'Download'} <small class="dl-host">(${esc(new URL(D.download).hostname.replace(/^www\./, ''))})</small></a>` : ''}
							${kmId(m.url) ? `<a class="btn" href="${esc(safeUrl(m.url))}" target="_blank" rel="noopener noreferrer">${pl ? 'Strona na KingMods' : 'View on KingMods'}</a>` : ''}
							${m.ls ? `<a class="btn" href="${esc(safeUrl(m.ls.url))}" target="_blank" rel="noopener noreferrer">${pl ? 'Strona na LS-Portal' : 'View on LS-Portal'}</a>` : ''}
							${(() => { const yt = authorYt(C, m); return yt ? `<a class="btn yt" href="${esc(yt)}" target="_blank" rel="noopener noreferrer">${I.play} ${pl ? `YouTube: ${esc(m.author || 'Siemanek')}` : `${esc(m.author || 'Siemanek')} on YouTube`}</a>` : ''; })()}
						</div>
						</div>
					</div>
					${imgs.length > 1 ? `<div class="mod-thumbs">${imgs.slice(1).map((u, i) => `<img src="${esc(u)}" alt="${esc(m.title)} (${i + 2})" loading="lazy" referrerpolicy="no-referrer">`).join('')}</div>` : ''}
					<div class="mod-static-body">
						${(D.videos || []).filter(v => YTID.test(v)).length ? `<h2>${pl ? 'Filmy' : 'Videos'}</h2>
						<div class="yt-list">${(D.videos || []).filter(v => YTID.test(v)).map((v, i) => ytLite(v, `${m.title} — ${pl ? 'film' : 'video'} ${i + 1}`, pl)).join('')}</div>` : ''}
						${desc ? `<h2>${pl ? 'Opis' : 'Description'}</h2>
						<div class="mod-desc">${richHtml(desc)}</div>` : ''}
						${changes.length ? `<h2>${pl ? 'Historia zmian' : 'Changelog'}</h2>
						<ul class="mod-changes">${changes.map(c => `<li><b>v${esc(c.version)}</b> <time datetime="${esc(c.date)}">${day(c.date)}</time>${c.text ? `<div>${richHtml(c.text)}</div>` : ''}</li>`).join('')}</ul>` : ''}
						${kmId(m.url) ? '<div class="mod-comments"></div>' : ''}
					</div>
				</article>
				${(() => { const ps = (m.parts || []).map(id => all.find(x => String(x.id) === String(id))).filter(Boolean); return ps.length ? `<h2 class="mod-more-h" id="zestaw">${pl ? `W zestawie (${ps.length + 1} części)` : `In this bundle (${ps.length + 1} parts)`}</h2>
				<p class="mod-set-lead">${pl ? `${esc(m.title)} składa się z kilku modów. Ten jest główny, poniżej pozostałe części — każda ma własną stronę i pobieranie.` : `${esc(m.title)} is made of several mods. This is the main one; the other parts are below, each with its own page and download.`}${m.wip ? ` <a href="${esc(m.wip)}">${pl ? 'Stan prac i plany projektu' : 'Project progress and plans'} ${I.arrow}</a>` : ''}</p>
				<div class="km-grid">${ps.map(x => kmCard(x, lang, {})).join('')}</div>` : ''; })()}
				${more.length ? `<h2 class="mod-more-h">${pl ? 'Zobacz też' : 'See also'}</h2>
				<div class="km-grid">${more.map(x => kmCard(x, lang, {})).join('')}</div>` : ''}
				<div class="actions center"><a class="btn" href="${gamePage(gameOf(m), lang)}">${I.arrowL} ${pl ? `Wszystkie mody ${gameOf(m).toUpperCase()}` : `All ${gameOf(m).toUpperCase()} mods`}</a></div>
			</div>
		</section>
${modSheet(lang, m.id)}`;
	const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: m.title, applicationCategory: 'GameApplication', operatingSystem: 'Windows, macOS',
		description: plainDesc.slice(0, 500) || undefined, image: imgs.slice(0, 5).map(u => /^https:/.test(u) ? u : SITE + u), url: urlOf(fname), author: { '@type': 'Person', name: m.author }, softwareVersion: m.version || undefined,
		dateModified: m.date || undefined, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, isPartOf: { '@type': 'VideoGame', name: gameName(gameOf(m)) } }).replace(/</g, '\\u003c');
	const head = `
	<link rel="preconnect" href="${K}">
	<meta property="og:type" content="article">
	<script type="application/ld+json">${ld}</script>
	<script src="assets/mod-sheet.js?v=${ASSET_V}" defer></script>
	<script src="assets/mods-browser.js?v=${ASSET_V}" defer></script>`;
	const html = shell(C, lang, fname, 'mods', `${m.title} — ${pl ? `mod ${gameOf(m).toUpperCase()}` : `${gameOf(m).toUpperCase()} mod`} | ${m.author} × Dodos Company`, metaDesc, body, imgs[0] || 'images/collab/siemanek-x-dodos.jpg', head)
		.replace('<meta property="og:type" content="website">\n', '');
	return [fname, html];
}

/* ------------------------------------------------------------------ kontakt serwisu modderskiego: sam formularz, bez danych właściciela (telefon, adres, e-mail) */
function modsContactPage(C, lang) {
	const p = PAGES[lang], pl = lang === 'pl', u = UI[lang], S = C.settings, M = C.modding || {};
	const fname = (pl ? '' : 'en/') + p.mcontact;
	const yt = /^https:\/\//.test(M.youtube || '') ? M.youtube : 'https://www.youtube.com/@Siemaneek';
	const topics = pl ? ['Zlecenie na mod', 'Współpraca przy modach', 'Błąd w modzie lub na stronie', 'Zgłoszenie kradzieży moda', 'Prawa autorskie i znaki wodne'] : ['Mod commission', 'Mod collaboration', 'A bug in a mod or on the site', 'Report a stolen mod', 'Copyright and watermarks'];
	const body = `		<section class="mods-bar"><div class="wrap">
${modTop(lang)}
		</div></section>
		<section id="kontakt">
			<div class="wrap contact with-chat">
				<div class="glass contact-info reveal">
					<span class="eyebrow glass"><i></i>Dodos Modding</span>
					<h1>${pl ? 'Napisz do <span class="grad">nas</span>' : 'Get in <span class="grad">touch</span>'}</h1>
					<p class="muted">${pl ? 'Odpowiadamy na wiadomości o modach FS25 i tej stronie. Najczęściej piszecie w sprawach:' : 'We answer messages about FS25 mods and this site. People usually write about:'}</p>
					<ul class="mc-topics">${topics.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
					<div class="actions">
						<a class="btn" href="https://www.kingmods.net/en/profile/siemanek" target="_blank" rel="noopener noreferrer">KingMods</a>
						<a class="btn" href="${esc(yt)}" target="_blank" rel="noopener noreferrer">YouTube</a>
					</div>
				</div>
				${chatCard(lang, 'modding')}
				<form class="glass reveal" action="${esc(S.formspree)}" method="POST" data-ajax data-sending="${u.fSending}" data-ok="${esc(pl ? 'Dzięki! Wiadomość dotarła — odpiszemy najszybciej, jak się da.' : 'Thanks! Your message arrived — we will reply as soon as we can.')}" data-err="${esc(pl ? 'Nie udało się wysłać. Spróbuj ponownie za chwilę.' : 'Could not send. Please try again in a moment.')}">
					<div class="field"><input id="f-name" name="name" type="text" placeholder=" " required maxlength="120" autocomplete="nickname"><label for="f-name">${pl ? 'Nick lub imię' : 'Nickname or name'}</label></div>
					<div class="field"><input id="f-mail" name="email" type="email" placeholder=" " required maxlength="200" autocomplete="email"><label for="f-mail">${u.fMail}</label></div>
					<div class="field"><input id="f-subj" name="subject" type="text" placeholder=" " maxlength="160"><label for="f-subj">${u.fSubj}</label></div>
					<input type="hidden" name="_subject" value="Dodos Modding — ${pl ? 'wiadomość ze strony' : 'message from the site'}">
					<div class="field"><textarea id="f-msg" name="message" placeholder=" " required maxlength="5000"></textarea><label for="f-msg">${pl ? 'Wiadomość (np. link do moda, opis błędu)' : 'Message (e.g. mod link, bug description)'}</label></div>
					${attachField(lang)}
					<div class="hp" aria-hidden="true"><input type="text" name="_gotcha" tabindex="-1" autocomplete="off"></div>
					<button class="btn primary" type="submit">${u.fSend} ${I.arrow}</button>
					<p class="form-status" role="status" aria-live="polite"></p>
					<p class="form-note">🔒 ${u.fNote} ${privNote(lang, 'form')}</p>
				</form>
			</div>
		</section>`;
	const head = `
	<script src="assets/mods-browser.js?v=${ASSET_V}" defer></script>` + CHAT_JS();
	return [fname, shell(C, lang, fname, 'mods', pl ? 'Kontakt — Dodos Modding' : 'Contact — Dodos Modding', pl ? 'Napisz do Dodos Modding: współpraca przy modach FS25, błędy, zgłoszenia kradzieży modów.' : 'Contact Dodos Modding: FS25 mod collaboration, bugs, stolen mod reports.', body, 'images/collab/siemanek-x-dodos.jpg', head)];
}

/* ------------------------------------------------------------------ narzędzia dla modderów (Perf Profiler, Icon generator…) — osobna podstrona + karty */
// film YouTube „na żądanie”: najpierw sama miniatura (bez ciasteczek i skryptów YouTube), odtwarzacz ładuje się po kliknięciu
export const ytLite = (id, title, pl) => `<button type="button" class="yt-lite" data-yt="${esc(id)}" aria-label="${esc((pl ? 'Odtwórz: ' : 'Play: ') + title)}"><img src="https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="yt-play" aria-hidden="true"></span></button>`;
// kanał YouTube autora moda: Siemanek → kanał strony, twórca współpracy → jego kanał z panelu
const authorYt = (C, m) => {
	if (!m.partner || m.a === 'siemanek') return ytUrl(C);
	const x = (C.modding?.partners || []).find(x => profSlug(x.profile) === m.a || x.name === m.author);
	const u = x && (x.youtube || x.live?.youtube);
	return /^https:\/\//.test(u || '') ? u : '';
};
const ytUrl = C => /^https:\/\//.test(C.settings?.youtube || '') ? C.settings.youtube : 'https://www.youtube.com/@Siemaneek';
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function toolList(C) {
	const all = allMods(C, DETAILS), byId = new Map(all.map(m => [String(m.id), m]));
	return (C.modding?.tools || []).map(t => ({ t, m: byId.get(String(t.id)), d: (DETAILS[t.id] || {}).d || {} })).filter(x => x.m);
}
function toolCard({ t, m, d }, lang, big = false) {
	const pl = lang === 'pl', L = t[lang] || t.pl || {}, dl = /^https:\/\//.test(d.download || '') ? d.download : '';
	const img = (d.images && d.images[0]) || m.image;
	return `<article class="tool-card glass reveal${big ? ' big' : ''}">
					<a class="tool-img" href="${modFile(lang, m.id).replace(/^en\//, '')}" data-mod="${esc(m.id)}"><img src="${esc(img)}" alt="${esc(t.name || m.title)}" loading="lazy" referrerpolicy="no-referrer" width="640" height="360"></a>
					<div class="tool-body">
						<span class="tool-tag">${pl ? 'Narzędzie · Windows' : 'Tool · Windows'}</span>
						<${big ? 'h2' : 'h3'}>${esc(t.name || m.title)}</${big ? 'h2' : 'h3'}>
						<p class="tool-pitch">${esc(L.pitch || '')}</p>
						${big && L.points?.length ? `<ul class="tool-points">${L.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
						<p class="tool-facts">${m.version ? `<span>v${esc(m.version)}</span>` : ''}<span>${I.dl || ''} ${num(m.dl, lang)} ${pl ? 'pobrań' : 'downloads'}</span>${m.rating != null ? `<span>★ ${Number(m.rating).toFixed(1)}</span>` : ''}</p>
						<div class="actions">
							${dl ? `<a class="btn primary" href="${esc(dl)}" target="_blank" rel="noopener noreferrer">${I.dl || ''} ${pl ? 'Pobierz' : 'Download'} <small class="dl-host">(${esc(hostOf(dl))})</small></a>` : ''}
							<a class="btn" href="${modFile(lang, m.id).replace(/^en\//, '')}">${pl ? 'Opis i zdjęcia' : 'Details & photos'}</a>
						</div>
					</div>
				</article>`;
}
function toolsPage(C, lang) {
	const p = PAGES[lang], pl = lang === 'pl', list = toolList(C), yt = ytUrl(C);
	const fname = (pl ? '' : 'en/') + p.tools;
	const body = `		<section class="mods-bar"><div class="wrap">
${modTop(lang)}
		</div></section>
		<section class="tools-page">
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>${pl ? 'Dla modderów' : 'For modders'}</span>
					<h1>${pl ? 'Narzędzia do <span class="grad">modyfikacji</span>' : 'Modding <span class="grad">tools</span>'}</h1>
					<p class="muted">${pl ? 'Darmowe programy, których sami używamy przy tworzeniu modów do Farming Simulator 25. To nie mody do gry, tylko pomoc przy ich robieniu i testowaniu.' : 'Free programs we use ourselves when making Farming Simulator 25 mods. They are not game mods — they help you build and test them.'}</p>
				</div>
				<div class="tool-list">
				${list.map(x => toolCard(x, lang, true)).join('\n\t\t\t\t')}
				</div>
				<div class="yt-band glass reveal">
					<span class="yt-ico" aria-hidden="true">${I.play || '▶'}</span>
					<div><b>${pl ? 'Animacje 3D i podglądy modów na YouTube' : '3D animations and mod previews on YouTube'}</b><span class="muted">${pl ? 'Każdy nowy mod dostaje krótką animację 3D — subskrybuj, żeby niczego nie przegapić.' : 'Every new mod gets a short 3D animation — subscribe so you never miss one.'}</span></div>
					<a class="btn primary" href="${esc(yt)}" target="_blank" rel="noopener noreferrer">YouTube ${I.ext}</a>
				</div>
			</div>
		</section>
${modSheet(lang)}`;
	const head = `
	<script src="assets/mod-sheet.js?v=${ASSET_V}" defer></script>
	<script src="assets/mods-browser.js?v=${ASSET_V}" defer></script>`;
	return [fname, shell(C, lang, fname, 'mods', pl ? 'Narzędzia dla modderów FS25 — Dodos Modding' : 'FS25 modding tools — Dodos Modding', pl ? 'Darmowe narzędzia dla modderów Farming Simulator 25: Perf Profiler (co zabiera FPS) i Icon generator (ikony sklepu jednym kliknięciem).' : 'Free tools for Farming Simulator 25 modders: Perf Profiler (what costs FPS) and Icon generator (store icons in one click).', body, 'images/collab/siemanek-x-dodos.jpg', head)];
}


/* ------------------------------------------------------------------ Work in progress: projekty w budowie (np. FS25 RayTracing) — modding.wip w site.json */
function wipSection(C, lang) {
	const pl = lang === 'pl', list = wipList(C);
	if (!list.length) return '';
	return `
		<section id="wip">
			<div class="wrap">
				<div class="section-head reveal">
					<span class="eyebrow glass"><i></i>${pl ? 'W budowie' : 'Under construction'}</span>
					<h2>Work in <span class="grad">progress</span></h2>
					<p class="muted">${pl ? 'Nad tym pracujemy teraz. Przewiń zdjęcia albo wejdź w projekt, żeby przeczytać, o co w nim chodzi.' : 'What we are working on right now. Swipe through the photos or open a project to read what it is about.'}</p>
				</div>
				<div class="wip-list">
				${list.map(w => wipCard(w, lang)).join('\n\t\t\t\t')}
				</div>
			</div>
		</section>`;
}
const wipList = C => (C.modding?.wip || []).filter(w => w.visible !== false && w.name);
const wipFile = (lang, w) => (lang === 'pl' ? '' : 'en/') + `wip-${w.slug || w.id}.html`;
const wipImgs = w => (w.images || []).filter(Boolean).map(x => typeof x === 'string' ? { src: x } : x);
const wipPct = (w, stages) => Math.max(0, Math.min(100, Number(w.progress) || Math.round(100 * stages.filter(x => x[1] === 'done').length / Math.max(1, stages.length))));
const wipStatus = lang => lang === 'pl' ? { done: 'Gotowe', wip: 'W trakcie', plan: 'Planowane', hold: 'Wstrzymane' } : { done: 'Done', wip: 'In progress', plan: 'Planned', hold: 'On hold' };
// pasek postępu: projekt bez etapów i bez podanego procentu (np. z KingMods) go nie ma
const wipBar = (w, stages, pct, lang, role = true) => stages.length || Number(w.progress) ? `<${role ? 'div' : 'span'} class="wip-progress"${role ? ` role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${lang === 'pl' ? 'Postęp prac' : 'Progress'}"` : ''}><span class="wip-bar"><b class="w${Math.round(pct / 5) * 5}"></b></span><small>${pct}%</small></${role ? 'div' : 'span'}>` : '';
const wipDay = (d, lang) => new Date(d).toLocaleDateString(lang === 'pl' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Warsaw' });
const wipDate = (w, lang) => w.date ? `${lang === 'pl' ? 'Ostatnia aktualizacja' : 'Last update'}: ${wipDay(w.date, lang)}` : '';
// logo projektu (np. RT²⁵) na tle promieni
const wipLogo = (w, badge = true) => `<div class="wip-logo" aria-hidden="true"><span class="wip-rays"><i></i><i></i><i></i><i></i><i></i></span><b>${esc(w.logo?.main || 'WIP')}</b>${w.logo?.sup ? `<sup>${esc(w.logo.sup)}</sup>` : ''}${badge ? '<span class="wip-badge"><i></i>Work in progress</span>' : ''}</div>`;
// karuzela zdjęć: przewijanie palcem / myszą / strzałkami, miniatury; klik w zdjęcie → artykuł (karta) albo pełny ekran (strona projektu)
function wipCarousel(w, lang, { href = '', big = false } = {}) {
	const pl = lang === 'pl', imgs = wipImgs(w);
	if (!imgs.length) return '';
	const cap = x => x[lang] || x.pl || w.name;
	const ext = x => /^https?:/.test(x.src);
	const sizes = big ? '(max-width: 1180px) 100vw, 1100px' : '(max-width: 860px) 100vw, 640px';
	return `<div class="wip-carousel${big ? ' big' : ''}" data-wip-carousel${href ? ` data-href="${esc(href)}"` : ' data-full'}>
						<div class="wip-track" tabindex="0" aria-label="${pl ? 'Zdjęcia projektu — przewiń w bok' : 'Project photos — scroll sideways'}">
							${imgs.map((x, i) => `<figure class="wip-slide"><img src="${esc(ext(x) ? x.src : x.src + '-1600.webp')}"${ext(x) ? ' referrerpolicy="no-referrer"' : ` srcset="${esc(x.src)}-800.webp 800w, ${esc(x.src)}-1600.webp 1600w" sizes="${sizes}"`} alt="${esc(cap(x))}" width="1600" height="900" loading="${i ? 'lazy' : 'eager'}" decoding="async" draggable="false"><figcaption>${esc(cap(x))}</figcaption></figure>`).join('')}
						</div>
						${imgs.length > 1 ? `<button type="button" class="wip-nav prev" data-dir="-1" aria-label="${pl ? 'Poprzednie zdjęcie' : 'Previous photo'}">${I.chevL}</button><button type="button" class="wip-nav next" data-dir="1" aria-label="${pl ? 'Następne zdjęcie' : 'Next photo'}">${I.chevR}</button>
						<span class="wip-count"><b>1</b> / ${imgs.length}</span>
						<div class="wip-thumbs">${imgs.map((x, i) => `<button type="button" aria-label="${esc(cap(x))}"${i ? '' : ' class="on" aria-current="true"'}><img src="${esc(ext(x) ? x.src : x.src + '-320.webp')}" alt="" width="320" height="180" loading="lazy"></button>`).join('')}</div>` : ''}
					</div>`;
}
function wipCard(w, lang) {
	const pl = lang === 'pl', L = w[lang] || w.pl || {}, stages = L.stages || [], st = wipStatus(lang), pct = wipPct(w, stages);
	const href = wipFile(lang, w).replace(/^en\//, ''), imgs = wipImgs(w);
	const short = stages.filter(x => x[1] !== 'done').slice(0, 4), done = stages.filter(x => x[1] === 'done').length;
	return `<article class="wip-card glass reveal">
					<div class="wip-visual${imgs.length ? '' : ' empty'}">
						${wipLogo(w)}
						${wipCarousel(w, lang, { href })}
					</div>
					<div class="wip-body">
						<span class="tool-tag">${esc(L.tag || '')}</span>
						<h3><a href="${href}">${esc(w.name)}</a></h3>
						<p class="tool-pitch">${esc(L.lead || '')}</p>
						${wipBar(w, stages, pct, lang)}
						${stages.length ? `<p class="wip-done">${I.checkC || '✓'} ${pl ? `${done} z ${stages.length} etapów gotowe` : `${done} of ${stages.length} stages done`}</p>` : w.date ? `<p class="wip-done">${wipDate(w, lang)}</p>` : ''}
						${short.length ? `<ol class="wip-stages">${short.map(([t, k]) => `<li class="${esc(k)}"><span class="dot" aria-hidden="true"></span><span>${esc(t)}</span><small>${st[k] || ''}</small></li>`).join('')}</ol>` : ''}
						<div class="actions"><a class="btn primary" href="${href}">${pl ? 'Szczegóły projektu' : 'Project details'} ${I.arrow}</a></div>
					</div>
				</article>`;
}

/* lista projektów „Work in progress”: miniatury artykułów */
function wipIndexPage(C, lang) {
	const p = PAGES[lang], pl = lang === 'pl', fname = (pl ? '' : 'en/') + p.wip, list = wipList(C);
	const tile = w => {
		const L = w[lang] || w.pl || {}, stages = L.stages || [], pct = wipPct(w, stages), i0 = wipImgs(w)[0], href = wipFile(lang, w).replace(/^en\//, ''), done = stages.filter(x => x[1] === 'done').length;
		const next = stages.find(x => x[1] === 'wip');
		return `<a class="wip-tile glass reveal" href="${href}">
					<span class="wip-tile-img">${i0 ? `<img src="${esc(/^https?:/.test(i0.src) ? i0.src : i0.src + '-800.webp')}" alt="" width="800" height="450" loading="lazy" referrerpolicy="no-referrer">` : ''}${wipLogo(w, false)}<span class="wip-badge"><i></i>${(w.downloads || []).length ? (pl ? 'Beta do pobrania' : 'Beta available') : 'Work in progress'}</span></span>
					<span class="wip-tile-body">
						<span class="tool-tag">${esc(L.tag || '')}</span>
						<b>${esc(w.name)}</b>
						<span class="muted">${esc(L.lead || '')}</span>
						${wipBar(w, stages, pct, lang, false)}
						<span class="wip-tile-meta"><span>${!stages.length ? wipDate(w, lang) : pl ? `${done} z ${stages.length} etapów gotowe` : `${done} of ${stages.length} stages done`}</span>${next ? `<span>${pl ? 'Teraz' : 'Now'}: ${esc(next[0])}</span>` : ''}</span>
						<span class="wip-tile-cta">${pl ? 'Czytaj więcej' : 'Read more'} ${I.arrow}</span>
					</span>
				</a>`;
	};
	const body = `		<section class="mods-bar"><div class="wrap">
${modTop(lang)}
		</div></section>
		<section class="wip-index">
			<div class="wrap">
				<div class="section-head">
					<span class="eyebrow glass"><i></i>${pl ? 'W budowie' : 'Under construction'}</span>
					<h1>Work in <span class="grad">progress</span></h1>
					<p class="muted">${pl ? 'Projekty, nad którymi teraz pracujemy. Kliknij, żeby przeczytać, o co w nich chodzi, co już działa i co jeszcze przed nami.' : 'Projects we are working on right now. Click one to read what it is about, what already works and what is still ahead.'}</p>
				</div>
				<div class="wip-tiles">
				${list.map(tile).join('\n\t\t\t\t')}
				</div>
			</div>
		</section>`;
	return [fname, shell(C, lang, fname, 'mods', pl ? 'Work in progress — projekty w budowie | Dodos Modding' : 'Work in progress — projects under construction | Dodos Modding', pl ? `Projekty Dodos Modding w budowie: ${list.slice(0, 3).map(w => w.name).join(', ')}.` : `Dodos Modding projects under construction: ${list.slice(0, 3).map(w => w.name).join(', ')}.`, body, (i => !i ? 'images/collab/siemanek-x-dodos.jpg' : /^https?:/.test(i.src) ? i.src : i.src + '-1600.webp')(wipImgs(list[0] || {})[0]))];
}
/* strona projektu WIP: pełny artykuł */
function wipPage(C, lang, w) {
	const p = PAGES[lang], pl = lang === 'pl', L = w[lang] || w.pl || {}, stages = L.stages || [], st = wipStatus(lang), pct = wipPct(w, stages);
	const fname = wipFile(lang, w), other = wipFile(pl ? 'en' : 'pl', w);
	PAIR[fname] = other; PAIR[other] = fname;
	const yt = ytUrl(C), imgs = wipImgs(w), others = wipList(C).filter(x => x !== w);
	const para = s => `<p>${esc(s)}</p>`;
	const dls = (w.downloads || []).filter(d => /^https:\/\//.test(d.url || ''));
	const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
	const dlBox = dls.length ? `<div class="glass wip-box dl" id="${pl ? 'pobierz' : 'download'}">
							<h2>${pl ? 'Pobierz betę' : 'Download the beta'}</h2>
							<ul class="wip-dl">${dls.map(d => `<li class="${d.main ? 'main' : ''}"><a class="btn${d.main ? ' primary' : ''}" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${I.dl || ''} ${esc(d.name)}</a><small>${esc(d[lang] || d.pl || '')}${d.mod ? ` · <a href="${modFile(lang, d.mod).replace(/^en\//, '')}">${pl ? 'strona moda' : 'mod page'}</a>` : ''} · ${esc(host(d.url))}</small></li>`).join('')}</ul>
							${w.extraReq ? `<p class="muted small">${esc(w.extraReq[lang] || w.extraReq.pl)}</p>` : ''}
						</div>` : '';
	const art = (L.article || []).map(s => `
					<section class="wip-sec">
						<h2>${esc(s.h)}</h2>${s.date ? `
						<p class="muted small"><time datetime="${esc(s.date)}">${wipDay(s.date, lang)}</time></p>` : ''}
						${(s.blocks || []).map(b => Array.isArray(b) ? `<ul>${b.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : para(b)).join('\n\t\t\t\t\t\t')}
						${(s.p || []).map(para).join('\n\t\t\t\t\t\t')}
						${s.list?.length ? `<ul>${s.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
					</section>`).join('');
	const body = `		<section class="mods-bar"><div class="wrap">
${modTop(lang)}
		</div></section>
		<section class="wip-page">
			<div class="wrap">
				<nav class="crumbs" aria-label="${pl ? 'Ścieżka' : 'Breadcrumb'}"><a href="${p.mod}">Dodos Modding</a><span>›</span><a href="${p.wip}">Work in progress</a><span>›</span><span aria-current="page">${esc(w.name)}</span></nav>
				<header class="wip-hero glass">
					${wipLogo(w)}
					<div class="wip-hero-body">
						<span class="tool-tag">${esc(L.tag || '')}</span>
						<h1>${esc(w.name)}</h1>
						<p class="lead">${esc(L.lead || '')}</p>
						${wipBar(w, stages, pct, lang)}
						${dls.length ? `<div class="actions"><a class="btn primary" href="#${pl ? 'pobierz' : 'download'}">${I.dl || ''} ${pl ? 'Pobierz betę' : 'Download the beta'}</a></div>` : ''}
					</div>
				</header>
				${wipCarousel(w, lang, { big: true })}
				<div class="wip-layout">
					<article class="wip-article">${art}
					</article>
					<aside class="wip-side">
						${dlBox}
						${stages.length ? `<div class="glass wip-box">
							<h2>${pl ? 'Etapy' : 'Stages'}</h2>
							<ol class="wip-stages">${stages.map(([t, k]) => `<li class="${esc(k)}"><span class="dot" aria-hidden="true"></span><span>${esc(t)}</span><small>${st[k] || ''}</small></li>`).join('')}</ol>
						</div>` : ''}
						${w.kingmods ? `<div class="glass wip-box">
							<h2>KingMods</h2>
							<p class="muted">${[wipDate(w, lang), pl ? 'Projekt ma też stronę na KingMods: tam można go obserwować i komentować.' : 'The project also has a page on KingMods, where you can follow and comment on it.'].filter(Boolean).join('. ')}</p>
							<a class="btn" href="${esc(w.kingmods)}" target="_blank" rel="noopener noreferrer">${pl ? 'Zobacz na KingMods' : 'View on KingMods'}</a>
						</div>` : ''}
						<div class="glass wip-box yt">
							<h2>${pl ? 'Śledź postępy' : 'Follow the progress'}</h2>
							<p class="muted">${pl ? 'Nowe zdjęcia i filmy z prac wrzucamy na YouTube.' : 'New photos and videos from the work go up on YouTube.'}</p>
							<a class="btn primary yt" href="${esc(yt)}" target="_blank" rel="noopener noreferrer">${I.play} YouTube</a>
							<a class="btn" href="${p.mcontact}">${pl ? 'Napisz do nas' : 'Contact us'}</a>
						</div>
					</aside>
				</div>
				${others.length ? `<div class="wip-more">
					<h2>${pl ? 'Inne projekty w budowie' : 'Other projects in progress'}</h2>
					<div class="wip-more-list">${others.map(o => { const oi = wipImgs(o)[0]; return `<a class="glass wip-mini" href="${wipFile(lang, o).replace(/^en\//, '')}">${oi ? `<img src="${esc(/^https?:/.test(oi.src) ? oi.src : oi.src + '-800.webp')}" alt="" width="800" height="450" loading="lazy" referrerpolicy="no-referrer">` : ''}<b>${esc(o.name)}</b><small>${esc((o[lang] || o.pl || {}).tag || '')}</small></a>`; }).join('')}</div>
				</div>` : ''}
			</div>
		</section>`;
	const head = `
	<script src="assets/mods-browser.js?v=${ASSET_V}" defer></script>`;
	const og = imgs[0] ? (/^https?:/.test(imgs[0].src) ? imgs[0].src : imgs[0].src + '-1600.webp') : 'images/collab/siemanek-x-dodos.jpg';
	return [fname, shell(C, lang, fname, 'mods', `${w.name} — ${pl ? 'w budowie' : 'work in progress'} | Dodos Modding`, cutText(plain(L.lead || ''), 158), body, og, head)];
}

/* ------------------------------------------------------------------ wszystko naraz */
const redirectPage = (lang, to, t) => `<!DOCTYPE html>\n<html lang="${lang}"><head><meta charset="utf-8">\n<title>${esc(t)}</title>\n<meta http-equiv="refresh" content="0; url=${esc(to)}">\n<link rel="canonical" href="${esc(to)}">\n<meta name="robots" content="noindex">\n</head><body><a href="${esc(to)}">${esc(t)}</a></body></html>\n`;
let DETAILS = {};
// „Na czasie”: przyrost pobrań z content/stats-history.json (ostatnie 7 dni, a jeśli historia krótsza — od pierwszego dnia)
let HISTORY = null;
const trendOf = (id, dl) => {
	const h = HISTORY?.mods?.[id];
	if (!h || !Array.isArray(h) || !HISTORY.days?.length) return {};
	const n = h.length, back = Math.min(7, n - 1);
	if (back < 1) return {};
	const old = Number(h[n - 1 - back]) || 0;
	return { trend: Math.max(0, Math.max(dl, Number(h[n - 1]) || 0) - old), trendDays: back };
};
export function renderSite(C, images = {}, live = null, details = {}, history = null) {
	DETAILS = details || {};
	HISTORY = history || null;
	const IMG = images.images || images;
	C = applyLive(C, live);
	const out = {};
	{ const m = new Map(); for (const x of allMods(C, DETAILS)) if (x.brand?.slug && !x.in && !x.game) { const e = m.get(x.brand.slug) || { ...x.brand, n: 0 }; e.n++; m.set(x.brand.slug, e); }
		BRANDS = [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'pl')); }
	const gn = new Map();
	for (const m of allMods(C, DETAILS)) if (!m.in) gn.set(gameOf(m), (gn.get(gameOf(m)) || 0) + 1);
	GAMES = [...gn].map(([g, n]) => ({ g, n })).sort((a, b) => b.g.localeCompare(a.g));
	for (const { g } of GAMES) { const a = gamePage(g, 'pl'), b = 'en/' + gamePage(g, 'en'); PAIR[a] = b; PAIR[b] = a; }
	CATBAR = { pl: buildCatBar(C, 'pl'), en: buildCatBar(C, 'en') };
	MODS_THEME = ['farma', 'zachod', 'ocean', 'karmazyn', 'korupcja', 'czern'].includes(C.settings?.modsTheme) ? C.settings.modsTheme : '';
	STATS_URL = /^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/i.test(C.settings?.statsUrl || '') ? C.settings.statsUrl.replace(/\/$/, '') : '';
	for (const lang of ['pl', 'en']) {
		for (const [f, h] of [home(C, lang, IMG), offer(C, lang), modding(C, lang, IMG), modsPage(C, lang, IMG), ...GAMES.filter(x => x.g !== 'fs25').map(x => modsPage(C, lang, IMG, x.g)), collabPage(C, lang, IMG), modsContactPage(C, lang), contactPage(C, lang), toolsPage(C, lang), galleryPage(C, lang, IMG), lawPage(C, lang), privacyPage(C, lang), detailing(C, lang), pcPage(C, lang)]) out[f] = fixPaths(f, h);
	}
	out['404.html'] = notFound(C);
	out['content/vehicles.json'] = JSON.stringify(vehiclesData(C)) + '\n';
	// lista wszystkich modów dla wyszukiwarki i podstrony „Mody FS25”
	const ALL = allMods(C, DETAILS);
	// strony do podpowiedzi w wyszukiwarce: projekty w budowie i narzędzia
	const PAGES_IDX = [
		...wipList(C).map(w => ({ t: w.name, k: [w.pl?.tag, w.en?.tag, w.logo?.main, w.id].filter(Boolean).join(' '), href: { pl: wipFile('pl', w).replace(/\.html$/, ''), en: wipFile('en', w).replace(/^en\/|\.html$/g, '') }, kind: { pl: 'Projekt w budowie', en: 'Work in progress' } })),
		...((C.modding?.tools || []).length ? [{ t: { pl: 'Narzędzia do modyfikacji', en: 'Modding tools' }, k: 'narzedzia tools perf profiler icon generator modding', href: { pl: PAGES.pl.tools.replace(/\.html$/, ''), en: PAGES.en.tools.replace(/\.html$/, '') }, kind: { pl: 'Strona', en: 'Page' } }] : []),
		{ t: 'Work in progress', k: 'w budowie projekty wip work in progress', href: { pl: PAGES.pl.wip.replace(/\.html$/, ''), en: PAGES.en.wip.replace(/\.html$/, '') }, kind: { pl: 'Strona', en: 'Page' } },
	];
	const FEAT = featuredIds(C);
	// nazwy pojazdów z paczek (np. „1224” w Ursus 6 Pack) — żeby wyszukiwarka znajdowała je po modelu
	const VEHW = Object.fromEntries(Object.entries(vehiclesData(C)).map(([id, vs]) => [id, [...new Set(vs.flatMap(v => [...(v.brands || []), v.name, ...(v.models || []).map(x => x.name)]).filter(Boolean).join(' ').split(/[\s/()]+/).filter(w => w.length > 1))].join(' ')]).filter(([, w]) => w));
	out['content/mods-index.json'] = JSON.stringify({ updated: live?.updated || null, mods: ALL.map(m => ({ ...m, ...(FEAT.has(String(m.id)) ? { feat: true } : {}), ...(VEHW[m.id] ? { veh: VEHW[m.id] } : {}) })), pages: PAGES_IDX }) + '\n';
	// osobne strony modów (tylko mody z KingMods, z numerem)
	const modPages = [];
	for (const lang of ['pl', 'en']) for (const [f, h] of [appsPage(C, lang), ...((C.photos || []).length ? [photoPage(C, lang, IMG)] : [])]) { out[f] = fixPaths(f, h); modPages.push([f, '']); }
	for (const m of ALL) if (m.id) for (const lang of ['pl', 'en']) { const [f, h] = modDetailPage(C, lang, m, ALL); out[f] = fixPaths(f, h); modPages.push([f, (m.date || '').slice(0, 10)]); }
	// połączone mody: stary adres duplikatu prowadzi do moda, który został
	{ const have = new Set(ALL.map(m => String(m.id)));
		for (const [from, g] of mergesOf(C.modding)) if (have.has(g.into) && !have.has(from)) for (const lang of ['pl', 'en']) {
			const to = urlOf(modFile(lang, g.into)), t = ALL.find(m => String(m.id) === g.into)?.title || 'Mod';
			out[modFile(lang, from)] = redirectPage(lang, to, t);
		} }
	// ukryty projekt: stary adres prowadzi do wydanego moda (zestaw z tym artykułem), a bez niego do listy „W budowie”
	for (const w of (C.modding?.wip || []).filter(w => w.visible === false && w.name)) for (const lang of ['pl', 'en']) {
		const b = (C.modding.bundles || []).find(b => b.visible !== false && b.wip === wipFile('pl', w)), id = b && kmId(b.main);
		const to = urlOf(id && ALL.some(m => String(m.id) === id) ? modFile(lang, id) : (lang === 'pl' ? '' : 'en/') + PAGES[lang].wip);
		out[wipFile(lang, w)] = redirectPage(lang, to, w.name);
	}
	// strony projektów „Work in progress”
	for (const w of wipList(C)) for (const lang of ['pl', 'en']) { const [f, h] = wipPage(C, lang, w); out[f] = fixPaths(f, h); modPages.push([f, '']); }
	for (const lang of ['pl', 'en']) { const [f, h] = wipIndexPage(C, lang); out[f] = fixPaths(f, h); }
	const pages = ['', 'oferta.html', 'konfigurator-pc.html', 'en/pc-configurator.html', 'modding-fs25.html', 'galeria-fs25.html', 'detailing.html', 'en/', 'en/services.html', 'en/fs25-modding.html', 'en/fs25-gallery.html', 'en/detailing.html', 'prawa-autorskie.html', 'en/copyright.html', 'polityka-prywatnosci.html', 'en/privacy-policy.html', 'wspolpraca-fs25.html', 'en/fs25-collabs.html', 'mody-fs25.html', 'en/fs25-mods.html', 'kontakt-modding.html', 'en/modding-contact.html', 'kontakt.html', 'en/contact.html', 'narzedzia-fs25.html', 'en/fs25-tools.html', 'w-budowie.html', 'en/work-in-progress.html', ...GAMES.filter(x => x.g !== 'fs25').flatMap(x => [gamePage(x.g, 'pl'), 'en/' + gamePage(x.g, 'en')])];

	// kanał Atom z nowymi i zaktualizowanymi modami (czytniki RSS, Discord/Fluxer, Feedly)
	const xe = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
	const stamp = m => { const d = new Date(m.upd || m.date || 0); return isNaN(d) ? new Date(0) : d; };
	const recent = ALL.filter(m => m.id).sort((a, b) => stamp(b) - stamp(a)).slice(0, 40);
	for (const lang of ['pl', 'en']) {
		const pl = lang === 'pl', self = SITE + (pl ? '' : 'en/') + 'feed.xml';
		const T = v => (v && typeof v === 'object') ? (v[lang] || v.pl || v.en || '') : (v || '');
		out[(pl ? '' : 'en/') + 'feed.xml'] = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang}">
  <title>${pl ? 'Dodos Modding — nowe mody FS25' : 'Dodos Modding — new FS25 mods'}</title>
  <subtitle>${pl ? 'Nowe i zaktualizowane mody Farming Simulator 25 od Siemanka i współpracujących twórców.' : 'New and updated Farming Simulator 25 mods from Siemanek and partner creators.'}</subtitle>
  <link rel="self" href="${self}"/>
  <link rel="alternate" type="text/html" href="${urlOf((pl ? '' : 'en/') + PAGES[lang].mods)}"/>
  <id>${self}</id>
  <icon>${SITE}images/brand/icon-192.png</icon>
  <updated>${(recent[0] ? stamp(recent[0]) : new Date()).toISOString()}</updated>
${recent.map(m => {
		const link = urlOf(modFile(lang, m.id)), when = stamp(m).toISOString(), upd = m.upd && m.date && m.upd !== m.date;
		const desc = T((DETAILS[m.id] || {})[lang]) || T(m.desc) || '';
		const summary = plain(String(desc)).replace(/\s+/g, " ").trim().slice(0, 400);
		return `  <entry>
    <title>${xe((upd ? (pl ? 'Aktualizacja: ' : 'Update: ') : '') + m.title + (m.version ? ' ' + m.version : ''))}</title>
    <link rel="alternate" type="text/html" href="${link}"/>
    <id>${link}#${xe(m.version || when)}</id>
    <updated>${when}</updated>
    <author><name>${xe(m.author || 'Siemanek')}</name></author>
    <category term="${xe(T(m.cat))}"/>
    <summary>${xe(summary)}</summary>${m.image ? `
    <link rel="enclosure" type="image/jpeg" href="${xe(m.image)}"/>` : ''}
  </entry>`; }).join('\n')}
</feed>
`;
	}
	const today = new Date().toISOString().slice(0, 10);
	for (const f of Object.keys(out)) if (f.endsWith('.html')) out[f] = cleanLinks(out[f]);
	out['sitemap.xml'] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
		pages.map(p => `  <url><loc>${urlOf(p)}</loc><lastmod>${today}</lastmod><priority>${p === '' || p === 'modding-fs25.html' ? '1.0' : '0.7'}</priority></url>\n`).join('') +
		modPages.map(([f, d]) => `  <url><loc>${urlOf(f)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}<priority>0.6</priority></url>\n`).join('') + '</urlset>\n';
	return out;
}
