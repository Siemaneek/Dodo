/* Ustawienia wyglądu części modderskiej: motywy, własne kolory, poświata, animacje, gęstość listy.
   Stan trzyma i nakłada assets/boot.js (window.dodoLook) — tu jest tylko okienko. */
(() => {
	'use strict';
	const L = window.dodoLook, btn = document.querySelector('.look-btn');
	if (!L || !btn) return;
	const pl = document.documentElement.lang !== 'en';
	const T = pl
		? { title: 'Wygląd', theme: 'Motyw', names: { aurora: 'Aurora', farma: 'Farma', zachod: 'Zachód słońca', ocean: 'Ocean', karmazyn: 'Karmazyn', korupcja: 'Korupcja', czern: 'Czerń', custom: 'Własny' }, a: 'Kolor główny', b: 'Kolor dodatkowy', glow: 'Poświata tła', glowS: 'Kolorowe tło za treścią', motion: 'Animacje', motionS: 'Płynne przejścia i efekty', dense: 'Gęstsza lista modów', denseS: 'Więcej modów na ekranie', reset: 'Przywróć domyślne', note: 'Zapisane tylko w tej przeglądarce.', close: 'Zamknij' }
		: { title: 'Appearance', theme: 'Theme', names: { aurora: 'Aurora', farma: 'Farm', zachod: 'Sunset', ocean: 'Ocean', karmazyn: 'Crimson', korupcja: 'Corruption', czern: 'Black', custom: 'Custom' }, a: 'Main colour', b: 'Second colour', glow: 'Background glow', glowS: 'Coloured backdrop behind content', motion: 'Animations', motionS: 'Smooth transitions and effects', dense: 'Denser mod list', denseS: 'More mods on screen', reset: 'Reset to default', note: 'Saved in this browser only.', close: 'Close' };
	const h = (tag, attrs = {}, ...kids) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'text') el.textContent = v; else if (v !== null && v !== false) el.setAttribute(k, v === true ? '' : v); } el.append(...kids.filter(Boolean)); return el; };
	let S = L.read(), panel, back;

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
		panel.querySelector('[data-k="dense"]').setAttribute('aria-checked', String(S.dense === 1));
	}

	function build() {
		const themes = h('div', { class: 'look-themes' }, ...L.themes.map(t => h('button', { type: 'button', class: 'look-theme', 'data-t': t, 'aria-pressed': 'false' }, h('i', { 'aria-hidden': 'true' }), T.names[t])));
		themes.addEventListener('click', e => {
			const b = e.target.closest('.look-theme'); if (!b) return;
			const t = b.dataset.t;
			if (t === 'custom') { S.a = S.a || '#5ac8fa'; S.b = S.b || '#bf5af2'; }
			set('theme', t, L.def);
		});
		const color = (k, label) => { const i = h('input', { type: 'color', 'data-c': k, 'aria-label': label }); i.addEventListener('input', () => { S[k] = i.value; S.theme = 'custom'; L.apply(S); }); i.addEventListener('change', commit); return h('label', { class: 'look-color' }, i, label); };
		const toggle = (k, label, sub, onVal, offVal, def) => { const b = h('button', { type: 'button', class: 'look-row', role: 'switch', 'data-k': k, 'aria-checked': 'false' }, h('span', {}, label, h('small', { text: sub })), h('span', { class: 'sw', 'aria-hidden': 'true' })); b.addEventListener('click', () => set(k, b.getAttribute('aria-checked') === 'true' ? offVal : onVal, def)); return b; };
		const x = h('button', { type: 'button', class: 'look-x', 'aria-label': T.close, text: '×' });
		x.addEventListener('click', () => close(true));
		const reset = h('button', { type: 'button', class: 'look-reset', text: T.reset });
		reset.addEventListener('click', () => { S = {}; commit(); });
		panel = h('div', { class: 'look-panel', id: 'look-panel', role: 'dialog', 'aria-label': T.title, hidden: true },
			h('div', { class: 'look-head' }, h('h2', { text: T.title }), x),
			h('p', { class: 'look-label', text: T.theme }), themes,
			h('div', { class: 'look-custom', hidden: true }, color('a', T.a), color('b', T.b)),
			h('div', { class: 'look-toggles' }, toggle('glow', T.glow, T.glowS, 1, 0, 1), toggle('motion', T.motion, T.motionS, 1, 0, 1), toggle('dense', T.dense, T.denseS, 1, 0, 0)),
			h('div', { class: 'look-foot' }, h('span', { text: T.note }), reset));
		back = h('div', { class: 'look-back', hidden: true });
		back.addEventListener('click', () => close(false));
		document.body.append(back, panel);
	}

	const isOpen = () => panel && !panel.hidden;
	function open() { if (!panel) build(); S = L.read(); sync(); panel.hidden = false; back.hidden = false; btn.setAttribute('aria-expanded', 'true'); panel.querySelector('.look-theme[aria-pressed="true"]')?.focus({ preventScroll: true }); }
	function close(focus) { if (!isOpen()) return; panel.hidden = true; back.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focus) btn.focus({ preventScroll: true }); }

	btn.addEventListener('click', () => isOpen() ? close(false) : open());
	document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); close(true); } });
	document.addEventListener('pointerdown', e => { if (isOpen() && !panel.contains(e.target) && !btn.contains(e.target)) close(false); });
	// inna karta zmieniła ustawienia → ta też je przyjmuje
	addEventListener('storage', e => { if (e.key === 'dodo-mods-look') { S = L.read(); L.apply(S); sync(); } });
})();
