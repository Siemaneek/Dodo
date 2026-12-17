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
		dl: 'Pobierz z ModsFire', km: 'Strona na KingMods', desc: 'Opis', more: 'Pokaż więcej', less: 'Pokaż mniej', changes: 'Historia zmian',
		comments: 'Komentarze', allComments: n => `Zobacz wszystkie komentarze (${n}) na KingMods`, noComments: 'Nikt jeszcze nie skomentował. Bądź pierwszy na KingMods!',
		fromKm: 'Komentarze z KingMods', downloads: 'pobrań', rating: 'Ocena', version: 'Wersja', updated: 'Aktualizacja', authors: 'Autorzy',
		replies: n => n === 1 ? '1 odpowiedź na KingMods' : `${n} odpowiedzi na KingMods`, loading: 'Wczytywanie…', err: 'Nie udało się wczytać szczegółów.', prev: 'Poprzednie zdjęcie', next: 'Następne zdjęcie', likes: 'polubień',
	} : {
		dl: 'Download from ModsFire', km: 'View on KingMods', desc: 'Description', more: 'Show more', less: 'Show less', changes: 'Changelog',
		comments: 'Comments', allComments: n => `See all ${n} comments on KingMods`, noComments: 'No comments yet. Be the first on KingMods!',
		fromKm: 'Comments from KingMods', downloads: 'downloads', rating: 'Rating', version: 'Version', updated: 'Updated', authors: 'Credits',
		replies: n => n === 1 ? '1 reply on KingMods' : `${n} replies on KingMods`, loading: 'Loading…', err: 'Could not load the details.', prev: 'Previous photo', next: 'Next photo', likes: 'likes',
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
		dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
		ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
		heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.9 0 6 4.1 4.5 7.4C19.5 16.4 12 21 12 21z"/></svg>',
		chevL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
		chevR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
	};
	const icon = k => { const t = document.createElement('template'); t.innerHTML = ICON[k]; return t.content.firstChild; }; // stałe ikony, nie dane z zewnątrz

	/* ---------- karuzela zdjęć ---------- */
	function carousel(images, title) {
		let i = 0;
		const main = h('img', { alt: title, referrerpolicy: 'no-referrer', decoding: 'async' });
		const counter = h('span', { class: 'chip br' });
		const thumbs = h('div', { class: 'sheet-thumbs', role: 'tablist' });
		const go = n => {
			i = (n + images.length) % images.length;
			main.classList.remove('in'); void main.offsetWidth; main.src = images[i]; main.classList.add('in');
			counter.textContent = `${i + 1} / ${images.length}`;
			[...thumbs.children].forEach((t, k) => t.setAttribute('aria-selected', k === i));
			thumbs.children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
		};
		images.forEach((src, k) => thumbs.append(h('button', { role: 'tab', 'aria-label': `${k + 1}`, onclick: () => go(k) }, h('img', { src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }))));
		const stage = h('div', { class: 'sheet-stage' }, main,
			images.length > 1 ? h('button', { class: 'lb-nav prev', 'aria-label': L.prev, onclick: () => go(i - 1) }, icon('chevL')) : null,
			images.length > 1 ? h('button', { class: 'lb-nav next', 'aria-label': L.next, onclick: () => go(i + 1) }, icon('chevR')) : null,
			images.length > 1 ? counter : null);
		let sx = null;
		stage.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
		stage.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 45) go(i + (dx < 0 ? 1 : -1)); });
		go(0);
		return { el: h('div', { class: 'sheet-gallery' }, stage, images.length > 1 ? thumbs : null), go: d => images.length > 1 && go(i + d) };
	}

	/* ---------- treść ---------- */
	let car = null;
	function render(d, card) {
		const title = d.title || card?.querySelector('h3')?.textContent || '';
		const desc = (PL ? d.description?.pl : d.description?.en) || d.description?.en || d.description?.pl || '';
		const changes = (PL && d.changelog?.pl?.length ? d.changelog.pl : d.changelog?.en) || [];
		const imgs = (d.images || []).filter(safe);
		car = imgs.length ? carousel(imgs, title) : null;
		const cat = card?.querySelector('.meta span')?.textContent;

		const descBox = h('div', { class: 'sheet-desc clamp' }, richText(desc));
		const moreBtn = h('button', { class: 'link-btn', text: L.more, onclick: () => { const c = descBox.classList.toggle('clamp'); moreBtn.textContent = c ? L.more : L.less; } });

		const comments = (d.comments || []).map(c => h('li', { class: 'comment' },
			h('img', { class: 'avatar', src: safe(c.avatar) || '', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
			h('div', {},
				h('div', { class: 'c-head' }, h('b', { text: c.author }), c.date ? h('time', { datetime: c.date, title: fmtDate(c.date), text: ago(c.date) }) : null, c.version ? h('span', { class: 'c-ver', text: 'v' + c.version }) : null),
				h('div', { class: 'c-text' }, richText(c.text)),
				h('div', { class: 'c-foot' }, h('span', { class: 'c-likes', title: L.likes }, icon('heart'), String(c.likes || 0)),
					c.replies ? h('a', { href: d.url, target: '_blank', rel: 'noopener noreferrer', text: L.replies(c.replies) }) : null))));

		body.replaceChildren(
			car ? car.el : null,
			h('header', { class: 'sheet-head' },
				cat ? h('span', { class: 'eyebrow glass' }, h('i'), cat) : null,
				h('h2', { id: 'sheet-title', text: title }),
				h('div', { class: 'sheet-facts' },
					d.rating != null ? h('span', { class: 'fact' }, stars(d.rating), h('b', { text: d.rating.toFixed(1) })) : null,
					d.version ? h('span', { class: 'fact' }, h('small', { text: L.version }), h('b', { text: 'v' + d.version })) : null,
					d.downloads != null ? h('span', { class: 'fact' }, h('b', { text: fmtNum(d.downloads) }), h('small', { text: L.downloads })) : null,
					d.date ? h('span', { class: 'fact' }, h('small', { text: L.updated }), h('b', { text: fmtDate(d.date) })) : null),
				d.credits?.length ? h('p', { class: 'sheet-credits' }, h('small', { text: L.authors + ': ' }), d.credits.join(', ')) : null,
				h('div', { class: 'actions' },
					safe(d.download) ? h('a', { class: 'btn primary', href: d.download, target: '_blank', rel: 'noopener noreferrer' }, icon('dl'), L.dl) : null,
					safe(d.url) ? h('a', { class: 'btn', href: d.url, target: '_blank', rel: 'noopener noreferrer' }, L.km, ' ', icon('ext')) : null)),
			desc ? h('section', { class: 'sheet-sec' }, h('h3', { text: L.desc }), descBox, moreBtn) : null,
			changes.length ? h('section', { class: 'sheet-sec' }, h('h3', { text: L.changes }),
				h('div', { class: 'changes' }, changes.map((c, k) => h('details', { open: k === 0 },
					h('summary', {}, h('b', { text: 'v' + c.version }), h('time', { datetime: c.date, text: fmtDate(c.date) })),
					c.text ? h('div', { class: 'c-text' }, richText(c.text)) : null)))) : null,
			h('section', { class: 'sheet-sec' },
				h('h3', {}, L.comments, d.commentCount ? h('span', { class: 'count', text: String(d.commentCount) }) : null),
				comments.length ? h('ul', { class: 'comments' }, comments) : h('p', { class: 'muted', text: L.noComments }),
				h('p', { class: 'sheet-src' }, h('small', { text: L.fromKm + ' · ' }), safe(d.url) ? h('a', { href: d.url + '#comments', target: '_blank', rel: 'noopener noreferrer', text: d.commentCount > comments.length ? L.allComments(d.commentCount) : 'KingMods' }) : null)));
		// po wyrenderowaniu: przycisk „Pokaż więcej” tylko gdy opis jest naprawdę obcięty
		requestAnimationFrame(() => { if (descBox.scrollHeight <= descBox.clientHeight + 4) { descBox.classList.remove('clamp'); moreBtn.remove(); } });
	}

	/* ---------- otwieranie / zamykanie ---------- */
	const cache = new Map();
	let opener = null, openId = null;
	async function open(id, card, push = true) {
		openId = id; opener = card || null;
		sheet.inert = false; sheet.classList.add('on'); document.documentElement.classList.add('sheet-open');
		sheet.querySelector('.sheet-panel').scrollTop = 0;
		body.replaceChildren(h('div', { class: 'sheet-loading', text: L.loading }));
		sheet.querySelector('.sheet-close').focus({ preventScroll: true });
		if (push && location.hash !== '#mod-' + id) history.pushState({ mod: id }, '', '#mod-' + id);
		try {
			if (!cache.has(id)) {
				const r = await fetch(`${ROOT}content/mods/${id}.json`, { cache: 'no-cache' });
				if (!r.ok) throw new Error(r.status);
				cache.set(id, await r.json());
			}
			if (openId === id) render(cache.get(id), card);
		} catch (_) {
			// brak szczegółów (np. świeżo dodany mod) — od razu na KingMods
			if (card && card.href) { close(false); window.open(card.href, '_blank', 'noopener'); }
			else body.replaceChildren(h('p', { class: 'sheet-loading', text: L.err }));
		}
	}
	function close(back = true) {
		if (!sheet.classList.contains('on')) return;
		sheet.classList.remove('on'); sheet.inert = true; document.documentElement.classList.remove('sheet-open');
		openId = null; car = null;
		if (back && history.state && history.state.mod) history.back();
		else if (location.hash.startsWith('#mod-')) history.replaceState(null, '', location.pathname + location.search);
		opener && opener.focus({ preventScroll: true });
	}
	document.addEventListener('click', e => {
		const card = e.target.closest('[data-mod]');
		if (card && !(e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) { e.preventDefault(); open(card.dataset.mod, card); return; }
		if (e.target.closest('.sheet [data-close]')) close();
	});
	addEventListener('keydown', e => {
		if (!sheet.classList.contains('on') || document.documentElement.classList.contains('lb-open')) return;
		if (e.key === 'Escape') close();
		else if (car && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !/INPUT|TEXTAREA|SUMMARY/.test(document.activeElement?.tagName || '')) { e.preventDefault(); car.go(e.key === 'ArrowRight' ? 1 : -1); }
	});
	addEventListener('popstate', () => {
		const m = /^#mod-(\d+)$/.exec(location.hash);
		if (m) open(m[1], document.querySelector(`[data-mod="${m[1]}"]`), false); else close(false);
	});
	// link bezpośredni: …/modding-fs25.html#mod-86029
	const m0 = /^#mod-(\d+)$/.exec(location.hash);
	if (m0) open(m0[1], document.querySelector(`[data-mod="${m0[1]}"]`), false);
})();
