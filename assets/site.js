/* Dodos Company — interactions */
(() => {
	'use strict';
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off'; // także „Animacje: wyłączone” w ustawieniach części modderskiej
	const fine = matchMedia('(pointer: fine)').matches;
	const $ = (s, r = document) => r.querySelector(s);
	const $$ = (s, r = document) => [...r.querySelectorAll(s)];

	/* 404: właściwa wersja tekstu wg adresu (zanim ruszą animacje) */
	const nf = $$('[data-404]');
	if (nf.length) {
		const path = location.pathname, key = (/^\/en(\/|$)/.test(path) ? 'en' : 'pl') + (/\/mod-\d+/.test(path) ? '-mod' : '');
		nf.forEach(el => { el.hidden = el.dataset[404] !== key; });
		if (key.startsWith('en')) document.documentElement.lang = 'en';
	}

	/* Zdjęcie się nie wczytało (np. KingMods chwilowo nie odpowiada): jedna ponowna próba, potem spokojne tło zamiast ikonki zepsutego obrazka */
	const imgFail = im => {
		if (!(im instanceof HTMLImageElement) || im.classList.contains('img-failed') || !im.getAttribute('src')) return;
		if (!im.dataset.retry && /^https?:/.test(im.getAttribute('src'))) { im.dataset.retry = '1'; const src = im.src; setTimeout(() => { im.src = ''; im.src = src; }, 1500); return; }
		im.classList.add('img-failed'); im.parentElement?.classList.add('has-img-failed');
	};
	document.addEventListener('error', e => imgFail(e.target), true);
	addEventListener('load', () => $$('img').forEach(im => { if (im.complete && !im.naturalWidth && im.currentSrc) imgFail(im); }));

	/* Nav: scrolled state, mobile menu, sliding liquid pill */
	const nav = $('.nav');
	if (nav) {
		let sc = null; const onScroll = () => { const v = scrollY > 20; if (v !== sc) { sc = v; nav.classList.toggle('scrolled', v); } };
		addEventListener('scroll', onScroll, { passive: true }); onScroll();
		const btn = $('.menu-btn', nav);
		btn && btn.addEventListener('click', () => {
			const open = nav.classList.toggle('open');
			btn.setAttribute('aria-expanded', open);
		});
		// menu w telefonie zamyka też dotknięcie obok i Escape
		const shut = () => { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
		if (btn) {
			document.addEventListener('click', e => { if (nav.classList.contains('open') && !nav.contains(e.target)) shut(); });
			addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { shut(); btn.focus(); } });
		}
		const links = $('.nav-links', nav), pill = $('.nav-pill', nav);
		if (links && pill) {
			const active = $('a.active', links);
			const move = (a) => {
				if (!a) { pill.style.opacity = 0; return; }
				pill.style.opacity = 1;
				pill.style.left = a.offsetLeft + 'px';
				pill.style.width = a.offsetWidth + 'px';
			};
			move(active);
			$$('a', links).forEach(a => a.addEventListener('mouseenter', () => move(a)));
			links.addEventListener('mouseleave', () => move(active));
			addEventListener('resize', () => move(active));
		}
	}

	/* Podczas przewijania zatrzymaj ozdobne animacje (płynniejszy scroll) */
	let scT; const root = document.documentElement;
	addEventListener('scroll', () => {
		if (!root.classList.contains('is-scrolling')) root.classList.add('is-scrolling');
		clearTimeout(scT); scT = setTimeout(() => root.classList.remove('is-scrolling'), 180);
	}, { passive: true });
	if ('IntersectionObserver' in window) {
		const pio = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('offscreen', !e.isIntersecting)));
		$$('.orb-wrap, .marquee, .collab, .eyebrow').forEach(el => pio.observe(el));
	}

	/* Headline word-by-word entrance */
	$$('[data-split]').forEach(el => {
		const walk = (node, i = { n: 0 }) => {
			[...node.childNodes].forEach(c => {
				if (c.nodeType === 3) {
					const frag = document.createDocumentFragment();
					c.textContent.split(/(\s+)/).forEach(w => {
						if (!w) return;
						if (/^\s+$/.test(w)) { frag.append(w); return; }
						const s = document.createElement('span');
						s.className = 'split-word'; s.textContent = w;
						s.style.setProperty('--d', (0.08 + i.n++ * 0.07) + 's');
						frag.append(s);
					});
					c.replaceWith(frag);
				} else if (c.nodeType === 1) walk(c, i);
			});
		};
		if (!reduce) walk(el);
	});

	/* Scroll reveal with automatic stagger */
	const groups = new Map();
	$$('.reveal').forEach(el => {
		const p = el.parentElement;
		const i = groups.get(p) || 0; groups.set(p, i + 1);
		if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', Math.min(i, 8) * 0.08 + 's');
	});
	if ('IntersectionObserver' in window && !reduce) {
		const io = new IntersectionObserver(es => es.forEach(e => {
			if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
		}), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
		$$('.reveal').forEach(el => io.observe(el));
	} else $$('.reveal').forEach(el => el.classList.add('in'));

	/* Animated counters */
	const fmt = (n, sep) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep);
	const countIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
		if (!e.isIntersecting) return;
		const el = e.target; countIO.unobserve(el);
		const to = +el.dataset.count, suf = el.dataset.suffix || '', sep = el.dataset.sep || ' ';
		if (reduce) { el.textContent = fmt(to, sep) + suf; return; }
		const t0 = performance.now(), dur = 1800;
		const tick = t => {
			const k = Math.min(1, (t - t0) / dur), ease = 1 - Math.pow(1 - k, 4);
			el.textContent = fmt(to * ease, sep) + suf;
			if (k < 1) requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
	}), { threshold: 0.4 }) : null;
	$$('[data-count]').forEach(el => countIO ? countIO.observe(el) : (el.textContent = el.dataset.count));

	/* Liquid glass: odblask + lekkie przechylenie — liczone raz na klatkę, prostokąt zapamiętany */
	if (fine && !reduce) {
		const scrolling = () => root.classList.contains('is-scrolling');
		const raf = fn => { let q = false, ev; return e => { if (scrolling()) return; ev = e; if (!q) { q = true; requestAnimationFrame(() => { q = false; fn(ev); }); } }; };
		$$('.glass').forEach(el => {
			/* duży panel na stronie moda zostaje nieruchomy, przechylają się tylko kafelki */
			const tilt = (el.classList.contains('card') && !el.classList.contains('mod-static')) || el.classList.contains('stat');
			let r = null;
			el.addEventListener('pointerenter', () => { r = el.getBoundingClientRect(); if (tilt) el.classList.add('tracking'); });
			el.addEventListener('pointermove', raf(e => {
				if (!r) r = el.getBoundingClientRect();
				const x = e.clientX - r.left, y = e.clientY - r.top;
				el.style.setProperty('--mx', x + 'px');
				el.style.setProperty('--my', y + 'px');
				if (tilt) el.style.transform = `perspective(900px) rotateX(${((y / r.height) - .5) * -6}deg) rotateY(${((x / r.width) - .5) * 6}deg) translateY(-4px)`;
			}));
			el.addEventListener('pointerleave', () => { r = null; el.classList.remove('tracking'); if (tilt) el.style.transform = ''; });
			addEventListener('scroll', () => { r = null; }, { passive: true });
		});
		$$('.btn').forEach(b => {
			let r = null;
			b.addEventListener('pointerenter', () => { r = b.getBoundingClientRect(); b.classList.add('tracking'); });
			b.addEventListener('pointermove', raf(e => {
				if (!r) r = b.getBoundingClientRect();
				b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px, ${(e.clientY - r.top - r.height / 2) * .25}px)`;
			}));
			b.addEventListener('pointerleave', () => { r = null; b.classList.remove('tracking'); b.style.transform = ''; });
			addEventListener('scroll', () => { r = null; }, { passive: true });
		});
		const orb = $('.orb-wrap');
		if (orb) addEventListener('pointermove', raf(e => {
			const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
			orb.style.transform = `translate(${x * 24}px, ${y * 24}px)`;
		}), { passive: true });
	}

	/* „Wstecz” (też gest w telefonie) zamyka zdjęcie na pełnym ekranie, zamiast wychodzić ze strony */
	let photoClose = null, skipPop = false;
	const photoOpened = close => { photoClose = close; if (!history.state?.photo) history.pushState({ ...history.state, photo: 1 }, ''); };
	const photoClosed = () => { if (!photoClose) return; photoClose = null; if (history.state?.photo) { skipPop = true; history.back(); } };
	addEventListener('popstate', e => {
		if (skipPop) { skipPop = false; e.stopImmediatePropagation(); return; }
		if (photoClose) { const c = photoClose; photoClose = null; e.stopImmediatePropagation(); c(); }
	});
	window.__dodoPhoto = { opened: photoOpened, closed: photoClosed }; // też dla karuzeli projektów (niżej)

	/* Lightbox — przewijanie strzałkami (klawiatura, przyciski, przesunięcie palcem) */
	const lb = $('.lightbox');
	if (lb) {
		const img = $('img', lb), cap = $('figcaption b', lb), meta = $('figcaption span', lb);
		let list = [], idx = 0, opener = null;
		const show = (i, dir = 0) => {
			idx = (i + list.length) % list.length;
			const a = list[idx];
			lb.dataset.dir = dir;
			img.classList.remove('in'); void img.offsetWidth;
			img.src = a.href; img.alt = a.dataset.lightbox || '';
			lb.classList.toggle('wm-on', a.dataset.wm === '0'); // brak wtopionego znaku → logo Siemanek nad zdjęciem
			cap.textContent = a.dataset.lightbox || '';
			meta.textContent = [a.dataset.date, list.length > 1 ? `${idx + 1} / ${list.length}` : ''].filter(Boolean).join(' · ');
			img.classList.add('in');
			lb.classList.toggle('single', list.length < 2);
			[1, -1].forEach(d => { const n = list[(idx + d + list.length) % list.length]; if (n) { const p = new Image(); p.src = n.href; } }); // wczytaj sąsiednie z wyprzedzeniem
		};
		const open = (a) => {
			const group = a.closest('[data-group]');
			list = group ? $$('[data-lightbox]', group) : [a];
			opener = a;
			lb.inert = false; lb.classList.add('on'); document.documentElement.classList.add('lb-open');
			show(list.indexOf(a));
			$('.lb-close', lb).focus();
			photoOpened(close);
		};
		const close = () => {
			if (!lb.classList.contains('on')) return;
			lb.classList.remove('on'); lb.inert = true; document.documentElement.classList.remove('lb-open');
			opener && opener.focus({ preventScroll: true });
			photoClosed();
		};
		document.addEventListener('click', e => {
			const a = e.target.closest('[data-lightbox]');
			if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
			e.preventDefault(); open(a);
		});
		$('.lb-close', lb).addEventListener('click', close);
		$('.lb-nav.prev', lb).addEventListener('click', e => { e.stopPropagation(); show(idx - 1, -1); });
		$('.lb-nav.next', lb).addEventListener('click', e => { e.stopPropagation(); show(idx + 1, 1); });
		lb.addEventListener('click', e => { if (e.target === lb || e.target.tagName === 'FIGURE') close(); });
		addEventListener('keydown', e => {
			if (!lb.classList.contains('on')) return;
			if (e.key === 'Escape') close();
			else if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1, 1); }
			else if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1, -1); }
		});
		let sx = null;
		lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
		lb.addEventListener('touchend', e => {
			if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
			if (Math.abs(dx) > 45 && list.length > 1) show(idx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
		});
	}

	/* Ochrona zdjęć: bez menu „Zapisz obraz”, przeciągania i długiego przytrzymania (znak wodny jest i tak wtopiony) */
	const PROT = '.protected img, .lightbox img, .lightbox .lb-frame, .sheet-stage, .sheet-thumbs img, .mod-hero, .mod-thumbs img, .wip-lightbox img, .spin-canvas, .sheet-inline, .veh-img img, .veh-big';
	let noteT = 0;
	const note = () => {
		let t = $('.copy-toast');
		if (!t) { t = document.createElement('div'); t.className = 'copy-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
		const who = $('[data-own]') ? '© Dodos Company' : '© Siemanek × Dodos Company'; // własne fotografie podpisuje samo Dodos Company
		t.textContent = who + (document.documentElement.lang === 'pl' ? ' — zdjęcia są chronione prawem autorskim.' : ' — photos are protected by copyright.');
		t.classList.add('on'); clearTimeout(noteT); noteT = setTimeout(() => t.classList.remove('on'), 2600);
	};
	document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest(PROT + ', .protected a')) { e.preventDefault(); note(); } });
	document.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest(PROT + ', .protected a')) e.preventDefault(); });
	$$('.protected img').forEach(i => i.setAttribute('draggable', 'false'));

	/* Przyciski z gotowym tematem (np. „Napisz w sprawie zgody”) → formularz kontaktowy na dole z wypełnionym tematem */
	document.addEventListener('click', e => {
		const a = e.target.closest('a[data-subject]');
		if (!a) return;
		const f = $('#kontakt form'); if (!f) return;
		e.preventDefault();
		const subj = $('input[name="subject"]', f), msg = $('textarea[name="message"]', f);
		if (subj) subj.value = a.dataset.subject;
		if (msg && a.dataset.message && !msg.value.trim()) msg.value = a.dataset.message;
		$('#kontakt').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
		history.replaceState(null, '', '#kontakt');
		setTimeout(() => { const n = $('input[name="name"]', f); (n && !n.value ? n : msg).focus({ preventScroll: true }); }, reduce ? 0 : 650);
	});

	/* Strona moda: długi opis zwinięty do kilkunastu linii z przyciskiem „Pokaż cały opis” */
	$$('.mod-desc').forEach(d => {
		if (d.scrollHeight < 560) return;
		const pl = document.documentElement.lang !== 'en';
		d.classList.add('clamp');
		const btn = document.createElement('button');
		btn.type = 'button'; btn.className = 'link-btn desc-toggle'; btn.textContent = pl ? 'Pokaż cały opis' : 'Show full description';
		btn.setAttribute('aria-expanded', 'false');
		btn.addEventListener('click', () => {
			const open = d.classList.toggle('clamp') === false;
			btn.textContent = open ? (pl ? 'Zwiń opis' : 'Collapse') : (pl ? 'Pokaż cały opis' : 'Show full description');
			btn.setAttribute('aria-expanded', String(open));
			if (!open) d.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
		});
		d.after(btn);
	});

	/* Link z innej strony z gotowym tematem (…kontakt-modding.html?temat=…) → wypełniony temat w formularzu */
	(() => {
		const temat = new URLSearchParams(location.search).get('temat');
		const subj = temat && $('#kontakt form input[name="subject"]');
		if (subj && !subj.value) subj.value = temat.slice(0, 120);
	})();

	/* Licznik ruchu (gdy włączony w panelu): wyświetlenie strony + kliknięcie „Pobierz”. Bez ciasteczek.
	   Urządzenia obsługi oznacza panel administracyjny (localStorage „dodo-staff”), żeby nie liczyły się jako odwiedzający. */
	(() => {
		const url = document.querySelector('meta[name="dodo-stats"]')?.content;
		if (!url || !window.fetch) return;
		let k = 'user'; try { k = localStorage.getItem('dodo-staff') || 'user'; } catch (_) { }
		if (navigator.webdriver) k = 'bot';
		let ref = ''; try { const r = document.referrer && new URL(document.referrer); if (r && r.host !== location.host) ref = r.host; } catch (_) { }
		// zwykłe zapytanie z keepalive (sendBeacon blokują blokery reklam); text/plain = bez dodatkowego zapytania CORS
		// najpierw adres własny strony (/api/m/v — działa też tam, gdzie *.workers.dev jest blokowane), a gdy go nie ma (kopia na GitHub Pages) — licznik bezpośrednio
		const post = (to, d) => fetch(to, { method: 'POST', body: JSON.stringify({ k, ...d }), keepalive: true, credentials: 'omit' });
		const send = d => { try { post('/api/m/v', d).then(r => { if (!r.ok) return post(url + '/hit', d); }).catch(() => post(url + '/hit', d)).catch(() => { }); } catch (_) { } };
		// jeden zapis na stronę: /mod-85030 i /mod-85030.html to ta sama strona, /index.html to /
		const page = location.pathname.replace(/\/index\.html$/, '/').replace(/^(.*\/[^/.]+)$/, '$1.html');
		send({ t: 'pv', p: $('[data-404]') ? '/404' : page, r: ref });
		document.addEventListener('click', e => {
			const a = e.target.closest('a[href]'); if (!a || !a.querySelector('.dl-host')) return;
			const m = /\/mod-(\d+)/.exec(location.pathname);
			send({ t: 'dl', p: location.pathname, m: m ? m[1] : '', h: (() => { try { return new URL(a.href).host.replace(/^www\./, ''); } catch (_) { return ''; } })() });
		}, true);
	})();

	/* Contact form — sent in the background. Bez plików: Formspree. Z plikami: własny serwer (cloudflare/src/contact.js, tam te same limity) */
	const ATT = { files: 5, total: 5 * 1024 * 1024, ext: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'pdf', 'txt', 'log', 'csv', 'xml', 'doc', 'docx', 'odt', 'xls', 'xlsx', 'ods'] };
	const attPl = document.documentElement.lang !== 'en', attT = (pl, en) => attPl ? pl : en;
	const attSize = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', attPl ? ',' : '.') + ' MB';
	const attErr = {
		za_duze: attT('Załączniki są za duże. Razem mogą mieć najwyżej 5 MB.', 'The attachments are too large. The limit is 5 MB in total.'),
		za_duzo_plikow: attT('Możesz dodać najwyżej 5 plików.', 'You can attach up to 5 files.'),
		zly_typ: attT('Tego typu pliku nie przyjmujemy. Dodaj zdjęcie, PDF, dokument albo plik tekstowy.', 'We cannot accept this file type. Attach a photo, PDF, document or text file.'),
		za_szybko: attT('Za dużo wiadomości w krótkim czasie. Spróbuj ponownie później.', 'Too many messages in a short time. Please try again later.'),
	};
	// wybór plików: przycisk, ukryte pole i lista z usuwaniem; używa go też czat (assets/chat.js). say(tekst, czyBłąd) pokazuje komunikat
	function attachments(box, say) {
		if (!box) return null;
		const input = $('input[type=file]', box), list = $('.attach-list', box), add = $('button', box);
		let files = [], busy = false;
		const draw = () => {
			list.replaceChildren(...files.map(f => {
				const li = document.createElement('li'), n = document.createElement('span'), s = document.createElement('small'), x = document.createElement('button');
				n.textContent = f.name; n.title = f.name; s.textContent = attSize(f.size);
				x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', attT('Usuń załącznik: ', 'Remove attachment: ') + f.name);
				x.addEventListener('click', () => { if (busy) return; files = files.filter(o => o !== f); say(''); draw(); add.focus(); });
				li.append(n, s, x); return li;
			}));
		};
		input.accept = ATT.ext.map(e => '.' + e).join(',');
		add.addEventListener('click', () => { if (!busy) input.click(); });
		input.addEventListener('change', () => {
			let bad = '';
			for (const f of input.files) {
				if (files.some(o => o.name === f.name && o.size === f.size && o.lastModified === f.lastModified)) continue;
				if (!f.size) { bad = attT('Ten plik jest pusty: ', 'This file is empty: ') + f.name; continue; }
				const code = !ATT.ext.includes((/\.([a-z0-9]+)$/i.exec(f.name) || [])[1]?.toLowerCase()) ? 'zly_typ' : files.length >= ATT.files ? 'za_duzo_plikow' : files.reduce((n, o) => n + o.size, f.size) > ATT.total ? 'za_duze' : '';
				if (code) bad = attErr[code] + ' (' + f.name + ')'; else files.push(f);
			}
			input.value = ''; // ten sam plik da się wybrać ponownie po usunięciu
			say(bad, !!bad);
			draw();
		});
		box.hidden = false;
		return { get files() { return files; }, set busy(v) { busy = v; }, clear() { files = []; draw(); } };
	}
	window.__dodoAttach = { pick: attachments, size: attSize, err: attErr };
	$$('form[data-ajax]').forEach(form => {
		const status = $('.form-status', form), att = attachments($('[data-attach]', form), (t, bad) => { status.className = 'form-status' + (bad ? ' err' : ''); status.textContent = t; });
		form.addEventListener('submit', async e => {
			e.preventDefault();
			if ($('.hp input', form).value) return;
			const btn = $('button[type=submit]', form);
			btn.disabled = true; if (att) att.busy = true; status.className = 'form-status'; status.textContent = form.dataset.sending;
			const sj = $('input[name="subject"]', form), hs = $('input[name="_subject"]', form);
			if (hs) hs.value = (sj && sj.value.trim()) || 'Wiadomość ze strony dodoscompany.com';
			try {
				const data = new FormData(form), files = att ? att.files : [];
				if (files.length) { files.forEach(f => data.append('files', f, f.name)); data.append('page', location.pathname); }
				const r = await fetch(files.length ? '/api/kontakt' : form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
				if (!r.ok) throw files.length ? (await r.json().catch(() => ({}))).error : 0;
				form.reset(); if (att) att.clear(); status.className = 'form-status ok'; status.textContent = form.dataset.ok;
			} catch (code) {
				status.className = 'form-status err'; status.textContent = (typeof code === 'string' && attErr[code]) || form.dataset.err;
			} finally { btn.disabled = false; if (att) att.busy = false; }
		});
	});

	/* Year */
	$$('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
})();

/* Work in progress: karuzela zdjęć (palec, mysz, strzałki, miniatury); klik w zdjęcie → artykuł albo pełny ekran */
(() => {
	window.__dodoLightbox = lightbox; // też dla zdjęć modów (assets/mod-sheet.js)
	const all = [...document.querySelectorAll('[data-wip-carousel]')];
	if (!all.length) return;
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off'; // także „Animacje: wyłączone” w ustawieniach części modderskiej
	for (const c of all) {
		const track = c.querySelector('.wip-track'), slides = [...track.children], thumbs = [...c.querySelectorAll('.wip-thumbs button')], count = c.querySelector('.wip-count b');
		let cur = 0;
		const go = (i, smooth = true) => { i = (i + slides.length) % slides.length; track.scrollTo({ left: i * track.clientWidth, behavior: smooth && !reduce ? 'smooth' : 'auto' }); };
		const mark = i => {
			if (i === cur && thumbs[i]?.classList.contains('on')) return;
			cur = i; if (count) count.textContent = String(i + 1);
			thumbs.forEach((t, j) => { t.classList.toggle('on', j === i); if (j === i) { t.setAttribute('aria-current', 'true'); const r = t.parentElement; r.scrollTo({ left: t.offsetLeft - (r.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' }); } else t.removeAttribute('aria-current'); });
		};
		let raf = 0;
		track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => mark(Math.round(track.scrollLeft / Math.max(1, track.clientWidth)))); }, { passive: true });
		c.querySelectorAll('.wip-nav').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); go(cur + Number(b.dataset.dir)); }));
		thumbs.forEach((t, i) => t.addEventListener('click', () => go(i)));
		track.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(cur + (e.key === 'ArrowRight' ? 1 : -1)); } else if (e.key === 'Enter') open(cur); });
		// przeciąganie myszą (na dotyku działa natywne przewijanie)
		let down = null, moved = false;
		track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; down = { x: e.clientX, left: track.scrollLeft }; moved = false; track.classList.add('drag'); track.setPointerCapture(e.pointerId); });
		track.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 6) moved = true; track.scrollLeft = down.left - dx; });
		const up = e => { if (!down) return; const dx = e.clientX - down.x; track.classList.remove('drag'); down = null; if (moved) go(Math.round(track.scrollLeft / track.clientWidth) + (Math.abs(dx) > track.clientWidth * .12 && Math.round((track.scrollLeft) / track.clientWidth) === cur ? (dx < 0 ? 1 : -1) : 0)); };
		track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
		track.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); return; } open(cur); });
		function open(i) {
			if (c.dataset.href) { location.href = c.dataset.href; return; }
			if (c.hasAttribute('data-full')) lightbox(slides.map(f => ({ src: f.querySelector('img').currentSrc || f.querySelector('img').src, full: (f.querySelector('img').getAttribute('srcset') || '').split(',').pop().trim().split(' ')[0] || f.querySelector('img').src, cap: f.querySelector('figcaption')?.textContent || '' })), i, j => go(j, false));
		}
		addEventListener('resize', () => go(cur, false));
	}
	// pełny ekran ze strzałkami, Esc zamyka
	function lightbox(list, i, done) {
		const pl = document.documentElement.lang === 'pl';
		const box = document.createElement('div');
		box.className = 'wip-lightbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', pl ? 'Zdjęcie na pełnym ekranie' : 'Full-screen photo');
		box.innerHTML = `<img alt=""><p></p><button type="button" class="x" aria-label="${pl ? 'Zamknij' : 'Close'}">×</button>${list.length > 1 ? `<button type="button" class="nav prev" aria-label="${pl ? 'Poprzednie' : 'Previous'}">‹</button><button type="button" class="nav next" aria-label="${pl ? 'Następne' : 'Next'}">›</button>` : ''}`;
		const img = box.querySelector('img'); img.referrerPolicy = 'no-referrer'; img.draggable = false;
		const cap = box.querySelector('p'), back = document.activeElement;
		const show = j => { i = (j + list.length) % list.length; img.src = list[i].full; img.alt = list[i].cap; cap.textContent = [list[i].cap, list.length > 1 ? `${i + 1} / ${list.length}` : ''].filter(Boolean).join('  ·  '); };
		const close = () => { box.remove(); document.removeEventListener('keydown', key); document.documentElement.classList.remove('lb-open'); done?.(i); back?.focus?.(); window.__dodoPhoto?.closed(); };
		const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight') show(i + 1); else if (e.key === 'ArrowLeft') show(i - 1); };
		box.addEventListener('click', e => { if (e.target.closest('.x') || e.target === box) close(); else if (e.target.closest('.prev')) show(i - 1); else if (e.target.closest('.next')) show(i + 1); });
		let sx = null; box.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true }); box.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); sx = null; });
		document.addEventListener('keydown', key); document.documentElement.classList.add('lb-open');
		document.body.append(box); show(i); box.querySelector('.x').focus(); window.__dodoPhoto?.opened(close);
	}
})();

/* Dawny przełącznik trybu w pasku — teraz tryb jest w okienku „Wygląd”. Zostaje dla stron, których bot jeszcze nie przebudował (stan trzyma assets/boot.js — window.dodoMode) */
(() => {
	const M = window.dodoMode, sws = document.querySelectorAll('[data-mode-switch]');
	if (!M || !sws.length) return;
	const sync = () => sws.forEach(b => b.setAttribute('aria-checked', String(M.get() === 'light')));
	sws.forEach(b => b.addEventListener('click', () => M.set(M.get() === 'light' ? 'dark' : 'light')));
	addEventListener('dodo-mode', sync);
	sync();
})();

/* filmy YouTube przy modach: miniatura → po kliknięciu odtwarzacz youtube-nocookie (bez ciasteczek, dopóki ktoś nie kliknie) */
(() => {
	document.addEventListener('click', e => {
		const b = e.target.closest?.('.yt-lite[data-yt]'); if (!b) return;
		const id = b.dataset.yt; if (!/^[\w-]{11}$/.test(id)) return;
		const f = document.createElement('iframe');
		f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`;
		f.title = b.getAttribute('aria-label') || 'YouTube';
		f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
		f.allowFullscreen = true; f.loading = 'lazy'; f.referrerPolicy = 'strict-origin-when-cross-origin';
		f.className = 'yt-frame'; f.dataset.yt = id;
		b.replaceWith(f);
	});
})();
