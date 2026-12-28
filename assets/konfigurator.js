// Konfigurator PC — wersja online (konfigurator-pc.html, en/pc-configurator.html). Liczy tak samo jak aplikacja na Windows.
// Zestaw jest tylko w tej przeglądarce (localStorage) i w linku, który gość sam komuś wyśle (część adresu po „#” nie trafia na serwer).
const V = new URL(import.meta.url).search;
const { KATEGORIE, naLiczbe, nazwaSklepu, zgadnijKategorie } = await import('./pc-parse.js' + V);

const root = document.querySelector('[data-pc]');
const EN = document.documentElement.lang === 'en', KLUCZ = 'dodo-pc-zestaw';
const $ = s => root.querySelector(s);
const L = (pl, en) => (EN ? en : pl);
const lok = EN ? 'en-GB' : 'pl-PL';
const zl = n => n.toLocaleString(lok, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + (EN ? ' PLN' : ' zł');
const KAT_EN = { 'Procesor': 'CPU', 'Chłodzenie CPU': 'CPU cooler', 'Płyta główna': 'Motherboard', 'Pamięć RAM': 'RAM', 'Karta graficzna': 'Graphics card', 'Dysk SSD': 'SSD', 'Dysk HDD': 'Hard drive', 'Zasilacz': 'Power supply', 'Obudowa': 'Case', 'Wentylator': 'Fan', 'Monitor': 'Monitor', 'Klawiatura': 'Keyboard', 'Mysz': 'Mouse', 'Inne': 'Other' };
const kat = k => (EN ? KAT_EN[k] || k : k);
const KLUCZOWE = ['Procesor', 'Płyta główna', 'Pamięć RAM', 'Karta graficzna', 'Dysk SSD', 'Zasilacz', 'Obudowa', 'Chłodzenie CPU'];
const BLEDY = {
	sklep: L('Tego sklepu nie odczytuję. Wpisz cenę sam.', 'This shop is not supported. Enter the price yourself.'),
	blokada: L('Sklep nie wpuszcza automatów. Wpisz cenę sam.', 'The shop blocks automated reading. Enter the price yourself.'),
	brak_ceny: L('Nie znalazłem ceny na stronie. Wpisz ją sam.', 'No price found on the page. Enter it yourself.'),
	nie_ma: L('Ta oferta już nie istnieje.', 'This offer no longer exists.'),
	polaczenie: L('Sklep nie odpowiada. Spróbuj później albo wpisz cenę.', 'The shop is not responding. Try later or enter the price.'),
	limit: L('Za dużo zapytań naraz. Odczekaj kilka minut.', 'Too many requests. Wait a few minutes.'),
	arkusz: L('Nie mogę otworzyć tego arkusza. Udostępnij go („Każda osoba mająca link”) albo pobierz jako .xlsx i wczytaj plik.', 'Can’t open this sheet. Share it (“Anyone with the link”) or download it as .xlsx and load the file.'),
};
const IKONY = {
	'import': 'M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3', 'odswiez': 'M20 11a8 8 0 0 0-14.5-4L4 9m0-5v5h5M4 13a8 8 0 0 0 14.5 4L20 15m0 5v-5h-5',
	'edytuj': 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', 'kosz': 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
	'Procesor': 'M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
	'Chłodzenie CPU': 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5',
	'Płyta główna': 'M4 4h16v16H4zM8 8h5v5H8zM16 7v7M8 16.5h8', 'Pamięć RAM': 'M3 8h18v7H3zM6 15v2.5M10 15v2.5M14 15v2.5M18 15v2.5M7 10.5v2M12 10.5v2M17 10.5v2',
	'Karta graficzna': 'M3 7h17v9H3zM3 5v14M8.5 9.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM15 9.3a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM7 16v2.5h7V16',
	'Dysk SSD': 'M3 9h18v6H3zM6 12h4M13 12h2M18 9v6', 'Dysk HDD': 'M5 3h14v18H5zM12 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11l3 5',
	'Zasilacz': 'M3 6h18v12H3zM10 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM17 10v4', 'Obudowa': 'M7 3h10v18H7zM10 6.5h4M10 9.5h4M12 16.5h.01',
	'Wentylator': 'M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 10.5C10 7 11 4 14 4s3 4-1 7M13.3 12.7c4 .2 6 2.5 4.5 5s-5 .5-5-4M10.7 12.7C8.5 16 5.3 16.5 4 14s2-5 6.3-2.5',
	'Monitor': 'M3 4h18v12H3zM12 16v4M8 20h8', 'Klawiatura': 'M3 7h18v10H3zM7 10.5h.01M11 10.5h.01M15 10.5h.01M8 14h8', 'Mysz': 'M12 3a5 5 0 0 0-5 5v8a5 5 0 0 0 10 0V8a5 5 0 0 0-5-5zM12 7v3',
	'Inne': 'M12 3l8 4.5v9L12 21l-8-4.5v-9z',
};

/* ---------------------------------------------------------------- pomocnicze */
function el(tag, attrs = {}, ...dzieci) {
	const e = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) {
		if (v == null || v === false) continue;
		if (k === 'class') e.className = v;
		else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
		else if (k === 'value') e.value = v;
		else e.setAttribute(k, v === true ? '' : v);
	}
	e.append(...dzieci.flat().filter(x => x != null && x !== false));
	return e;
}
function ikona(n) {
	const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
	s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'pc-i'); s.setAttribute('aria-hidden', 'true');
	p.setAttribute('d', IKONY[n] || IKONY.Inne); s.append(p);
	return s;
}
const web = v => { try { const u = new URL(String(v).trim()); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };
const kwota = v => { const n = naLiczbe(v); return n != null && n >= 0 && n < 1e7 ? n : null; };
const cenaP = p => (p.reczna != null ? p.reczna : p.cena);
const wart = p => (cenaP(p) || 0) * p.ilosc;
const suma = () => stan.pozycje.reduce((s, p) => s + wart(p), 0);
const odmiana = n => (EN ? (n === 1 ? 'item' : 'items') : n === 1 ? 'pozycja' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'pozycje' : 'pozycji');
let nr = 0;
const pozycja = o => {
	const url = o.url ? web(o.url) : null, obraz = o.obraz && /^https:/i.test(o.obraz) ? web(o.obraz) : null;
	return {
		id: 'p' + Date.now().toString(36) + (nr++), kategoria: KATEGORIE.includes(o.kategoria) ? o.kategoria : 'Inne', auto: !!o.auto,
		nazwa: String(o.nazwa || '').trim().slice(0, 160), nazwaReczna: !!o.nazwaReczna, url, obraz, cena: kwota(o.cena), reczna: kwota(o.reczna),
		ilosc: Math.max(1, Math.min(99, Math.round(Number(o.ilosc)) || 1)), kiedy: o.kiedy || null, blad: o.blad && BLEDY[o.blad] ? o.blad : null, uwagi: String(o.uwagi || '').slice(0, 200),
	};
};

/* ---------------------------------------------------------------- stan */
const pusty = () => ({ budzet: 0, pozycje: [] });
function odczytaj() {
	try {
		const s = JSON.parse(localStorage.getItem(KLUCZ) || 'null');
		if (s && Array.isArray(s.pozycje)) return { budzet: kwota(s.budzet) || 0, pozycje: s.pozycje.slice(0, 200).map(pozycja) };
	} catch { /* brak dostępu albo uszkodzony zapis */ }
	return pusty();
}
let stan = odczytaj(), otwarta = null, wToku = new Set(), cofnij = null, zegar = 0;
function zapisz() {
	try { localStorage.setItem(KLUCZ, JSON.stringify(stan)); } catch { /* tryb prywatny: zestaw działa do zamknięcia karty */ }
	rysuj();
}
function powiedz(t, zly) { const k = $('.pc-msg'); k.textContent = t || ''; k.classList.toggle('zly', !!zly); }
function zCofaniem(tekst) {
	const kopia = structuredClone(stan);
	return () => {
		cofnij = kopia; clearTimeout(zegar); zapisz();
		const k = $('.pc-msg'); k.classList.remove('zly');
		k.replaceChildren(tekst + ' ', el('button', { type: 'button', class: 'pc-link', onclick: () => { if (cofnij) { stan = cofnij; cofnij = null; powiedz(''); zapisz(); } } }, L('Cofnij', 'Undo')));
		zegar = setTimeout(() => { if (cofnij === kopia) { cofnij = null; powiedz(''); } }, 12000);
	};
}

/* ---------------------------------------------------------------- ceny ze sklepów */
async function odswiez(p) {
	if (!p.url || wToku.has(p.id)) return;
	wToku.add(p.id); rysuj();
	let w;
	try {
		const r = await fetch('/api/pc/cena', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: p.url }) });
		w = await r.json(); if (!r.ok && !w.blad) w = { blad: 'polaczenie' };
	} catch { w = { blad: 'polaczenie' }; }
	wToku.delete(p.id);
	const q = stan.pozycje.find(x => x.id === p.id);
	if (q) {
		if (w.nazwa && !q.nazwaReczna) q.nazwa = String(w.nazwa).slice(0, 160);
		if (w.obraz && !q.obraz && /^https:/i.test(w.obraz)) q.obraz = web(w.obraz);
		if (w.cena != null) { q.cena = kwota(w.cena); q.kiedy = new Date().toISOString(); q.blad = null; }
		else q.blad = BLEDY[w.blad] ? w.blad : 'polaczenie';
		if (q.auto) q.kategoria = zgadnijKategorie(q.nazwa, q.url);
		zapisz();
	} else rysuj();
	return w.blad;
}
async function odswiezWszystko() {
	for (const p of stan.pozycje.filter(x => x.url)) if (await odswiez(p) === 'limit') { powiedz(BLEDY.limit, true); break; }
}
const nazwaZLinku = u => { try { const c = new URL(u).pathname.split('/').filter(Boolean).sort((a, b) => b.length - a.length)[0] || ''; return decodeURIComponent(c).replace(/\.html?$/i, '').replace(/^\d+-|-\d{5,}$/g, '').replace(/[-_]+/g, ' ').trim().slice(0, 120); } catch { return ''; } };

