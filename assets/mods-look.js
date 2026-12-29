/* Ustawienia wyglądu strony (przycisk z paletą w górnym pasku): tryb jasny/ciemny, motywy, własne kolory, poświata, animacje, gęstość listy.
   Stan trzyma i nakłada assets/boot.js (window.dodoLook) — tu jest tylko okienko. */
(() => {
	'use strict';
	const L = window.dodoLook, btn = document.querySelector('.look-btn');
	if (!L || !btn) return;
	const pl = document.documentElement.lang !== 'en';
	const T = pl
		? { title: 'Wygląd', theme: 'Motyw', names: { aurora: 'Aurora', farma: 'Farma', zachod: 'Zachód słońca', ocean: 'Ocean', karmazyn: 'Karmazyn', korupcja: 'Korupcja', czern: 'Czerń', custom: 'Własny' }, a: 'Kolor główny', b: 'Kolor dodatkowy', glow: 'Poświata tła', glowS: 'Kolorowe tło za treścią', motion: 'Animacje', motionS: 'Płynne przejścia i efekty', dense: 'Gęstsza lista modów', denseS: 'Więcej modów na ekranie', mode: 'Tryb', modes: { light: 'Jasny', dark: 'Ciemny', auto: 'Auto' }, modeS: 'Auto: tak jak w przeglądarce lub systemie', glass: 'Szkło', mats: { szklo: 'Szkło', akryl: 'Akryl' }, matS: { szklo: 'Przejrzyste, ugina obraz pod spodem', akryl: 'Matowe, mocno rozmyte' }, gt: 'Przezroczystość', gb: 'Jasność', gr: 'Załamanie', off: 'wył.', grHint: 'Szkło z załamaniem obrazu działa w Chrome, Edge i Helium na komputerze z włączonymi animacjami. Tutaj widać wersję matową.', reset: 'Przywróć domyślne', note: 'Zapisane tylko w tej przeglądarce.', close: 'Zamknij' }
		: { title: 'Appearance', theme: 'Theme', names: { aurora: 'Aurora', farma: 'Farm', zachod: 'Sunset', ocean: 'Ocean', karmazyn: 'Crimson', korupcja: 'Corruption', czern: 'Black', custom: 'Custom' }, a: 'Main colour', b: 'Second colour', glow: 'Background glow', glowS: 'Coloured backdrop behind content', motion: 'Animations', motionS: 'Smooth transitions and effects', dense: 'Denser mod list', denseS: 'More mods on screen', mode: 'Mode', modes: { light: 'Light', dark: 'Dark', auto: 'Auto' }, modeS: 'Auto: follows your browser or system', glass: 'Glass', mats: { szklo: 'Glass', akryl: 'Acrylic' }, matS: { szklo: 'Clear, bends what is underneath', akryl: 'Matte, heavily blurred' }, gt: 'Transparency', gb: 'Brightness', gr: 'Refraction', off: 'off', grHint: 'Glass with refraction works in Chrome, Edge and Helium on a computer with animations turned on. Here you see the matte version.', reset: 'Reset to default', note: 'Saved in this browser only.', close: 'Close' };
	const h = (tag, attrs = {}, ...kids) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'text') el.textContent = v; else if (v !== null && v !== false) el.setAttribute(k, v === true ? '' : v); } el.append(...kids.filter(Boolean)); return el; };
	const M = window.dodoMode, mods = document.documentElement.dataset.site === 'mods';
	let S = L.read(), panel, back;
	addEventListener('dodo-mode', () => sync());

	const commit = () => { L.save(S); L.apply(S); sync(); };
	const set = (k, v, def) => { if (v === def) delete S[k]; else S[k] = v; commit(); };

	function sync() {
		if (!panel) return;
		const cur = L.themes.includes(S.theme) ? S.theme : L.def;
		panel.querySelectorAll('.look-theme').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === cur)));
		panel.querySelector('.look-custom').hidden = cur !== 'custom';
		panel.querySelector('[data-c="a"]').value = S.a || '#5ac8fa';
		panel.querySelector('[data-c="b"]').value = S.b || '#bf5af2';
		panel.querySelector('[data-k="glow"]').setAttribute('aria-checked', String(S.glow !== 0));
		panel.querySelector('[data-k="motion"]').setAttribute('aria-checked', String(S.motion !== 0));
		panel.querySelector('[data-k="dense"]')?.setAttribute('aria-checked', String(S.dense === 1));
		if (M) panel.querySelectorAll('.look-mode').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === (M.saved() || 'auto'))));
		const lens = document.documentElement.classList.contains('lg-refract');
		panel.querySelectorAll('[data-g]').forEach(i => {
			const k = i.dataset.g, v = typeof S[k] === 'number' ? S[k] : 50;
			if (k === 'gr') i.disabled = !lens;
			i.value = v; paint(i, v);
		});
		panel.querySelector('.look-hint').hidden = lens;
		const mat = S.mat === 'akryl' ? 'akryl' : 'szklo';
		panel.querySelector('.look-mats').hidden = !lens;
		panel.querySelectorAll('.look-mat').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === mat)));
	}

	// podpis i wypełnienie suwaka (CSSOM — zgodne z CSP strony)
	const paint = (i, v) => { i.style.setProperty('--p', v + '%'); i.parentNode.querySelector('output').textContent = i.dataset.g === 'gr' && v === 0 ? T.off : v + '%'; };

	function build() {
		const themes = h('div', { class: 'look-themes' }, ...L.themes.map(t => h('button', { type: 'button', class: 'look-theme', 'data-t': t, 'aria-pressed': 'false' }, h('i', { 'aria-hidden': 'true' }), T.names[t])));
		themes.addEventListener('click', e => {
			const b = e.target.closest('.look-theme'); if (!b) return;
			const t = b.dataset.t;
			if (t === 'custom') { S.a = S.a || '#5ac8fa'; S.b = S.b || '#bf5af2'; }
			set('theme', t); // zapisany także motyw domyślny: część modderska może mieć w panelu inny motyw startowy
		});
		const color = (k, label) => { const i = h('input', { type: 'color', 'data-c': k, 'aria-label': label }); i.addEventListener('input', () => { S[k] = i.value; S.theme = 'custom'; L.apply(S); }); i.addEventListener('change', commit); return h('label', { class: 'look-color' }, i, label); };
		const toggle = (k, label, sub, onVal, offVal, def) => { const b = h('button', { type: 'button', class: 'look-row', role: 'switch', 'data-k': k, 'aria-checked': 'false' }, h('span', {}, label, h('small', { text: sub })), h('span', { class: 'sw', 'aria-hidden': 'true' })); b.addEventListener('click', () => set(k, b.getAttribute('aria-checked') === 'true' ? offVal : onVal, def)); return b; };
		// suwaki szkła: podczas przeciągania zmiana jest od razu widoczna, zapis po puszczeniu
		const range = (k, label) => {
			const i = h('input', { type: 'range', min: '0', max: '100', step: '5', 'data-g': k, 'aria-label': label });
			const upd = () => { const v = Number(i.value); if (v === 50) delete S[k]; else S[k] = v; paint(i, v); };
			i.addEventListener('input', () => { upd(); L.apply(S); });
			i.addEventListener('change', () => { upd(); commit(); });
			return h('label', { class: 'look-range' }, h('span', { text: label }), h('output', {}), i);
		};
		const mats = h('div', { class: 'look-mats' }, ...['szklo', 'akryl'].map(m => h('button', { type: 'button', class: 'look-mat', 'data-m': m, 'aria-pressed': 'false' }, h('b', { text: T.mats[m] }), h('small', { text: T.matS[m] }))));
		mats.addEventListener('click', e => { const b = e.target.closest('.look-mat'); if (b) set('mat', b.dataset.m, 'szklo'); });
		// tryb jasny/ciemny; „Auto” = bez zapisanego wyboru, wg przeglądarki
		const modes = M ? h('div', { class: 'look-modes', role: 'group', 'aria-label': T.mode, title: T.modeS }, ...['light', 'dark', 'auto'].map(v => h('button', { type: 'button', class: 'look-mode', 'data-v': v, 'aria-pressed': 'false', text: T.modes[v] }))) : null;
		if (modes) modes.addEventListener('click', e => { const b = e.target.closest('.look-mode'); if (b) M.set(b.dataset.v === 'auto' ? null : b.dataset.v); });
		const x = h('button', { type: 'button', class: 'look-x', 'aria-label': T.close, text: '×' });
		x.addEventListener('click', () => close(true));
		const reset = h('button', { type: 'button', class: 'look-reset', text: T.reset });
		reset.addEventListener('click', () => { S = {}; if (M) M.set(null); commit(); });
		panel = h('div', { class: 'look-panel', id: 'look-panel', role: 'dialog', 'aria-label': T.title, hidden: true },
			h('div', { class: 'look-head' }, h('h2', { text: T.title }), x),
			modes && h('p', { class: 'look-label', text: T.mode }), modes,
			h('p', { class: 'look-label', text: T.theme }), themes,
			h('div', { class: 'look-custom', hidden: true }, color('a', T.a), color('b', T.b)),
			h('p', { class: 'look-label', text: T.glass }),
			mats,
			h('div', { class: 'look-glass' }, range('gt', T.gt), range('gb', T.gb), range('gr', T.gr), h('p', { class: 'look-hint', hidden: true, text: T.grHint })),
			h('div', { class: 'look-toggles' }, toggle('glow', T.glow, T.glowS, 1, 0, 1), toggle('motion', T.motion, T.motionS, 1, 0, 1), mods && toggle('dense', T.dense, T.denseS, 1, 0, 0)),
			h('div', { class: 'look-foot' }, h('span', { text: T.note }), reset));
		back = h('div', { class: 'look-back', hidden: true });
		back.addEventListener('click', () => close(false));
		document.body.append(back, panel);
	}

	const isOpen = () => panel && !panel.hidden;
	function open() { document.querySelector('.nav.open .menu-btn')?.click(); if (!panel) build(); S = L.read(); sync(); panel.hidden = false; back.hidden = false; btn.setAttribute('aria-expanded', 'true'); panel.querySelector('button[aria-pressed="true"]')?.focus({ preventScroll: true }); }
	function close(focus) { if (!isOpen()) return; panel.hidden = true; back.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focus) btn.focus({ preventScroll: true }); }

	btn.addEventListener('click', () => isOpen() ? close(false) : open());
	document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); close(true); } });
	document.addEventListener('pointerdown', e => { if (isOpen() && !panel.contains(e.target) && !btn.contains(e.target)) close(false); });
	// inna karta zmieniła ustawienia → ta też je przyjmuje
	addEventListener('storage', e => { if (e.key === 'dodo-mods-look') { S = L.read(); L.apply(S); sync(); } });
})();
