/* Mody jak na KingMods: wyszukiwarka z podpowiedziami (wszystkie mody na stronie), 12 najnowszych z filtrem twórców
   na stronie Modding FS25 oraz podstrona „Mody FS25” (strony po 12, filtry, sortowanie, wyniki wyszukiwania).
   Dane: content/mods-index.json (budowane razem ze stroną). Bez zależności, zgodne z CSP (bez stylów inline). */
(() => {
	'use strict';
	const PL = document.documentElement.lang === 'pl';
	const EN = /\/en\//.test(location.pathname);
	const ROOT = EN ? '../' : '';
	const MODS = PL ? 'mody-fs25' : 'fs25-mods';
	const COLLAB = PL ? 'wspolpraca-fs25' : 'fs25-collabs';
	const P = { q: 'q', page: 'page', sort: 'sort', a: PL ? 'tworca' : 'creator', k: PL ? 'kategoria' : 'category', b: PL ? 'marka' : 'brand' };
	const L = PL ? {
		results: n => `${n} ${n === 1 ? 'wynik' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'wyniki' : 'wyników'}`,
		searchFor: q => `Wyniki wyszukiwania dla „${q}”`, near: q => `Podobne do „${q}”`, didYou: 'Może chodziło o:', title: 'Nowe mody FS25', page: n => `Strona ${n}`, all: n => `Zobacz wszystkie wyniki (${n})`,
		brand: n => `${n} ${pf(n, 'mod', 'mody', 'modów')} na stronie`, creator: n => `Twórca · ${n} ${pf(n, 'mod', 'mody', 'modów')}`, none: 'Brak wyników', updated: 'Zaktualizowano', fresh: 'Nowość',
		by: 'Autor', clear: 'Wyczyść filtry', off: t => `Usuń filtr: ${t}`, wide: n => `Szukaj bez filtrów (${n})`, creatorOf: n => `Mody: ${n}`, next: 'Następna strona', prev: 'Poprzednia strona', more: 'Więcej — pokaż wszystkie mody',
		profile: 'Profil na KingMods', about: 'O współpracy',
	} : {
		results: n => `${n} result${n === 1 ? '' : 's'}`, searchFor: q => `Search results for “${q}”`, near: q => `Similar to “${q}”`, didYou: 'Did you mean:', title: 'New FS25 Mods', page: n => `Page ${n}`, all: n => `See all ${n} results`,
		brand: n => `${n} mod${n === 1 ? '' : 's'} on our site`, creator: n => `Creator · ${n} mod${n === 1 ? '' : 's'}`, none: 'No results', updated: 'Updated', fresh: 'New',
		by: 'By', clear: 'Clear filters', off: t => `Remove filter: ${t}`, wide: n => `Search without filters (${n})`, creatorOf: n => `Mods: ${n}`, next: 'Next page', prev: 'Previous page', more: 'More — show all mods',
		profile: 'KingMods profile', about: 'About the collab',
	};
	const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
	const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
	const safe = u => /^https:\/\//i.test(u || '') ? u : '#';
	const num = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, PL ? ' ' : ',');
	const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, ' ').trim();
	const icon = n => ({ dl: '<svg viewBox="0 0 24 24"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>', upd: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>', chevR: '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>', chevL: '<svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>', arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>', ext: '<svg viewBox="0 0 24 24"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>', up: '<svg viewBox="0 0 24 24"><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>' }[n]);
	const pf = (n, one, few, many) => n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? few : many;
	const rel = iso => {
		const t = Date.parse(iso); if (!t) return '';
		const s = Math.max(0, (Date.now() - t) / 1000);
		if (s < 3600) { const n = Math.max(1, Math.round(s / 60)); return PL ? `${n} ${pf(n, 'minutę', 'minuty', 'minut')} temu` : `${n} minute${n > 1 ? 's' : ''} ago`; }
		if (s < 86400) { const n = Math.round(s / 3600); return PL ? `${n} ${pf(n, 'godzinę', 'godziny', 'godzin')} temu` : `${n} hour${n > 1 ? 's' : ''} ago`; }
		if (s < 7 * 86400) { const n = Math.round(s / 86400); return PL ? (n === 1 ? 'wczoraj' : `${n} dni temu`) : (n === 1 ? 'yesterday' : `${n} days ago`); }
		return new Date(t).toLocaleDateString(PL ? 'pl-PL' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });
	};
	const stars = r => r == null ? '' : `<span class="km-stars" role="img" aria-label="${Number(r).toFixed(1)} / 5">${[1, 2, 3, 4, 5].map(i => `<i class="${r >= i - .25 ? 'f' : r >= i - .75 ? 'h' : ''}"></i>`).join('')}</span>`;
	const FS = m => { const n = /^fs\d{2}$/.test(m.game || '') ? m.game.slice(2) : '25', g = [n, 'FS' + n]; return `<img class="km-fs" src="https://www.kingmods.net/uploads/games/farming-simulator-${g[0]}/fs${g[0]}-logo-small.png" alt="${g[1]}" width="28" height="28" loading="lazy" referrerpolicy="no-referrer">`; };
	const catName = m => PL ? (m.cat?.pl || m.cat?.en || '') : (m.cat?.en || m.cat?.pl || '');
	const img = (m, cls) => m.image ? `<img class="${cls}" src="${esc(/^https?:/.test(m.image) ? m.image : ROOT + m.image)}" alt="${esc(m.title)}" loading="lazy" referrerpolicy="no-referrer">` : '';
	// „Nowe od Twojej ostatniej wizyty” — tylko w tej przeglądarce (localStorage), bez konta i bez wysyłania czegokolwiek
	const SINCE = (() => {
		try {
			let base = sessionStorage.getItem('dodo-since');
			if (base === null) { base = localStorage.getItem('dodo-last-visit') || ''; sessionStorage.setItem('dodo-since', base); }
			localStorage.setItem('dodo-last-visit', String(Date.now()));
			return Number(base) || 0;
		} catch { return 0; }
	})();
	let SHOW_TREND = false;
	const trendTag = m => SHOW_TREND && m.trend ? `<span class="km-trend" title="${PL ? `Pobrania w ostatnich ${m.trendDays} dn.` : `Downloads in the last ${m.trendDays} days`}">${icon('up')} +${num(m.trend)}</span>` : '';
	const unseen = m => SINCE > 0 && Date.parse(m.date) > SINCE;
	const UNSEEN = PL ? 'Nowe od Twojej ostatniej wizyty' : 'New since your last visit';
	const card = m => `<a class="km-card in${unseen(m) ? ' unseen' : ''}" href="${m.id ? `mod-${esc(m.id)}` : esc(safe(m.url))}"${m.id ? ` data-mod="${esc(m.id)}"` : ' target="_blank" rel="noopener noreferrer"'} data-a="${esc(m.a)}">${img(m, 'km-img')}${FS(m)}${unseen(m) ? `<span class="km-unseen" title="${UNSEEN}"><span class="sr-only">${UNSEEN}</span></span>` : ''}<span class="km-shade"><span class="km-tags">${m.upd ? `<span class="km-badge upd">${icon('upd')} ${L.updated}</span>` : m.isNew ? `<span class="km-badge new">${L.fresh}</span>` : ''}<span class="km-by${m.partner ? ' partner' : ''}">${esc(m.author)}</span></span><b class="km-title">${esc(m.title)}</b><span class="km-meta"><span class="km-dl">${icon('dl')} ${num(m.dl)}</span>${trendTag(m)}${stars(m.rating)}<time datetime="${esc(m.date)}">${rel(m.date)}</time></span></span></a>`;
	const row = m => `<a class="km-row in" href="${m.id ? `mod-${esc(m.id)}` : esc(safe(m.url))}"${m.id ? ` data-mod="${esc(m.id)}"` : ' target="_blank" rel="noopener noreferrer"'}><span class="km-row-img">${img(m, '')}${FS(m)}</span><span class="km-row-body"><b>${esc(m.title)} ${FS(m)}</b><span class="km-meta"><time datetime="${esc(m.date)}">${rel(m.date)}</time><span class="km-dl">${icon('dl')} ${num(m.dl)}</span>${stars(m.rating)}</span><span class="km-author">${m.avatar ? `<img src="${esc(m.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<i>${esc((m.author || '?').slice(0, 1))}</i>`}${esc(m.author)}</span>${m.ci ? `<span class="km-catname"><img src="${esc(m.ci)}" alt="" width="20" height="20" loading="lazy" referrerpolicy="no-referrer">${esc(catName(m))}</span>` : ''}<span class="km-desc">${esc((PL ? m.desc?.pl : m.desc?.en) || m.desc?.pl || m.desc?.en || catName(m))}</span></span></a>`;

	/* ---------- dane ---------- */
	let DATA = null;
	// jeden wspólny odczyt indeksu dla katalogu i podglądu moda (assets/mod-sheet.js)
	const rawIndex = () => window.__dodoIdx ||= fetch(ROOT + 'content/mods-index.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : { mods: [] }).catch(() => ({ mods: [] }));
	const load = () => DATA ||= rawIndex().then(j => {
		const mods = (j.mods || []).map(m => ({ ...m, _t: norm(m.title), _b: norm(m.brand?.name), _a: norm(m.author), _c: norm(`${m.cat?.pl} ${m.cat?.en}`), _v: norm(m.veh), _d: norm(`${m.desc?.pl} ${m.desc?.en}`) }));
		PAGES_IDX = (j.pages || []).map(p => ({ ...p, _s: norm(`${typeof p.t === 'object' ? `${p.t.pl} ${p.t.en}` : p.t} ${p.k || ''}`) }));
		return mods;
	}).catch(() => []);
	let PAGES_IDX = [];

	/* odmiana i synonimy: „przyczepa” = „przyczepy”, „traktor” = „ciągnik”. Rdzeń to słowo bez końcówki (PL i angielskie -s), porównywany w całości */
	const stem = w => w.length < 4 || /\d/.test(w) ? w : w.replace(/(?:ami|ach|ow|om|[yiaeu]|(?<![us])s)$/, '');
	const SYN = [['traktor', 'ciagnik', 'tractor'], ['przyczepa', 'trailer'], ['mapa', 'map'], ['plug', 'plow', 'plough'], ['kosiarka', 'mower'], ['siewnik', 'seeder'], ['opryskiwacz', 'sprayer'],
		['kombajn', 'harvester'], ['kultywator', 'cultivator'], ['obciaznik', 'balast', 'weight'], ['auto', 'samochod', 'car'], ['skrypt', 'script'], ['prasa', 'baler'], ['sadzarka', 'planter'],
		['rozsiewacz', 'spreader'], ['rozrzutnik', 'spreader'], ['zgrabiarka', 'windrower'], ['przetrzasacz', 'tedder'], ['paszowoz', 'mixer'], ['heder', 'header'], ['sieczkarnia', 'forage']].map(g => g.map(stem));
	const kin = t => { const s = stem(t); return new Set([s, ...SYN.filter(g => g.includes(s)).flat()]); };

	/* ---------- wyszukiwanie: każde słowo musi pasować; tytuł waży najwięcej (jak na KingMods) ---------- */
	function search(mods, q) {
		const toks = norm(q).split(' ').filter(Boolean);
		if (!toks.length) return mods.map(m => ({ m, s: 0 }));
		const kins = toks.map(kin), out = [];
		for (const m of mods) {
			let score = 0, ok = true;
			for (const [i, t] of toks.entries()) {
				let best = 0;
				for (const [f, w] of [[m._t, 10], [m._b, 6], [m._a, 5], [m._v, 4], [m._c, 3], [m._d, 1]]) {
					if (!f) continue;
					const words = f.split(' ');
					const v = words.includes(t) ? w * 1.6 : words.some(x => x.startsWith(t)) ? w * 1.2 : words.some(x => kins[i].has(stem(x))) ? w : f.includes(t) ? w * .7 : 0;
					if (v > best) best = v;
				}
				if (!best) { ok = false; break; }
				score += best;
			}
			if (ok) { if (m._t.startsWith(toks.join(' '))) score += 8; out.push({ m, s: score + Math.log10(1 + m.dl) * .3 }); }
		}
		return out.sort((a, b) => b.s - a.s || String(b.m.date).localeCompare(String(a.m.date)));
	}

	/* literówki: gdy zwykłe szukanie nic nie znajdzie, słowa (bez liczb) mogą się różnić o 1–2 litery; liczby (modele) muszą się zgadzać */
	const dist = (a, b, max) => {
		if (Math.abs(a.length - b.length) > max) return 9;
		let p2 = [], p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
		for (let i = 1; i <= a.length; i++) {
			const r = [i];
			for (let j = 1; j <= b.length; j++) {
				r[j] = Math.min(p1[j] + 1, r[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
				if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], p2[j - 2] + 1); // zamienione litery
			}
			p2 = p1; p1 = r;
		}
		return p1[b.length];
	};
	function near(mods, q) {
		const words = new Set(mods.flatMap(m => `${m._t} ${m._b} ${m._a} ${m._c} ${m._v}`.split(' ')).filter(w => w.length > 2 && !/\d/.test(w)));
		const fixed = norm(q).split(' ').filter(Boolean).map(t => {
			if (/\d/.test(t) || t.length < 4) return t;
			let best = t, d = (t.length >= 7 ? 2 : 1) + 1;
			for (const w of words) { const x = w === t ? 0 : dist(t, w, d - 1); if (x < d) { d = x; best = w; } }
			return best;
		}).join(' ');
		return fixed === norm(q) ? [] : search(mods, fixed);
	}

	/* ---------- pole wyszukiwania z podpowiedziami ---------- */
	function setupSearch(form) {
		const input = $('input', form), box = $('.km-suggest', form), clear = $('.km-clear', form);
		const target = (ROOT && !EN ? '' : '') + (location.pathname.endsWith(MODS) ? '' : MODS);
		let items = [], idx = -1, t = 0, run = 0;
		const close = () => { clearTimeout(t); run++; // spóźnione podpowiedzi nie mogą zasłonić wyników
			 box.hidden = true; input.setAttribute('aria-expanded', 'false'); idx = -1; };
		const go = q => { location.href = `${MODS}?${P.q}=${encodeURIComponent(q)}`; };
		const highlight = () => $$('[role=option]', box).forEach((el, i) => { el.classList.toggle('on', i === idx); el.setAttribute('aria-selected', i === idx ? 'true' : 'false'); });
		async function suggest() {
			const q = input.value.trim(); clear.hidden = !q;
			if (q.length < 2) { close(); return; }
			const my = ++run, mods = await load(); if (my !== run) return;
			const exact = search(mods, q), sim = !exact.length, hits = sim ? near(mods, q) : exact;
			const nq = norm(q);
			const brands = new Map(), creators = new Map();
			for (const m of mods) {
				if (m.brand && norm(m.brand.name).includes(nq)) { const e = brands.get(m.brand.slug) || { ...m.brand, n: 0 }; e.n++; brands.set(m.brand.slug, e); }
				if (norm(m.author).includes(nq)) { const e = creators.get(m.a) || { key: m.a, name: m.author, avatar: m.avatar, n: 0 }; e.n++; creators.set(m.a, e); }
			}
			const toks = nq.split(' ').filter(Boolean);
			const pages = PAGES_IDX.filter(p => toks.every(t => p._s.includes(t))).slice(0, 2);
			items = [
				...pages.map(p => `<a role="option" class="s-page" href="${esc((PL ? p.href?.pl : p.href?.en) || p.href?.pl || '#')}"><i>↗</i><span>${esc(typeof p.t === 'object' ? (PL ? p.t.pl : p.t.en) : p.t)}<small>${esc(PL ? p.kind?.pl : p.kind?.en)}</small></span></a>`),
				...hits.slice(0, 5).map(({ m }) => `<a role="option" class="s-mod" href="${m.id ? `mod-${esc(m.id)}` : esc(safe(m.url))}"${m.id ? ` data-mod="${esc(m.id)}"` : ' target="_blank" rel="noopener noreferrer"'}>${esc(m.title)}</a>`),
				...[...brands.values()].slice(0, 2).map(b => `<a role="option" class="s-brand" href="${MODS}?${P.b}=${encodeURIComponent(b.slug)}">${b.logo ? `<img class="logo" src="${esc(b.logo)}" alt="" referrerpolicy="no-referrer">` : `<i>${esc(b.name.slice(0, 1))}</i>`}<span>${esc(b.name)}<small>${L.brand(b.n)}</small></span>${FS({})}</a>`),
				...[...creators.values()].slice(0, 3).map(c => `<a role="option" class="s-user" href="${MODS}?${P.a}=${encodeURIComponent(c.key)}">${c.avatar ? `<img src="${esc(c.avatar)}" alt="" referrerpolicy="no-referrer">` : `<i>${esc(c.name.slice(0, 1))}</i>`}<span>${esc(c.name)}<small>${L.creator(c.n)}</small></span></a>`),
			];
			box.innerHTML = (sim && hits.length ? `<p class="s-none">${L.didYou}</p>` : '') + (items.length ? items.join('') : `<p class="s-none">${L.none}</p>`) + (!hits.length ? '' : `<a role="option" class="s-all" href="${MODS}?${P.q}=${encodeURIComponent(q)}"><span>${L.all(hits.length)}</span>${icon('arrow')}</a>`);
			box.hidden = false; input.setAttribute('aria-expanded', 'true'); idx = -1;
			$$('a', box).forEach(a => a.addEventListener('mousedown', e => e.preventDefault())); // klik nie zabiera fokusu przed nawigacją
		}
		input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(suggest, 120); });
		input.addEventListener('focus', () => { if (input.value.trim().length >= 2) suggest(); });
		input.addEventListener('keydown', e => {
			const opts = $$('[role=option]', box);
			if (e.key === 'ArrowDown' && !box.hidden) { e.preventDefault(); idx = (idx + 1) % opts.length; highlight(); }
			else if (e.key === 'ArrowUp' && !box.hidden) { e.preventDefault(); idx = (idx - 1 + opts.length) % opts.length; highlight(); }
			else if (e.key === 'Escape') { close(); }
			else if (e.key === 'Enter' && idx >= 0 && opts[idx]) { e.preventDefault(); opts[idx].click(); close(); }
		});
		clear.addEventListener('click', () => { input.value = ''; clear.hidden = true; close(); input.focus(); if (form.dataset.live === '1') form.dispatchEvent(new CustomEvent('km-query', { detail: '' })); });
		form.addEventListener('submit', e => {
			e.preventDefault(); const q = input.value.trim(); close();
			if (form.dataset.live === '1') form.dispatchEvent(new CustomEvent('km-query', { detail: q })); else go(q);
		});
		box.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; if (a.classList.contains('s-all') && form.dataset.live === '1') { e.preventDefault(); form.dispatchEvent(new CustomEvent('km-query', { detail: input.value.trim() })); } close(); });
		document.addEventListener('click', e => { if (!form.contains(e.target)) close(); });
		void target;
	}
	$$('[data-ms]').forEach(setupSearch);

	/* ---------- strona Modding FS25: 12 najnowszych + filtr twórców ---------- */
	const latest = $('[data-latest]');
	if (latest) {
		const grid = $('[data-grid]', latest), more = $('[data-more]', latest);
		latest.addEventListener('click', async e => {
			const b = e.target.closest('.filters button[data-a]'); if (!b) return;
			$$('.filters button[data-a]', latest).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
			const a = b.dataset.a, mods = await load();
			// części zestawów są w środku moda głównego; mody wyróżnione w „Co nowego” nie powtarzają się w najnowszych
			const list = (a === 'all' ? mods : mods.filter(m => m.a === a)).filter(m => !m.in && !m.feat);
			grid.innerHTML = list.slice(0, 12).map(card).join('');
			if (more) { more.href = a === 'all' ? MODS : `${MODS}?${P.a}=${encodeURIComponent(a)}`; const n = $('.n', more); if (n) n.textContent = String(list.filter(m => !m.game).length); }
		});
	}

	/* ---------- podstrona „Mody FS25” ---------- */
	// karty z HTML strony (bez JS) też dostają kropkę „nowe od ostatniej wizyty”
	const markUnseen = () => { if (SINCE > 0) for (const c of $$('.km-card:not(.unseen)')) { const t = c.querySelector('time[datetime]'); if (t && Date.parse(t.dateTime) > SINCE) { c.classList.add('unseen'); c.insertAdjacentHTML('afterbegin', `<span class="km-unseen" title="${UNSEEN}"><span class="sr-only">${UNSEEN}</span></span>`); } } };
	markUnseen();
	if (SINCE > 0) new MutationObserver(markUnseen).observe(document.body, { childList: true, subtree: true });
	// menu producentów: zamknij po kliknięciu obok lub Escape
	document.addEventListener('click', e => { for (const d of $$('.km-brands[open]')) if (!d.contains(e.target)) d.open = false; });
	document.addEventListener('keydown', e => { if (e.key === 'Escape') for (const d of $$('.km-brands[open]')) { d.open = false; d.querySelector('summary').focus(); } });
	const cat = $('[data-catalog]');
	if (!cat) return;
	const PER = +cat.dataset.per || 12, GAME = cat.dataset.game || 'fs25', inGame = m => (m.game || 'fs25') === GAME; // każda odsłona gry ma własną listę; wyszukiwarka szuka we wszystkich
	// telefon: filtry schowane pod przyciskiem, żeby mody były od razu widoczne
	// filtry rozwinięte tylko na dużym ekranie (w HTML są zwinięte, żeby telefon nie pobierał ikon kategorii i logo marek)
	const fd = $('.km-filters', cat); if (fd) fd.open = !matchMedia('(max-width: 1020px)').matches;
	const grid = $('[data-grid]', cat), pagesEl = $('[data-pages]', cat), title = $('[data-title]', cat), pill = $('[data-pill]', cat), empty = $('[data-empty]', cat), active = $('[data-active]', cat);
	const form = $('[data-ms]', cat), input = form && $('input', form);
	if (form) form.dataset.live = '1';
	// włączone filtry nad listą (każdy można zdjąć), ich liczba na przycisku i podpowiedź, gdy szukanie zawęża filtr
	const chosen = document.createElement('div'); chosen.className = 'km-chosen'; chosen.hidden = true; active.before(chosen);
	const sum = fd && $('summary', fd), SUM = sum ? sum.textContent : '';
	const label = (k, v) => $(`input[data-f="${k}"][value="${CSS.escape(v)}"]`, cat)?.closest('label')?.querySelector('span')?.textContent || v;
	const showChosen = (n, total) => {
		const on = ['a', 'k', 'b'].flatMap(k => [...st.f[k]].map(v => [k, v]));
		chosen.hidden = !on.length;
		chosen.innerHTML = on.map(([k, v]) => `<button type="button" data-off="${k}" value="${esc(v)}" aria-label="${esc(L.off(label(k, v)))}">${esc(label(k, v))}<span aria-hidden="true">×</span></button>`).join('') +
			(st.q && total > n ? `<button type="button" class="link-btn" data-wide>${L.wide(total)}</button>` : '');
		if (sum) sum.textContent = SUM + (on.length ? ` (${on.length})` : '');
	};
	const relBtn = $('[data-sort="rel"]', cat), TITLE = title.textContent;
	const st = { q: '', sort: 'new', page: 1, f: { a: new Set(), k: new Set(), b: new Set() } };
	const fromUrl = () => {
		const u = new URLSearchParams(location.search);
		st.q = (u.get(P.q) || '').trim(); st.page = Math.max(1, +u.get(P.page) || 1);
		st.sort = u.get(P.sort) || (st.q ? 'rel' : 'new');
		for (const k of ['a', 'k', 'b']) st.f[k] = new Set((u.get(P[k]) || '').split(',').filter(Boolean));
	};
	const toUrl = push => {
		const u = new URLSearchParams();
		if (st.q) u.set(P.q, st.q);
		for (const k of ['a', 'k', 'b']) if (st.f[k].size) u.set(P[k], [...st.f[k]].join(','));
		if (st.sort !== (st.q ? 'rel' : 'new')) u.set(P.sort, st.sort);
		if (st.page > 1) u.set(P.page, st.page);
		const url = location.pathname + (u.toString() ? '?' + u : '');
		history[push ? 'pushState' : 'replaceState'](history.state, '', url);
	};
	// przełącznik PL/EN zachowuje wyszukiwanie, filtry i sortowanie (nazwy parametrów różnią się między językami)
	const langA = $('.nav .lang'), langUrl = langA && langA.getAttribute('href');
	const syncLang = () => {
		if (!langA) return;
		const NAMES = { a: ['tworca', 'creator'], k: ['kategoria', 'category'], b: ['marka', 'brand'] }, u = new URLSearchParams();
		if (st.q) u.set('q', st.q);
		for (const k in NAMES) if (st.f[k].size) u.set(NAMES[k][PL ? 1 : 0], [...st.f[k]].join(','));
		if (st.sort !== (st.q ? 'rel' : 'new')) u.set('sort', st.sort);
		if (st.page > 1) u.set('page', st.page);
		langA.setAttribute('href', langUrl + (u.toString() ? '?' + u : ''));
	};
	const pager = (n, pages) => {
		if (pages <= 1) return '';
		const nums = new Set([1, pages, n - 1, n, n + 1, n - 2, n + 2].filter(x => x >= 1 && x <= pages));
		if (n <= 4) [2, 3, 4, 5].forEach(x => x <= pages && nums.add(x));
		const list = [...nums].sort((a, b) => a - b);
		let out = n > 1 ? `<a href="?${P.page}=${n - 1}" data-page="${n - 1}" class="prev" aria-label="${L.prev}">${icon('chevL')}</a>` : '';
		list.forEach((x, i) => { if (i && x - list[i - 1] > 1) out += '<span class="dots">…</span>'; out += x === n ? `<span aria-current="page">${x}</span>` : `<a href="?${P.page}=${x}" data-page="${x}">${x}</a>`; });
		if (n < pages) out += `<a href="?${P.page}=${n + 1}" data-page="${n + 1}" class="next" aria-label="${L.next}">${icon('chevR')}</a>`;
		return `<nav class="km-pages" aria-label="${PL ? 'Strony' : 'Pages'}">${out}</nav>`;
	};
	async function render(scroll) {
		const mods = await load();
		// bez wyszukiwania części zestawów są schowane w modzie głównym; wyszukiwarka znajduje je normalnie
		let list = st.q ? search(mods, st.q).map(x => x.m) : mods.filter(m => !m.in && inGame(m)), sim = false;
		if (st.q && !list.length) { list = near(mods, st.q).map(x => x.m); sim = list.length > 0; }
		const total = list.length;
		for (const k of ['a', 'k', 'b']) if (st.f[k].size) list = list.filter(m => st.f[k].has(k === 'a' ? m.a : k === 'k' ? m.ck : m.brand?.slug));
		const by = { new: (a, b) => String(b.date).localeCompare(String(a.date)), old: (a, b) => String(a.date).localeCompare(String(b.date)), top: (a, b) => b.dl - a.dl, rate: (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.dl - a.dl, trend: (a, b) => (b.trend || 0) - (a.trend || 0) || b.dl - a.dl };
		SHOW_TREND = st.sort === 'trend';
		if (st.sort !== 'rel' && by[st.sort]) list.sort(by[st.sort]);
		const pages = Math.max(1, Math.ceil(list.length / PER)); if (st.page > pages) st.page = pages;
		syncLang();
		const slice = list.slice((st.page - 1) * PER, st.page * PER);
		grid.className = st.q ? 'km-rows' : 'km-grid';
		grid.innerHTML = slice.map(st.q ? row : card).join('');
		empty.hidden = list.length > 0;
		showChosen(list.length, total);
		pagesEl.innerHTML = pager(st.page, pages);
		title.textContent = st.q ? (sim ? L.near : L.searchFor)(st.q) : TITLE;
		pill.textContent = st.q ? L.results(list.length) : L.page(st.page);
		document.title = (st.q ? L.searchFor(st.q) : TITLE) + ' — Siemanek × Dodos Company';
		if (input && document.activeElement !== input) input.value = st.q;
		if (relBtn) relBtn.hidden = !st.q;
		$$('[data-sort]', cat).forEach(b => b.classList.toggle('on', b.dataset.sort === st.sort));
		$$('input[data-f]', cat).forEach(c => { c.checked = st.f[c.dataset.f].has(c.value); });
		// pasek twórcy (jak na KingMods profil autora), gdy wybrany jest dokładnie jeden twórca
		const one = st.f.a.size === 1 ? [...st.f.a][0] : null, cm = one && mods.find(m => m.a === one);
		active.hidden = !cm;
		if (cm) {
			const n = mods.filter(m => m.a === one && !m.in && (st.q || inGame(m))).length;
			active.innerHTML = `${cm.avatar ? `<img src="${esc(cm.avatar)}" alt="" referrerpolicy="no-referrer">` : `<i>${esc(cm.author.slice(0, 1))}</i>`}<div><b>${esc(cm.author)}</b><span>${L.creator(n)}</span></div>` +
				(one === 'siemanek' ? `<a class="btn small" href="https://www.kingmods.net/en/profile/siemanek" target="_blank" rel="noopener noreferrer">${L.profile} ${icon('ext')}</a>` : `<a class="btn small" href="https://www.kingmods.net/en/profile/${encodeURIComponent(one)}" target="_blank" rel="noopener noreferrer">${L.profile} ${icon('ext')}</a><a class="btn small" href="${COLLAB}#${encodeURIComponent(one)}">${L.about}</a>`);
		}
		if (scroll) cat.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
	}
	cat.addEventListener('click', e => {
		const pg = e.target.closest('[data-page]');
		if (pg) { e.preventDefault(); st.page = +pg.dataset.page; toUrl(true); render(true); return; }
		const so = e.target.closest('[data-sort]');
		if (so) { st.sort = so.dataset.sort; st.page = 1; toUrl(true); render(false); return; }
		const off = e.target.closest('[data-off]');
		if (off) { st.f[off.dataset.off].delete(off.value); st.page = 1; toUrl(true); render(false); return; }
		if (e.target.closest('[data-wide]')) { for (const k in st.f) st.f[k].clear(); st.page = 1; toUrl(true); render(false); return; }
		if (e.target.closest('[data-reset]')) { st.q = ''; for (const k in st.f) st.f[k].clear(); st.sort = 'new'; st.page = 1; toUrl(true); render(false); }
	});
	cat.addEventListener('change', e => {
		const c = e.target.closest('input[data-f]'); if (!c) return;
		const set = st.f[c.dataset.f]; c.checked ? set.add(c.value) : set.delete(c.value);
		st.page = 1; toUrl(true); render(false);
	});
	form && form.addEventListener('km-query', e => { st.q = e.detail || ''; st.sort = st.q ? 'rel' : 'new'; st.page = 1; toUrl(true); render(true); });
	addEventListener('popstate', () => { if (/^#mod-/.test(location.hash) || /\/mod-\d+(\.html)?$/.test(location.pathname)) return; fromUrl(); render(false); });
	fromUrl();
	if (st.q || st.page > 1 || st.sort !== 'new' || Object.values(st.f).some(s => s.size)) render(false);
	else {
		// zwykłe wejście: lista jest już w HTML — odświeżamy tylko „2 dni temu”; indeks (ok. 170 KB) pobieramy dopiero przy pierwszym dotknięciu strony, nie przy ładowaniu
		$$('time[datetime]', grid).forEach(t => { t.textContent = rel(t.getAttribute('datetime')); });
		const warm = () => { load(); ['pointerdown', 'keydown', 'touchstart'].forEach(ev => removeEventListener(ev, warm)); };
		['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, warm, { passive: true }));
	}
})();