function dodaj(tekst, cena, kategoria) {
	tekst = tekst.trim();
	if (!tekst) return L('Wklej link albo wpisz nazwę.', 'Paste a link or type a name.');
	const link = /^https?:\/\//i.test(tekst), url = link ? web(tekst) : null;
	if (link && !url) return L('To nie wygląda na poprawny link.', 'This doesn’t look like a valid link.');
	if (cena.trim() && kwota(cena) == null) return L('Nie rozumiem tej ceny. Wpisz samą kwotę, np. 899,99.', 'Can’t read this price. Enter just the amount, e.g. 899.99.');
	if (stan.pozycje.length >= 200) return L('Zestaw może mieć najwyżej 200 pozycji.', 'A build can have up to 200 items.');
	const nazwa = url ? nazwaZLinku(url) || nazwaSklepu(url) : tekst, auto = kategoria === 'auto';
	const p = pozycja({ nazwa, nazwaReczna: !url, url, reczna: cena, auto: auto && !!url, kategoria: auto ? zgadnijKategorie(nazwa, url) : kategoria });
	stan.pozycje.push(p); zapisz();
	if (url) odswiez(p);
	return '';
}

/* ---------------------------------------------------------------- lista */
const miniatura = p => {
	const z = el('div', { class: 'pc-foto' }), brak = () => { z.replaceChildren(ikona(p.kategoria)); z.classList.add('brak'); };
	if (p.obraz) { const i = el('img', { alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', onerror: brak }); i.src = p.obraz; z.append(i); } else brak();
	return z;
};
const guzik = (ik, opis, fn, klasa = '', off = false) => el('button', { type: 'button', class: 'pc-ico ' + klasa, title: opis, 'aria-label': opis, disabled: off, onclick: fn }, ikona(ik));
const opcjeKat = wybrana => KATEGORIE.map(k => { const o = el('option', { value: k }, kat(k)); o.selected = k === wybrana; return o; });
function pole(opis, wartosc, zmiana, extra = {}) {
	const i = el('input', { type: 'text', value: wartosc, ...extra, onchange: e => zmiana(e.target.value.trim()), onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } });
	return el('label', { class: 'pc-pole' }, el('span', {}, opis), i);
}
const kiedy = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toDateString() === new Date().toDateString() ? L('dziś ', 'today ') + d.toLocaleTimeString(lok, { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(lok, { day: 'numeric', month: 'short' }); };

function wiersz(p) {
	const praca = wToku.has(p.id), c = cenaP(p), otw = otwarta === p.id;
	const ile = (d, znak, opis) => el('button', { type: 'button', 'aria-label': opis + ': ' + p.nazwa, disabled: d < 0 ? p.ilosc <= 1 : p.ilosc >= 99, onclick: () => { p.ilosc += d; zapisz(); root.querySelector(`[data-id="${p.id}"] .pc-ile button:${d < 0 ? 'first' : 'last'}-child`)?.focus(); } }, znak);
	const w = el('article', { class: 'pc-poz' + (otw ? ' otw' : ''), 'data-id': p.id },
		el('div', { class: 'pc-w' }, miniatura(p),
			el('div', { class: 'pc-opis' },
				el('div', { class: 'pc-kat' }, kat(p.kategoria)),
				p.url ? el('a', { class: 'pc-nazwa', href: p.url, target: '_blank', rel: 'noopener noreferrer nofollow' }, p.nazwa || p.url) : el('div', { class: 'pc-nazwa' }, p.nazwa),
				el('div', { class: 'pc-meta' },
					p.url && el('b', {}, nazwaSklepu(p.url)),
					praca ? el('span', { class: 'praca' }, L('Pobieram cenę…', 'Getting the price…'))
						: p.blad && p.reczna == null ? el('span', { class: 'zly' }, BLEDY[p.blad])
						: p.cena != null && p.kiedy && p.reczna == null ? el('span', {}, L('Cena: ', 'Price: ') + kiedy(p.kiedy)) : null,
					p.uwagi && el('span', {}, p.uwagi))),
			el('div', { class: 'pc-ile' }, ile(-1, '−', L('Mniej', 'Fewer')), el('span', { 'aria-label': L('Ilość', 'Quantity') }, String(p.ilosc)), ile(1, '+', L('Więcej', 'More'))),
			el('div', { class: 'pc-cena' },
				c != null ? el('b', {}, zl(c * p.ilosc)) : praca ? el('b', { class: 'brak' }, '…') : el('button', { type: 'button', class: 'pc-link', onclick: () => edytuj(p.id, true) }, L('Wpisz cenę', 'Enter price')),
				c != null && (p.reczna != null || p.ilosc > 1) ? el('small', {}, [p.reczna != null ? L('cena ręczna', 'manual price') : '', p.ilosc > 1 ? zl(c) + L('/szt.', ' each') : ''].filter(Boolean).join(', ')) : null),
			el('div', { class: 'pc-narz' },
				p.url && guzik('odswiez', L('Odśwież cenę', 'Refresh price'), () => odswiez(p), praca ? 'kreci' : '', praca),
				guzik('edytuj', L('Edytuj', 'Edit'), () => edytuj(otw ? null : p.id), otw ? 'on' : ''),
				guzik('kosz', L('Usuń', 'Remove'), () => { const po = zCofaniem(L('Usunięto „', 'Removed “') + p.nazwa.slice(0, 40) + L('”.', '”.')); stan.pozycje = stan.pozycje.filter(x => x.id !== p.id); po(); }, 'usun'))));
	if (otw) w.append(el('div', { class: 'pc-edycja' },
		pole(L('Nazwa', 'Name'), p.nazwa, v => { if (v) { p.nazwa = v.slice(0, 160); p.nazwaReczna = true; zapisz(); } }, { maxlength: 160 }),
		el('label', { class: 'pc-pole' }, el('span', {}, L('Kategoria', 'Category')), el('select', { onchange: e => { p.kategoria = e.target.value; p.auto = false; e.target.blur(); zapisz(); } }, opcjeKat(p.kategoria))),
		pole(L('Cena ręczna', 'Manual price'), p.reczna != null ? String(p.reczna).replace('.', EN ? '.' : ',') : '', v => { p.reczna = v ? kwota(v) : null; zapisz(); }, { inputmode: 'decimal', class: 'pc-reczna', placeholder: p.cena != null ? L('puste = ze sklepu', 'empty = from shop') : L('np. 899,99', 'e.g. 899.99') }),
		pole(L('Link do zdjęcia', 'Image link'), p.obraz || '', v => { p.obraz = /^https:/i.test(v) ? web(v) : null; zapisz(); }, { placeholder: 'https://…', inputmode: 'url' })));
	return w;
}
function edytuj(id, cena) { otwarta = id; rysuj(true); if (id) root.querySelector(`[data-id="${id}"] ${cena ? '.pc-reczna' : '.pc-edycja input'}`)?.focus(); }

let czeka = false;
function rysuj(wymus) {
	const l = $('.pc-lista'), a = document.activeElement;
	if (!wymus && a && l.contains(a) && a.matches('input, select')) czeka = true; // nie zabieramy pola, w którym ktoś pisze
	else {
		czeka = false;
		const kolej = p => KATEGORIE.indexOf(p.kategoria);
		l.replaceChildren(...(stan.pozycje.length ? stan.pozycje.map((p, i) => [p, i]).sort((x, y) => kolej(x[0]) - kolej(y[0]) || x[1] - y[1]).map(([p]) => wiersz(p))
			: [el('div', { class: 'pc-pusto' }, ikona('Obudowa'), el('h3', {}, L('Złóż swój pierwszy zestaw', 'Put together your first build')), el('p', {}, L('Wklej u góry link do części albo wpisz jej nazwę i cenę. Masz już zestaw w arkuszu? Zaimportuj go.', 'Paste a link to a part above, or type its name and price. Already have a build in a spreadsheet? Import it.')))]));
	}
	const n = stan.pozycje.length, s = suma(), bez = stan.pozycje.filter(p => cenaP(p) == null).length;
	$('.pc-suma').textContent = zl(s);
	$('.pc-liczba').textContent = n ? n + ' ' + odmiana(n) + (bez ? L(', w tym ' + bez + ' bez ceny', ', ' + bez + ' without a price') : '') : L('Zestaw jest pusty', 'The build is empty');

	const wg = KATEGORIE.map(k => [k, stan.pozycje.filter(p => p.kategoria === k).reduce((x, p) => x + wart(p), 0)]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]);
	const top = wg.slice(0, 6), reszta = wg.slice(6).reduce((x, y) => x + y[1], 0);
	if (reszta) top.push([null, reszta]);
	const pas = $('.pc-udzialy'), leg = $('.pc-legenda'); pas.replaceChildren(); leg.replaceChildren();
	top.forEach(([k, v], i) => {
		const kol = k ? `color-mix(in oklab, var(--accent) ${100 - i * 15}%, var(--accent-2))` : 'rgba(var(--fg), .3)';
		if (top.length > 1) { const b = el('i'); b.style.flexGrow = v; b.style.background = kol; pas.append(b); }
		const kr = el('i'); kr.style.background = kol;
		leg.append(el('li', {}, kr, el('span', {}, k ? kat(k) : L('Pozostałe', 'The rest')), el('b', {}, zl(v))));
	});

	const pb = $('.pc-budzet input'), roz = stan.budzet - s, jest = stan.budzet > 0;
	if (document.activeElement !== pb) pb.value = jest ? String(stan.budzet).replace('.', EN ? '.' : ',') : '';
	$('.pc-pasek').hidden = !jest;
	$('.pc-pasek').classList.toggle('ponad', roz < 0);
	$('.pc-pasek i').style.width = jest ? Math.min(100, s / stan.budzet * 100) + '%' : 0;
	$('.pc-zostaje').classList.toggle('ponad', jest && roz < 0);
	$('.pc-zostaje').replaceChildren(...(jest ? [roz >= 0 ? L('Zostaje ', 'Left: ') : L('Ponad budżet o ', 'Over budget by '), el('b', {}, zl(Math.abs(roz)))] : []));

	const brak = n ? KLUCZOWE.filter(k => !stan.pozycje.some(p => p.kategoria === k)) : [];
	$('.pc-braki').replaceChildren(...(brak.length ? [el('small', {}, L('Jeszcze nie wybrano', 'Not chosen yet')), el('div', {}, brak.map(k => el('button', { type: 'button', onclick: () => { $('[name=kategoria]').value = k; $('[name=tekst]').focus(); } }, ikona(k), kat(k))))] : []));

	$('[data-a=odswiez]').disabled = wToku.size > 0 || !stan.pozycje.some(p => p.url);
	for (const b of root.querySelectorAll('[data-a=wyslij], [data-a=html], [data-a=csv], [data-a=wyczysc]')) b.disabled = !n;
}

/* ---------------------------------------------------------------- link do udostępnienia */
const b64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const zb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function strumien(b, S, max = 40e6) {
	const r = new Blob([b]).stream().pipeThrough(S).getReader(), k = []; let n = 0;
	for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel(); throw new Error('max'); } k.push(value); }
	return new Uint8Array(await new Blob(k).arrayBuffer());
}
async function doLinku() {
	const d = { b: stan.budzet, p: stan.pozycje.map(p => [KATEGORIE.indexOf(p.kategoria), p.nazwa, p.url || '', p.obraz || '', p.cena, p.reczna, p.ilosc, p.kiedy ? p.kiedy.slice(0, 16) + 'Z' : '']) };
	return location.origin + location.pathname + '#z=' + b64(await strumien(new TextEncoder().encode(JSON.stringify(d)), new CompressionStream('deflate-raw')));
}
async function zLinku(h) {
	const d = JSON.parse(new TextDecoder().decode(await strumien(zb64(h), new DecompressionStream('deflate-raw'), 2e6)));
	return { budzet: kwota(d.b) || 0, pozycje: d.p.slice(0, 200).map(x => pozycja({ kategoria: KATEGORIE[x[0]], nazwa: x[1], nazwaReczna: true, url: x[2], obraz: x[3], cena: x[4], reczna: x[5], ilosc: x[6], kiedy: isNaN(new Date(x[7])) ? null : x[7] })) };
}
async function wyslij() {
	const u = await doLinku();
	try { await navigator.clipboard.writeText(u); powiedz(L('Link do zestawu skopiowany. Kto go otworzy, zobaczy Twoją listę.', 'Build link copied. Anyone who opens it will see your list.')); }
	catch { const i = el('input', { type: 'text', readonly: true, value: u, 'aria-label': L('Link do zestawu', 'Build link'), onfocus: e => e.target.select() }); $('.pc-msg').classList.remove('zly'); $('.pc-msg').replaceChildren(L('Skopiuj link: ', 'Copy the link: '), i); i.focus(); }
}

