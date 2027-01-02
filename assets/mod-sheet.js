/* Dodos Company — podgląd moda: dane z KingMods (opis, zdjęcia, ocena, wersja, historia zmian, komentarze)
   pobierane automatycznie do content/mods/<id>.json. Wszystko budowane przez DOM (textContent) — bez wstrzykiwania HTML. */
(() => {
	'use strict';
	const sheet = document.querySelector('.sheet');
	if (!sheet) return;
	const body = sheet.querySelector('.sheet-body');
	const ROOT = sheet.dataset.root || '';
	const PL = document.documentElement.lang === 'pl';
	const L = PL ? {
		dl: 'Pobierz', km: 'Strona na KingMods', ls: 'Strona na LS-Portal', incl: 'w tym', videos: 'Filmy', play: 'Odtwórz film', desc: 'Opis', more: 'Pokaż więcej', less: 'Pokaż mniej', changes: 'Historia zmian',
		comments: 'Komentarze', allComments: n => `Zobacz wszystkie komentarze (${n}) na KingMods`, noComments: 'Nikt jeszcze nie skomentował. Bądź pierwszy na KingMods!',
		fromKm: 'Komentarze z KingMods', downloads: 'pobrań', rating: 'Ocena', version: 'Wersja', updated: 'Aktualizacja', authors: 'Autorzy',
		replies: n => n === 1 ? '1 odpowiedź na KingMods' : `${n} odpowiedzi na KingMods`, loading: 'Wczytywanie…',
		vehicles: n => n === 1 ? 'Pojazd w modzie' : `Pojazdy w modzie (${n})`, hp: 'KM', speed: 'km/h', models: 'Wersje', open3d: 'Otwórz podgląd 3D', configs: n => `${n} wersje 3D`, standard: 'Standard', drag: 'Przeciągnij, żeby obrócić', loading3d: (a, b) => `Wczytywanie 3D ${a}/${b}`, back: 'Wróć do moda', photos: 'Zdjęcia', zoom: 'Powiększ zdjęcie', share: 'Udostępnij', copied: 'Skopiowano link', fullscreen: 'Pełny ekran', tapFull: 'Kliknij, żeby otworzyć na pełnym ekranie', maxSpeed: 'Prędkość maks.', autoplay: 'Obracaj', stop: 'Zatrzymaj', err: 'Nie udało się wczytać szczegółów.', prev: 'Poprzednie zdjęcie', next: 'Następne zdjęcie', likes: 'polubień',
	} : {
		dl: 'Download', km: 'View on KingMods', ls: 'View on LS-Portal', incl: 'incl.', videos: 'Videos', play: 'Play video', desc: 'Description', more: 'Show more', less: 'Show less', changes: 'Changelog',
		comments: 'Comments', allComments: n => `See all ${n} comments on KingMods`, noComments: 'No comments yet. Be the first on KingMods!',
		fromKm: 'Comments from KingMods', downloads: 'downloads', rating: 'Rating', version: 'Version', updated: 'Updated', authors: 'Credits',
		replies: n => n === 1 ? '1 reply on KingMods' : `${n} replies on KingMods`, loading: 'Loading…',
		vehicles: n => n === 1 ? 'Vehicle in this mod' : `Vehicles in this mod (${n})`, hp: 'hp', speed: 'km/h', models: 'Versions', open3d: 'Open 3D view', configs: n => `${n} 3D versions`, standard: 'Standard', drag: 'Drag to rotate', loading3d: (a, b) => `Loading 3D ${a}/${b}`, back: 'Back to the mod', photos: 'Photos', zoom: 'Enlarge photo', share: 'Share', copied: 'Link copied', fullscreen: 'Full screen', tapFull: 'Click to open full screen', maxSpeed: 'Top speed', autoplay: 'Rotate', stop: 'Stop', err: 'Could not load the details.', prev: 'Previous photo', next: 'Next photo', likes: 'likes',
	};
	const fmtNum = n => Number(n || 0).toLocaleString(PL ? 'pl-PL' : 'en-GB');
	const fmtDate = d => d ? new Date(d).toLocaleDateString(PL ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
	const rtf = new Intl.RelativeTimeFormat(PL ? 'pl' : 'en', { numeric: 'auto' });
	const ago = d => {
		const s = (Date.parse(d) - Date.now()) / 1000, a = Math.abs(s);
		const u = a < 3600 ? ['minute', 60] : a < 86400 ? ['hour', 3600] : a < 2592000 ? ['day', 86400] : a < 31536000 ? ['month', 2592000] : ['year', 31536000];
		return rtf.format(Math.round(s / u[1]), u[0]);
	};
	const safe = u => /^https:\/\//i.test(u || '') ? u : null;

	// mały pomocnik do budowania DOM
	function h(tag, attrs, ...kids) {
		const el = document.createElement(tag);
		for (const [k, v] of Object.entries(attrs || {})) {
			if (v == null || v === false) continue;
			if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
			else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
		}
		for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
		return el;
	}
	// tekst z zachowaniem akapitów i klikalnymi linkami (tylko https)
	function richText(text) {
		const frag = document.createDocumentFragment();
		String(text || '').split(/\n{2,}/).forEach(par => {
			const p = h('p');
			par.split('\n').forEach((line, i) => {
				if (i) p.append(h('br'));
				line.split(/(https:\/\/[^\s<>"]+)/g).forEach((part, j) => {
					if (j % 2) p.append(h('a', { href: part, target: '_blank', rel: 'noopener noreferrer nofollow', text: part.replace(/^https:\/\/(www\.)?/, '').slice(0, 48) }));
					else if (part) p.append(part);
				});
			});
			frag.append(p);
		});
		return frag;
	}
	function stars(r) {
		const el = h('span', { class: 'stars', role: 'img', 'aria-label': `${L.rating}: ${r.toFixed(1)} / 5` });
		for (let i = 1; i <= 5; i++) {
			const fill = Math.max(0, Math.min(1, r - i + 1));
			const s = h('i'); s.style.setProperty('--f', (fill * 100).toFixed(0) + '%'); el.append(s);
		}
		return el;
	}
	const ICON = {
		share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
		full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
		photos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/></svg>',
		dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
		ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
		heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.9 0 6 4.1 4.5 7.4C19.5 16.4 12 21 12 21z"/></svg>',
		chevL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
		chevR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
	};
	const icon = k => { const t = document.createElement('template'); t.innerHTML = ICON[k]; return t.content.firstChild; }; // stałe ikony, nie dane z zewnątrz

	/* ---------- zdjęcia na pełnym ekranie (okno z assets/site.js) ---------- */
	const bigPhotos = (list, title, i, done) => window.__dodoLightbox?.(list.map(u => ({ full: u, cap: title })), i, done);

	/* ---------- karuzela zdjęć ---------- */
	function carousel(images, title) {
		// pas zdjęć przesuwany myszką lub palcem (jak na KingMods): przeciągnij, puść — dociąga do najbliższego zdjęcia
		let i = 0, x = 0, drag = null, moved = false;
		const n = images.length;
		// element galerii: zdjęcie (adres) albo film YouTube ({ yt: id }) — film jak na KingMods: w tej samej galerii, odtwarzacz po kliknięciu
		const ytThumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
		const ytBtn = (id, k) => h('button', { type: 'button', class: 'yt-lite yt-slide', 'data-yt': id, 'aria-label': `${L.play}: ${title} (${k + 1})` }, h('img', { alt: '', referrerpolicy: 'no-referrer', decoding: 'async', draggable: 'false', 'data-src': ytThumb(id) }), h('span', { class: 'yt-play', 'aria-hidden': 'true' }));
		const slides = images.map((src, k) => h('div', { class: 'sheet-slide' + (src.yt ? ' is-video' : '') }, src.yt ? ytBtn(src.yt, k) : h('img', { alt: k ? `${title} (${k + 1})` : title, referrerpolicy: 'no-referrer', decoding: 'async', draggable: 'false', 'data-src': src })));
		const track = h('div', { class: 'sheet-track' }, slides);
		const counter = h('span', { class: 'chip br' });
		const thumbs = h('div', { class: 'sheet-thumbs', role: 'tablist' });
		const width = () => stage.clientWidth || 1;
		const load = k => { const im = slides[(k + n) % n]?.querySelector('img'); if (im && !im.src && im.dataset.src) im.src = im.dataset.src; };
		// po przejściu do innego zdjęcia film wraca do miniatury (inaczej grałby dalej w tle)
		const stopVideos = () => slides.forEach((s, k) => { const f = k !== i && s.querySelector('iframe.yt-frame'); if (f) { const b = ytBtn(f.dataset.yt, k); s.replaceChildren(b); load(k); } });
		const place = (anim) => { track.classList.toggle('anim', !!anim); track.style.transform = `translate3d(${x}px,0,0)`; };
		const go = (to, anim = true) => {
			i = Math.max(0, Math.min(n - 1, to < 0 && n > 1 && to === -1 && anim === 'wrap' ? n - 1 : to));
			if (to >= n && anim === 'wrap') i = 0;
			[i - 1, i, i + 1].forEach(load); stopVideos();
			x = -i * width(); place(anim);
			counter.textContent = `${i + 1} / ${n}`;
			[...thumbs.children].forEach((t, k) => t.setAttribute('aria-selected', k === i));
			thumbs.children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
		};
		images.forEach((src, k) => thumbs.append(h('button', { role: 'tab', class: src.yt ? 'is-video' : null, 'aria-label': src.yt ? `${L.play} ${k + 1}` : `${k + 1}`, onclick: () => { hideInline(); go(k); } }, h('img', { src: src.yt ? ytThumb(src.yt) : src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }))));
		const stage = h('div', { class: 'sheet-stage' + (n > 1 ? ' draggable' : '') }, track,
			n > 1 ? h('button', { class: 'lb-nav prev', 'aria-label': L.prev, onclick: () => go(i - 1, 'wrap') }, icon('chevL')) : null,
			n > 1 ? h('button', { class: 'lb-nav next', 'aria-label': L.next, onclick: () => go(i + 1, 'wrap') }, icon('chevR')) : null,
			n > 1 ? counter : null,
			images.some(x => !x.yt) ? h('button', { type: 'button', class: 'sheet-zoom', 'aria-label': L.zoom, title: L.zoom, onclick: () => zoom() }, icon('full')) : null);
		// klik w zdjęcie (bez przeciągania) albo przycisk w rogu = pełny ekran; po zamknięciu karuzela stoi na ostatnio oglądanym zdjęciu
		const photos = images.filter(x => !x.yt), zoom = () => { if (photos[i]) bigPhotos(photos, title, i, k => go(k, false)); };
		stage.addEventListener('click', e => { if (!moved && !e.target.closest('button, a, iframe, .sheet-inline')) zoom(); });
		if (n > 1) {
			stage.addEventListener('pointerdown', e => {
				if (e.button !== 0 || e.target.closest('button, .sheet-inline')) return;
				drag = { sx: e.clientX, sy: e.clientY, x0: x, t: performance.now(), id: e.pointerId, axis: null }; moved = false;
			});
			stage.addEventListener('pointermove', e => {
				if (!drag || e.pointerId !== drag.id) return;
				const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
				if (!drag.axis) { if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return; drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (drag.axis === 'x') { stage.setPointerCapture(e.pointerId); stage.classList.add('grabbing'); } }
				if (drag.axis !== 'x') return;
				moved = true; e.preventDefault();
				let nx = drag.x0 + dx; const min = -(n - 1) * width();
				if (nx > 0) nx /= 3; else if (nx < min) nx = min + (nx - min) / 3; // opór na końcach
				x = nx; place(false); load(i + (dx < 0 ? 1 : -1));
			});
			const end = e => {
				if (!drag || e.pointerId !== drag.id) return;
				const dx = e.clientX - drag.sx, v = dx / Math.max(1, performance.now() - drag.t);
				stage.classList.remove('grabbing');
				if (drag.axis === 'x') { const w = width(); go(Math.abs(dx) > w * .15 || Math.abs(v) > .5 ? i + (dx < 0 ? 1 : -1) : i); }
				drag = null;
			};
			stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
			stage.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
			addEventListener('resize', () => go(i, false));
		}
		requestAnimationFrame(() => go(0, false));
		load(0);
		return { el: h('div', { class: 'sheet-gallery' }, stage, n > 1 ? thumbs : null), go: d => n > 1 && go(i + d, 'wrap') };
	}

	/* ---------- pojazdy w modzie + podgląd 3D (obrót z klatek renderu) ---------- */
	let VEH = null;
	const LOGO = new Image(); // logo Siemanek na przyciętym kadrze 3D (ładowane przy pierwszym otwarciu)
	// indeks wszystkich modów (kategoria, marka, twórca) — do chipów prowadzących do katalogu z filtrem
	let IDX = null;
	const loadIndex = () => IDX ||= (window.__dodoIdx ||= fetch(`${ROOT}content/mods-index.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : { mods: [] }).catch(() => ({ mods: [] }))).then(j => new Map((j.mods || []).map(m => [String(m.id), m]))).catch(() => new Map());
	const catPage = m => { const g = /^fs\d{2}$/.test(m.game || '') ? m.game : 'fs25'; return ROOT + (PL ? `mody-${g}` : `en/${g}-mods`); }; // lista modów tej odsłony gry
	const PRM = PL ? { a: 'tworca', k: 'kategoria', b: 'marka' } : { a: 'creator', k: 'category', b: 'brand' };
	function tagRow(m) {
		const link = (k, v, pic, text, cls) => h('a', { class: 'sheet-tag glass' + (cls ? ' ' + cls : ''), href: `${catPage(m)}?${PRM[k]}=${encodeURIComponent(v)}` }, pic ? h('img', { src: pic, alt: '', width: 20, height: 20, loading: 'lazy', referrerpolicy: 'no-referrer' }) : null, text);
		return h('div', { class: 'sheet-tags' },
			m.ck ? link('k', m.ck, safe(m.ci), PL ? (m.cat?.pl || m.cat?.en) : (m.cat?.en || m.cat?.pl), 'cat') : null,
			m.brand?.slug ? link('b', m.brand.slug, safe(m.brand.logo), m.brand.name, 'brand') : null,
			m.a ? link('a', m.a, safe(m.avatar), m.author, 'who') : null);
	}
	const loadVehicles = () => VEH ||= fetch(`${ROOT}content/vehicles.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
	const angleName = a => { const w = Math.floor(a), f = Math.round((a - w) * 1000) / 1000; return String(w).padStart(3, '0') + (f ? '_' + String(f).slice(2) : ''); };
	const frameUrl = (spin, a) => `${ROOT}${spin.path}${angleName(a)}.webp`;
	const nearest = (angles, a) => angles.reduce((b, x) => Math.abs(((x - a + 540) % 360) - 180) < Math.abs(((b - a + 540) % 360) - 180) ? x : b, angles[0]);
	const powerText = v => { const hp = (v.models || []).map(m => m.hp).filter(Boolean); if (hp.length) { const lo = Math.min(...hp), hi = Math.max(...hp); return lo === hi ? `${lo} ${L.hp}` : `${lo}–${hi} ${L.hp}`; } return v.power ? `${v.power} ${L.hp}` : ''; };
	const vName = v => `${v.brands.join(' / ')} ${v.name}`;

	const views = v => [...(v.spin ? [{ name: v.spinLabel || (v.configs?.length ? L.standard : ''), spin: v.spin, thumb: v.thumb }] : []), ...(v.configs || [])];
	const viewIcon = x => x.thumb ? ROOT + x.thumb : frameUrl(x.spin, nearest(x.spin.angles, 45));
	function vehicleRow(list) {
		return h('div', { class: 'veh-sec', role: 'group', 'aria-label': L.vehicles(list.length) },
			h('div', { class: 'veh-label', text: L.vehicles(list.length) }),
			h('div', { class: 'veh-row' }, list.map(v => {
				const vs = views(v), first = vs[0];
				const src = v.thumb ? ROOT + v.thumb : first ? viewIcon(first) : null; // miniatura ze sklepu (z pliku moda), klatka 3D tylko gdy jej brak
				// konfiguracje z własnymi ikonami: małe kółka na kafelku; najechanie podmienia obrazek, klik otwiera tę wersję
				let pick = 0;
				const img = src ? h('img', { src, alt: '', loading: 'lazy', draggable: 'false' }) : null;
								const chips = vs.length > 1 && img ? h('span', { class: 'veh-cfgs', 'aria-hidden': 'true' }, vs.map((x, i) => h('span', { class: 'veh-cfg' + (i ? '' : ' on'), title: x.name,
					onpointerenter: e => { pick = i; img.src = i === 0 ? src : viewIcon(x); e.currentTarget.parentNode.querySelectorAll('.veh-cfg').forEach((c, k) => c.classList.toggle('on', k === i)); } },
					h('img', { src: i === 0 ? src : viewIcon(x), alt: '', loading: 'lazy', draggable: 'false' })))) : null;
				const card = h('button', { type: 'button', class: 'veh' + (vs.length ? ' has3d' : ''), 'aria-label': vName(v) + (vs.length ? ' — ' + L.open3d : ''), 'aria-pressed': 'false', onclick: e => showInline(v, pick, e.currentTarget),
					onpointerleave: () => { if (!chips) return; pick = 0; img.src = src; chips.querySelectorAll('.veh-cfg').forEach((c, k) => c.classList.toggle('on', !k)); } },
					h('span', { class: 'veh-img' }, img, vs.length ? h('span', { class: 'b3d', text: vs.length > 1 ? `3D ×${vs.length}` : '3D' }) : null, chips),
					h('span', { class: 'veh-brand', text: v.brands.join(' · ') }),
					h('b', { text: v.name }),
					powerText(v) ? h('small', { text: powerText(v) }) : null);
				return card;
			})));
	}

	// przeglądarka obrotu: klatki co N stopni, przeciąganie z rozpędem, strzałki, jeden obrót na start
	/* Przenikanie klatek: włączone, chyba że urządzenie nie nadąża. Mierzymy faktyczną płynność strony (odstępy między
	   klatkami ekranu) w czasie przenikania; jeśli spada poniżej ok. 40 kl./s, wyłączamy je na tę wizytę — zostaje zwykły obrót.
	   Domyślnie wyłączone — bez przenikania obraz jest ostrzejszy i wygląda płynniej; ?blend=1 w adresie włącza je do porównania. */
	const BLEND = (() => {
		const conn = navigator.connection || {};
		const B = { on: /[?&]blend=1\b/.test(location.search) && !conn.saveData /* domyślnie wyłączone; ?blend=1 — do porównania */, samples: 0, ema: 16.7, draws: 0 };
		B.frame = (dt, blending) => {
			if (!B.on || !blending) return;
			B.ema = B.ema * .92 + dt * .08; B.samples++;
			if (B.samples > 45 && B.ema > 25) B.on = false; // średnio wolniej niż ~40 kl./s
		};
		B.note = () => { B.draws++; window.__spinStats = { blend: B.on, frameMs: +B.ema.toFixed(1), draws: B.draws }; };
		return B;
	})();

	function spinViewer(spin, init = {}) {
		const angles = [...spin.angles].sort((a, b) => a - b), n = angles.length;
		const step = n > 1 ? Math.min(...angles.slice(1).map((x, i) => x - angles[i])) : 360;
		const full = n > 2 && angles[n - 1] + step >= 359.9;
		const idxBelow = t => { let lo = 0, hi = n - 1; if (t < angles[0]) return full ? n - 1 : 0; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (angles[m] <= t) lo = m; else hi = m - 1; } return lo; };
		const imgs = new Map(), ready = new Set(); let loaded = 0;
		// Kolejność ładowania od ogółu do szczegółu: co 45°, 15°, 5°, potem reszta. Obrót działa od pierwszych klatek,
		// a gęstsze dochodzą w tle (przy 360 klatkach co 1° nie czeka się na wszystkie). Przy oszczędzaniu danych: co 5°.
		const conn = navigator.connection || {};
		const lite = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
		const passes = [45, 15, 5, 0], order = [], seen = new Set();
		for (const st of passes) {
			if (lite && st === 0) break;
			const want = st ? Array.from({ length: Math.ceil(360 / st) }, (_, i) => i * st).filter(x => x <= angles[n - 1] + st / 2) : angles;
			for (const t of want) { const k = st ? nearest(angles, t) : t; if (!seen.has(k)) { seen.add(k); order.push(k); } }
		}
		const total = order.length;
		const coarse = Math.min(total, order.filter((_, i) => i < Math.ceil(360 / 15)).length);
		const cv = h('canvas', { class: 'spin-canvas', tabindex: '0', role: 'img', 'aria-label': L.drag });
		const bar = h('div', { class: 'spin-load' }, h('i'));
		const hint = h('div', { class: 'spin-hint', text: L.drag });
		const ctx = cv.getContext('2d');
		let a = angles[0], shown = null, vel = 0, raf = 0, alive = true, last = 0, blending = false;
		// stały, powolny obrót (pełny obrót w ok. 18 s), dopóki użytkownik nie przejmie kontroli
		const SPEED = 360 / 18000;
		let spinning = init.spinning ?? (full && !matchMedia('(prefers-reduced-motion: reduce)').matches);
		if (init.angle != null) a = init.angle;
		const sign = spin.reverse ? -1 : 1;
		// Kadr dopasowany do pojazdu: wspólna ramka z pierwszych klatek (co 45°), bez pustego tła wokół
		// i bez logo z rogu renderu — logo rysujemy z powrotem w rogu przyciętego kadru.
		if (!LOGO.src) LOGO.src = `${ROOT}images/brand/siemanek-logo-671.webp`;
		const probe = Math.min(total, 8);
		let crop = null;
		const measure = () => {
			let W = 0, H = 0, x0 = 1, y0 = 1, x1 = 0, y1 = 0;
			const t = document.createElement('canvas'), tc = t.getContext('2d', { willReadFrequently: true });
			for (const k of order.slice(0, probe)) {
				const im = imgs.get(k); if (!ready.has(k)) continue;
				W = im.naturalWidth; H = im.naturalHeight;
				const s = 200 / Math.max(W, H), w = t.width = Math.round(W * s), hh = t.height = Math.round(H * s);
				tc.clearRect(0, 0, w, hh); tc.drawImage(im, 0, 0, w, hh);
				let d; try { d = tc.getImageData(0, 0, w, hh).data; } catch (_) { return; }
				const lx = w * .82, ly = hh - W * s * .11; // róg z logo pomijamy
				for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
					if (d[(y * w + x) * 4 + 3] < 10 || (x > lx && y > ly)) continue;
					const fx = x / w, fy = y / hh;
					if (fx < x0) x0 = fx; if (fx > x1) x1 = fx; if (fy < y0) y0 = fy; if (fy > y1) y1 = fy;
				}
			}
			if (!W || x1 <= x0) return;
			const m = .035;
			x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(1, x1 + 1 / 200 + m); y1 = Math.min(1, y1 + 1 / 200 + m);
			crop = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
		};
		const draw = () => {
			if (!ready.size) return;
			if (!crop && !measured) return; // pierwsze klatki dopiero się mierzą
			const t = full ? ((a % 360) + 360) % 360 : Math.min(angles[n - 1], Math.max(angles[0], a));
			// płynne przejście: między dwiema sąsiednimi klatkami (np. co 3°) rysujemy obie, następną półprzezroczystą —
			// obrót wygląda płynniej bez dodatkowych plików. Tylko gdy obie są już wczytane i leżą tuż obok siebie.
			let k = nearest([...ready], t), k2 = null, f = 0;
			if (BLEND.on) {
				const i0 = idxBelow(t), wrap = i0 + 1 >= n;
				if (!wrap || full) {
					const A = angles[i0], kB = wrap ? angles[0] : angles[i0 + 1], B = wrap ? angles[0] + 360 : kB;
					const tt = t < A ? t + 360 : t; // przed pierwszą klatką przy pełnym obrocie
					if (ready.has(A) && ready.has(kB) && B - A <= step * 1.5) {
						f = Math.round((tt - A) / (B - A) * 4) / 4; // 4 kroki między klatkami (co 0,75° przy 120 klatkach) — mało rysowania, dalej płynnie
						k = A; k2 = kB;
						if (f >= 1) { k = kB; k2 = null; f = 0; } else if (f <= 0) { k2 = null; f = 0; }
					}
				}
			}
			const key = k2 != null ? `${k}+${f}` : k;
			const im = imgs.get(k);
			if (!im || key === shown) return;
			const W = im.naturalWidth, H = im.naturalHeight, c = crop || { x: 0, y: 0, w: 1, h: 1 };
			const sx = c.x * W, sy = c.y * H, sw = c.w * W, sh = c.h * H;
			// rozdzielczość płótna = rozmiar na ekranie × gęstość pikseli, żeby logo było ostre (klatka skaluje się tak samo jak wcześniej robiła to przeglądarka)
			const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 3);
			let z = r.width ? Math.min(r.width / sw, (r.height || r.width * sh / sw) / sh) * dpr : 1;
			z = Math.min(z, 3200 / sw);
			const bw = Math.max(1, Math.round(sw * z)), bh = Math.max(1, Math.round(sh * z));
			if (Math.abs(cv.width - bw) > 1 || Math.abs(cv.height - bh) > 1) { cv.width = bw; cv.height = bh; }
			const cw = cv.width, ch = cv.height;
			ctx.imageSmoothingQuality = 'high';
			ctx.clearRect(0, 0, cw, ch); ctx.drawImage(im, sx, sy, sw, sh, 0, 0, cw, ch);
			if (k2 != null) { ctx.globalAlpha = f; ctx.drawImage(imgs.get(k2), sx, sy, sw, sh, 0, 0, cw, ch); ctx.globalAlpha = 1; }
			if (crop) {
				// logo wypalone w rogu renderu: gdy przycięty kadr je obejmuje (pojazd albo cień sięga do rogu), wycinamy je,
				// żeby nie było dwóch logo — nasze rysujemy niżej w rogu kadru
				const zx = .83 * W, zy = (1 - .105 * W / H) * H;
				if (sx + sw > zx && sy + sh > zy) ctx.clearRect((zx - sx) * cw / sw, (zy - sy) * ch / sh, cw, ch);
			}
			if (crop && LOGO.complete && LOGO.naturalWidth) {
				const lw = Math.round(Math.min(cw, ch * 1.6) * .13), lh = Math.round(LOGO.naturalHeight * lw / LOGO.naturalWidth), mg = Math.round(lw * .12);
				ctx.globalAlpha = .9; ctx.drawImage(LOGO, cw - lw - mg, ch - lh - mg, lw, lh); ctx.globalAlpha = 1;
			}
			shown = key; cv.classList.add('in');
			BLEND.note(); blending = k2 != null;
		};
		let measured = false;
		const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { shown = null; kick(); }) : null; ro && ro.observe(cv);
		const settle = () => { if (measured) return; measured = true; measure(); shown = null; kick(); };
		const settleTimer = setTimeout(settle, 1500); // wolne łącze: pokaż po 1,5 s nawet bez pomiaru wszystkich klatek
		if (!LOGO.complete) LOGO.addEventListener('load', () => { shown = null; kick(); }, { once: true });
		const loop = () => {
			raf = 0; if (!alive) return;
			const now = performance.now(), dt = last ? Math.min(64, now - last) : 16; last = now;
			if (last && dt) BLEND.frame(dt, blending);
			if (spinning) a += dt * SPEED;
			else if (Math.abs(vel) > .05) { a += vel; vel *= .93; }
			if (!full) a = Math.min(angles[n - 1], Math.max(angles[0], a));
			draw();
			if (spinning || Math.abs(vel) > .05) raf = requestAnimationFrame(loop); else last = 0;
		};
		const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
		let qi = 0;
		const loadNext = () => {
			if (!alive || qi >= total) return;
			const k = order[qi++], im = new Image(); im.decoding = 'async'; im.src = frameUrl(spin, k); imgs.set(k, im);
			im.onload = () => { ready.add(k); done(); };
			im.onerror = () => done();
			function done() {
				loaded++; if (!measured && order.slice(0, probe).every(x => ready.has(x) || imgs.get(x)?.complete)) { clearTimeout(settleTimer); settle(); }
				bar.firstChild.style.width = (loaded / total * 100) + '%'; bar.setAttribute('aria-label', L.loading3d(loaded, total));
				if (loaded === total) bar.classList.add('done');
				shown = null; kick(); loadNext();
			}
		};
		for (let i = 0; i < 6; i++) loadNext(); // 6 pobrań naraz
		let drag = null;
		cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, t: performance.now(), a }; takeOver(); vel = 0; hint.classList.add('off'); cv.classList.add('grab'); });
		cv.addEventListener('pointermove', e => {
			if (!drag) return;
			const per = 360 / Math.max(240, cv.getBoundingClientRect().width * 1.15);
			const na = drag.a - (e.clientX - drag.x) * per * sign;
			const now = performance.now(); vel = (na - a) / Math.max(1, (now - (drag.lt || drag.t)) / 16.7); drag.lt = now;
			a = na; draw();
		});
		const up = () => { if (!drag) return; drag = null; cv.classList.remove('grab'); vel = Math.max(-12, Math.min(12, vel)); kick(); };
		cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
		cv.addEventListener('keydown', e => {
			if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
			e.preventDefault(); e.stopPropagation(); takeOver(); vel = 0; hint.classList.add('off');
			a += (e.key === 'ArrowLeft' ? step : -step) * sign; shown = null; kick();
		});
		const btn = h('button', { type: 'button', class: 'btn small spin-auto', text: spinning ? L.stop : L.autoplay, onclick: () => { spinning = !spinning; btn.textContent = spinning ? L.stop : L.autoplay; vel = 0; kick(); } });
		function takeOver() { if (spinning) { spinning = false; btn.textContent = L.autoplay; } } // przeciągnięcie albo strzałki = koniec samoczynnego obrotu
		if (init.angle != null) hint.classList.add('off');
		return { el: h('div', { class: 'spin' }, cv, bar, hint, full ? btn : null), stop: () => { alive = false; ro && ro.disconnect(); clearTimeout(settleTimer); cancelAnimationFrame(raf); }, state: () => ({ angle: a, spinning }) };
	}

	let vehLayer = null;
	function closeVehicle() {
		if (!vehLayer) return;
		vehLayer.viewer && vehLayer.viewer.stop(); vehLayer.el.remove(); if (vehLayer.el.classList.contains('alone')) document.documentElement.classList.remove('sheet-open'); const back = vehLayer.from; vehLayer = null;
		back && back.focus({ preventScroll: true });
	}
	function openVehicle(v, start = 0, init = {}) {
		closeVehicle();
		const vs = views(v); start = vs[start] ? start : 0;
		let viewer = vs.length ? spinViewer(vs[start].spin, init) : null;
		const stage = h('div', { class: 'veh-stage' }, viewer ? viewer.el : (v.thumb ? h('div', { class: 'spin' }, h('img', { class: 'veh-big', src: ROOT + v.thumb, alt: vName(v), draggable: 'false' })) : null));
		// kilka konfiguracji (np. CLAAS / Renault Nostalgia): przełącznik nad obrotem, kąt i obracanie zostają
		const tabs = vs.length > 1 ? h('div', { class: 'veh-tabs', role: 'tablist' }, vs.map((x, i) => h('button', { type: 'button', role: 'tab', 'aria-selected': i === start ? 'true' : 'false', onclick: e => {
			if (e.currentTarget.getAttribute('aria-selected') === 'true') return;
			const st = viewer.state(); viewer.stop();
			viewer = spinViewer(x.spin, st); vehLayer.viewer = viewer;
			stage.querySelector('.spin').replaceWith(viewer.el);
			tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b === e.currentTarget ? 'true' : 'false'));
		} }, h('img', { src: viewIcon(x), alt: '', draggable: 'false' }), h('span', { text: x.name })))) : null;
		const big = h('div', { class: 'veh-left' }, tabs, stage);
		const el = h('div', { class: 'veh-layer', role: 'dialog', 'aria-modal': 'true', 'aria-label': vName(v) },
			h('div', { class: 'veh-view' },
				h('button', { class: 'sheet-close veh-close', 'aria-label': L.back, onclick: closeVehicle }, '×'),
				big,
				h('div', { class: 'veh-info' },
					h('span', { class: 'veh-brand', text: v.brands.join(' · ') }),
					h('h3', { text: v.name }),
					h('div', { class: 'sheet-facts' },
						powerText(v) ? h('span', { class: 'fact' }, h('b', { text: powerText(v) })) : null,
						v.maxSpeed ? h('span', { class: 'fact' }, h('small', { text: L.maxSpeed }), h('b', { text: `${v.maxSpeed} ${L.speed}` })) : null),
					v.models?.length > 1 ? h('div', {}, h('small', { class: 'muted', text: L.models }), h('ul', { class: 'veh-models' }, v.models.map(m => h('li', {}, h('span', { text: m.name }), m.hp ? h('b', { text: `${m.hp} ${L.hp}` }) : null)))) : null,
					h('button', { type: 'button', class: 'btn', onclick: closeVehicle, text: L.back }))));
		// na cały ekran, nie w ramce karty moda; na stronie moda okno jest zamknięte, więc widok trafia wprost do strony
		const alone = !sheet.classList.contains('on');
		if (alone) { el.classList.add('alone'); document.body.append(el); document.documentElement.classList.add('sheet-open'); } else sheet.append(el);
		vehLayer = { el, get viewer() { return viewer; }, set viewer(x) { viewer = x; }, from: document.activeElement };
		(el.querySelector('.spin-canvas') || el.querySelector('.sheet-close')).focus({ preventScroll: true });
	}

	/* ---------- pojazd w miejscu zdjęć: klik w kafelek pojazdu pokazuje go na górze podglądu (obrót 3D albo zdjęcie),
	   dopiero klik w ten obszar albo „Pełny ekran” otwiera dotychczasowy widok na cały ekran ---------- */
	let inline = null;
	function hideInline() {
		if (!inline) return;
		inline.viewer?.stop(); inline.el.remove(); inline.card?.setAttribute('aria-pressed', 'false'); inline.card?.classList.remove('on');
		inline.stage.classList.remove('has-inline'); inline = null;
	}
	function showInline(v, start, card) {
		const page = card?.closest('.mod-static'), stage = page ? page.querySelector('.mod-stage') : body.querySelector('.sheet-stage'); // strona moda albo okno z listy
		if (!stage) { openVehicle(v, start); return; } // mod bez zdjęć — od razu pełny ekran
		if (inline && inline.v === v && inline.start === start) { openFull(); return; } // drugi klik w ten sam pojazd = pełny ekran
		hideInline();
		const vs = views(v); start = vs[start] ? start : 0;
		let viewer = vs.length ? spinViewer(vs[start].spin) : null, pick = start;
		const area = h('div', { class: 'si-area', title: L.tapFull }, viewer ? viewer.el : (v.thumb ? h('img', { class: 'si-img', src: ROOT + v.thumb, alt: vName(v), draggable: 'false' }) : null));
		function openFull() { const st = inline?.viewer?.state?.(), p = inline?.pick ?? pick; openVehicle(inline.v, p, st ? { angle: st.angle, spinning: st.spinning } : {}); }
		// klik bez przeciągania = pełny ekran (przeciąganie obraca model)
		let down = null;
		area.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; }, true);
		area.addEventListener('click', e => { if (e.target.closest('button')) return; if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return; openFull(); });
		const tabs = vs.length > 1 ? h('div', { class: 'si-tabs' }, vs.map((x, i) => h('button', { type: 'button', class: i === start ? 'on' : '', title: x.name, 'aria-label': x.name, onclick: e => {
			e.stopPropagation(); if (i === pick) return;
			const st = viewer.state(); viewer.stop(); viewer = spinViewer(x.spin, st); inline.viewer = viewer; pick = inline.pick = i;
			area.querySelector('.spin').replaceWith(viewer.el);
			tabs.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
		} }, h('img', { src: viewIcon(x), alt: '', draggable: 'false' })))) : null;
		const bar = h('div', { class: 'si-bar' },
			h('button', { type: 'button', class: 'si-btn glass', onclick: e => { e.stopPropagation(); hideInline(); } }, icon('photos'), L.photos),
			h('span', { class: 'si-name glass' }, h('small', { text: v.brands.join(' · ') }), h('b', { text: v.name }), powerText(v) ? h('em', { text: powerText(v) }) : null),
			h('button', { type: 'button', class: 'si-btn glass', onclick: e => { e.stopPropagation(); openFull(); } }, icon('full'), L.fullscreen));
		const el = h('div', { class: 'sheet-inline' }, area, tabs, bar);
		stage.append(el); stage.classList.add('has-inline');
		(page || body).querySelectorAll('.veh[aria-pressed="true"]').forEach(b => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('on'); });
		card?.setAttribute('aria-pressed', 'true'); card?.classList.add('on');
		inline = { el, stage, v, start, pick, card, get viewer() { return viewer; }, set viewer(x) { viewer = x; } };
		stage.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
	}

	function shareBtn(d, title) {
		const b = h('button', { type: 'button', class: 'btn share-btn', onclick: async () => {
			const url = shareUrl(d.id);
			try {
				if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title, url }); return; }
				await navigator.clipboard.writeText(url); b.lastChild.textContent = L.copied; b.classList.add('ok');
				setTimeout(() => { b.lastChild.textContent = L.share; b.classList.remove('ok'); }, 2200);
			} catch (_) { /* anulowane udostępnianie */ }
		} }, icon('share'), h('span', { text: L.share }));
		return b;
	}

	/* ---------- treść ---------- */
	let car = null;
	// pasek z „Pobierz” na dole okna: widać go tylko wtedy, gdy przycisk przy tytule jest poza ekranem (niskie ekrany, długi opis)
	const panel = sheet.querySelector('.sheet-panel');
	const dlBtn = d => h('a', { class: 'btn primary', href: d.download, target: '_blank', rel: 'noopener noreferrer' }, icon('dl'), L.dl, h('small', { class: 'dl-host', text: ` (${(() => { try { return new URL(d.download).hostname.replace(/^www\./, ''); } catch { return ''; } })()})` }));
	let bar = null, barIO = null;
	function dropBar() { barIO?.disconnect(); barIO = null; bar?.remove(); bar = null; panel.classList.remove('has-bar'); }
	function dlBar(d, title) {
		dropBar();
		const main = body.querySelector('.sheet-head .btn.primary');
		if (!main || !('IntersectionObserver' in window)) return;
		bar = h('div', { class: 'sheet-bar', inert: true }, h('b', { text: title }), dlBtn(d));
		panel.append(bar); panel.classList.add('has-bar');
		const b = bar;
		barIO = new IntersectionObserver(([e]) => { const on = e.intersectionRatio < .9; b.classList.toggle('on', on); b.inert = !on; }, { root: body, threshold: [0, .5, .9, 1] });
		barIO.observe(main);
	}
	// zestawy (np. Bjornholm: mapa + budynki + drzewa): w podglądzie lista części albo „Część zestawu …”
	async function setSection(id) {
		const map = await loadIndex(), m = map.get(id);
		if (!m || String(openId) !== id || body.querySelector('.sheet-set-sec')) return;
		const row = (x, main) => h('a', { class: main ? 'main' : '', href: `${ROOT}mod-${x.id}`, 'data-mod': x.id },
			h('img', { src: x.image || '', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
			h('span', {}, h('b', { text: x.title }), h('small', { text: [main ? (PL ? 'główny mod' : 'main mod') : '', x.version ? 'v' + x.version : '', `${fmtNum(x.dl)} ${L.downloads}`].filter(Boolean).join(' · ') })));
		let sec = null;
		if (m.parts?.length) {
			const parts = m.parts.map(x => map.get(String(x))).filter(Boolean);
			sec = h('section', { class: 'sheet-sec sheet-set-sec' }, h('h3', { text: PL ? `W zestawie (${parts.length + 1} części)` : `In this bundle (${parts.length + 1} parts)` }),
				h('div', { class: 'sheet-set' }, parts.map(x => row(x, false))),
				m.wip ? h('p', { class: 'sheet-src' }, h('a', { href: `${ROOT}${PL ? '' : 'en/'}${m.wip}`, text: PL ? 'Stan prac i plany projektu →' : 'Project progress and plans →' })) : null);
		} else if (m.in && map.get(String(m.in))) {
			sec = h('section', { class: 'sheet-sec sheet-set-sec' }, h('h3', { text: PL ? 'Część zestawu' : 'Part of the bundle' }), h('div', { class: 'sheet-set' }, row(map.get(String(m.in)), true)));
		}
		if (!sec) return;
		const head = body.querySelector('.sheet-head');
		(head || body.firstChild)?.after(sec);
	}
	// komentarze z KingMods: to samo w oknie moda i na stronie moda
	function commentList(d) {
		const comments = (d.comments || []).map(c => h('li', { class: 'comment' },
			h('img', { class: 'avatar', src: safe(c.avatar) || '', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
			h('div', {},
				h('div', { class: 'c-head' }, h('b', { text: c.author }), c.date ? h('time', { datetime: c.date, title: fmtDate(c.date), text: ago(c.date) }) : null, c.version ? h('span', { class: 'c-ver', text: 'v' + c.version }) : null),
				h('div', { class: 'c-text' }, richText(c.text)),
				h('div', { class: 'c-foot' }, h('span', { class: 'c-likes', title: L.likes }, icon('heart'), String(c.likes || 0)),
					c.replies ? h('a', { href: d.url, target: '_blank', rel: 'noopener noreferrer', text: L.replies(c.replies) }) : null))));
		return [
				comments.length ? h('ul', { class: 'comments' }, comments) : h('p', { class: 'muted', text: L.noComments }),
				h('p', { class: 'sheet-src' }, h('small', { text: L.fromKm + ' · ' }), safe(d.url) ? h('a', { href: d.url + '#comments', target: '_blank', rel: 'noopener noreferrer', text: d.commentCount > comments.length ? L.allComments(d.commentCount) : 'KingMods' }) : null),
		];
	}
	function render(d, card) {
		hideInline();
		const onKm = /^https:\/\/(www\.)?kingmods\.net\//.test(d.url || ''); // mody spoza KingMods nie mają tam strony ani komentarzy
		const title = d.title || card?.querySelector('h3')?.textContent || '';
		const desc = (PL ? d.description?.pl : d.description?.en) || d.description?.en || d.description?.pl || '';
		const changes = (PL && d.changelog?.pl?.length ? d.changelog.pl : d.changelog?.en) || [];
		const imgs = (d.images || []).map(u => safe(u) || (/^images\/[\w./-]+$/.test(u || '') ? ROOT + u : null)).filter(Boolean); // images/… = zdjęcia dodane w panelu
		const vids = (d.videos || []).filter(v => /^[\w-]{11}$/.test(v)).map(v => ({ yt: v }));
		const media = [...imgs, ...vids]; // jak na KingMods: najpierw zdjęcia, na końcu filmy
		car = media.length ? carousel(media, title) : null;
		const cat = card?.querySelector('.meta span')?.textContent;

		const descBox = h('div', { class: 'sheet-desc clamp' }, richText(desc));
		const moreBtn = h('button', { class: 'link-btn', text: L.more, onclick: () => { const c = descBox.classList.toggle('clamp'); moreBtn.textContent = c ? L.more : L.less; } });

		body.replaceChildren(...[
			car ? car.el : null,
			h('header', { class: 'sheet-head' },
				cat ? h('span', { class: 'eyebrow glass' }, h('i'), cat) : null,
				h('div', { class: 'tag-slot' }),
				h('h2', { id: 'sheet-title', text: title }),
				h('div', { class: 'veh-slot' }),
				h('div', { class: 'sheet-facts' },
					d.rating != null ? h('span', { class: 'fact' }, stars(d.rating), h('b', { text: d.rating.toFixed(1) })) : null,
					d.version ? h('span', { class: 'fact' }, h('small', { text: L.version }), h('b', { text: 'v' + d.version })) : null,
					d.downloads != null ? h('span', { class: 'fact' }, h('b', { text: fmtNum(d.downloads) }), h('small', { text: L.downloads }), d.ls?.dl ? h('small', { class: 'dl-src', text: `${L.incl} LS-Portal: ${fmtNum(d.ls.dl)}` }) : null) : null,
					d.date ? h('span', { class: 'fact' }, h('small', { text: L.updated }), h('b', { text: fmtDate(d.date) })) : null),
				d.credits?.length ? h('p', { class: 'sheet-credits' }, h('small', { text: L.authors + ': ' }), d.credits.join(', ')) : null,
				h('div', { class: 'actions' },
					safe(d.download) ? dlBtn(d) : null,
					onKm ? h('a', { class: 'btn', href: d.url, target: '_blank', rel: 'noopener noreferrer' }, L.km, ' ', icon('ext')) : null,
					safe(d.ls?.url) ? h('a', { class: 'btn', href: d.ls.url, target: '_blank', rel: 'noopener noreferrer' }, L.ls, ' ', icon('ext')) : null,
					shareBtn(d, title))),
			desc ? h('section', { class: 'sheet-sec' }, h('h3', { text: L.desc }), descBox, moreBtn) : null,
			changes.length ? h('section', { class: 'sheet-sec' }, h('h3', { text: L.changes }),
				h('div', { class: 'changes' }, changes.map((c, k) => h('details', { open: k === 0 },
					h('summary', {}, h('b', { text: 'v' + c.version }), h('time', { datetime: c.date, text: fmtDate(c.date) })),
					c.text ? h('div', { class: 'c-text' }, richText(c.text)) : null)))) : null,
			onKm ? h('section', { class: 'sheet-sec' },
				h('h3', {}, L.comments, d.commentCount ? h('span', { class: 'count', text: String(d.commentCount) }) : null),
				commentList(d)) : null].filter(Boolean));
		loadIndex().then(ix => { const m = ix.get(String(d.id)), slot = body.querySelector('.tag-slot'); if (m && slot && openId === String(d.id)) { slot.replaceWith(tagRow(m)); body.querySelector('.sheet-head .eyebrow')?.remove(); } });
		loadVehicles().then(all => { const list = all[d.id]; const slot = body.querySelector('.veh-slot'); if (list && list.length && slot && openId === String(d.id)) slot.replaceWith(vehicleRow(list)); });
		// po wyrenderowaniu: przycisk „Pokaż więcej” tylko gdy opis jest naprawdę obcięty
		requestAnimationFrame(() => { if (descBox.scrollHeight <= descBox.clientHeight + 4) { descBox.classList.remove('clamp'); moreBtn.remove(); } });
		setSection(String(d.id || openId));
		dlBar(d, title);
	}

	/* ---------- otwieranie / zamykanie ---------- */
	const cache = new Map();
	let opener = null, openId = null;
	// adres moda: mod-<id> w tym samym katalogu (dodoscompany.com/mod-85411) — link do udostępnienia
	const PAGE_ID = sheet.dataset.modPage || null;
	const modUrl = id => `mod-${id}`;
	const idFromUrl = () => (/\/mod-(\d+)(?:\.html)?$/.exec(location.pathname) || /^#mod-(\d+)$/.exec(location.hash) || [])[1] || null;
	const shareUrl = id => new URL(modUrl(id), location.href).href;
	async function open(id, card, push = true) {
		openId = id; opener = card || null;
		sheet.inert = false; sheet.classList.add('on'); document.documentElement.classList.add('sheet-open');
		body.scrollTop = 0; dropBar();
		body.replaceChildren(h('div', { class: 'sheet-loading', text: L.loading }));
		sheet.querySelector('.sheet-close').focus({ preventScroll: true });
		if (push && (idFromUrl() !== String(id) || !history.state?.mod)) history.pushState({ mod: id }, '', modUrl(id));
		try {
			if (!cache.has(id)) {
				const r = await fetch(`${ROOT}content/mods/${id}.json`, { cache: 'no-cache' });
				if (!r.ok) throw new Error(r.status);
				cache.set(id, await r.json());
			}
			// zmiany z panelu (własny opis, zdjęcia, link pobierania, autorzy) i połączone mody są w indeksie
			const ix = await loadIndex().catch(() => null), m = ix?.get(String(id)), ls = m?.ls;
			// mod jest też na LS-Portal: łączna liczba pobrań jak na karcie i drugi link
			if (openId === id) render({ ...cache.get(id), ...(m?.ed || {}), ...(ls ? { ls, downloads: m.dl } : {}) }, card);
		} catch (_) {
			// brak szczegółów (np. świeżo dodany mod) — od razu na KingMods
			if (card && card.href) { close(false); window.open(card.href, '_blank', 'noopener'); }
			else body.replaceChildren(h('p', { class: 'sheet-loading', text: L.err }));
		}
	}
	function close(back = true) {
		if (!sheet.classList.contains('on')) return;
		closeVehicle();
		sheet.classList.remove('on'); sheet.inert = true; document.documentElement.classList.remove('sheet-open');
		openId = null; car = null; dropBar(); hideInline();
		if (back && history.state && history.state.mod) history.back();
		else if (location.hash.startsWith('#mod-')) history.replaceState(null, '', location.pathname + location.search);
		else if (!PAGE_ID && idFromUrl()) history.replaceState(null, '', HOME_URL);
		opener && opener.focus({ preventScroll: true });
	}
	document.addEventListener('click', e => {
		const card = e.target.closest('[data-mod]');
		if (card && !(e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) { e.preventDefault(); open(card.dataset.mod, card); return; }
		if (e.target.closest('.sheet [data-close]')) close();
	});
	addEventListener('keydown', e => {
		if (vehLayer && !sheet.classList.contains('on')) { if (e.key === 'Escape') closeVehicle(); return; } // pełny ekran 3D na stronie moda
		if (!sheet.classList.contains('on') || document.documentElement.classList.contains('lb-open')) return;
		if (e.key === 'Escape') { if (vehLayer) closeVehicle(); else close(); }
		else if (!vehLayer && car && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !/INPUT|TEXTAREA|SUMMARY/.test(document.activeElement?.tagName || '')) { e.preventDefault(); car.go(e.key === 'ArrowRight' ? 1 : -1); }
	});
	// adres strony, na której otwarto podgląd (do powrotu bez historii)
	const HOME_URL = location.pathname.replace(/\/mod-\d+(\.html)?$/, '/') + location.search;
	addEventListener('popstate', () => {
		const id = idFromUrl();
		if (id && id === PAGE_ID && !history.state?.mod) close(false); // „Wstecz” z okna otwartego na stronie moda: zostaje sama strona
		else if (id) { if (String(openId) !== id) open(id, document.querySelector(`[data-mod="${id}"]`), false); }
		else if (PAGE_ID) location.reload(); // powrót z odświeżonej strony moda: adres jest już inny, więc wczytaj właściwą stronę
		else close(false);
	});
	// strona moda (mod-<id>.html, wejście z linku, z Google albo po odświeżeniu): zwykła strona, okno dopiero po kliknięciu.
	// Stary link …/modding-fs25.html#mod-86029 dalej otwiera okno.
	const m0 = /^#mod-(\d+)$/.exec(location.hash);
	if (PAGE_ID) {
		if (history.state?.mod) history.replaceState(null, '');
		// zdjęcia na zwykłej stronie moda: klik (albo Enter) powiększa
		const pics = [...document.querySelectorAll('.mod-top .mod-hero, .mod-page .mod-thumbs img')], name = document.querySelector('.mod-page h1')?.textContent || '';
		pics.forEach((im, k) => {
			const go = () => bigPhotos(pics.map(x => x.src), name, k, j => pics[j].focus({ preventScroll: true }));
			im.classList.add('can-zoom'); im.tabIndex = 0; im.setAttribute('role', 'button'); im.setAttribute('aria-label', `${L.zoom} ${k + 1} / ${pics.length}`);
			im.addEventListener('click', go); im.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
		});
		// pojazdy i podgląd 3D pod zdjęciem oraz komentarze pod opisem — to samo, co w oknie otwieranym z listy
		const veh = document.querySelector('.mod-veh'), com = document.querySelector('.mod-comments');
		if (veh) loadVehicles().then(all => { const list = all[PAGE_ID]; if (list?.length) veh.replaceChildren(vehicleRow(list)); else veh.remove(); });
		if (com) fetch(`${ROOT}content/mods/${PAGE_ID}.json`, { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(d => {
			com.replaceChildren(...[h('h2', {}, L.comments, d.commentCount ? h('span', { class: 'count', text: String(d.commentCount) }) : null), ...commentList(d)].filter(Boolean));
		}).catch(() => com.remove());
		document.querySelector('.mod-top .actions')?.append(shareBtn({ id: PAGE_ID }, document.querySelector('.mod-page h1')?.textContent || ''));
	} else if (m0) open(m0[1], document.querySelector(`[data-mod="${m0[1]}"]`), false);
})();
