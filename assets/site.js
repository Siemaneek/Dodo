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
		const onScroll = () => nav.classList.toggle('scrolled', scrollY > 20);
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

	/* Liquid glass: specular highlight + gentle 3D tilt */
	if (fine && !reduce) {
		$$('.glass').forEach(el => {
			const tilt = el.classList.contains('card') || el.classList.contains('stat');
			el.addEventListener('pointermove', e => {
				const r = el.getBoundingClientRect();
				const x = e.clientX - r.left, y = e.clientY - r.top;
				el.style.setProperty('--mx', x + 'px');
				el.style.setProperty('--my', y + 'px');
				if (tilt) {
					const rx = ((y / r.height) - .5) * -6, ry = ((x / r.width) - .5) * 6;
					el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
				}
			});
			el.addEventListener('pointerleave', () => { if (tilt) el.style.transform = ''; });
		});
		/* Magnetic buttons */
		$$('.btn').forEach(b => {
			b.addEventListener('pointermove', e => {
				const r = b.getBoundingClientRect();
				b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px, ${(e.clientY - r.top - r.height / 2) * .25}px)`;
			});
			b.addEventListener('pointerleave', () => { b.style.transform = ''; });
		});
		/* Hero orb parallax */
		const orb = $('.orb-wrap');
		if (orb) addEventListener('pointermove', e => {
			const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
			orb.style.transform = `translate(${x * 24}px, ${y * 24}px)`;
		}, { passive: true });
	}

	/* Mod filters */
	const filters = $('.filters');
	if (filters) filters.addEventListener('click', e => {
		const b = e.target.closest('button'); if (!b) return;
		$$('button', filters).forEach(x => x.classList.toggle('on', x === b));
		const f = b.dataset.f;
		$$('.mods .media-card').forEach(c => {
			const show = f === 'all' || (c.dataset.cat || '').split(' ').includes(f);
			c.classList.toggle('hide', !show);
			if (show && !reduce) { c.classList.remove('in'); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('in'))); }
		});
	});

	/* Lightbox */
	const lb = $('.lightbox');
	if (lb) {
		const img = $('img', lb);
		const close = () => { lb.classList.remove('on'); lb.inert = true; };
		$$('[data-lightbox]').forEach(a => a.addEventListener('click', e => {
			e.preventDefault(); img.src = a.href; img.alt = a.dataset.lightbox || '';
			lb.inert = false; lb.classList.add('on'); $('button', lb).focus();
		}));
		lb.addEventListener('click', e => { if (e.target !== img) close(); });
		addEventListener('keydown', e => e.key === 'Escape' && close());
	}

	/* Contact form — sent in the background */
	$$('form[data-ajax]').forEach(form => {
		const status = $('.form-status', form);
		form.addEventListener('submit', async e => {
			e.preventDefault();
			if ($('.hp input', form).value) return;
			const btn = $('button[type=submit]', form);
			btn.disabled = true; status.className = 'form-status'; status.textContent = form.dataset.sending;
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