/* ---------------------------------------------------------------- eksport */
function plik(tresc, nazwa, typ) {
	const a = el('a', { href: URL.createObjectURL(new Blob([tresc], { type: typ })), download: nazwa });
	document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dzis = () => new Date().toLocaleDateString('sv-SE');
function eksportHtml() {
	const w = stan.pozycje.slice().sort((a, b) => KATEGORIE.indexOf(a.kategoria) - KATEGORIE.indexOf(b.kategoria)).map(p => `<tr><td class="img">${p.obraz ? `<img src="${esc(p.obraz)}" alt="" referrerpolicy="no-referrer">` : ''}</td><td><div class="k">${esc(kat(p.kategoria))}</div><div class="n">${p.url ? `<a href="${esc(p.url)}">${esc(p.nazwa)}</a>` : esc(p.nazwa)}</div><div class="k">${p.url ? esc(nazwaSklepu(p.url)) : ''}</div></td><td class="i">${p.ilosc} ${L('szt.', 'pcs')}</td><td class="c">${cenaP(p) != null ? zl(wart(p)) : '—'}</td></tr>`).join('\n');
	const t = L('Zestaw PC', 'PC build');
	plik(`<!DOCTYPE html>
<html lang="${L('pl', 'en')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t} – ${dzis()}</title><style>body{margin:0;background:#0e1014;color:#e8eaf0;font:15px/1.45 "Segoe UI",system-ui,sans-serif}.w{max-width:900px;margin:0 auto;padding:32px 20px}h1{font-size:26px;margin:0 0 4px}.k{color:#8b93a3;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:20px}td{padding:14px 10px;border-bottom:1px solid #252a35;vertical-align:middle}.img{width:76px}.img img{width:72px;height:72px;object-fit:contain;background:#fff;border-radius:8px;display:block}.n{font-weight:600}.n a{color:inherit}.i,.c{white-space:nowrap;text-align:right}.c{font-weight:700;font-size:17px}.s{display:flex;justify-content:space-between;align-items:baseline;margin-top:24px;padding:18px 20px;background:#171a21;border-radius:12px}.s b{font-size:28px}@media print{body{background:#fff;color:#000}.s{background:#f2f2f2}}</style></head><body><div class="w"><h1>${t}</h1><div class="k">${L('Stan cen na ', 'Prices as of ')}${dzis()}</div><table>
${w}
</table><div class="s"><span>${L('Suma zestawu', 'Build total')} (${stan.pozycje.length})</span><b>${zl(suma())}</b></div></div></body></html>
`, `${L('Zestaw PC', 'PC build')} - ${dzis()}.html`, 'text/html');
}
function eksportCsv() { // układ zgodny z aplikacją i arkuszem „Kalkulator cen PC” (nagłówki zawsze po polsku)
	// tekst zaczynający się od = + - @ arkusz uznałby za formułę — poprzedzamy go apostrofem
	const c = v => { const s = String(v ?? '').replace(/^([=+\-@\t])/, "'$1"); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
	const k = v => (v == null ? '' : String(v).replace('.', ','));
	const w = [['Kategoria', 'Podzespół', 'Link', 'Sklep', 'Cena (auto)', 'Cena ręczna', 'Ilość', 'Uwagi', 'Zdjęcie', '', '', '']];
	stan.pozycje.forEach((p, i) => w.push([p.kategoria, c(p.nazwa), c(p.url), c(p.url ? nazwaSklepu(p.url) : ''), k(p.cena), k(p.reczna), p.ilosc, c(p.uwagi), c(p.obraz), '', i ? '' : 'Budżet', i ? '' : k(stan.budzet || null)]));
	plik('\ufeff' + w.map(x => x.join(';')).join('\r\n') + '\r\n', `Zestaw PC - ${dzis()}.csv`, 'text/csv');
}

/* ---------------------------------------------------------------- import: XLSX, CSV, arkusz Google */
const unxml = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
async function xlsx(buf) {
	const d = new DataView(buf), u8 = new Uint8Array(buf), txt = new TextDecoder(), z = {};
	let k = -1;
	for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (d.getUint32(i, true) === 0x06054b50) { k = i; break; }
	if (k < 0) throw new Error();
	for (let n = d.getUint16(k + 10, true), p = d.getUint32(k + 16, true); n-- > 0 && d.getUint32(p, true) === 0x02014b50;) {
		const met = d.getUint16(p + 10, true), roz = d.getUint32(p + 20, true), dl = d.getUint16(p + 28, true), poz = d.getUint32(p + 42, true);
		z[txt.decode(u8.subarray(p + 46, p + 46 + dl))] = async () => { const s = poz + 30 + d.getUint16(poz + 26, true) + d.getUint16(poz + 28, true), b = u8.subarray(s, s + roz); return txt.decode(met ? await strumien(b, new DecompressionStream('deflate-raw')) : b); };
		p += 46 + dl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
	}
	const wez = async n => (z[n] ? z[n]() : ''), atr = (s, n) => { const m = s.match(new RegExp('(?:^|\\s)' + n + '="([^"]*)"')); return m ? unxml(m[1]) : null; };
	const teksty = s => [...s.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => unxml(m[1])).join('');
	const kol = r => { let n = 0; for (const c of r.replace(/\d/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
	const rele = async n => Object.fromEntries([...(await wez(n)).matchAll(/<Relationship\s([^>]*)>/g)].map(m => [atr(m[1], 'Id'), atr(m[1], 'Target')]));
	const wsp = [...(await wez('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => teksty(m[1] || '')), rel = await rele('xl/_rels/workbook.xml.rels'), ark = [];
	for (const m of (await wez('xl/workbook.xml')).matchAll(/<sheet\s([^>]*)>/g)) {
		const cel = String(rel[atr(m[1], 'r:id')] || ''), sc = cel.startsWith('/') ? cel.slice(1) : 'xl/' + cel, tr = await wez(sc), wiersze = [], linki = {};
		if (!tr) continue;
		const rA = await rele(sc.replace(/([^/]+)$/, '_rels/$1.rels'));
		for (const h of tr.matchAll(/<hyperlink\s([^>]*)>/g)) { const c = rA[atr(h[1], 'r:id')]; if (c) linki[atr(h[1], 'ref')] = c; }
		for (const w of tr.matchAll(/<row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
			const i = Number(atr(w[1], 'r')) - 1; if (!(i >= 0) || i > 5000) continue;
			const r = wiersze[i] = [];
			for (const c of (w[2] || '').matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
				const ref = atr(c[1], 'r'), t = atr(c[1], 't'), wn = c[2] || '', v = (wn.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
				r[kol(ref)] = t === 'inlineStr' ? teksty(wn) : v == null ? '' : t === 's' ? wsp[+v] || '' : /^(str|e|b)$/.test(t || '') ? unxml(v) : Number(v);
				if (linki[ref]) (r.linki ||= {})[kol(ref)] = linki[ref];
			}
		}
		ark.push(wiersze);
	}
	return ark;
}
function csv(t) {
	t = t.replace(/^\ufeff/, '');
	const l = t.split(/\r?\n/), nagl = l.find(x => /podzesp|kategoria/i.test(x)) || l[0] || '', sep = [';', '\t', ','].sort((a, b) => nagl.split(b).length - nagl.split(a).length)[0], W = [];
	let w = [], p = '', q = false;
	for (let i = 0; i < t.length; i++) {
		const c = t[i];
		if (q) { if (c === '"') { if (t[i + 1] === '"') { p += '"'; i++; } else q = false; } else p += c; }
		else if (c === '"' && !p) q = true; else if (c === sep) { w.push(p); p = ''; } else if (c === '\n') { w.push(p.replace(/\r$/, '')); W.push(w); w = []; p = ''; } else p += c;
	}
	if (p || w.length) { w.push(p); W.push(w); }
	return [W];
}
const NAGL = [['kategoria', /^(kategoria|category)/i], ['nazwa', /^(podzesp|nazwa|produkt|część|czesc|name|part)/i], ['url', /^(link|adres|url)/i], ['reczna', /^(cena\s*r[eę]czna|manual)/i], ['cena', /^(cena|price)/i], ['ilosc', /^(ilo|liczba|szt|qty|quantity)/i], ['uwagi', /^uwagi/i], ['obraz', /^(zdj|obraz|image)/i]];
function zTabeli(arkusze) {
	for (const w of arkusze) for (let i = 0; i < Math.min(w.length, 30); i++) {
		const m = {};
		(w[i] || []).forEach((v, k) => { const t = String(v ?? '').trim(), h = t && NAGL.find(([n, rx]) => !(n in m) && rx.test(t)); if (h) m[h[0]] = k; });
		if (!(('nazwa' in m || 'url' in m) && ('kategoria' in m || 'cena' in m || 'reczna' in m))) continue;
		const poz = [];
		for (const r of w.slice(i + 1)) {
			if (!r || poz.length >= 200) continue;
			const g = k => (k in m && r[m[k]] != null ? r[m[k]] : ''), t = k => String(g(k)).trim().replace(/^'(?=[=+\-@])/, '');
			let url = t('url'); if (!/^https?:/i.test(url)) url = r.linki?.[m.url] || r.linki?.[m.nazwa] || '';
			url = web(url) || '';
			const nazwa = t('nazwa'), cena = kwota(g('cena')), reczna = kwota(g('reczna'));
			if (!nazwa && !url && cena == null && reczna == null) continue;
			const k = t('kategoria').replace(/\s+\d+$/, ''), n = nazwa || nazwaZLinku(url) || L('Bez nazwy', 'Unnamed');
			poz.push(pozycja({ kategoria: KATEGORIE.find(x => x === k || kat(x).toLowerCase() === k.toLowerCase()) || zgadnijKategorie(n, url), nazwa: n, nazwaReczna: true, url, cena: url ? cena : null, reczna: reczna ?? (url ? null : cena), ilosc: naLiczbe(g('ilosc')) || 1, uwagi: t('uwagi'), obraz: t('obraz') }));
		}
		let budzet = 0;
		for (const r of w) { const k = r ? r.findIndex(v => /^bud[żz]et$/i.test(String(v ?? '').trim())) : -1; if (k >= 0) { budzet = kwota(r[k + 1]) || 0; break; } }
		return { budzet, pozycje: poz };
	}
	return null;
}
const dlg = $('.pc-dlg'), dm = $('.pc-dlg .pc-dmsg');
const blad = t => { dm.textContent = t || ''; };
function przyjmij(n) { // nowy zestaw z pliku, arkusza albo linku
	if (!n || !n.pozycje.length) { blad(L('Nie znalazłem tabeli z kolumnami „Podzespół”, „Link” i „Cena”.', 'No table with part, link and price columns found.')); return; }
	if (!stan.pozycje.length) { stan = n; koniecImportu(n); return; }
	$('.pc-dwybor').hidden = true; $('.pc-dpyt').hidden = false; blad('');
	$('.pc-dpyt p').textContent = L(`Wczytany zestaw ma ${n.pozycje.length} ${odmiana(n.pozycje.length)}. Co zrobić z tym, który masz teraz?`, `The loaded build has ${n.pozycje.length} ${odmiana(n.pozycje.length)}. What about the one you have now?`);
	$('[data-a=zastap]').onclick = () => { const po = zCofaniem(L('Zastąpiono zestaw.', 'Build replaced.')); stan = n; koniecImportu(n, po); };
	$('[data-a=dopisz]').onclick = () => { const po = zCofaniem(L('Dopisano części.', 'Parts added.')); stan.pozycje.push(...n.pozycje.slice(0, 200 - stan.pozycje.length)); if (!stan.budzet) stan.budzet = n.budzet; koniecImportu(n, po); };
	if (!dlg.open) dlg.showModal();
}
function koniecImportu(n, po) {
	otwarta = null; if (dlg.open) dlg.close(); (po || zapisz)();
	(async () => { for (const p of n.pozycje) if (p.url && cenaP(p) == null && await odswiez(p) === 'limit') break; })();
}
function otworzImport() { $('.pc-dwybor').hidden = false; $('.pc-dpyt').hidden = true; blad(''); dlg.showModal(); }

/* ---------------------------------------------------------------- start */
$('[name=kategoria]').append(...opcjeKat(null).map(o => { o.selected = false; return o; }));
$('[name=kategoria]').value = 'auto';
$('.pc-dodaj').addEventListener('submit', e => {
	e.preventDefault();
	const f = e.target.elements, b = dodaj(f.tekst.value, f.cena.value, f.kategoria.value);
	powiedz(b, true); if (b) return;
	f.tekst.value = f.cena.value = ''; f.kategoria.value = 'auto'; f.tekst.focus();
});
$('.pc-lista').addEventListener('focusout', () => setTimeout(() => { if (czeka) rysuj(); }, 0));
const bud = $('.pc-budzet input');
bud.addEventListener('change', () => { stan.budzet = kwota(bud.value) || 0; zapisz(); });
bud.addEventListener('keydown', e => { if (e.key === 'Enter') bud.blur(); });
const AKCJE = {
	import: otworzImport, odswiez: odswiezWszystko, wyslij, html: eksportHtml, csv: eksportCsv, zamknij: () => dlg.close(),
	wyczysc: () => { const po = zCofaniem(L('Zestaw wyczyszczony.', 'Build cleared.')); stan = pusty(); otwarta = null; po(); },
};
root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && AKCJE[b.dataset.a]) { b.closest('details')?.removeAttribute('open'); AKCJE[b.dataset.a](); } });
document.addEventListener('click', e => { for (const d of root.querySelectorAll('details[open]')) if (!d.contains(e.target)) d.removeAttribute('open'); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
const wybor = document.querySelector('.pc-wybor'); // Windows: portable czy instalator (bez skryptu przycisk pobiera portable)
if (wybor) {
	document.querySelector('[data-pc-wybor]')?.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); wybor.showModal(); });
	wybor.addEventListener('click', e => { if (e.target === wybor || e.target.closest('.pc-wersja')) wybor.close(); });
}
$('.pc-dlg input[type=file]').addEventListener('change', async e => {
	const f = e.target.files[0]; e.target.value = ''; if (!f) return;
	if (f.size > 20e6) { blad(L('Plik jest za duży (limit 20 MB).', 'The file is too large (20 MB limit).')); return; }
	try {
		const b = await f.arrayBuffer(), zip = b.byteLength > 4 && new DataView(b).getUint32(0, true) === 0x04034b50;
		let t = ''; if (!zip) try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1250').decode(b); }
		przyjmij(zTabeli(zip ? await xlsx(b) : csv(t)));
	} catch { blad(L('Nie udało się odczytać tego pliku.', 'Could not read this file.')); }
});
$('.pc-dlg form').addEventListener('submit', async e => {
	e.preventDefault();
	const v = e.target.elements.link.value.trim(), m = v.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})/), z = v.match(/#z=([\w-]+)$/), b = e.target.querySelector('button');
	b.disabled = true; blad(L('Wczytuję…', 'Loading…'));
	try {
		if (z) przyjmij(await zLinku(z[1]));
		else if (!m) blad(L('Wklej link do Arkuszy Google albo link do zestawu z tej strony. Listy i koszyki ze sklepów wczytuje aplikacja na komputer.', 'Paste a Google Sheets link or a build link from this page. Shop lists and carts can be loaded by the desktop app.'));
		else {
			const r = await fetch('/api/pc/arkusz', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: m[1] }) });
			if (!r.ok || /json/.test(r.headers.get('content-type') || '')) { const j = await r.json().catch(() => ({})); blad(BLEDY[j.blad] || BLEDY.arkusz); } else przyjmij(zTabeli(await xlsx(await r.arrayBuffer())));
		}
	} catch { blad(BLEDY.arkusz); }
	b.disabled = false;
});
async function hash() {
	const m = /^#z=([\w-]+)$/.exec(location.hash); if (!m) return;
	powiedz('');
	history.replaceState(null, '', location.pathname + location.search);
	document.getElementById('konfigurator')?.scrollIntoView();
	try { const n = await zLinku(m[1]); if (!n.pozycje.length) throw 0; if (stan.pozycje.length && JSON.stringify(n.pozycje.map(p => [p.nazwa, cenaP(p), p.ilosc])) === JSON.stringify(stan.pozycje.map(p => [p.nazwa, cenaP(p), p.ilosc]))) return; przyjmij(n); }
	catch { powiedz(L('Ten link do zestawu jest uszkodzony.', 'This build link is broken.'), true); }
}
addEventListener('hashchange', hash);
addEventListener('storage', e => { if (e.key === KLUCZ) { stan = odczytaj(); rysuj(); } });
root.classList.add('gotowy');
rysuj(); hash();
