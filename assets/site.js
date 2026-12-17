/* Dodos Company — interactions */
(() => {
	'use strict';
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const fine = matchMedia('(pointer: fine)').matches;
	const $ = (s, r = document) => r.querySelector(s);
	const $$ = (s, r = document) => [...r.querySelectorAll(s)];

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
			const tilt = el.classList.contains('card') || el.classList.contains('stat');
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

	/* Mod filters: rodzaj, twórca, kategoria i marka z KingMods; ?tworca=… w adresie wybiera twórcę */
	const filters = $('.filters');
	if (filters) {
		const wrap = filters.closest('.wrap') || document, state = { f: 'all', a: 'all', k: 'all', b: 'all' };
		const empty = $('.mods-empty', wrap), count = $('.mods-count', wrap), PLs = document.documentElement.lang === 'pl';
		const apply = (anim = true) => {
			let n = 0;
			$$('.mods .media-card', wrap).forEach(c => {
				const show = (state.f === 'all' || (c.dataset.cat || '').split(' ').includes(state.f)) && (state.a === 'all' || c.dataset.a === state.a)
					&& (state.k === 'all' || c.dataset.k === state.k) && (state.b === 'all' || c.dataset.b === state.b);
				c.classList.toggle('hide', !show); if (show) n++;
				if (show && anim && !reduce) { c.classList.remove('in'); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('in'))); }
			});
			if (empty) empty.hidden = n > 0;
			if (count) count.textContent = PLs ? `${n} ${n === 1 ? 'mod' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'mody' : 'modów'}` : `${n} mod${n === 1 ? '' : 's'}`;
			$$('.creator-bar', wrap).forEach(b => { b.hidden = b.dataset.for !== state.a; });
		};
		const setChip = (key, val) => { $$(`.filters button[data-${key}]`, wrap).forEach(x => x.classList.toggle('on', x.dataset[key] === val)); state[key] = val; };
		wrap.addEventListener('click', e => {
			if (e.target.closest('[data-reset]')) { setChip('f', 'all'); setChip('a', 'all'); $$('select[data-sel]', wrap).forEach(s => { s.value = 'all'; state[s.dataset.sel] = 'all'; }); apply(); return; }
			const b = e.target.closest('.filters button'); if (!b) return;
			const key = b.dataset.f != null ? 'f' : 'a';
			setChip(key, b.dataset[key]);
			if (key === 'a') { const u = new URL(location.href); const p = PLs ? 'tworca' : 'creator'; state.a === 'all' ? u.searchParams.delete(p) : u.searchParams.set(p, state.a); history.replaceState(history.state, '', u); }
			apply();
		});
		wrap.addEventListener('change', e => { const s = e.target.closest('select[data-sel]'); if (!s) return; state[s.dataset.sel] = s.value; apply(); });
		const q = new URLSearchParams(location.search), who = q.get('tworca') || q.get('creator'), br = q.get('marka') || q.get('brand');
		if (who && $(`.filters button[data-a="${CSS.escape(who)}"]`, wrap)) setChip('a', who);
		if (br) { const s = $('select[data-sel="b"]', wrap); if (s && [...s.options].some(o => o.value === br)) { s.value = br; state.b = br; } }
		apply(false);
		if (who) requestAnimationFrame(() => (filters.closest('section') || filters).scrollIntoView({ block: 'start' }));
	}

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
		};
		const close = () => {
			if (!lb.classList.contains('on')) return;
			lb.classList.remove('on'); lb.inert = true; document.documentElement.classList.remove('lb-open');
			opener && opener.focus({ preventScroll: true });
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
	const PROT = '.protected img, .lightbox img, .lightbox .lb-frame, .sheet-stage, .sheet-thumbs img, .spin-canvas, .veh-img img, .veh-big';
	let noteT = 0;
	const note = () => {
		let t = $('.copy-toast');
		if (!t) { t = document.createElement('div'); t.className = 'copy-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
		t.textContent = document.documentElement.lang === 'pl' ? '© Siemanek × Dodos Company — zdjęcia są chronione prawem autorskim.' : '© Siemanek × Dodos Company — photos are protected by copyright.';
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

	/* Contact form — sent in the background */
	$$('form[data-ajax]').forEach(form => {
		const status = $('.form-status', form);
		form.addEventListener('submit', async e => {
			e.preventDefault();
			if ($('.hp input', form).value) return;
			const btn = $('button[type=submit]', form);
			btn.disabled = true; status.className = 'form-status'; status.textContent = form.dataset.sending;
			const sj = $('input[name="subject"]', form), hs = $('input[name="_subject"]', form);
			if (hs) hs.value = (sj && sj.value.trim()) || 'Wiadomość ze strony dodoscompany.com';
			try {
				const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
				if (!r.ok) throw 0;
				form.reset(); status.className = 'form-status ok'; status.textContent = form.dataset.ok;
			} catch (_) {
				status.className = 'form-status err'; status.textContent = form.dataset.err;
			} finally { btn.disabled = false; }
		});
	});

	/* Year */
	$$('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
})();
