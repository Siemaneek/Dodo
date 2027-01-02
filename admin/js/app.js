/* Panel administracyjny Dodos Company */
import { GitHub, GitHubError, REPO } from './github.js';
import { processImage, watermark, wmAssets, wmLogoRect, wmNormalize, WM_DEFAULT } from './images.js';
import { PARTNER_MOD_FIELDS, SECTIONS, ICON_CHOICES, COLOR_CHOICES, MOD_CATEGORIES, FILTERS, validate, getPath, setPath, fmtDate, fmtNum, niceCaption } from './schema.js';
import { renderSite, modStats, kmId, mergesOf, catOf, pageEdit, applyLive, adoptLive, liveThumb, profSlug, ytId } from '../engine/render.js';
import { ICONS } from '../engine/icons.js';
import { decodeDDS } from './dds.js';
import { planUpdate, applyUpdate, pickIcon } from './vehicles.js';
import { matchQ, isActive, sortRows, modPass, vehView, vehCat, vehBrand, countOptions, MOD_SORTS, MOD_STATES, MOD_3D, VEH_SORTS, VEH_STATES, VEH_3D } from './filters.js';
import { pushSupported, pushId, pushOn, pushOff, pushRefresh, pushClear } from './push.js';

/* ================================================================ narzędzia DOM */
const $ = (s, r = document) => r.querySelector(s);
function h(tag, props = {}, ...kids) {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(props || {})) {
		if (v == null || v === false) continue;
		if (k === 'class') el.className = v;
		else if (k === 'text') el.textContent = v;
		else if (k === 'svg') el.innerHTML = v; // tylko zaufane ikony z engine/icons.js
		else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
		else if (k === 'value') el.value = v;
		else if (k === 'checked') el.checked = !!v;
		else el.setAttribute(k, v === true ? '' : v);
	}
	for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
	return el;
}
const icoBtn = (name, label, on, cls = 'btn ghost icon') => h('button', { class: cls, type: 'button', title: label, 'aria-label': label, onclick: on }, svgEl(name));
function svgEl(name) {
	const extra = { bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9zM10 20a2.2 2.2 0 0 0 4 0"/></svg>', back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>', merge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>', chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>', up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>', down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>', trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>', edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/></svg>', copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>', plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>', eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>', upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>', rocket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19l3-3M14 4c3 0 6 3 6 6l-7 7-6-6 7-7z"/><circle cx="15" cy="9" r="1.5"/><path d="M8 13l-3 1 3-5M11 16l-1 3 5-3"/></svg>', clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>', help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h0"/></svg>', menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>', out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg>', undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>', chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4M4 20h16"/><path d="m7 15 4-5 3 3 5-6"/></svg>' };
	const wrap = document.createElement('span');
	wrap.innerHTML = extra[name] || ICONS[name] || '';
	const s = wrap.firstChild || document.createTextNode('');
	if (s.setAttribute) { s.setAttribute('aria-hidden', 'true'); if (!s.getAttribute('stroke') && ICONS[name]) { s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); } }
	return s;
}
const clone = o => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ================================================================ komunikaty */
function toast(msg, type = '', action) {
	const t = h('div', { class: `toast ${type}`, role: 'status' }, h('span', { text: msg }), action ? h('button', { class: 'btn small', onclick: () => { action.fn(); t.remove(); } }, action.label) : null, h('button', { class: 'btn ghost small', 'aria-label': 'Zamknij', onclick: () => t.remove() }, '✕'));
	$('#toasts').append(t);
	setTimeout(() => t.remove(), action ? 9000 : 5000);
}
// otwarte okno, menu albo rozmowa dokłada krok w historii, który „wstecz” w telefonie zdejmuje (najwyżej jeden na raz)
function arm() { if (S.base && !history.state?.l) history.pushState({ s: S.section, l: 1 }, '', location.pathname); }
let layer = 0;
function openModal(content, { wide = false, onClose } = {}) {
	const ov = h('div', { class: 'overlay' });
	const m = h('div', { class: `modal${wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true' }, content);
	ov.style.zIndex = 65 + layer * 10; m.style.zIndex = 70 + layer * 10; layer++;
	document.body.append(ov, m); arm();
	requestAnimationFrame(() => { ov.classList.add('on'); m.classList.add('on'); });
	const close = () => { layer--; ov.classList.remove('on'); m.classList.remove('on'); setTimeout(() => { ov.remove(); m.remove(); }, 300); document.removeEventListener('keydown', esc); onClose && onClose(); };
	const esc = e => { if (e.key === 'Escape') close(); };
	document.addEventListener('keydown', esc);
	ov.addEventListener('click', close);
	setTimeout(() => (m.querySelector('[autofocus]') || m.querySelector('button.primary, button.danger') || m).focus?.(), 50);
	return { close, el: m };
}
function confirmBox(title, text, { ok = 'OK', cancel = 'Anuluj', danger = false } = {}) {
	return new Promise(res => {
		let done = false;
		const m = openModal([h('h2', { text: title }), h('p', { text }), h('div', { class: 'acts' },
			h('button', { class: 'btn', onclick: () => { done = true; m.close(); res(false); } }, cancel),
			h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => { done = true; m.close(); res(true); } }, ok))], { onClose: () => { if (!done) res(false); } });
	});
}

/* ================================================================ znak wodny: okno ustawień przy wgrywaniu do galerii */
const WM_KEY = 'dodo-admin-wm';
const POS = [[0, 0, 'lewy górny róg'], [.5, 0, 'góra, środek'], [1, 0, 'prawy górny róg'], [0, .5, 'lewa strona'], [.5, .5, 'środek'], [1, .5, 'prawa strona'], [0, 1, 'lewy dolny róg'], [.5, 1, 'dół, środek'], [1, 1, 'prawy dolny róg']];
function wmDialog(files) {
	return new Promise(async res => {
		let o; try { o = wmNormalize(JSON.parse(localStorage.getItem(WM_KEY) || 'null') || {}); } catch (_) { o = wmNormalize(); }
		let done = false, cur = 0, raf = 0;
		const cache = new Map();
		const { logo } = await wmAssets().catch(e => { toast(e.message, 'err'); return {}; });
		if (!logo) return res(false);
		const base = async i => {
			if (!cache.has(i)) {
				const bm = await createImageBitmap(files[i], { imageOrientation: 'from-image' });
				const k = Math.min(1, 1100 / Math.max(bm.width, bm.height));
				const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
				c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close && bm.close();
				cache.set(i, c);
			}
			return cache.get(i);
		};
		const cv = h('canvas', { class: 'wm-canvas', tabindex: '0', 'aria-label': 'Podgląd znaku wodnego. Przeciągnij logo albo użyj strzałek.' });
		const render = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(async () => {
			const b = await base(cur); cv.width = b.width; cv.height = b.height;
			const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(b, 0, 0);
			await watermark(cv, o);
			grid.querySelectorAll('button').forEach((bt, i) => bt.classList.toggle('on', Math.abs(POS[i][0] - o.x) < .02 && Math.abs(POS[i][1] - o.y) < .02));
			for (const [k, el] of Object.entries(inputs)) { el.r.value = Math.round(o[k] * 100); el.v.textContent = el.fmt(o[k]); }
		}); };
		// przeciąganie logo (mysz, palec) i strzałki
		let drag = null;
		const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
		const placeAt = (px, py) => { const L = wmLogoRect(cv.width, cv.height, o, logo); const fw = cv.width - L.w - 2 * L.m, fh = cv.height - L.h - 2 * L.m;
			o.x = fw > 0 ? Math.min(1, Math.max(0, (px - L.w / 2 - L.m) / fw)) : .5; o.y = fh > 0 ? Math.min(1, Math.max(0, (py - L.h / 2 - L.m) / fh)) : .5; render(); };
		cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); drag = true; placeAt(...pt(e)); });
		cv.addEventListener('pointermove', e => { if (drag) placeAt(...pt(e)); });
		cv.addEventListener('pointerup', () => { drag = null; });
		cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); o.x = Math.min(1, Math.max(0, o.x + d[0] * .04)); o.y = Math.min(1, Math.max(0, o.y + d[1] * .04)); render(); });
		const grid = h('div', { class: 'wm-grid', role: 'group', 'aria-label': 'Położenie logo' }, POS.map(([x, y, t]) => h('button', { type: 'button', title: t, 'aria-label': t, onclick: () => { o.x = x; o.y = y; render(); } }, h('i'))));
		const inputs = {};
		const slider = (k, label, min, max, fmt, hint) => {
			const v = h('b'); const r = h('input', { type: 'range', min, max, step: 1, 'aria-label': label, oninput: e => { o[k] = e.target.value / 100; render(); } });
			inputs[k] = { r, v, fmt };
			return h('label', { class: 'wm-slider' }, h('span', {}, label, v), r, hint ? h('small', { text: hint }) : null);
		};
		const pct = x => Math.round(x * 100) + '%';
		const strength = x => x < .01 ? 'wyłączony' : Math.round(x * 100) + '%';
		const remember = h('input', { type: 'checkbox', checked: true });
		const thumbs = files.length > 1 ? h('div', { class: 'wm-thumbs' }, files.map((f, i) => {
			const b = h('button', { type: 'button', class: i ? '' : 'on', title: f.name, onclick: () => { cur = i; thumbs.querySelectorAll('button').forEach((x, j) => x.classList.toggle('on', j === i)); render(); } });
			createImageBitmap(f).then(bm => { const c = document.createElement('canvas'); c.width = 96; c.height = Math.round(96 * bm.height / bm.width); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); b.append(c); bm.close && bm.close(); }).catch(() => b.append(h('span', { text: i + 1 })));
			return b;
		})) : null;
		const finish = ok => { done = true; m.close(); if (ok && remember.checked) localStorage.setItem(WM_KEY, JSON.stringify(o)); res(ok ? { ...o } : false); };
		const m = openModal([
			h('h2', { text: 'Znak wodny na zdjęciu' }),
			h('p', { text: files.length > 1 ? `Te ustawienia zostaną użyte dla wszystkich ${files.length} zdjęć — kliknij miniaturkę, żeby zobaczyć każde z nich. Logo Siemanek jest zawsze na zdjęciu.` : 'Logo Siemanek jest zawsze na zdjęciu. Przeciągnij je na podglądzie albo wybierz położenie obok.' }),
			h('div', { class: 'wm-layout' },
				h('div', { class: 'wm-stage' }, cv, thumbs),
				h('div', { class: 'wm-side' },
					h('div', { class: 'lbl', text: 'Położenie logo' }), grid,
					h('small', { class: 'hint', text: 'albo przeciągnij logo na podglądzie (strzałki na klawiaturze też działają)' }),
					slider('size', 'Wielkość logo', 10, 35, pct),
					slider('opacity', 'Krycie logo', 60, 100, pct),
					slider('pattern', 'Wzór „dodoscompany.com”', 0, 200, strength, 'Utrudnia wycięcie logo i kradzież zdjęcia.'),
					slider('dodo', 'Dodo na środku', 0, 200, strength),
					h('button', { type: 'button', class: 'btn ghost small', onclick: () => { o = wmNormalize({ ...WM_DEFAULT }); render(); } }, 'Przywróć domyślne'),
					h('label', { class: 'check' }, remember, h('span', { text: 'Zapamiętaj te ustawienia na następne razy' })))),
			h('div', { class: 'acts' },
				h('button', { class: 'btn', onclick: () => finish(false) }, 'Anuluj'),
				h('button', { class: 'btn primary wm-ok', onclick: () => finish(true) }, svgEl('check'), files.length > 1 ? `Nałóż znak i dodaj ${files.length} zdjęć` : 'Nałóż znak i dodaj zdjęcie')),
		], { wide: false, onClose: () => { if (!done) res(false); } });
		m.el.classList.add('wm-dialog');
		render();
	});
}

/* ================================================================ magazyn lokalny (szkic + zdjęcia) */
const LS = { token: 'dodo-admin-token', draft: 'dodo-admin-draft' };
const idb = (() => {
	let dbp;
	const db = () => dbp ||= new Promise((res, rej) => { const r = indexedDB.open('dodo-admin', 1); r.onupgradeneeded = () => r.result.createObjectStore('uploads'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
	const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('uploads', mode); const s = t.objectStore('uploads'); const out = fn(s); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); };
	return {
		put: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => {}),
		del: k => tx('readwrite', s => s.delete(k)).catch(() => {}),
		clear: () => tx('readwrite', s => s.clear()).catch(() => {}),
		all: async () => { try { const d = await db(); return await new Promise(res => { const out = new Map(); const c = d.transaction('uploads').objectStore('uploads').openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.set(cur.key, cur.value); cur.continue(); } else res(out); }; c.onerror = () => res(out); }); } catch (_) { return new Map(); } },
	};
})();

/* ================================================================ stan */
const S = {
	gh: null, user: null,
	base: null,    // { site, images, head }  - to, co jest teraz na stronie
	draft: null,   // { site, images }        - edytowana wersja
	uploads: new Map(), // ścieżka -> { files: [{path, base64}], preview }
	section: 'mods',
	views: { mods: {}, vehicles: {} }, // wyszukiwanie, filtry i sortowanie list: pamiętane do zamknięcia panelu, nic nie zmieniają na stronie
};
let saveT;
function saveDraft() {
	clearTimeout(saveT);
	saveT = setTimeout(() => {
		try { localStorage.setItem(LS.draft, JSON.stringify({ base: S.base.shas['content/site.json'], site: S.draft.site, images: S.draft.images, at: Date.now(), by: S.user.login })); } catch (_) { /* pełna pamięć - nic */ }
	}, 250);
	refreshChrome();
}
function sectionSig(sec, site) {
	const v = getPath(site, sec.path);
	if (sec.id === 'modsettings') { const { mods, projects, gallery, vehicles, partners, merges, modEdits, notDup, ...rest } = v || {}; return JSON.stringify(rest); }
	if (sec.id === 'mods') { const m = site.modding || {}; return JSON.stringify([v, m.merges || [], m.modEdits || {}, m.notDup || []]); } // łączenie duplikatów i zmiany stron modów
	return JSON.stringify(v);
}
const changedSections = () => SECTIONS.filter(s => sectionSig(s, S.base.site) !== sectionSig(s, S.draft.site));

/* ================================================================ logowanie */
const PANEL_ERR = { zle_haslo: 'Nieprawidłowy e‑mail albo hasło. Hasło jest jednorazowe — jeśli zostało już użyte albo minęło 7 dni, poproś właściciela o nowe.', za_duzo_prob: 'Za dużo prób logowania. Odczekaj kwadrans i spróbuj ponownie.', zle_dane: 'Wpisz e‑mail i hasło.', obce_zrodlo: 'Otwórz panel pod adresem dodoscompany.com/admin/.', tylko_wlasciciel: 'Przepustki wydaje tylko osoba zalogowana kluczem GitHub z prawem publikacji — konta e‑mail nie mają do tego dostępu.', zly_email: 'To nie wygląda na adres e‑mail.', slabe_haslo: 'Hasło jest za krótkie — minimum 10 znaków.', juz_jest: 'Konto z tym adresem e‑mail już istnieje.', za_duzo_kont: 'Limit kont został osiągnięty (50).', brak_konta: 'Nie ma już takiego konta.', brak_bazy: 'Serwer strony nie ma bazy kont.' };
async function panelApi(path, body, token) {
	let r;
	try { r = await fetch('/api/panel/' + path, { method: body ? 'POST' : 'GET', headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
	catch (_) { throw new Error('Brak połączenia z serwerem strony. Sprawdź internet i spróbuj ponownie.'); }
	let j = {}; try { j = await r.json(); } catch (_) { /* */ }
	if (!r.ok) throw new Error(PANEL_ERR[j.error] || (r.status === 404 ? 'Konta e‑mail działają tylko pod adresem dodoscompany.com/admin/ (serwer Cloudflare).' : `Błąd serwera (${r.status}).`));
	return j;
}
function loginView(errMsg = '') {
	const remember = h('input', { type: 'checkbox', checked: true });
	const err = h('p', { class: 'err', text: errMsg });
	// 1) konto od właściciela: e‑mail + hasło
	const mailIn = h('input', { type: 'email', id: 'lmail', placeholder: 'np. anna@dodoscompany.com', autocomplete: 'username', spellcheck: 'false', autofocus: true });
	const passIn = h('input', { type: 'password', id: 'lpass', autocomplete: 'current-password' });
	const btn2 = h('button', { class: 'btn primary', type: 'submit' }, 'Zaloguj się');
	const mailForm = h('form', { onsubmit: async e => {
		e.preventDefault();
		if (!mailIn.value.trim() || !passIn.value) { err.textContent = 'Wpisz e‑mail i hasło.'; return; }
		btn2.disabled = true; btn2.textContent = 'Sprawdzanie…'; err.textContent = '';
		try { const j = await panelApi('login', { email: mailIn.value.trim(), password: passIn.value }); passIn.value = ''; await start(j.token, true); } // hasło już zużyte — sesję trzeba zapamiętać, inaczej zamknięcie przeglądarki by wylogowało
		catch (ex) { err.textContent = ex.message; btn2.disabled = false; btn2.textContent = 'Zaloguj się'; }
	} },
		h('div', { class: 'field' }, h('label', { for: 'lmail', text: 'E‑mail' }), mailIn),
		h('div', { class: 'field' }, h('label', { for: 'lpass', text: 'Hasło jednorazowe' }), passIn, h('span', { class: 'hint', text: 'Dostajesz je od właściciela strony. Działa tylko raz: po zalogowaniu przestaje działać, a Ty zostajesz zalogowany na tym urządzeniu.' })),
		h('div', { class: 'acts' }, btn2));
	// 2) klucz GitHub (właściciel i osoby z dostępem do repozytorium)
	const tokenIn = h('input', { type: 'password', id: 'tok', placeholder: 'ghp_… albo github_pat_…', autocomplete: 'off', spellcheck: 'false' });
	const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Zaloguj się kluczem');
	const form = h('form', { onsubmit: async e => {
		e.preventDefault();
		const t = tokenIn.value.trim();
		if (!t) { err.textContent = 'Wklej klucz dostępu.'; return; }
		btn.disabled = true; btn.textContent = 'Sprawdzanie…'; err.textContent = '';
		try { await start(t, remember.checked); }
		catch (ex) { err.textContent = ex.message; btn.disabled = false; btn.textContent = 'Zaloguj się kluczem'; }
	} },
		h('div', { class: 'field' }, h('label', { for: 'tok', text: 'Klucz dostępu GitHub' }), tokenIn, h('span', { class: 'hint', text: 'Klucz zapisuje się w tej przeglądarce. Panel używa go do rozmowy z GitHubem i z serwerem tej strony (czat, statystyki, konta panelu), który sprawdza nim Twoje uprawnienia i go nie zapisuje. Nikomu go nie wysyłaj.' })),
		h('div', { class: 'acts' }, btn));
	const tokenUrl = 'https://github.com/settings/tokens/new?scopes=public_repo&description=Panel%20Dodos%20Company';
	$('#root').replaceChildren(h('div', { class: 'login' }, h('div', { class: 'login-card glass' },
		h('img', { class: 'logo', src: '../images/brand/dodo-logo.png', alt: '' }),
		h('h1', { text: 'Panel Dodos Company' }),
		h('p', { class: 'hint', text: 'Tutaj zmienisz treść strony dodoscompany.com — mody, projekty, zdjęcia, teksty i dane kontaktowe.' }),
		h('h2', { class: 'login-h', text: 'Mam e‑mail i hasło' }),
		mailForm,
		h('details', { class: 'login-key' }, h('summary', { text: 'Loguję się kluczem GitHub (właściciel strony)' }),
			h('ol', { class: 'steps-list' },
				h('li', {}, h('b', { text: 'Potrzebujesz konta na GitHubie z dostępem do strony. ' }), 'Jeśli go nie masz — poproś właściciela strony o konto z e‑mailem i hasłem (formularz wyżej).'),
				h('li', {}, h('b', { text: 'Utwórz klucz dostępu: ' }), h('a', { href: tokenUrl, target: '_blank', rel: 'noopener' }, 'kliknij tutaj'), ' — otworzy się GitHub z gotowymi ustawieniami. W polu „Expiration” wybierz np. 90 dni, przewiń na sam dół i kliknij zielony przycisk ', h('b', { text: 'Generate token' }), '.'),
				h('li', {}, h('b', { text: 'Skopiuj klucz ' }), '(zaczyna się od ', h('code', { text: 'ghp_' }), ') i wklej go poniżej. To wszystko — przy następnej wizycie panel Cię zapamięta.')),
			form),
		h('label', { class: 'switch login-rem' }, remember, 'Zapamiętaj mnie na tym komputerze (logowanie kluczem)'),
		err)));
}

async function start(token, remember) {
	// konto od właściciela (e‑mail + hasło) rozmawia z GitHubem przez serwer strony; klucz GitHub — bezpośrednio
	const viaServer = /^dps_/.test(token);
	const gh = viaServer ? new GitHub(token, location.origin + '/api/panel/gh') : new GitHub(token);
	const user = await gh.whoami(); user.panel = viaServer;
	if (!user.canPush) throw new GitHubError(`Konto „${user.login}” nie ma uprawnień do edycji strony. Poproś właściciela (Siemaneek), żeby dodał Cię w GitHub → Siemaneek/Dodo → Settings → Collaborators.`, 403, 'perm');
	(remember ? localStorage : sessionStorage).setItem(LS.token, token);
	S.gh = gh; S.user = user;
	// to urządzenie należy do obsługi — licznik ruchu nie liczy go jako odwiedzającego (właściciel repozytorium = „Ty”)
	try { localStorage.setItem('dodo-staff', user.login.toLowerCase() === REPO.owner.toLowerCase() ? 'owner' : 'staff'); } catch (_) { }
	await loadContent();
}

/* dane z KingMods aktualizowane automatycznie (GitHub Actions) — tylko do odczytu w panelu */
async function loadLive() {
	try { return JSON.parse((await S.gh.readText('content/kingmods.json')).text); } catch (_) { return null; }
}
const liveOf = m => { const id = kmId(m?.url); return id && S.live?.mods?.[id] || null; };
const CAT_MAP = { 'small tractors': ['Małe ciągniki', 'Small tractors', 'tractor'], 'medium tractors': ['Średnie ciągniki', 'Medium tractors', 'tractor'], 'large tractors': ['Duże ciągniki', 'Large tractors', 'tractor'], weights: ['Obciążniki', 'Weights', 'tractor'], scripts: ['Skrypty', 'Scripts', 'script'], i3d: ['Narzędzia i3D', 'i3D tools', 'script'], 'other buildings': ['Budynki', 'Buildings', 'map'], 'other decorations': ['Dekoracje', 'Decorations', 'map'], maps: ['Mapy', 'Maps', 'map'] };
// nowe mody z KingMods trafiają na listę same; robimy to i w szkicu, i w wersji porównawczej, więc nie liczą się jako zmiana do opublikowania
const adopt = site => adoptLive(site?.modding, S.live);
function liveBanner() {
	if (!S.live) return null;
	const when = S.live.updated ? new Date(S.live.updated).toLocaleString('pl-PL') : '—';
	return h('div', { class: 'banner ok' }, h('span', {}, '🔄 Nowe mody z KingMods ', h('b', { text: 'dodają się same' }), ' na górę listy, a pobrania, oceny, wersje i daty aktualizują się ', h('b', { text: 'co ok. 30 minut' }), ` (ostatnia zmiana danych: ${when}). Mod, którego nie chcesz na stronie, usuń koszem — nie wróci.`));
}

async function loadContent() {
	$('#root').replaceChildren(h('div', { class: 'login' }, h('div', { class: 'login-card glass' }, h('div', { class: 'progress' }, h('div', { class: 'act', text: 'Wczytywanie treści strony…' })))));
	const [site, images] = await Promise.all([S.gh.readText('content/site.json'), S.gh.readText('content/images.json')]);
	S.base = { site: JSON.parse(site.text), images: JSON.parse(images.text), shas: { 'content/site.json': site.sha, 'content/images.json': images.sha } };
	// motyw startowy strony (Ustawienia → motyw części modderskiej) obowiązuje też w panelu, dopóki ktoś nie wybierze własnego w okienku „Wygląd”
	try { document.documentElement.dataset.look = S.base.site.settings?.modsTheme || ''; window.dodoLook?.apply(window.dodoLook.read()); } catch (_) { /* */ }
	S.live = await loadLive();
	adopt(S.base.site);
	S.draft = { site: clone(S.base.site), images: clone(S.base.images) };
	S.uploads = await idb.all();
	// niedokończony szkic?
	let saved = null;
	try { saved = JSON.parse(localStorage.getItem(LS.draft) || 'null'); } catch (_) { /* */ }
	if (saved?.site) adopt(saved.site);
	appView();
	if (saved && !same(saved.site, S.base.site)) {
		const when = new Date(saved.at).toLocaleString('pl-PL');
		const ok = await confirmBox('Masz niedokończone zmiany', `Na tym komputerze są zmiany z ${when}, które nie zostały opublikowane. Przywrócić je, żeby dokończyć pracę?`, { ok: 'Przywróć moje zmiany', cancel: 'Odrzuć je' });
		if (ok) {
			S.draft = { site: saved.site, images: saved.images || clone(S.base.images) };
			if (saved.base !== S.base.shas['content/site.json']) toast('Uwaga: od tamtej pory treść strony mogła się zmienić. Zanim opublikujesz, sprawdź listę zmienionych sekcji — w nich zostanie Twoja wersja.', 'warn');
		} else { localStorage.removeItem(LS.draft); await idb.clear(); S.uploads = new Map(); }
		appView();
	} else if (saved) { localStorage.removeItem(LS.draft); }
}

function logout() {
	const leave = async () => { if (pushId()) await pushOff(chatApi).catch(() => { }); if (S.user?.panel) await panelApi('logout', {}, S.gh.token).catch(() => { }); localStorage.removeItem(LS.token); sessionStorage.removeItem(LS.token); location.reload(); };
	if (changedSections().length) confirmBox('Wylogować się?', 'Twoje nieopublikowane zmiany zostaną na tym komputerze — po ponownym zalogowaniu będzie można je dokończyć.', { ok: 'Wyloguj' }).then(ok => ok && leave());
	else leave();
}

/* ================================================================ konta panelu (e‑mail + hasło) — zakłada je tylko właściciel */
function accountsView(c) {
	const api = (path, body) => panelApi(path, body, S.gh.token);
	const note = h('div'), listEl = h('div'), once = h('div');
	const mail = h('input', { type: 'email', placeholder: 'np. anna@dodoscompany.com', autocomplete: 'off', spellcheck: 'false' });
	const name = h('input', { type: 'text', placeholder: 'np. Anna (widoczne w historii zmian i na czacie)', maxlength: 40, autocomplete: 'off' });
	const pass = h('input', { type: 'text', class: 'grow', placeholder: 'np. 13249871894093 — minimum 10 znaków', autocomplete: 'off', spellcheck: 'false' });
	// mocne hasło losowane w przeglądarce (bez podobnych znaków: 0/O, 1/l/I)
	const gen = () => { const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', out = []; for (const b of crypto.getRandomValues(new Uint8Array(20))) out.push(abc[b % abc.length]); return out.join('').replace(/(.{5})(?=.)/g, '$1-'); };
	const fmt = t => t ? new Date(t * 1000).toLocaleString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'nigdy';
	// dane do przekazania pokazujemy raz — serwer trzyma tylko skrót hasła i nie potrafi go odtworzyć
	const showOnce = (email, password, title) => {
		const txt = `Panel: https://dodoscompany.com/admin/\nE‑mail: ${email}\nHasło jednorazowe: ${password}\n(działa raz, przez 7 dni — po zalogowaniu zostajesz zalogowany na tym urządzeniu)`;
		once.replaceChildren(h('div', { class: 'banner ok once-box' }, h('div', {}, h('b', { text: title }), h('br'), 'Przekaż te dane tej osobie. Hasło zadziała raz (najpóźniej w ciągu 7 dni) i po zalogowaniu zniknie — tej osoby nie trzeba potem logować ponownie na tym urządzeniu.', h('pre', { text: txt })),
			h('div', { class: 'acts' }, h('button', { class: 'btn small', onclick: async e => { try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Skopiowano'; } catch (_) { toast('Nie udało się skopiować — zaznacz tekst ręcznie.', 'err'); } } }, 'Kopiuj'), h('button', { class: 'btn small', onclick: () => once.replaceChildren() }, 'Ukryj'))));
	};
	const add = h('button', { class: 'btn primary', type: 'submit' }, svgEl('plus'), 'Dodaj konto');
	const form = h('form', { class: 'veh-mod card acc-form', onsubmit: async e => {
		e.preventDefault();
		const em = mail.value.trim(), pw = pass.value;
		if (!em || !pw) return toast('Wpisz e‑mail i hasło.', 'err');
		add.disabled = true;
		try { await api('users/add', { email: em, name: name.value.trim(), password: pw }); showOnce(em.toLowerCase(), pw, 'Konto dodane.'); mail.value = name.value = pass.value = ''; await load(); }
		catch (ex) { toast(ex.message, 'err'); }
		add.disabled = false;
	} },
		h('h2', { text: 'Nowe konto' }),
		h('div', { class: 'acc-grid' },
			h('div', { class: 'field' }, h('label', { class: 'lbl', text: 'E‑mail (login)' }), mail),
			h('div', { class: 'field' }, h('label', { class: 'lbl', text: 'Nazwa' }), name),
			h('div', { class: 'field' }, h('label', { class: 'lbl', text: 'Hasło jednorazowe' }), h('div', { class: 'row-inline' }, pass, h('button', { type: 'button', class: 'btn', onclick: () => { pass.value = gen(); } }, 'Wylosuj')), h('span', { class: 'hint', text: 'Wpisz własne albo wylosuj. Działa jeden raz, najpóźniej przez 7 dni; po zalogowaniu znika, a osoba zostaje zalogowana na swoim urządzeniu. Na serwerze jest tylko skrót hasła.' }))),
		h('div', { class: 'acts' }, add));
	async function load() {
		let D;
		try { D = await api('users'); }
		catch (ex) { note.replaceChildren(h('div', { class: 'banner warn' }, h('span', { text: ex.message }))); listEl.replaceChildren(); form.hidden = true; return; }
		form.hidden = false;
		note.replaceChildren(D.github === 'ok' ? '' : h('div', { class: 'banner warn' }, h('span', { text: D.github === 'brak'
			? 'Konta można już zakładać, ale nie będą mogły czytać ani publikować treści, dopóki serwer nie dostanie własnego klucza do GitHuba: Cloudflare → Workers & Pages → dodoscompany → Settings → Variables and Secrets → Add → typ „Secret”, nazwa PANEL_GH_TOKEN. Klucz utwórz na GitHubie jako „Fine-grained token” tylko dla repozytorium Siemaneek/Dodo z uprawnieniem Contents: Read and write.'
			: D.github === 'bez_zapisu' ? 'Klucz serwera (PANEL_GH_TOKEN) nie ma prawa zapisu do repozytorium — konta nie opublikują zmian. Utwórz nowy z uprawnieniem Contents: Read and write.'
			: 'Klucz serwera (PANEL_GH_TOKEN) nie działa — wygasł albo jest błędny. Utwórz nowy i podmień sekret w Cloudflare.' })));
		listEl.replaceChildren(h('h2', { text: `Konta (${D.users.length})` }), D.users.length ? h('div', { class: 'items' }, D.users.map(u => h('div', { class: 'item' + (u.active ? '' : ' hidden-item') }, h('span'), h('span', { class: 'user-ini', text: (u.name || u.email).slice(0, 1).toUpperCase() }),
			h('div', { class: 'tt' }, h('b', { text: u.name ? `${u.name} · ${u.email}` : u.email }), h('div', { class: 'meta' }, h('span', { text: !u.active ? '🚫 wyłączone' : u.sessions ? `✅ zalogowane na ${u.sessions} urządz.` : u.codeUntil ? '⏳ czeka na pierwsze logowanie' : '— niezalogowane, brak hasła' }), u.codeUntil ? h('span', { text: `hasło jednorazowe ważne do ${fmt(u.codeUntil)}` }) : null, h('span', { text: `założone ${fmt(u.created)}${u.by ? ' przez ' + u.by : ''}` }), h('span', { text: `ostatnie logowanie: ${fmt(u.lastLogin)}` }))),
			h('div', { class: 'acts' },
				h('button', { class: 'btn small', title: 'Nowe hasło jednorazowe — np. do zalogowania kolejnego urządzenia. Już zalogowane urządzenia zostają zalogowane.', onclick: async () => {
					const pw = gen();
					if (!(await confirmBox(`Nowe hasło jednorazowe dla ${u.email}?`, 'Wylosuję hasło i pokażę je raz. Zadziała jeden raz w ciągu 7 dni (np. na nowym urządzeniu). Poprzednie niewykorzystane hasło przestanie działać; zalogowane urządzenia zostają zalogowane.', { ok: 'Wydaj hasło' }))) return;
					try { await api('users/password', { id: u.id, password: pw }); showOnce(u.email, pw, 'Nowe hasło jednorazowe.'); await load(); } catch (ex) { toast(ex.message, 'err'); }
				} }, 'Nowe hasło'),
				u.sessions || u.codeUntil ? h('button', { class: 'btn small', title: 'Wylogowuje ze wszystkich urządzeń i unieważnia niewykorzystane hasło', onclick: async () => { if (!(await confirmBox(`Wylogować ${u.email} ze wszystkich urządzeń?`, 'Ta osoba zostanie wylogowana, a niewykorzystane hasło przestanie działać. Żeby znowu weszła, wydasz jej nowe hasło jednorazowe.', { ok: 'Wyloguj' }))) return; try { await api('users/logout', { id: u.id }); toast('Wylogowano.', 'ok'); await load(); } catch (ex) { toast(ex.message, 'err'); } } }, 'Wyloguj') : null,
				h('button', { class: 'btn small', onclick: async () => { try { await api('users/active', { id: u.id, active: !u.active }); toast(u.active ? `Konto ${u.email} wyłączone i wylogowane.` : `Konto ${u.email} znowu działa.`, 'ok'); await load(); } catch (ex) { toast(ex.message, 'err'); } } }, u.active ? 'Wyłącz' : 'Włącz'),
				icoBtn('trash', 'Usuń konto', async () => { if (!(await confirmBox(`Usunąć konto ${u.email}?`, 'Ta osoba straci dostęp do panelu. Tego nie da się cofnąć (można założyć konto od nowa).', { ok: 'Usuń', danger: true }))) return; try { await api('users/delete', { id: u.id }); toast('Konto usunięte.', 'ok'); await load(); } catch (ex) { toast(ex.message, 'err'); } })))))
			: h('div', { class: 'empty', text: 'Nie ma jeszcze żadnego konta. Dodaj pierwsze formularzem powyżej.' }));
	}
	c.replaceChildren(h('h1', { text: 'Konta panelu' }),
		h('p', { class: 'desc', text: 'Konta dla osób, które mają pracować w panelu bez własnego konta na GitHubie. Wpisujesz e‑mail i hasło jednorazowe, przekazujesz je tej osobie, a ona loguje się nimi na ekranie logowania panelu. Hasło działa raz (najpóźniej przez 7 dni) i po użyciu znika, a osoba zostaje zalogowana na tym urządzeniu — sesja odnawia się sama i wygasa dopiero po 90 dniach nieużywania. Na kolejne urządzenie wydajesz nowe hasło. Takie konto edytuje i publikuje treść strony, odpisuje na czacie i widzi statystyki — nie zarządza kontami i nie zmienia niczego poza treścią.' }),
		note, once, form, listEl);
	load();
}

/* ================================================================ główny widok */
function appView() {
	const groups = [...new Set(SECTIONS.map(s => s.group))];
	const side = h('aside', { class: 'side', id: 'side' },
		h('div', { class: 'brand' }, h('img', { src: '../images/brand/dodo-logo.png', alt: '' }), h('div', {}, 'Dodos Company', h('small', { text: 'Panel administracyjny' }))),
		groups.map(g => [h('h4', { text: g }), SECTIONS.filter(s => s.group === g).map(s => h('button', { class: 'nav-item', 'data-id': s.id, onclick: () => go(s.id) }, svgEl(s.icon), h('span', { text: s.label }), h('span', { class: 'count' })))]),
		h('h4', { text: 'Inne' }),
		h('button', { class: 'nav-item', 'data-id': 'chat', onclick: () => go('chat') }, svgEl('chat'), h('span', { text: 'Czat ze strony' }), h('span', { class: 'count', id: 'chat-unread' })),
		h('button', { class: 'nav-item', 'data-id': 'push', onclick: () => go('push') }, svgEl('bell'), h('span', { text: 'Powiadomienia' })),
		h('button', { class: 'nav-item', 'data-id': 'downloads', onclick: () => go('downloads') }, svgEl('chart'), h('span', { text: 'Statystyki' })),
		h('button', { class: 'nav-item', 'data-id': 'cloudflare', onclick: () => go('cloudflare') }, svgEl('rocket'), h('span', { text: 'Cloudflare (podgląd)' })),
		h('button', { class: 'nav-item', 'data-id': 'history', onclick: () => go('history') }, svgEl('clock'), h('span', { text: 'Historia zmian' })),
		S.user.panel ? null : h('button', { class: 'nav-item', 'data-id': 'accounts', onclick: () => go('accounts') }, svgEl('users'), h('span', { text: 'Konta panelu' })),
		h('button', { class: 'nav-item', 'data-id': 'help', onclick: () => go('help') }, svgEl('help'), h('span', { text: 'Pomoc' })),
		h('a', { class: 'nav-item', href: '../', target: '_blank', rel: 'noopener' }, svgEl('globe'), h('span', { text: 'Otwórz stronę' })),
		h('button', { class: 'nav-item only-phone', onclick: logout }, svgEl('out'), h('span', { text: 'Wyloguj' })));
	const top = h('div', { class: 'top' },
		h('button', { class: 'btn icon ghost menu-toggle', 'aria-label': 'Menu', onclick: toggleMenu }, svgEl('menu')),
		h('div', { class: 'status', id: 'status' }),
		h('button', { class: 'btn', 'aria-label': 'Podgląd', onclick: () => preview() }, svgEl('eye'), h('span', { text: 'Podgląd' })),
		h('button', { class: 'btn ghost', id: 'discard', onclick: discardAll, title: 'Cofnij wszystkie nieopublikowane zmiany' }, svgEl('undo'), h('span', { text: 'Odrzuć zmiany' })),
		h('button', { class: 'btn primary', id: 'publish', onclick: publish }, svgEl('rocket'), 'Opublikuj', h('span', { class: 'badge', id: 'pubcount' })),
		h('div', { class: 'user' }, S.user.avatar ? h('img', { src: S.user.avatar, alt: '' }) : h('span', { class: 'user-ini', text: (S.user.name || '?').slice(0, 1).toUpperCase() }), h('span', { text: S.user.name }), icoBtn('out', 'Wyloguj', logout)));
	// telefon: najczęstsze miejsca pod kciukiem, reszta w „Menu”
	const tab = (id, icon, label, on) => h('button', { type: 'button', 'data-id': id, onclick: on || (() => { if (id === 'chat') CHAT.open = null; go(id); }) }, svgEl(icon), h('span', { text: label }), id === 'chat' ? h('i', { class: 'tab-n', id: 'chat-unread-tab', hidden: true }) : null);
	const tabs = h('nav', { class: 'tabs', 'aria-label': 'Skróty' }, tab('chat', 'chat', 'Czat'), tab('mods', 'tractor', 'Mody'), tab('downloads', 'chart', 'Statystyki'), tab('push', 'bell', 'Powiadomienia'), tab('', 'menu', 'Menu', toggleMenu));
	$('#root').replaceChildren(h('div', { class: 'app' }, side, h('div', { class: 'side-shade', onclick: () => $('#side').classList.remove('on') }), h('div', { class: 'main' }, top, h('div', { class: 'content', id: 'content' })), tabs));
	if (!openHash(location.hash)) go(S.section, true);
	chatBackground();
	pushRefresh(chatApi).catch(e => console.warn('powiadomienia', e));
}
const toggleMenu = () => { if ($('#side').classList.toggle('on')) arm(); };
const isPhone = () => matchMedia('(max-width: 860px)').matches;
// adresy z powiadomień: #czat=ID otwiera rozmowę, #powiadomienia ustawienia
function openHash(hash) {
	const m = /^#(?:czat=([\w-]{10,40})|(powiadomienia))$/.exec(hash || '');
	if (!m || !S.gh) return false;
	if (m[2]) { go('push'); return true; }
	CHAT.open = m[1]; go('chat'); return true;
}
// przycisk „wstecz” w telefonie: najpierw zamyka menu, okno albo rozmowę, potem wraca do poprzedniej sekcji
window.addEventListener('popstate', e => {
	if (!S.base || !$('#content')) return;
	const wins = [...document.querySelectorAll('.overlay.on')];
	if (wins.length) { wins.pop().click(); if (wins.length || document.querySelector('.drawer.on')) arm(); return; }
	if ($('#side')?.classList.contains('on')) return $('#side').classList.remove('on');
	if (S.section === 'chat' && CHAT.open && isPhone()) return CHAT.back?.();
	if (e.state?.s && e.state.s !== S.section) go(e.state.s, true);
});
navigator.serviceWorker?.addEventListener('message', e => {
	const d = e.data || {};
	if (d.kind === 'open') openHash(d.hash);
	if (d.kind !== 'push' || !S.gh || !d.msg) return;
	const id = /czat=([\w-]+)/.exec(d.msg.u || '')?.[1];
	if (S.section === 'chat' && CHAT.open === id) return; // ta rozmowa jest na ekranie, zaraz sama się odświeży
	toast(`${d.msg.t}: ${d.msg.b}`, '', { label: 'Otwórz', fn: () => openHash(d.msg.u.slice(d.msg.u.indexOf('#'))) });
	chatApi('list').then(r => chatBadge(r.threads)).catch(() => { });
});
function refreshChrome() {
	const ch = changedSections();
	const st = $('#status'); if (!st) return;
	st.className = 'status' + (ch.length ? ' dirty' : '');
	st.replaceChildren(h('i'), ch.length ? `Nieopublikowane zmiany: ${ch.map(c => c.label).join(', ')}` : 'Wszystko opublikowane — strona jest aktualna');
	$('#pubcount').textContent = ch.length || '';
	$('#publish').disabled = !ch.length;
	$('#discard').hidden = !ch.length;
	document.querySelectorAll('.tabs [data-id]').forEach(b => b.classList.toggle('on', b.dataset.id === S.section));
	document.querySelectorAll('.nav-item[data-id]').forEach(b => {
		const s = SECTIONS.find(x => x.id === b.dataset.id);
		b.classList.toggle('on', b.dataset.id === S.section);
		const c = b.querySelector('.count');
		if (s && c) {
			c.replaceChildren();
			if (ch.includes(s)) c.append(h('span', { class: 'dot', title: 'Zmienione' }));
			else if (s.kind === 'list' || s.kind === 'partners') c.textContent = (getPath(S.draft.site, s.path) || []).length;
		}
	});
}
function go(id, back = false) {
	// każda sekcja to krok w historii, żeby „wstecz” w telefonie nie zamykało od razu panelu
	if (back || (history.state?.s === id && !history.state.l)) history.replaceState({ s: id }, '', location.pathname); else history.pushState({ s: id }, '', location.pathname);
	S.section = id;
	$('#side')?.classList.remove('on');
	const c = $('#content'); c.classList.remove('in-thread');
	if (id === 'history') historyView(c);
	else if (id === 'accounts') accountsView(c);
	else if (id === 'downloads') downloadsView(c);
	else if (id === 'chat') chatView(c);
	else if (id === 'push') pushView(c);
	else if (id === 'cloudflare') cloudflareView(c);
	else if (id === 'help') helpView(c);
	else { const s = SECTIONS.find(x => x.id === id); s.kind === 'partners' ? partnersView(c, s) : s.kind === 'list' ? listView(c, s) : s.kind === 'vehicles' ? vehiclesView(c, s) : objectView(c, s); }
	refreshChrome();
	window.scrollTo({ top: 0 });
}
async function discardAll() {
	if (!(await confirmBox('Odrzucić wszystkie zmiany?', 'Wszystko, czego jeszcze nie opublikowano, wróci do wersji, która jest teraz na stronie. Tego nie da się cofnąć.', { ok: 'Odrzuć zmiany', danger: true }))) return;
	S.draft = { site: clone(S.base.site), images: clone(S.base.images) };
	localStorage.removeItem(LS.draft); await idb.clear(); S.uploads = new Map();
	go(S.section); toast('Przywrócono wersję ze strony.');
}

/* ================================================================ obrazki: adres do podglądu */
function srcFor(p) {
	if (!p) return '';
	const u = S.uploads.get(p); if (u) return u.preview;
	if (/^images\//.test(p)) { const e = S.draft.images.images?.[p]; const v = e?.variants?.[0]?.[1]; return '../' + (v || p); }
	return /^https?:\/\//.test(p) ? p : '';
}
function thumb(p, cls = 'th') {
	const s = srcFor(p);
	return h('div', { class: cls }, s ? h('img', { src: s, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : h('span', { text: 'brak zdjęcia' }));
}

/* ================================================================ pojazdy i obroty 3D */
const BRANDS = { DEUTZFAHR: 'Deutz-Fahr', HUERLIMANN: 'Hürlimann', LAMBORGHINI: 'Lamborghini', SAME: 'SAME', URSUS: 'Ursus', CLAAS: 'CLAAS', FENDT: 'Fendt', JOHNDEERE: 'John Deere', CASEIH: 'Case IH', NEWHOLLAND: 'New Holland', MASSEYFERGUSON: 'Massey Ferguson', VALTRA: 'Valtra', ZETOR: 'Zetor' };
const vslug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const angleOf = n => { const m = /_(\d{3})(?:_(\d+))?\.(png|webp)$/i.exec(n); return m ? (+m[1] + (m[2] ? +m[2] / 10 ** m[2].length : 0)) % 360 : null; };
const angleName = a => { const w = Math.floor(a), f = Math.round((a - w) * 1000) / 1000; return String(w).padStart(3, '0') + (f ? '_' + String(f).slice(2) : ''); };
const nearestAngle = (angles, a) => angles.reduce((b, x) => Math.abs(x - a) < Math.abs(b - a) ? x : b, angles[0]);
function vehSrc(v) {
	if (v.thumb) return S.uploads.get(v.thumb)?.preview || '../' + v.thumb;
	if (v.spin?.angles?.length) { const u = S.uploads.get(v.spin.path); if (u) return u.preview; return '../' + v.spin.path + angleName(nearestAngle(v.spin.angles, 45)) + '.webp'; }
	return v.thumb ? '../' + v.thumb : '';
}
// wszystkie mody, do których można dodać pojazdy: Siemanek + twórcy ze „Współpracy”
function modChoices() {
	const idOf = u => (/\/mods\/(\d+)/.exec(u || '') || [])[1];
	const pretty = u => ((/\/mods\/\d+\/([a-z0-9-]+)/i.exec(u || '') || [])[1] || '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
	const groups = [['Siemanek', (S.draft.site.modding.mods || []).map(m => [idOf(m.url), m.title || S.live?.mods?.[idOf(m.url)]?.title || pretty(m.url)]).filter(x => x[0])]];
	for (const p of S.draft.site.modding.partners || []) {
		const slug = ((/kingmods\.net\/[a-z]{2}\/[a-z]+\/([^/?#]+)/i.exec(p.profile || '') || [])[1] || '').toLowerCase(), L = S.live?.partners?.[slug]?.mods || {};
		const have = new Set((p.mods || []).map(m => idOf(m.url))), hid = new Set((p.hiddenMods || []).map(String));
		const autos = Object.values(L).filter(x => x.auto && !have.has(x.id) && !hid.has(x.id)).map(x => [x.id, x.title, 'auto']);
		groups.push([p.name, [...(p.mods || []).map(m => { const id = idOf(m.url); return [id, m.title || L[id]?.title || pretty(m.url)]; }).filter(x => x[0]), ...autos], p]);
	}
	return groups.filter(g => g[1].length);
}
const modTitle = id => { for (const [author, list] of modChoices()) { const f = list.find(x => x[0] === id); if (f) return author === 'Siemanek' ? f[1] : `${f[1]} — ${author}`; } return S.live?.mods?.[id]?.title || `Mod ${id}`; };

/* „Pojazdy i 3D” prosto z listy modów: przechodzi do sekcji i od razu otwiera wybór pliku moda */
function vehFor(id) {
	S.views.vehicles = {}; S.vehTarget = id; go('vehicles'); S.pickZip?.();
	toast(`Wskaż plik .zip moda „${modTitle(id)}” — pojazdy, ikony i konfiguracje zostaną przypisane do niego.`);
}
const vehCount = id => (S.draft.site.modding.vehicles?.[id]?.vehicles || []).length;
const showVeh = id => document.querySelector(`[data-mod-id="${id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
function vehBtn(id) {
	const n = vehCount(id);
	if (!n) return h('button', { class: 'btn small primary', title: 'Wgraj plik .zip moda: pojazdy, ikony sklepu, konfiguracje i obrót 3D', onclick: () => vehFor(id) }, svgEl('tractor'), 'Dodaj pojazdy i 3D');
	return [h('button', { class: 'btn small', title: 'Pokaż pojazdy tego moda', onclick: () => { S.views.vehicles = {}; go('vehicles'); showVeh(id); } }, svgEl('tractor'), `Pojazdy i 3D (${n})`),
		h('button', { class: 'btn small', title: UPD_HINT, onclick: () => { S.views.vehicles = {}; go('vehicles'); showVeh(id); S.pickUpdate?.(id); } }, svgEl('upload'), 'Aktualizuj plik')];
}
const UPD_HINT = 'Wgraj nową wersję pliku .zip moda: odświeży dane i ikony pojazdów, a obrót 3D, nazwy i konfiguracje zostaną';
/* co faktycznie trafia na stronę u każdego współtwórcy — te same reguły co przy budowaniu (próg dat, ukryte, połączone duplikaty) */
function partnerSiteState() {
	const out = new Map();
	let A = null; try { A = applyLive(S.draft.site, S.live); } catch (_) { /* bez danych z KingMods liczymy z samej listy */ }
	(S.draft.site.modding.partners || []).forEach((pt, i) => {
		const ms = ((A?.modding?.partners?.[i] || pt).mods || []).filter(m => m.visible !== false && m.url && (m.image || !S.live));
		out.set(pt, { ids: new Set(ms.map(m => kmId(m.url))), n: ms.length, downloads: ms.reduce((a, m) => a + (Number(m.downloads) || 0), 0) });
	});
	return out;
}
const modsWord = n => `${n} mod${n === 1 ? '' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'y' : 'ów'}`;
/* wiersz moda współtwórcy — ten sam w „Mody” i we „Współpraca”: podgląd tego, co jest na stronie, edycja, ukrywanie, łączenie, pojazdy */
function partnerModRow(pt, author, [id, t, auto], st) {
	const L = liveAny(id), E = (pt.mods || []).find(m => kmId(m.url) === id) || {};
	const own = [E.title ? 'nazwa' : '', E.image ? 'miniaturka' : '', E.category?.pl ? 'kategoria' : '', E.badge ? 'oznaczenie' : '', (E.description?.pl || E.description?.en) ? 'opis' : '', S.draft.site.modding.modEdits?.[id] ? 'strona moda' : ''].filter(Boolean);
	const MI = mergeInfo(id), X = { id, title: t, pt, entry: (pt.mods || []).find(m => kmId(m.url) === id), url: L?.url, author };
	const off = E.visible === false || !!MI.into;
	// mod jest na liście, ale strona go nie pokaże: brak danych z KingMods albo nie przechodzi progu dat twórcy
	const why = off || !st || st.ids.has(id) ? '' : !L ? '⏳ czeka na dane z KingMods — pokaże się po najbliższej aktualizacji' : pt.onlyMaps && !/\bmaps?\b/i.test(L.categoryEn || '') && E.filter !== 'map' ? '⏸ nie mapa — u tego twórcy pokazujemy tylko mapy' : pt.since ? '⏸ poza progiem dat twórcy — nie pokazuje się' : !L.image ? '⏸ bez miniaturki — nie pokazuje się' : '';
	const redraw = () => listView.redraw?.();
	return h('div', { class: 'item' + (off || why ? ' hidden-item' : ''), ondblclick: () => editPartnerMod(pt, id, L) }, h('span'), thumb(E.image || L?.image),
		h('div', { class: 'tt' }, h('b', { text: t }), h('div', { class: 'meta' }, (E.category?.pl || L?.categoryEn) ? h('span', { text: E.category?.pl || L.categoryEn }) : null, L?.downloads != null ? h('span', { text: `⬇ ${fmtNum(L.downloads)}` }) : null, L?.rating != null ? h('span', { text: `★ ${L.rating}` }) : null, L?.version ? h('span', { text: `v${L.version}` }) : null, L?.date ? h('span', { text: fmtDate(L.date.slice(0, 10)) }) : null,
			E.pinned ? h('span', { text: '📌 wyróżniony' }) : null, own.length ? h('span', { text: `✎ zmienione: ${own.join(', ')}` }) : null, E.visible === false ? h('span', { text: '🙈 ukryty' }) : null, why ? h('span', { text: why }) : null, mergeMeta(id))),
		h('div', { class: 'acts' }, auto ? h('span', { class: 'tag-auto', title: 'Bot znalazł ten mod na profilu twórcy i sam dodał go na stronę', text: 'nowy z KingMods' }) : null,
			auto ? h('button', { class: 'btn small', onclick: () => { (pt.hiddenMods ||= []).push(id); saveDraft(); redraw(); toast(`„${t}” nie będzie pokazywany na stronie (po opublikowaniu).`, 'ok', { label: 'Cofnij', fn: () => { pt.hiddenMods = pt.hiddenMods.filter(x => x !== id); saveDraft(); redraw(); } }); } }, 'Ukryj')
				: X.entry ? h('button', { class: 'btn small', title: X.entry.visible === false ? 'Pokaż ten mod na stronie' : 'Ukryj ten mod na stronie (zostaje na liście twórcy)', onclick: () => { X.entry.visible = X.entry.visible === false; saveDraft(); redraw(); toast(X.entry.visible ? `„${t}” znowu widoczny. Kliknij „Opublikuj”.` : `Ukryto „${t}”. Kliknij „Opublikuj”.`, 'ok'); } }, X.entry.visible === false ? 'Pokaż' : 'Ukryj') : null,
			vehBtn(id), MI.into ? h('button', { class: 'btn small', onclick: () => unmerge(id) }, 'Rozłącz') : mergeBtn(X), h('button', { class: 'btn small', onclick: () => editPartnerMod(pt, id, L) }, svgEl('edit'), 'Edytuj')));
}
const restoreHiddenBtn = pt => pt.hiddenMods?.length ? h('button', { class: 'btn ghost small', title: 'Ukryte mody nowe z KingMods znowu pojawią się na stronie', onclick: () => { pt.hiddenMods = []; saveDraft(); listView.redraw?.(); toast('Przywrócono ukryte mody. Kliknij „Opublikuj”.', 'ok'); } }, `Przywróć ukryte (${pt.hiddenMods.length})`) : null;
/* pasek nad listą: szukanie, filtry i sortowanie samego widoku. defs: [[klucz, „Wszystkie…”, etykieta]], sorts: [[wartość, nazwa]] */
function filterBar(id, placeholder, defs, sorts, onChange) {
	const f = S.views[id];
	const put = (k, v) => { f[k] = v; onChange(); };
	const search = h('input', { type: 'search', class: 'fb-q', placeholder, 'aria-label': placeholder, value: f.q || '', oninput: e => put('q', e.target.value.trim()) });
	const sels = new Map(defs.map(([k, , label]) => [k, h('select', { 'aria-label': label, onchange: e => put(k, e.target.value) })]));
	const sort = h('select', { 'aria-label': 'Sortowanie widoku', onchange: e => put('sort', e.target.value) }, sorts.map(([v, t]) => h('option', { value: v, text: `↕ ${t}` })));
	sort.value = f.sort || '';
	const info = h('span', { role: 'status' });
	const clear = () => { for (const k of Object.keys(f)) delete f[k]; search.value = ''; sort.value = ''; onChange(); };
	const foot = h('div', { class: 'fb-info' }, info, h('button', { class: 'btn ghost small', type: 'button', onclick: clear }, 'Wyczyść'));
	return {
		f, clear, el: h('div', { class: 'filter-bar' }, search, [...sels.values()], sort, foot),
		// opcje zależą od tego, co jest na liście; wybór, którego już nie ma, przestaje działać
		fill(opts) {
			for (const [k, all] of defs) {
				const s = sels.get(k), list = opts[k], opt = ([value, text]) => h('option', { value, text });
				s.replaceChildren(opt(['', all]), ...list.map(o => o.group ? h('optgroup', { label: o.group }, o.items.map(opt)) : opt(o)));
				s.value = f[k] || ''; if (s.value !== (f[k] || '')) { s.value = ''; f[k] = ''; }
				s.classList.toggle('set', !!f[k]);
			}
			sort.classList.toggle('set', !!f.sort);
		},
		info(text) { foot.hidden = !isActive(f); info.textContent = text; },
	};
}
/* dane moda do filtrowania: moje mody i mody współtwórców w jednym kształcie */
function modFacts() {
	const M = S.draft.site.modding, B = S.base.site.modding, merges = mergesOf(M), mains = new Set([...merges.values()].map(g => String(g.into)));
	const baseOf = list => new Set((list || []).map(x => JSON.stringify(x)));
	const fact = (id, e, L, title, who, base, on, auto) => {
		const [cat, group] = e?.category?.pl ? [e.category.pl, e.filter || catOf(e.category.en)[1]] : catOf(L?.categoryEn);
		return { title, who, cat, group, text: [id, e?.category?.en, e?.url || L?.url, L?.title, L?.categoryEn, L?.brand, L?.version], date: L?.date || e?.date, downloads: L?.downloads ?? e?.downloads, rating: L?.rating, auto,
			on: on && !(id && merges.get(id)?.into), merged: !!id && (!!merges.get(id)?.into || mains.has(id)), vehicles: M.vehicles?.[id]?.vehicles || [],
			changed: (!!e && !base.has(JSON.stringify(e))) || (!!id && !same(M.modEdits?.[id] || null, B.modEdits?.[id] || null)) };
	};
	const ownBase = baseOf(B.mods), own = (M.mods || []).map(m => { const id = kmId(m.url), L = liveOf(m); return fact(id, m, L, m.title || L?.title || '', 'Siemanek', ownBase, m.visible !== false, !!m.auto); });
	const state = partnerSiteState();
	const partners = modChoices().slice(1).map(([author, list, pt]) => {
		const base = baseOf((B.partners || []).find(p => p.profile === pt.profile && p.name === pt.name)?.mods), st = state.get(pt);
		return { author, pt, st, rows: list.map(row => { const e = (pt.mods || []).find(m => kmId(m.url) === row[0]); return { ...fact(row[0], e, liveAny(row[0]), row[1], author, base, pt.visible !== false && e?.visible !== false && !!st?.ids.has(row[0]), !!row[2]), row }; }) };
	});
	return { own, partners };
}
const catOptions = xs => FILTERS.map(([g, label]) => { const list = xs.filter(x => x.group === g); return { group: label, items: [[`g:${g}`, `Wszystkie: ${label.toLowerCase()} (${list.length})`], ...countOptions(list.map(x => x.cat))] }; }).filter(o => o.items.length > 1);
/* mody współtwórców w sekcji „Mody” — te same wiersze co we „Współpraca”; dane twórcy są w „Współpraca” */
function partnerModsBox(partners, f) {
	const groups = partners.map(p => ({ ...p, rows: sortRows(p.rows.filter(x => modPass(x, f)), f.sort) })).filter(p => p.rows.length);
	if (!groups.length) return partners.length && isActive(f) && f.who !== 'Siemanek' ? h('div', { class: 'partner-mods' }, h('h2', { text: 'Mody współtwórców' }), h('div', { class: 'empty', text: 'Żaden mod współtwórców nie pasuje.' })) : '';
	return h('div', { class: 'partner-mods' }, h('h2', { text: 'Mody współtwórców' }),
		h('p', { class: 'desc', text: 'Dane tych modów pobierają się same z KingMods, a nowe mody z profilu twórcy dochodzą automatycznie (oznaczone „nowy z KingMods” — możesz je ukryć). „Edytuj” otwiera mod z tym, co jest teraz na stronie (nazwa, miniaturka, kategoria, opisy, zdjęcia, link pobierania) — możesz to poprawiać, usuwać i dodawać. Ikona łańcucha łączy duplikaty (ten sam mod opublikowany dwa razy). Dodasz tu też pojazdy, ikony i podgląd 3D. Dane samego twórcy zmienisz w sekcji „Współpraca”.' }),
		groups.map(({ author, rows, pt, st }) => h('div', { class: 'veh-mod card' }, h('div', { class: 'veh-mod-head' }, h('b', { text: author }), h('small', { class: 'muted', text: isActive(f) ? `pasuje: ${rows.length}` : `${modsWord(rows.length)}${st ? ` · na stronie: ${st.n}` : ''}` }), restoreHiddenBtn(pt),
			h('button', { class: 'btn ghost small', onclick: () => go('partners') }, svgEl('edit'), 'Dane twórcy')),
			h('div', { class: 'items' }, rows.map(x => partnerModRow(pt, author, x.row, st))))));
}

/* ================================================================ Współpraca: karta każdego twórcy z tym, co jest teraz na stronie, i jego mody pod ręką */
function partnerInfoEl(pt, st) {
	const L = S.live?.partners?.[profSlug(pt.profile)] || {}, fact = (k, v) => v == null || v === '' ? null : h('span', {}, h('small', { text: k }), h('b', { text: String(v) }));
	const since = kmId(pt.since), sinceT = since && (liveAny(since)?.title || `mod nr ${since}`);
	const autoN = Object.values(L.mods || {}).filter(x => x.auto && !(pt.hiddenMods || []).map(String).includes(String(x.id)) && !(pt.mods || []).some(m => kmId(m.url) === String(x.id))).length;
	return h('div', { class: 'mi-body' },
		h('div', { class: 'mi-facts' }, fact('Subskrybenci', L.subscribers != null ? fmtNum(L.subscribers) : null), fact('Modów na KingMods', L.modsCount ?? null), fact('Modów u nas', st ? st.n : (pt.mods || []).length), fact('Pobrania modów u nas', st ? fmtNum(st.downloads) : null),
			fact('Nowe z KingMods', autoN || null), fact('Wyróżnione', (pt.mods || []).filter(m => m.pinned).length || null), fact('YouTube', (pt.youtube || L.youtube) ? (pt.youtube && pt.youtube !== L.youtube ? 'własny link' : 'z KingMods') : 'brak'), fact('Wsparcie', pt.support ? 'jest' : 'brak'), fact('Reflinki', (pt.links || []).length || null)),
		since ? h('div', { class: 'mi-merge', text: `Próg dat: pokazujemy mody od „${sinceT}”${pt.sinceUpdated ? ` oraz starsze, które dostały nową wersję po ${fmtDate(pt.sinceUpdated)}` : ' oraz starsze, które od tego czasu dostały nową wersję'}.` }) : null,
		h('div', { class: 'mi-links' }, /^https:\/\//.test(pt.profile || '') ? h('a', { href: pt.profile, target: '_blank', rel: 'noopener noreferrer', text: 'Profil KingMods ↗' }) : null, h('a', { href: '../wspolpraca-fs25', target: '_blank', rel: 'noopener', text: 'Karta twórcy u nas ↗' }),
			profSlug(pt.profile) ? h('a', { href: `../mody-fs25?tworca=${encodeURIComponent(profSlug(pt.profile))}`, target: '_blank', rel: 'noopener', text: 'Jego mody w katalogu ↗' }) : null));
}
function partnersView(c, sec) {
	const arr = () => (S.draft.site.modding.partners ||= []);
	const open = (partnersView.open ||= new Set()), find = (partnersView.find ||= new Map());
	const baseSet = new Set((getPath(S.base.site, sec.path) || []).map(x => JSON.stringify(x)));
	const listEl = h('div', { class: 'partner-cards' });
	c.replaceChildren(h('h1', { text: sec.label }), h('p', { class: 'desc', text: sec.desc }),
		h('div', { class: 'toolbar' }, h('button', { class: 'btn primary', onclick: () => editItem(sec, -1) }, svgEl('plus'), sec.addLabel), h('span', { class: 'grow' })), listEl);
	const move = (i, d) => { const a = arr(), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; saveDraft(); draw(); };
	function draw() {
		const items = arr(), state = partnerSiteState(), choices = new Map(modChoices().slice(1).map(g => [g[2], g[1]]));
		if (!items.length) { listEl.replaceChildren(h('div', { class: 'empty' }, 'Jeszcze nic tu nie ma. Kliknij „', sec.addLabel, '”.')); return; }
		listEl.replaceChildren(...items.map((pt, i) => {
			const L = S.live?.partners?.[profSlug(pt.profile)] || {}, st = state.get(pt), all = choices.get(pt) || [], key = pt.profile || pt.name;
			const q = find.get(key) || '', rows = q ? all.filter(([id, t]) => { const x = liveAny(id); return matchQ(q, t, id, x?.categoryEn, x?.brand, x?.version); }) : all;
			const offN = all.filter(([id]) => !st?.ids.has(id)).length;
			const link = h('input', { type: 'url', class: 'grow', placeholder: 'Dodaj mod: wklej link z KingMods (https://www.kingmods.net/en/fs25/mods/…)' });
			const addMod = () => {
				const u = link.value.trim(), id = kmId(u);
				if (!id) return toast('To nie wygląda na link do moda z KingMods (powinien zawierać …/mods/numer/…).', 'err');
				if ((pt.mods || []).some(m => kmId(m.url) === id)) return toast('Ten mod już jest na liście twórcy.', 'err');
				if ((pt.hiddenMods || []).map(String).includes(id)) pt.hiddenMods = pt.hiddenMods.filter(x => String(x) !== id);
				(pt.mods ||= []).push({ url: u.replace(/[?#].*$/, ''), title: '', visible: true }); open.add(key); saveDraft(); draw();
				toast('Dodano. Zdjęcie, pobrania i opis pobiorą się z KingMods w ciągu kilku minut po publikacji.', 'ok');
			};
			link.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addMod(); } });
			const search = h('input', { type: 'search', placeholder: 'Szukaj wśród modów twórcy…', value: q, oninput: e => { find.set(key, e.target.value); const pos = e.target.selectionStart; draw(); const n = listEl.querySelectorAll('.partner-card')[i]?.querySelector('input[type=search]'); n?.focus(); n?.setSelectionRange(pos, pos); } });
			const isNew = !baseSet.has(JSON.stringify(pt));
			return h('div', { class: 'veh-mod card partner-card' + (pt.visible === false ? ' off' : '') },
				h('div', { class: 'pc-head' }, thumb(pt.avatar || L.avatar, 'th pc-avatar'),
					h('div', { class: 'pc-title' }, h('b', { text: pt.name || '(bez nazwy)' }), h('div', { class: 'meta' }, pt.visible === false ? h('span', { text: '🙈 ukryty — nic o tym twórcy nie ma na stronie' }) : null, (pt.avatar ? h('span', { text: 'własny awatar' }) : L.avatar ? h('span', { text: 'awatar z KingMods' }) : h('span', { text: 'bez awatara' })), isNew ? h('span', { text: '✎ zmienione — nieopublikowane' }) : null)),
					h('div', { class: 'acts' }, icoBtn('up', 'Przesuń wyżej', () => move(i, -1)), icoBtn('down', 'Przesuń niżej', () => move(i, 1)),
						h('label', { class: 'switch', title: pt.visible === false ? 'Ukryty na stronie — kliknij, żeby pokazać' : 'Widoczny na stronie — kliknij, żeby ukryć' },
							h('input', { type: 'checkbox', checked: pt.visible !== false, 'aria-label': `Widoczny na stronie: ${pt.name}`, onchange: e => { pt.visible = e.target.checked; saveDraft(); draw(); toast(pt.visible ? `„${pt.name}” znowu widoczny. Kliknij „Opublikuj”.` : `Ukryto „${pt.name}” i wszystko, co z nim związane (karta, mody na liście, statystyki). Kliknij „Opublikuj”.`, 'ok'); } }), h('span', { class: 'track' }), h('span', { class: 'lbl', text: pt.visible === false ? 'Ukryty' : 'Widoczny' })),
						h('button', { class: 'btn small', onclick: () => editPartner(sec, pt) }, svgEl('edit'), 'Edytuj dane'), icoBtn('trash', 'Usuń twórcę', () => removeItem(sec, arr().indexOf(pt))))),
				partnerInfoEl(pt, st),
				(pt.intro?.pl || pt.intro?.en) ? h('p', { class: 'pc-intro', text: pt.intro.pl || pt.intro.en }) : h('p', { class: 'pc-intro muted', text: 'Brak opisu twórcy — dodaj go w „Edytuj dane”.' }),
				h('details', { class: 'pc-mods', open: open.has(key) || !!q, ontoggle: e => { e.target.open ? open.add(key) : open.delete(key); } },
					h('summary', {}, h('b', { text: `Mody twórcy (${all.length})` }), h('small', { class: 'muted', text: ` na stronie: ${st ? st.n : '—'}${offN ? ` · nie pokazuje się: ${offN}` : ''}` })),
					h('div', { class: 'toolbar pc-tools' }, link, h('button', { class: 'btn', onclick: addMod }, svgEl('plus'), 'Dodaj mod'), search, restoreHiddenBtn(pt)),
					rows.length ? h('div', { class: 'items' }, rows.map(row => partnerModRow(pt, pt.name, row, st))) : h('div', { class: 'empty', text: q ? `Brak wyników dla „${q}”.` : 'Ten twórca nie ma jeszcze modów na liście. Wklej link do moda z KingMods albo poczekaj, aż bot dociągnie je z jego profilu.' })));
		}));
	}
	listView.redraw = draw;
	draw();
}
/* dane twórcy: formularz pokazuje to, co jest teraz na stronie (awatar i YouTube z KingMods, jeśli nie ma własnych); zapisują się tylko różnice */
function editPartner(sec, pt) {
	const items = S.draft.site.modding.partners, L = S.live?.partners?.[profSlug(pt.profile)] || {};
	const auto = { avatar: L.avatar || '', youtube: L.youtube || '' };
	const obj = clone(pt); obj.avatar = pt.avatar || auto.avatar; obj.youtube = pt.youtube || auto.youtube;
	const st = partnerSiteState().get(pt);
	const fields = sec.fields.map(f => f.k === 'avatar' && pt.avatar && auto.avatar ? { ...f, reset: () => auto.avatar, resetLabel: '↺ awatar z KingMods' } : f.k === 'youtube' && pt.youtube && auto.youtube && pt.youtube !== auto.youtube ? { ...f, reset: () => auto.youtube, resetLabel: '↺ kanał z KingMods' } : f);
	openDrawer({ sec, fields: [{ k: '_info', t: 'node', el: () => h('div', { class: 'mod-info' }, thumb(obj.avatar, 'th pc-avatar'), partnerInfoEl(pt, st)) }, ...fields], obj, heading: `Edycja: ${pt.name || 'twórca'}`,
		commit: () => {
			// awatar i YouTube takie same jak na KingMods nie są zapisywane (dalej będą się same aktualizować) — chyba że już wcześniej były wpisane ręcznie
			if (!obj.avatar || (obj.avatar === auto.avatar && !pt.avatar)) obj.avatar = '';
			if (trimS(obj.youtube) === auto.youtube && !pt.youtube) obj.youtube = ''; else obj.youtube = trimS(obj.youtube);
			for (const k of ['avatar', 'youtube']) if (obj[k] === '' && pt[k] === undefined) delete obj[k];
			const i = items.indexOf(pt); if (i >= 0) items[i] = obj;
			return 'Zapisano. Kliknij „Opublikuj”, gdy skończysz.';
		} });
}

function vehiclesView(c, sec) {
	const all = () => (S.draft.site.modding.vehicles ||= {});
	const zipIn = h('input', { type: 'file', accept: '.zip,.xml', multiple: true, hidden: true, onchange: e => { importModFiles([...e.target.files]); e.target.value = ''; } });
	let updId = null; // mod, dla którego otwarto wybór nowej wersji pliku
	const updIn = h('input', { type: 'file', accept: '.zip,.xml', multiple: true, hidden: true, onchange: e => { importModFiles([...e.target.files], updId); e.target.value = ''; } });
	const head = [h('h1', { text: sec.label }), h('p', { class: 'desc', text: sec.desc }),
		h('div', { class: 'banner info' }, h('span', {}, 'Obrót 3D: kliknij „Wgraj obrót 3D” przy pojeździe i wskaż cały folder z renderami (np. ', h('code', { text: 'galeria_dodos\\ursus-1614' }), '), z plikami ', h('code', { text: 'nazwa_000.png … nazwa_345.png' }), ' i plikiem ', h('code', { text: 'nazwa.json' }), '. Panel sam doda małe logo Siemanek i zmniejszy klatki.')),
		h('div', { class: 'toolbar' }, h('button', { class: 'btn', onclick: () => zipIn.click() }, svgEl('upload'), 'Dodaj pojazdy z pliku moda (.zip lub .xml)'), zipIn, updIn)];
	const listEl = h('div');
	const bar = filterBar('vehicles', 'Szukaj: pojazd, marka, mod, twórca…', [['who', 'Wszyscy twórcy', 'Twórca'], ['brand', 'Wszystkie marki', 'Marka'], ['cat', 'Każdy rodzaj', 'Rodzaj'], ['d3', 'Obrót 3D', 'Obrót 3D'], ['state', 'Każdy stan', 'Stan']], VEH_SORTS, () => draw());
	c.replaceChildren(...head, bar.el, listEl);
	S.pickZip = () => zipIn.click();
	S.pickUpdate = id => { updId = id; updIn.click(); };
	function draw() {
		const who = new Map(modChoices().flatMap(([author, list]) => list.map(([id, t]) => [id, [t, author]])));
		const mods = Object.entries(all()).map(([id, m]) => { const L = liveAny(id), [title, author] = who.get(id) || [L?.title || `Mod ${id}`, 'Inny']; return { id, title, who: author, zip: m.zip, date: L?.date, vehicles: m.vehicles || [] }; });
		const vs = mods.flatMap(m => m.vehicles.map(v => ({ v, who: m.who })));
		bar.el.hidden = !mods.length;
		bar.fill({ who: countOptions(vs.map(x => x.who)), brand: countOptions(vs.map(x => vehBrand(x.v))), cat: countOptions(vs.map(x => vehCat(x.v))), d3: VEH_3D, state: VEH_STATES });
		const view = vehView(mods, bar.f);
		bar.info(`Pasuje ${view.reduce((n, m) => n + m.list.length, 0)} z ${vs.length} pojazdów, w ${view.length} z ${mods.length} modów. To tylko widok, na stronie nic się nie zmienia.`);
		if (!mods.length) { listEl.replaceChildren(h('div', { class: 'empty' }, 'Brak pojazdów. Dodaj je z pliku moda (.zip).')); return; }
		if (!view.length) { listEl.replaceChildren(h('div', { class: 'empty', text: 'Żaden pojazd nie pasuje. Zmień filtry albo kliknij „Wyczyść”.' })); return; }
		listEl.replaceChildren(...view.map(({ id, zip, vehicles, list }) => h('div', { class: 'veh-mod card', 'data-mod-id': id },
			h('div', { class: 'veh-mod-head' }, h('b', { text: modTitle(id) }), h('small', { class: 'muted', text: [zip, list.length < vehicles.length ? `pasuje ${list.length} z ${vehicles.length}` : ''].filter(Boolean).join(' · ') }),
				h('div', { class: 'veh-mod-acts' }, h('button', { class: 'btn small', title: UPD_HINT, onclick: () => S.pickUpdate(id) }, svgEl('upload'), 'Aktualizuj plik moda'),
				h('button', { class: 'btn ghost small', onclick: async () => { if (await confirmBox(`Usunąć listę pojazdów moda „${modTitle(id)}”?`, 'Pojazdy znikną z podglądu moda na stronie po opublikowaniu.', { ok: 'Usuń', danger: true })) { delete all()[id]; saveDraft(); draw(); } } }, svgEl('trash'), 'Usuń listę'))),
			h('div', { class: 'items' }, list.map(v => vehicleRow(v))))));
	}
	function vehicleRow(v) {
		const name = h('input', { type: 'text', value: v.name, 'aria-label': 'Nazwa pojazdu', onchange: e => { v.name = e.target.value.trim() || v.name; saveDraft(); } });
		const folder = h('input', { type: 'file', multiple: true, hidden: true, webkitdirectory: true, onchange: e => { importSpin(v, [...e.target.files]); e.target.value = ''; } });
		const files = h('input', { type: 'file', multiple: true, hidden: true, accept: '.png,.webp,.json', onchange: e => { importSpin(v, [...e.target.files]); e.target.value = ''; } });
		const icon = h('input', { type: 'file', hidden: true, accept: '.png,.webp,.jpg,.jpeg,.avif', onchange: e => { const f = e.target.files[0]; e.target.value = ''; f && importIcon(v, f, true); } });
		const hp = (v.models || []).map(x => x.hp).filter(Boolean);
		const src = vehSrc(v);
		const row = h('div', { class: 'item veh-item' + (v.hidden ? ' hidden-item' : ''), 'data-key': v.key },
			h('span'),
			h('button', { type: 'button', class: 'th tile-btn', title: 'Zmień ikonę', 'aria-label': `Zmień ikonę: ${v.name}`, onclick: () => icon.click() }, src ? h('img', { src, alt: '', loading: 'lazy' }) : h('span', { text: 'brak' })),
			h('div', { class: 'tt' }, h('div', { class: 'row-inline' }, h('span', { class: 'muted', text: v.brand }), name),
				h('div', { class: 'meta' }, hp.length ? h('span', { text: `${Math.min(...hp)}–${Math.max(...hp)} KM` }) : v.power ? h('span', { text: `${v.power} KM` }) : null,
					(v.models || []).length > 1 ? h('span', { text: `${v.models.length} wersji` }) : null,
					v.spin ? h('span', { class: 'ok-txt', text: `✓ 3D: ${v.spin.angles.length} klatek co ${v.spin.angles.length > 1 ? +(v.spin.angles[1] - v.spin.angles[0]).toFixed(2) : 360}°` }) : h('span', { text: 'bez 3D' }),
					v.ownIcon ? h('span', { class: 'ok-txt', text: '✓ własna ikona' }) : null,
					v.hidden ? h('span', { text: '🙈 ukryty' }) : null)),
			h('div', { class: 'acts' },
				h('button', { class: 'btn small primary', onclick: () => folder.click(), title: 'Wskaż folder z renderami obrotu' }, svgEl('upload'), v.spin ? 'Zmień obrót 3D' : 'Wgraj obrót 3D'),
				h('button', { class: 'btn ghost small', onclick: () => files.click(), title: 'Albo zaznacz same pliki klatek' }, 'pliki…'),
				v.spin ? h('button', { class: 'btn ghost small', title: 'Jeśli przeciąganie obraca w złą stronę', onclick: () => { v.spin.reverse = !v.spin.reverse; saveDraft(); toast(v.spin.reverse ? 'Kierunek obrotu odwrócony.' : 'Kierunek obrotu przywrócony.'); } }, '⇄ kierunek') : null,
				v.spin ? icoBtn('trash', 'Usuń obrót 3D', async () => { if (await confirmBox('Usunąć obrót 3D?', `${v.brand} ${v.name} wróci do zwykłej miniatury.`, { ok: 'Usuń', danger: true })) { v.spin = null; saveDraft(); draw(); } }) : null,
				h('button', { class: 'btn ghost small', onclick: () => { v.hidden = !v.hidden; saveDraft(); draw(); } }, v.hidden ? 'Pokaż' : 'Ukryj'),
				h('button', { class: 'btn ghost small', title: 'Inna wersja wyglądu z własnym obrotem 3D, np. Renault Nostalgia', onclick: () => addConfig(v) }, svgEl('plus'), 'Konfiguracja'),
				h('button', { class: 'btn ghost small', title: 'Wgraj własną ikonę. Zostanie też po kolejnych aktualizacjach pliku moda', onclick: () => icon.click() }, svgEl('upload'), 'Ikona'),
				v.ownIcon ? h('button', { class: 'btn ghost small', title: 'Przestań trzymać własną ikonę', onclick: () => { delete v.ownIcon; saveDraft(); draw(); toast('Ikona z moda wróci przy najbliższej aktualizacji pliku.'); } }, 'ikona z moda') : null,
				folder, files, icon));
		const cfgs = v.configs || [];
		if (!cfgs.length) return row;
		const base = h('input', { type: 'text', value: v.spinLabel || '', placeholder: 'Standard', 'aria-label': 'Nazwa podstawowej wersji', onchange: e => { v.spinLabel = e.target.value.trim() || null; saveDraft(); } });
		return h('div', { class: 'veh-group' }, row,
			h('div', { class: 'veh-configs' },
				h('div', { class: 'row-inline' }, h('small', { class: 'muted', text: 'Nazwa podstawowej wersji na stronie:' }), base),
				cfgs.map((c, i) => configRow(v, c, i))));
	}
	function configRow(v, c, i) {
		const name = h('input', { type: 'text', value: c.name, 'aria-label': 'Nazwa konfiguracji', onchange: e => { c.name = e.target.value.trim() || c.name; saveDraft(); } });
		const folder = h('input', { type: 'file', multiple: true, hidden: true, webkitdirectory: true, onchange: e => { importSpin(c, [...e.target.files]); e.target.value = ''; } });
		const files = h('input', { type: 'file', multiple: true, hidden: true, accept: '.png,.webp,.json', onchange: e => { importSpin(c, [...e.target.files]); e.target.value = ''; } });
		const icon = h('input', { type: 'file', hidden: true, accept: '.png,.webp,.jpg,.jpeg,.avif', onchange: e => { const f = e.target.files[0]; e.target.value = ''; f && importIcon(c, f); } });
		const src = c.thumb ? (S.uploads.get(c.thumb)?.preview || '../' + c.thumb) : c.spin?.angles?.length ? (S.uploads.get(c.spin.path)?.preview || '../' + c.spin.path + angleName(nearestAngle(c.spin.angles, 45)) + '.webp') : '';
		return h('div', { class: 'item veh-item veh-config', 'data-key': c.key },
			h('span', { class: 'cfg-arrow', text: '↳' }),
			h('button', { type: 'button', class: 'th tile-btn', title: 'Zmień ikonę podglądu', onclick: () => icon.click() }, src ? h('img', { src, alt: '', loading: 'lazy' }) : h('span', { text: 'brak 3D' })),
			h('div', { class: 'tt' }, name, h('div', { class: 'meta' }, c.spin ? h('span', { class: 'ok-txt', text: `✓ 3D: ${c.spin.angles.length} klatek` }) : h('span', { text: 'bez 3D — nie pokaże się na stronie, dopóki nie wgrasz obrotu' }),
				c.thumb ? h('span', { class: 'ok-txt', text: '✓ własna ikona' }) : h('span', { text: 'ikona: klatka z obrotu' }))),
			h('div', { class: 'acts' },
				h('button', { class: 'btn ghost small', title: 'Ikona na kafelku pojazdu i w przełączniku wersji (najlepiej PNG z przezroczystym tłem)', onclick: () => icon.click() }, svgEl('upload'), c.thumb ? 'Zmień ikonę' : 'Wgraj ikonę'),
				c.thumb ? h('button', { class: 'btn ghost small', title: 'Wróć do klatki z obrotu 3D', onclick: () => { c.thumb = null; saveDraft(); draw(); } }, 'usuń ikonę') : null,
				h('button', { class: 'btn small primary', onclick: () => folder.click() }, svgEl('upload'), c.spin ? 'Zmień obrót 3D' : 'Wgraj obrót 3D'),
				h('button', { class: 'btn ghost small', onclick: () => files.click() }, 'pliki…'),
				c.spin ? h('button', { class: 'btn ghost small', onclick: () => { c.spin.reverse = !c.spin.reverse; saveDraft(); toast(c.spin.reverse ? 'Kierunek obrotu odwrócony.' : 'Kierunek obrotu przywrócony.'); } }, '⇄ kierunek') : null,
				icoBtn('trash', 'Usuń konfigurację', async () => { if (await confirmBox(`Usunąć konfigurację „${c.name}”?`, 'Zniknie z podglądu 3D na stronie po opublikowaniu.', { ok: 'Usuń', danger: true })) { v.configs.splice(i, 1); saveDraft(); draw(); } }),
				folder, files, icon));
	}
	// własna ikona konfiguracji: przezroczyste tło zostaje, max 512 px, WebP
	async function importIcon(c, file, own = false) {
		try {
			const bm = await createImageBitmap(file);
			const k = Math.min(1, 512 / Math.max(bm.width, bm.height));
			const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k);
			const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bm, 0, 0, cv.width, cv.height); bm.close && bm.close();
			const blob = await new Promise(r => cv.toBlob(r, 'image/webp', .9));
			const buf = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let j = 0; j < buf.length; j += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(j, j + 0x8000));
			const path = `images/vehicles/${c.key}-${Math.random().toString(36).slice(2, 7)}.webp`;
			const preview = cv.toDataURL('image/webp', .9);
			S.uploads.set(path, { files: [{ path, base64: btoa(bin) }], preview }); await idb.put(path, { files: [{ path, base64: btoa(bin) }], preview });
			c.thumb = path; if (own) c.ownIcon = true; saveDraft(); draw();
			toast(`Ikona „${c.name}” gotowa. Sprawdź w podglądzie i opublikuj.`, 'ok');
		} catch (e) { toast('Nie udało się wczytać obrazka (PNG, WebP albo JPG): ' + e.message, 'err'); }
	}
	// nowa konfiguracja: podpowiedzi z pliku moda (np. „Renault Nostalgia”), ale dodawana tylko świadomie
	async function addConfig(v) {
		const listId = 'cfg-opts-' + v.key;
		const used = new Set((v.configs || []).map(c => c.name));
		const opts = (v.options || []).filter(o => !used.has(o));
		const inp = h('input', { type: 'text', list: listId, placeholder: 'np. Renault Nostalgia', autofocus: true });
		const ok = await new Promise(res => { let done = false; const mm = openModal([
			h('h2', { text: `Nowa konfiguracja: ${v.brand} ${v.name}` }),
			h('p', { text: 'Dodaj tylko wersję, która wyraźnie zmienia wygląd i ma własne rendery obrotu (np. inna marka, malowanie, kabina). Na stronie pokaże się dopiero po wgraniu obrotu 3D i opublikowaniu.' }),
			h('div', { class: 'field' }, h('label', { text: 'Nazwa konfiguracji' }), inp, h('datalist', { id: listId }, opts.map(o => h('option', { value: o })))),
			opts.length ? h('div', { class: 'cfg-chips' }, h('small', { class: 'muted', text: 'Podpowiedzi z pliku moda (kliknij, żeby wybrać):' }), opts.slice(0, 24).map(o => h('button', { type: 'button', class: 'btn ghost small', onclick: () => { inp.value = o; inp.focus(); } }, o))) : null,
			h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { done = true; mm.close(); res(false); } }, 'Anuluj'), h('button', { class: 'btn primary', onclick: () => { if (!inp.value.trim()) { inp.focus(); return; } done = true; mm.close(); res(true); } }, 'Dodaj konfigurację'))], { onClose: () => { if (!done) res(false); } }); });
		if (!ok) return;
		const name = inp.value.trim();
		(v.configs ||= []).push({ key: vslug(`${v.key} ${name}`), name, spin: null });
		saveDraft(); draw();
		toast(`Dodano konfigurację „${name}”. Teraz wgraj do niej obrót 3D.`, 'ok');
	}

	async function importSpin(v, list) { // v = pojazd albo jego konfiguracja (ma własny klucz i własny obrót)
		const json = list.find(f => /\.json$/i.test(f.name));
		let meta = {}; if (json) { try { meta = JSON.parse(await json.text()); } catch (_) { /* bez pliku opisu */ } }
		const byAngle = new Map();
		for (const f of list) { const a = angleOf(f.name); if (a == null) continue; if (!byAngle.has(a) || /\.png$/i.test(f.name)) byAngle.set(a, f); }
		const angles = [...byAngle.keys()].sort((a, b) => a - b);
		if (angles.length < 4) { toast('Nie znaleziono klatek obrotu. Pliki muszą się kończyć na _000.png, _015.png … (np. ursus-1614_000.png).', 'err'); return; }
		if (meta && (meta.frames || meta.klatki) && +(meta.frames || meta.klatki) !== angles.length) toast(`Uwaga: w pliku .json jest ${meta.frames || meta.klatki} klatek, a w folderze ${angles.length}.`, 'warn');
		const path = `images/vehicles/spin/${v.key}-${Math.random().toString(36).slice(2, 7)}/`;
		// im więcej klatek, tym mniejsze (360 klatek po 1° waży wtedy ok. 15 MB zamiast ~40 MB)
		const [size, q] = angles.length <= 48 ? [1200, .84] : angles.length <= 120 ? [1000, .8] : [800, .78];
		const out = []; let preview = '';
		const m = openModal([h('h2', { text: 'Przygotowywanie obrotu 3D' }), h('p', { class: 'wm-progress', text: `0 / ${angles.length}` })]);
		try {
			const { logo } = await wmAssets();
			for (const [i, a] of angles.entries()) {
				const bm = await createImageBitmap(byAngle.get(a));
				const k = Math.min(1, size / Math.max(bm.width, bm.height));
				const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k);
				const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bm, 0, 0, cv.width, cv.height); bm.close && bm.close();
				const lw = Math.round(cv.width * .15), lh = Math.round(logo.height * lw / logo.width), mg = Math.round(cv.width * .02);
				ctx.globalAlpha = .85; ctx.drawImage(logo, cv.width - lw - mg, cv.height - lh - mg, lw, lh); ctx.globalAlpha = 1;
				const blob = await new Promise(r => cv.toBlob(r, 'image/webp', q));
				const buf = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let j = 0; j < buf.length; j += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(j, j + 0x8000));
				out.push({ path: path + angleName(a) + '.webp', base64: btoa(bin) });
				if (a === nearestAngle(angles, 45)) preview = cv.toDataURL('image/webp', .8);
				m.el.querySelector('.wm-progress').textContent = `${i + 1} / ${angles.length}`;
			}
		} catch (e) { m.close(); toast('Nie udało się przetworzyć klatek: ' + e.message, 'err'); return; }
		m.close();
		const dir = String(meta.direction ?? meta.kierunek ?? '').toLowerCase();
		S.uploads.set(path, { files: out, preview }); await idb.put(path, { files: out, preview });
		v.spin = { path, angles, reverse: ['cw', 'clockwise', 'zgodnie', 'right', 'prawo', '-1'].includes(dir) };
		saveDraft(); draw();
		toast(`Obrót 3D gotowy: ${angles.length} klatek. Sprawdź w podglądzie i opublikuj.`, 'ok');
	}
	async function importModFiles(list, target = null) {
		let parsed;
		try { parsed = await readModVehicles(list); } catch (e) { toast(e.message, 'err'); return; }
		if (!parsed.vehicles.length) { toast('W tych plikach nie ma pojazdów (szukam plików XML z <vehicle> i <storeData>).', 'err'); return; }
		if (target) return updateMod(target, parsed);
		const groups = modChoices(), mods = groups.flatMap(g => g[1]);
		const sel = h('select', {}, groups.map(([author, list]) => h('optgroup', { label: author }, list.map(([id, t]) => h('option', { value: id, text: t })))));
		const guess = mods.find(([, t]) => parsed.vehicles.some(v => t.toLowerCase().includes(v.name.toLowerCase()))); if (S.vehTarget && mods.some(m => m[0] === S.vehTarget)) sel.value = S.vehTarget; else if (guess) sel.value = guess[0];
		S.vehTarget = null;
		const ok = await new Promise(res => { let done = false; const mm = openModal([h('h2', { text: `Znaleziono ${parsed.vehicles.length} pojazdów` }),
			h('p', { text: parsed.vehicles.map(v => `${v.brand} ${v.name}`).join(', ') }), h('div', { class: 'field' }, h('label', { text: 'Do którego moda na stronie należą?' }), sel),
			h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { done = true; mm.close(); res(false); } }, 'Anuluj'), h('button', { class: 'btn primary', onclick: () => { done = true; mm.close(); res(true); } }, 'Dodaj'))], { onClose: () => { if (!done) res(false); } }); });
		if (!ok) return;
		if (vehCount(sel.value)) return updateMod(sel.value, parsed); // mod ma już pojazdy: to aktualizacja, nic nie może zniknąć bez pytania
		all()[sel.value] = { zip: parsed.zip || '', vehicles: parsed.vehicles };
		saveDraft(); bar.clear(); const nt = parsed.vehicles.filter(v => v.thumb).length; toast(nt ? `Dodano pojazdy (${parsed.vehicles.length}) z ikonami ze sklepu (${nt}).` : 'Dodano pojazdy. Ikon sklepu nie znaleziono — miniatury pojawią się po wgraniu obrotu 3D.', 'ok');
	}
	const iconData = async path => {
		const u = S.uploads.get(path); if (u) return u.files[0].base64;
		try { const b = new Uint8Array(await (await fetch('../' + path)).arrayBuffer()); let bin = ''; for (let j = 0; j < b.length; j += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(j, j + 0x8000)); return btoa(bin); } catch (_) { return null; }
	};
	// nowa wersja pliku moda: najpierw pokazuje, co się zmieni, a o pojazdy, których nie ma w nowym pliku, pyta
	async function updateMod(id, parsed) {
		const prev = all()[id], fresh = parsed.vehicles, plan = planUpdate(prev?.vehicles || [], fresh), { pairs, added, missing } = plan;
		const full = v => `${v.brand} ${v.name}`.trim();
		const guess = missing.length === 1 && added.length === 1 ? '0' : 'keep'; // jeden zniknął i jeden doszedł: najpewniej zmiana nazwy
		const sels = missing.map(o => { const s = h('select', { 'aria-label': `Co zrobić z: ${full(o)}` },
			h('option', { value: 'keep', text: 'Zostaw na liście' }), added.map((f, i) => h('option', { value: String(i), text: `To teraz „${full(f)}”` })), h('option', { value: 'drop', text: 'Usuń z listy' })); s.value = guess; return s; });
		const names = (label, list) => list.length ? h('p', {}, h('b', { text: `${label} (${list.length}): ` }), list.map(full).join(', ')) : null;
		const same = new Set(); // ikony co do bajta takie same jak dotychczas: zostaje stary plik
		for (const [o, f] of pairs) if (f.thumb && o.thumb && await iconData(o.thumb) === await iconData(f.thumb)) { f.thumb = o.thumb; same.add(f); }
		const pic = v => h('span', { class: 'th' }, vehSrc(v) ? h('img', { src: vehSrc(v), alt: '' }) : h('span', { text: 'brak' }));
		const iconRows = pairs.map(([o, f]) => h('div', { class: 'veh-icon' }, pic(o), h('span', { text: '→' }), pic(o.ownIcon || !f.thumb ? o : f),
			h('div', {}, h('b', { text: full(o) }), h('small', { class: 'muted', text: o.ownIcon ? 'Zostaje Twoja własna ikona' : !f.thumb ? 'W pliku nie ma ikony, zostaje poprzednia' : `${same.has(f) ? 'Taka sama jak dotychczas' : 'Nowa'}: ${parsed.icons.get(f) || ''}` }))));
		const ok = await new Promise(res => { let done = false; const mm = openModal([h('h2', { text: `Aktualizacja: ${modTitle(id)}` }),
			h('p', { class: 'muted', text: parsed.zip && prev?.zip && parsed.zip !== prev.zip ? `Plik: ${parsed.zip} (poprzednio ${prev.zip})` : `Plik: ${parsed.zip || 'XML'}` }),
			pairs.length ? null : h('div', { class: 'banner warn' }, h('span', { text: 'Żaden pojazd z tego pliku nie pasuje nazwą do obecnej listy. Sprawdź, czy to na pewno plik tego moda.' })),
			names('Odświeżone', pairs.map(p => p[0])), names('Nowe', added),
			iconRows.length ? h('div', { class: 'veh-icons' }, h('b', { text: 'Ikony sklepowe (było → będzie)' }), iconRows, h('small', { class: 'muted', text: 'Jeśli ikona jest stara, w tym pliku .zip nadal jest stary obrazek. Własną wgrasz przyciskiem „Ikona” przy pojeździe.' })) : null,
			missing.length ? h('div', { class: 'field veh-missing' }, h('label', { text: 'Nie ma ich w nowym pliku. Co z nimi zrobić?' }), missing.map((o, i) => h('div', { class: 'row-inline' }, h('span', { text: full(o) + (o.spin || o.configs?.some(c => c.spin) ? ' (ma 3D)' : '') }), sels[i]))) : null,
			h('p', { class: 'muted', text: 'Obrót 3D, własne nazwy, konfiguracje i ukrycie zostają bez zmian. Plik do pobrania dla graczy nadal aktualizujesz na KingMods.' }),
			h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { done = true; mm.close(); res(false); } }, 'Anuluj'), h('button', { class: 'btn primary', onclick: () => { done = true; mm.close(); res(true); } }, 'Aktualizuj'))], { onClose: () => { if (!done) res(false); } }); });
		if (!ok) return;
		const before = prev && clone(prev);
		all()[id] = { ...prev, zip: parsed.zip || prev?.zip || '', vehicles: applyUpdate(fresh, plan, sels.map(s => s.value)) };
		saveDraft(); bar.clear(); showVeh(id);
		toast(`Zaktualizowano „${modTitle(id)}”. Sprawdź w podglądzie i kliknij „Opublikuj”.`, 'ok', before && { label: 'Cofnij', fn: () => { all()[id] = before; saveDraft(); if (listEl.isConnected) draw(); } });
	}
	draw();
}

/* ikona sklepu z moda (store_*.dds albo .png): przycięta do pojazdu, 360 px, WebP — jak w scripts/vehicles.py */
async function storeIcon(files, imagePath, key) {
	if (!imagePath) return null;
	const k = pickIcon([...files.keys()].filter(x => x.startsWith('bin:')), imagePath); if (!k) return null;
	const buf = await files.get(k)();
	let cv;
	if (k.endsWith('.dds')) { const im = decodeDDS(buf); cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; cv.getContext('2d').putImageData(new ImageData(im.data, im.width, im.height), 0, 0); }
	else { const bm = await createImageBitmap(new Blob([buf], { type: 'image/png' })); cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height; cv.getContext('2d').drawImage(bm, 0, 0); }
	// przycięcie przezroczystych brzegów
	const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
	for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
	if (x1 < 0) return null;
	const w = x1 - x0 + 1, hgt = y1 - y0 + 1, sc = Math.min(1, 360 / Math.max(w, hgt));
	const out = document.createElement('canvas'); out.width = Math.round(w * sc); out.height = Math.round(hgt * sc);
	const ctx = out.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(cv, x0, y0, w, hgt, 0, 0, out.width, out.height);
	const blob = await new Promise(r => out.toBlob(r, 'image/webp', .86));
	const u8 = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let j = 0; j < u8.length; j += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(j, j + 0x8000));
	const path = `images/vehicles/${key}-${Math.random().toString(36).slice(2, 7)}.webp`, preview = out.toDataURL('image/webp', .86);
	S.uploads.set(path, { files: [{ path, base64: btoa(bin) }], preview }); await idb.put(path, { files: [{ path, base64: btoa(bin) }], preview });
	return { path, file: k.slice(4) };
}
/* czytanie modów w przeglądarce: ZIP (bez bibliotek, DecompressionStream) albo luźne pliki XML */
async function unzip(file) {
	const b = new Uint8Array(await file.arrayBuffer()), dv = new DataView(b.buffer);
	let e = b.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
	if (e < 0) throw new Error('To nie jest poprawny plik .zip.');
	const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = new Map();
	for (let i = 0; i < n; i++) {
		const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
		const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nlen));
		const raw = async () => {
			const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = b.subarray(start, start + csize);
			if (method === 0) return data.slice().buffer;
			return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
		};
		if (/\.xml$/i.test(name)) out.set(name.toLowerCase(), async () => new TextDecoder().decode(await raw()));
		else if (/\.(dds|png)$/i.test(name)) out.set('bin:' + name.toLowerCase(), raw); // ikony sklepu
		p += 46 + nlen + xlen + clen;
	}
	return out;
}
async function readModVehicles(list) {
	const files = new Map(); let zipName = '';
	for (const f of list) {
		if (/\.zip$/i.test(f.name)) { zipName = f.name; for (const [k, fn] of await unzip(f)) files.set(k, fn); }
		else if (/\.xml$/i.test(f.name)) files.set((f.webkitRelativePath || f.name).toLowerCase().split('/').slice(-1)[0], () => f.text());
		else if (/\.(dds|png)$/i.test(f.name)) files.set('bin:' + (f.webkitRelativePath || f.name).toLowerCase(), () => f.arrayBuffer());
	}
	const xml = t => new DOMParser().parseFromString(t.replace(/^\uFEFF/, ''), 'application/xml');
	const md = files.get('moddesc.xml') ? xml(await files.get('moddesc.xml')()) : null;
	const l10n = {}; md?.querySelectorAll('l10n text').forEach(t => { l10n[t.getAttribute('name')] = t.querySelector('en')?.textContent?.trim() || t.textContent.trim(); });
	const tr = s => (s || '').startsWith('$l10n_') ? (l10n[s.slice(6)] || s) : (s || '');
	let names = md ? [...md.querySelectorAll('storeItems storeItem')].map(si => (si.getAttribute('xmlFilename') || '').replace(/\\/g, '/').toLowerCase()) : [];
	const find = n => files.get(n) || files.get(n.split('/').slice(-1)[0]);
	if (!names.length) names = [...files.keys()].filter(k => k !== 'moddesc.xml');
	const vehicles = [], icons = new Map(); // icons: pojazd -> plik ikony w modzie
	for (const n of names) {
		const get = find(n); if (!get) continue;
		const doc = xml(await get()); const root = doc.documentElement;
		if (!root || root.nodeName !== 'vehicle') continue;
		const sd = root.querySelector(':scope > storeData'); if (!sd) continue;
		// <name> bywa wielojęzyczny (<name><en>…</en><de>…</de></name>) — bierzemy jedną wersję, a nie wszystkie sklejone
		const q = s => { const el = sd.querySelector(s); if (!el) return ''; const kid = el.children.length ? (el.querySelector(':scope > en') || el.querySelector(':scope > pl') || el.children[0]) : el; return (kid.textContent || '').trim().split(/\s*\n\s*/)[0]; };
		const brandRaw = q(':scope > brand'), brand = BRANDS[brandRaw] || (brandRaw ? brandRaw.replace(/_+/g, ' ').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()) : '');
		const name = tr(q(':scope > name'));
		const models = [];
		root.querySelectorAll('motorized > motorConfigurations > motorConfiguration').forEach(c => { const nm = tr(c.getAttribute('name') || ''); const hp = c.getAttribute('hp'); if (nm && !models.some(x => x.name === nm)) models.push({ name: nm, ...(hp ? { hp: Math.round(+hp) } : {}) }); });
		const options = [];
		root.querySelectorAll('*').forEach(el => { if (/^design\d*Configuration$/.test(el.nodeName)) { const nm = tr(el.getAttribute('name') || ''); if (nm && !nm.startsWith('$') && nm !== name && !options.includes(nm)) options.push(nm); } });
		const key = vslug(`${brand} ${name}`);
		const icon = await storeIcon(files, q(':scope > image'), key).catch(e => { console.warn('ikona sklepu', e); return null; });
		vehicles.push({ key, brand, name, category: q(':scope > category'), power: +q('specs > power') || null, maxSpeed: +q('specs > maxSpeed') || null, models, thumb: icon?.path || null, spin: null, options, configs: [] });
		if (icon) icons.set(vehicles[vehicles.length - 1], icon.file);
	}
	return { zip: zipName, vehicles, icons };
}

/* ================================================================ widok listy */
/* ================================================================ Najnowsze projekty: dodawanie z KingMods / ModsFire */
// Wybierasz swój mod z listy albo wklejasz link z KingMods lub ModsFire — kafelek wypełnia się sam
// (tytuł, opis, zdjęcie, wersja, data) i prowadzi do strony moda u nas (mod-<id>.html), gdzie jest pobieranie.
async function projectFromMod(sec, redraw) {
	if (!S.live) S.live = await loadLive();
	const mods = Object.values(S.live?.mods || {}).filter(m => m.title).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
	const used = new Set((getPath(S.draft.site, sec.path) || []).map(p => (/^mod-(\d+)\.html/.exec(p.url || '') || [])[1] || kmId(p.url)).filter(Boolean));
	const fmtD = d => d ? d.slice(0, 10).split('-').reverse().join('.') : '';
	const host = m => /modsfire/i.test(m.download || '') ? 'ModsFire' : 'KingMods';
	const list = h('div', { class: 'pick-list' });
	const note = h('p', { class: 'desc' });
	const link = h('input', { type: 'url', class: 'grow', placeholder: 'albo wklej link: https://www.kingmods.net/… lub https://modsfire.com/…' });
	const search = h('input', { type: 'search', class: 'grow', placeholder: 'Szukaj moda…' });
	let m;
	const add = async mod => {
		note.textContent = 'Przygotowuję kafelek…';
		// opis: pierwsze zdania opisu moda (PL i EN), bez list i pustych linii
		let D = null; try { D = JSON.parse((await S.gh.readText(`content/mods/${mod.id}.json`)).text); } catch (_) { }
		const lead = t => { const x = String(t || '').split(/\n\s*\n/).map(v => v.replace(/\s+/g, ' ').trim()).find(v => v.length > 25 && !/^[-•*]/.test(v)) || ''; if (x.length <= 200) return x; const cut = x.slice(0, 200); const dot = cut.lastIndexOf('. '); return (dot > 80 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '') + '…'); };
		const pl = lead(D?.description?.pl) || lead(D?.description?.en), en = lead(D?.description?.en) || pl;
		const upd = (mod.versions || 1) > 1 || (mod.first && mod.date && mod.first.slice(0, 10) !== mod.date.slice(0, 10));
		const tag = `${fmtD(mod.date)} · ${host(mod)}`;
		const item = { status: upd ? 'upd' : 'new', tag: { pl: tag, en: tag }, title: { pl: mod.title, en: mod.title }, text: { pl, en },
			image: mod.image || '', imageLabel: { pl: '', en: '' }, chip: { pl: mod.version ? 'v' + mod.version : '', en: mod.version ? 'v' + mod.version : '' },
			button: { pl: 'Szczegóły i pobieranie', en: 'Details and download' }, url: `mod-${mod.id}.html`, primary: true, visible: true };
		getPath(S.draft.site, sec.path).unshift(item);
		saveDraft(); m.close(); redraw();
		toast(`Dodano „${mod.title}” na początek projektów. Sprawdź opis i kliknij „Opublikuj”.`);
		editItem(sec, 0);
	};
	const draw = () => {
		const q = search.value;
		const rows = mods.filter(x => matchQ(q, x.title, x.categoryEn, x.version)).slice(0, 60);
		list.replaceChildren(...(rows.length ? rows.map(x => h('button', { class: 'pick' + (used.has(String(x.id)) ? ' used' : ''), onclick: () => add(x) },
			h('img', { src: x.image || '', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
			h('span', {}, h('b', { text: x.title }), h('small', { text: [fmtD(x.date), x.version ? 'v' + x.version : '', host(x), used.has(String(x.id)) ? 'już jest w projektach' : ''].filter(Boolean).join(' · ') })))) : [h('p', { class: 'desc', text: 'Nic nie pasuje.' })]));
	};
	search.addEventListener('input', draw);
	const fromLink = () => {
		const u = link.value.trim(); if (!u) return;
		const id = kmId(u);
		const hit = id ? mods.find(x => String(x.id) === String(id)) : mods.find(x => x.download && (x.download === u || u.startsWith(x.download) || x.download.startsWith(u.replace(/[?#].*$/, ''))));
		if (hit) return add(hit);
		note.textContent = /modsfire/i.test(u) ? 'Nie znam tego linku ModsFire — żaden mod na KingMods go nie używa. Dodaj projekt ręcznie („Dodaj projekt”) i wklej link w polu „Link przycisku”.' : 'Nie znalazłem tego moda wśród Twoich modów z KingMods. Jeśli jest nowy, bot dociągnie go w ciągu pół godziny — spróbuj wtedy jeszcze raz.';
	};
	m = openModal([
		h('h2', { text: 'Dodaj projekt z KingMods / ModsFire' }),
		h('p', { class: 'desc', text: 'Kliknij mod — kafelek w „Co nowego na farmie” wypełni się sam (tytuł, opis, zdjęcie, wersja, data) i będzie prowadził do strony moda u nas, gdzie jest pobieranie. Usuwasz go ikoną kosza na liście projektów.' }),
		h('div', { class: 'toolbar' }, link, h('button', { class: 'btn primary', onclick: fromLink }, 'Dodaj z linku')),
		h('div', { class: 'toolbar' }, search),
		note, list], { wide: true });
	draw(); search.focus();
}

function listView(c, sec) {
	const arr = () => getPath(S.draft.site, sec.path);
	const baseSet = new Set((getPath(S.base.site, sec.path) || []).map(x => JSON.stringify(x)));
	const head = [h('h1', { text: sec.label }), h('p', { class: 'desc', text: sec.desc })];
	const bar = sec.searchable ? filterBar(sec.id, 'Szukaj: nazwa, twórca, marka, numer moda…', [['who', 'Wszyscy twórcy', 'Twórca'], ['cat', 'Wszystkie kategorie', 'Kategoria'], ['state', 'Każdy stan', 'Stan'], ['d3', 'Pojazdy i 3D', 'Pojazdy i 3D']], MOD_SORTS, () => draw()) : null;
	const toolbar = h('div', { class: 'toolbar' },
		sec.fixed ? null : h('button', { class: 'btn primary', onclick: () => { if (bar && isActive(bar.f)) bar.clear(); editItem(sec, -1); } }, svgEl('plus'), sec.addLabel),
		sec.id === 'projects' ? h('button', { class: 'btn', onclick: () => projectFromMod(sec, () => draw()) }, svgEl('upload'), 'Dodaj z KingMods / ModsFire') : null,
		sec.multiUpload ? h('label', { class: 'btn' }, svgEl('upload'), 'Wgraj kilka zdjęć naraz', h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: e => multiUpload(sec, e.target.files) })) : null,
		h('span', { class: 'grow' }),
		sec.sorters ? h('select', { 'aria-label': 'Ustaw kolejność na stronie', onchange: e => { const s = sec.sorters.find(x => x[0] === e.target.value); if (s) { arr().sort(s[2]); saveDraft(); draw(); toast('Posortowano. Kolejność zmieni się na stronie po opublikowaniu.'); } e.target.value = ''; } }, h('option', { value: '', text: 'Ustaw kolejność na stronie…' }), sec.sorters.map(s => h('option', { value: s[0], text: s[1] }))) : null);
	const listEl = h('div');
	const partnerEl = h('div'), dupEl = h('div');
	c.replaceChildren(...head, sec.id === 'mods' ? liveBanner() || '' : '', dupEl, toolbar, bar?.el || '', listEl, partnerEl);
	let dragFrom = -1;
	function draw() {
		const items = arr();
		let order = items.map((it, i) => i), filtered = false;
		if (bar) {
			const { own, partners } = modFacts(), all = [...own, ...partners.flatMap(p => p.rows)], f = bar.f;
			bar.fill({ who: countOptions(all.map(x => x.who)), cat: catOptions(all), state: MOD_STATES, d3: MOD_3D });
			filtered = isActive(f);
			order = sortRows(own.map((x, i) => ({ ...x, i })).filter(x => modPass(x, f)), f.sort).map(x => x.i);
			bar.info(`Pasuje ${all.filter(x => modPass(x, f)).length} z ${all.length} modów. To tylko widok, kolejność na stronie się nie zmienia.`);
			partnerEl.replaceChildren(partnerModsBox(partners, f)); dupEl.replaceChildren(dupBanner() || '');
			if (filtered && !order.length && items.length) { listEl.replaceChildren(f.who && f.who !== 'Siemanek' ? '' : h('div', { class: 'empty', text: 'Żaden Twój mod nie pasuje.' })); return; }
		}
		if (!items.length) { listEl.replaceChildren(sec.fixed ? h('div', { class: 'empty', text: 'Jeszcze nic tu nie ma.' }) : h('div', { class: 'empty' }, 'Jeszcze nic tu nie ma. Kliknij „', sec.addLabel, '”.')); return; }
		if (sec.grid) {
			// galeria: ta sama kolejność co na stronie (od najnowszego pliku), więc bez ręcznego przesuwania
			const byDate = sec.id === 'gallery';
			if (byDate) order.sort((a, b) => (items[b].taken || '').localeCompare(items[a].taken || '') || a - b);
			listEl.replaceChildren(h('div', { class: 'grid-items' }, order.map(i => { const it = items[i]; return h('div', { class: 'tile' + (baseSet.has(JSON.stringify(it)) ? '' : ' new-item') },
				h('button', { class: 'th tile-btn', onclick: () => editItem(sec, i), 'aria-label': 'Edytuj' }, thumb(it.image, 'th')),
				h('div', { class: 'bot' }, h('span', { text: sec.itemTitle(it), title: (sec.itemMeta(it) || []).join(' · ') }), byDate ? null : icoBtn('up', 'Przesuń wcześniej', () => move(i, -1), 'btn ghost icon small'), icoBtn('edit', 'Edytuj', () => editItem(sec, i), 'btn ghost icon small'), icoBtn('trash', 'Usuń', () => removeItem(sec, i), 'btn ghost icon small'))); })));
			return;
		}
		listEl.replaceChildren(h('div', { class: 'items' }, order.map(i => {
			const it = items[i];
			const isNew = !baseSet.has(JSON.stringify(it));
			const row = h('div', { class: 'item' + (it.visible === false ? ' hidden-item' : '') + (isNew ? ' changed-item' : ''), draggable: filtered ? 'false' : 'true' },
				filtered ? h('span') : h('span', { class: 'grip', title: 'Przeciągnij, żeby zmienić kolejność', text: '⋮⋮' }),
				sec.itemThumb ? thumb(sec.id === 'mods' ? liveThumb(it.image, liveOf(it)?.image) : sec.itemThumb(it)) : h('span'),
				h('div', { class: 'tt' }, h('b', { text: sec.itemTitle(it) }), h('div', { class: 'meta' }, (sec.itemMeta(it, sec.id === 'mods' ? liveOf(it) : null) || []).map(m => h('span', { text: m })), sec.id === 'mods' ? mergeMeta(kmId(it.url)) : null, sec.id === 'mods' && kmId(it.url) && S.draft.site.modding.modEdits?.[kmId(it.url)] ? h('span', { text: '✎ zmieniona strona moda' }) : null, isNew ? h('span', { text: '✎ zmienione — nieopublikowane' }) : null)),
				h('div', { class: 'acts' },
					filtered ? null : [icoBtn('up', 'Przesuń wyżej', () => move(i, -1)), icoBtn('down', 'Przesuń niżej', () => move(i, 1))],
					sec.fixed ? null : icoBtn('copy', 'Duplikuj', () => { const cp = clone(it); delete cp.auto; if (cp.title && typeof cp.title === 'string') cp.title += ' (kopia)'; items.splice(i + 1, 0, cp); saveDraft(); draw(); editItem(sec, i + 1); }),
					sec.quickHide ? h('label', { class: 'switch', title: it.visible === false ? 'Ukryty na stronie — kliknij, żeby pokazać' : 'Widoczny na stronie — kliknij, żeby ukryć' },
						h('input', { type: 'checkbox', checked: it.visible !== false, 'aria-label': `Widoczny na stronie: ${sec.itemTitle(it)}`, onchange: e => {
							it.visible = e.target.checked; saveDraft(); draw();
							toast(it.visible ? `„${sec.itemTitle(it)}” znowu widoczny. Kliknij „Opublikuj”.` : `Ukryto „${sec.itemTitle(it)}”${sec.fixed ? '' : ' i wszystko, co z nim związane (karta, mody na liście, statystyki)'}. Kliknij „Opublikuj”.`, 'ok');
						} }), h('span', { class: 'track' }), h('span', { class: 'lbl', text: it.visible === false ? 'Ukryty' : 'Widoczny' })) : null,
					sec.id === 'mods' && kmId(it.url) ? vehBtn(kmId(it.url)) : null,
					sec.id === 'mods' ? (mergeInfo(kmId(it.url)).into ? h('button', { class: 'btn small', onclick: () => unmerge(kmId(it.url)) }, 'Rozłącz') : mergeBtn({ id: kmId(it.url), title: sec.itemTitle(it), own: true, entry: it, url: it.url })) : null,
					sec.fixed ? null : h('button', { class: 'btn small', onclick: () => editItem(sec, i) }, svgEl('edit'), 'Edytuj'),
					sec.fixed ? null : icoBtn('trash', 'Usuń', () => removeItem(sec, i))));
			row.addEventListener('dragstart', e => { dragFrom = i; row.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
			row.addEventListener('dragend', () => row.classList.remove('dragging'));
			row.addEventListener('dragover', e => { e.preventDefault(); row.classList.add('drop-before'); });
			row.addEventListener('dragleave', () => row.classList.remove('drop-before'));
			row.addEventListener('drop', e => { e.preventDefault(); row.classList.remove('drop-before'); if (dragFrom < 0 || dragFrom === i) return; const [x] = items.splice(dragFrom, 1); items.splice(dragFrom < i ? i - 1 : i, 0, x); dragFrom = -1; saveDraft(); draw(); });
			if (!sec.fixed) row.addEventListener('dblclick', () => editItem(sec, i));
			return row;
		})));
	}
	function move(i, d) { const items = arr(); const j = i + d; if (j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]]; saveDraft(); draw(); }
	listView.redraw = draw;
	draw();
}
async function removeItem(sec, i) {
	const items = getPath(S.draft.site, sec.path), it = items[i];
	if (!(await confirmBox(`Usunąć „${sec.itemTitle(it)}”?`, 'Zniknie ze strony po opublikowaniu. Do tego czasu możesz to cofnąć.', { ok: 'Usuń', danger: true }))) return;
	items.splice(i, 1);
	const km = sec.id === 'mods' && S.live?.mods?.[kmId(it.url)] ? kmId(it.url) : null;
	const M = S.draft.site.modding;
	if (km && !(M.hiddenKingmods || []).includes(km)) (M.hiddenKingmods ||= []).push(km); // inaczej wróciłby sam z KingMods
	saveDraft(); listView.redraw?.();
	toast(`Usunięto „${sec.itemTitle(it)}”.`, '', { label: 'Cofnij', fn: () => { items.splice(i, 0, it); if (km) M.hiddenKingmods = M.hiddenKingmods.filter(x => x !== km); saveDraft(); listView.redraw?.(); } });
}
async function multiUpload(sec, files) {
	const items = getPath(S.draft.site, sec.path);
	files = [...files];
	let wm = false;
	if (sec.id === 'gallery') { wm = await wmDialog(files); if (!wm) return; }
	const photos = sec.id === 'photos'; if (photos) wm = { photo: true };
	let n = 0;
	for (const f of files) {
		try {
			toast(`Przygotowywanie zdjęcia ${++n}/${files.length}…`);
			const path = await addUpload(f, { watermark: wm });
			items.push(photos ? { image: path, caption: { pl: '', en: '' } } : { image: path, caption: niceCaption(f.name), ...(f.lastModified ? { taken: new Date(f.lastModified).toISOString() } : {}) });
		} catch (e) { toast(`${f.name}: ${e.message}`, 'err'); }
	}
	saveDraft(); listView.redraw?.();
	toast('Dodano zdjęcia. Popraw podpisy (kliknij zdjęcie), a potem opublikuj.', 'ok');
}
async function addUpload(file, opts = {}) {
	const r = await processImage(file, opts);
	S.uploads.set(r.path, { files: r.files, preview: r.preview });
	await idb.put(r.path, { files: r.files, preview: r.preview });
	(S.draft.images.images ||= {})[r.path] = r.entry;
	return r.path;
}

/* ================================================================ edycja elementu listy (szuflada) */
// ręcznie dodany wpis z linkiem do moda, który dodał się już sam: zostaje ręczny
function dropAuto(obj) { const id = kmId(obj.url), M = S.draft.site.modding; if (id) M.mods = M.mods.filter(m => m === obj || !m.auto || kmId(m.url) !== id); }
function editItem(sec, index) {
	const items = getPath(S.draft.site, sec.path);
	const isNew = index < 0;
	if (sec.id === 'mods' && !isNew && kmId(items[index]?.url)) return editOwnMod(sec, items[index]);
	if (sec.id === 'partners' && !isNew) return editPartner(sec, items[index]);
	const obj = isNew ? sec.newItem() : clone(items[index]);
	openDrawer({ sec, fields: sec.fields, obj, isNew, heading: isNew ? sec.addLabel : `Edycja: ${sec.itemTitle(obj)}`,
		commit: () => { if (isNew) items.unshift(obj); else items[index] = obj; if (sec.id === 'mods') dropAuto(obj); return isNew ? `Dodano „${sec.itemTitle(obj)}”. Kliknij „Opublikuj”, gdy skończysz.` : 'Zapisano. Kliknij „Opublikuj”, gdy skończysz.'; } });
}
/* ================================================================ pełny edytor moda: dane z KingMods widoczne w formularzu, do pliku strony trafiają tylko różnice */
const detailCache = new Map();
async function modDetails(id) {
	if (!id) return null;
	if (!detailCache.has(id)) { let D = null; try { D = JSON.parse((await S.gh.readText(`content/mods/${id}.json`)).text); } catch (_) { /* świeży mod — bot jeszcze nie pobrał szczegółów */ } detailCache.set(id, D); }
	return detailCache.get(id);
}
const okImg = u => /^https:\/\//.test(u || '') || /^images\/[\w./-]+$/.test(u || '');
const trimS = v => String(v ?? '').trim();
const liveAny = id => S.live?.mods?.[id] || Object.values(S.live?.partners || {}).map(p => p.mods?.[id]).find(Boolean) || null;
// strona moda: to, co widać teraz (dane z KingMods + wcześniejsze zmiany z panelu), i źródło do porównania przy zapisie
function pageStart(id, D) {
	const src = { description: { pl: D?.description?.pl || '', en: D?.description?.en || '' }, images: (D?.images || []).filter(okImg), videos: (D?.videos || []).filter(v => /^[\w-]{11}$/.test(v)), download: D?.download || '', credits: (D?.credits || []).join(', ') };
	const ed = (id && pageEdit(S.draft.site, id, D || {})) || {};
	return { src, val: { description: { pl: ed.description?.pl ?? src.description.pl, en: ed.description?.en ?? src.description.en }, images: [...(ed.images || src.images)], videos: [...(ed.videos || src.videos)], download: ed.download || src.download, credits: ed.credits ? ed.credits.join(', ') : src.credits } };
}
function pageCommit(id, src, val) {
	const M = S.draft.site.modding, E = {};
	const dp = trimS(val.description?.pl), de = trimS(val.description?.en), cp = dp && dp !== trimS(src.description.pl), ce = de && de !== trimS(src.description.en);
	if (cp || ce) E.description = { pl: cp ? dp : '', en: ce ? de : '' };
	const imgs = (val.images || []).filter(okImg);
	if (JSON.stringify(imgs) !== JSON.stringify(src.images)) E.images = { order: imgs, seen: src.images };
	const vids = (val.videos || []).filter(v => /^[\w-]{11}$/.test(v));
	if (JSON.stringify(vids) !== JSON.stringify(src.videos)) E.videos = { order: vids, seen: src.videos };
	if (/^https:\/\//.test(trimS(val.download)) && trimS(val.download) !== src.download) E.download = trimS(val.download);
	const cr = trimS(val.credits).split(',').map(trimS).filter(Boolean);
	if (cr.length && cr.join(', ') !== src.credits) E.credits = cr;
	if (Object.keys(E).length) (M.modEdits ||= {})[id] = E;
	else if (M.modEdits) { delete M.modEdits[id]; if (!Object.keys(M.modEdits).length) delete M.modEdits; }
}
const pageFields = (pg, D) => ({ k: '_page', t: 'group', label: 'Strona moda — pełny opis, zdjęcia, filmy, pobieranie', fields: [
	{ k: '_n', t: 'note', text: D ? 'To jest dokładnie to, co widać teraz na stronie moda i w jego podglądzie. Możesz poprawić opis, usunąć albo dodać zdjęcia, zmienić ich kolejność i link pobierania. Nowe zdjęcia, które twórca doda później na KingMods, i tak się pojawią.' : 'Bot nie pobrał jeszcze szczegółów tego moda z KingMods (zwykle trwa to do pół godziny), więc pola są puste. Możesz już dodać własny opis i zdjęcia.' },
	{ k: 'description', t: 'i18nArea', tall: true, label: 'Pełny opis', hint: '**tekst** = pogrubienie, pusta linia = nowy akapit. Puste pole = wraca opis z KingMods.', reset: () => clone(pg.src.description), resetLabel: '↺ opis z KingMods' },
	{ k: 'images', t: 'images', label: 'Zdjęcia', hint: 'Pierwsze zdjęcie jest główne (duże na górze strony moda). Bez żadnego zdjęcia pokaże się sama miniaturka.', reset: () => [...pg.src.images], resetLabel: '↺ zdjęcia z KingMods' },
	{ k: 'videos', t: 'videos', label: 'Filmy YouTube', hint: 'Jak na KingMods: filmy przypięte do moda, dowolnie wiele. Filmy z KingMods są tu od razu; nowe, które twórca doda tam później, też się pojawią. Pierwszy film jest na górze.', reset: () => [...pg.src.videos], resetLabel: '↺ filmy z KingMods' },
	{ k: 'download', t: 'url', label: 'Link pobierania', placeholder: 'https://modsfire.com/…', hint: 'Przycisk „Pobierz”. Puste pole = wraca link z KingMods.' },
	{ k: 'credits', t: 'text', label: 'Autorzy (credits)', hint: 'Po przecinku. Puste pole = wracają autorzy z KingMods.' },
] });
const cutDesc = t => String(t || '').replace(/\*\*?/g, '').replace(/\s+/g, ' ').trim().slice(0, 240);
/* karta „teraz na stronie”: miniaturka, liczby z KingMods, linki, połączone duplikaty */
function modInfoEl({ id, title, image, author, L, D }) {
	const mg = mergeInfo(id), fact = (k, v) => v == null || v === '' ? null : h('span', {}, h('small', { text: k }), h('b', { text: String(v) }));
	return h('div', { class: 'mod-info' }, thumb(image, 'th'),
		h('div', { class: 'mi-body' }, h('b', { class: 'mi-title', text: title }),
			h('div', { class: 'mi-facts' }, fact('Autor', author), fact('Kategoria na KingMods', L?.categoryEn), fact('Wersja', L?.version ? 'v' + L.version : null), fact('Pobrania', L?.downloads != null ? fmtNum(L.downloads) : null), fact('Ocena', L?.rating != null ? '★ ' + L.rating : null),
				fact('Aktualizacja', L?.date ? fmtDate(L.date.slice(0, 10)) : null), fact('Komentarze', D?.commentCount ?? null), fact('Pojazdy u nas', vehCount(id) || null)),
			mg.dups.length ? h('div', { class: 'mi-merge', text: `🔗 Połączony z duplikatem: ${mg.dups.map(x => `„${liveAny(x.from)?.title || 'mod ' + x.from}”${x.sum ? ` (+${fmtNum(liveAny(x.from)?.downloads || 0)} pobrań)` : ''}`).join(', ')}` }) : null,
			h('div', { class: 'mi-links' }, id ? h('a', { href: `../mod-${id}`, target: '_blank', rel: 'noopener', text: 'Strona moda u nas ↗' }) : null, L?.url ? h('a', { href: L.url, target: '_blank', rel: 'noopener noreferrer', text: 'KingMods ↗' }) : null)));
}
/* własny mod z KingMods: pola z listy + faktyczna zawartość strony moda */
async function editOwnMod(sec, item) {
	const id = kmId(item.url), D = await modDetails(id), L = S.live?.mods?.[id], pg = pageStart(id, D);
	const items = getPath(S.draft.site, sec.path), index = items.indexOf(item);
	if (index < 0) return;
	const obj = clone(item); obj._page = pg.val; obj.image = liveThumb(obj.image, L?.image);
	openDrawer({ sec, fields: [{ k: '_info', t: 'node', el: () => modInfoEl({ id, title: obj.title || L?.title, image: obj.image || L?.image, author: 'Siemanek', L, D }) }, ...sec.fields.map(f => f.kmOptional ? { ...f, required: false } : f), pageFields(pg, D)], obj, heading: `Edycja: ${sec.itemTitle(obj)}`,
		commit: () => { const v = obj._page; delete obj._page; pageCommit(id, pg.src, v);
			// po zmianie w panelu wpis jest już Twój: nazwa, opis i kategoria zostają, liczby dalej z KingMods, a „Nowość” wygasa sama
			if (obj.auto && !same(obj, item)) { delete obj.auto; if (obj.badge === item.badge) obj.badge = ''; }
			const i = items.indexOf(item); if (i >= 0) items[i] = obj; return 'Zapisano. Kliknij „Opublikuj”, gdy skończysz.'; } });
}
/* mod współtwórcy: formularz otwiera się z tym, co jest teraz na stronie (dane z KingMods + wcześniejsze zmiany); zapisują się tylko różnice.
   Mod „nowy z KingMods” (dodany przez bota) po zapisaniu zmian trafia na stałą listę twórcy — tam trzymane są jego ustawienia. */
async function editPartnerMod(pt, id, live) {
	const idOf = u => (/\/mods\/(\d+)/.exec(u || '') || [])[1];
	if (!(pt.mods || []).some(m => idOf(m.url) === id) && !live?.url) return toast('Brak danych tego moda z KingMods — spróbuj za chwilę.', 'err');
	const D = await modDetails(id), pg = pageStart(id, D);
	const E = (pt.mods || []).find(m => idOf(m.url) === id) || { url: live.url, title: '', visible: true };
	const auto = { title: live?.title || '', image: live?.image || '', description: { pl: cutDesc(pg.val.description.pl), en: cutDesc(pg.val.description.en) } };
	const hasOwnDesc = !!(E.description?.pl || E.description?.en);
	const obj = { ...clone(E), title: E.title || auto.title, image: E.image || auto.image, description: hasOwnDesc ? clone(E.description) : clone(auto.description), _page: pg.val };
	// etykiety „automatycznie” pokazują, co faktycznie wynika z KingMods
	const fresh = d => !!d && Date.now() - Date.parse(d) < 30 * 864e5;
	const autoBadge = (live?.versions > 1 && fresh(live?.date)) ? 'Aktualizacja' : fresh(live?.first || live?.date) ? 'Nowość' : 'brak';
	const autoCat = CAT_MAP[String(live?.categoryEn || '').toLowerCase()]?.[0] || live?.categoryEn || 'brak danych';
	const fields = PARTNER_MOD_FIELDS.map(f => f.k === '_cat' ? { ...f, autoLabel: `Z KingMods: ${autoCat}` } : f.k === 'badge' ? { ...f, options: f.options.map(([v, l]) => v === '' ? [v, `Automatycznie — teraz: ${autoBadge}`] : [v, l]) }
		: f.k === 'title' && E.title ? { ...f, reset: () => auto.title, resetLabel: '↺ nazwa z KingMods' } : f.k === 'description' && hasOwnDesc ? { ...f, reset: () => clone(auto.description), resetLabel: '↺ automatyczny' } : f);
	const vis = fields.findIndex(f => f.k === 'pinned');
	fields.splice(vis, 0, pageFields(pg, D));
	const name = obj.title || `Mod ${id}`;
	openDrawer({ sec: { id: 'partnermod' }, fields: [{ k: '_info', t: 'node', el: () => modInfoEl({ id, title: name, image: obj.image, author: pt.name, L: live, D }) }, ...fields], obj, heading: `Edycja: ${name} — ${pt.name}`,
		commit: () => {
			const v = obj._page; delete obj._page; pageCommit(id, pg.src, v);
			// do pliku strony trafia tylko to, co różni się od KingMods
			obj.title = trimS(obj.title) === trimS(auto.title) ? '' : trimS(obj.title);
			if (!obj.image || obj.image === auto.image) delete obj.image;
			const dp = trimS(obj.description?.pl), de = trimS(obj.description?.en);
			if ((!dp && !de) || (dp === auto.description.pl && de === auto.description.en)) delete obj.description; else obj.description = { pl: dp, en: de };
			if (!obj.badge) delete obj.badge;
			if (obj.category && !trimS(obj.category.pl)) delete obj.category;
			if (!obj.category) delete obj.filter;
			if (obj.pinned !== true) delete obj.pinned;
			const i = (pt.mods || []).findIndex(m => idOf(m.url) === id);
			if (i >= 0) pt.mods[i] = obj; else (pt.mods ||= []).push(obj);
			return `Zapisano „${obj.title || name}”. Kliknij „Opublikuj”, gdy skończysz.`;
		} });
}

/* ================================================================ łączenie duplikatów (ten sam mod opublikowany dwa razy; mod, który był najpierw u nas, a potem trafił na KingMods) */
const normTitle = t => String(t || '').toLowerCase().replace(/\bfs\s?25\b/g, ' ').replace(/\bv?\d+(?:\.\d+){2,}\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const titleSim = (a, b) => { const A = new Set(normTitle(a).split(' ').filter(Boolean)), B = new Set(normTitle(b).split(' ').filter(Boolean)); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / (A.size + B.size - n); };
function mergeInfo(id) {
	const M = S.draft.site.modding || {}, mg = mergesOf(M), into = id && mg.get(String(id))?.into || null;
	return { into, dups: id ? [...mg].filter(([, g]) => g.into === String(id)).map(([from, g]) => ({ from, sum: g.sum })) : [] };
}
// wszystkie pozycje, które można ze sobą łączyć: mody z numerem KingMods (moje z listy, współtwórców) i moje wpisy ręczne bez KingMods
function mergeUniverse() {
	const M = S.draft.site.modding || {}, out = [], seen = new Set();
	const put = o => { if (o.id) { if (seen.has(o.id)) return; seen.add(o.id); } out.push(o); };
	for (const m of M.mods || []) { const id = kmId(m.url), L = id && S.live?.mods?.[id]; put({ id, title: m.title || L?.title || '(bez nazwy)', image: liveThumb(m.image, L?.image), author: 'Siemanek', date: L?.date || m.date, downloads: L?.downloads ?? m.downloads, own: true, entry: m, url: m.url }); }
	for (const [author, list, pt] of modChoices().slice(1)) for (const [id, t] of list) { const L = liveAny(id), entry = (pt.mods || []).find(m => kmId(m.url) === id); put({ id, title: t, image: entry?.image || L?.image, author, date: L?.date, downloads: L?.downloads, pt, entry, url: entry?.url || L?.url }); }
	return out;
}
function unmerge(from) {
	const M = S.draft.site.modding; M.merges = (M.merges || []).filter(g => String(g.from) !== String(from)); if (!M.merges.length) delete M.merges;
	adopt(S.draft.site); saveDraft(); listView.redraw?.(); toast('Rozłączono — oba mody znowu są osobno (po opublikowaniu).', 'ok');
}
// X zostaje, Y znika. Oba mają numer KingMods → zapis połączenia; wpis ręczny (bez KingMods) po prostu wtapia się w mod z KingMods.
function doMerge(X, Y, sum) {
	const M = S.draft.site.modding, snap = JSON.stringify(M), has = d => !!(d?.pl || d?.en);
	const fold = (man, T) => { // man = wpis ręczny z mojej listy, T = mod z KingMods
		const dl = Number(man.entry.downloads) || 0;
		if (T.own && T.entry?.auto) { M.mods = M.mods.filter(m => m !== T.entry); man.entry.url = T.url; if (sum && dl) man.entry.extraDownloads = dl; return; } // wpis ręczny zastępuje mod dodany automatycznie z KingMods (zostaje opis, kategoria, miejsce na liście)
		let E = T.entry; if (!E) { E = { url: T.url, title: '', visible: true }; (T.pt.mods ||= []).push(E); }
		if (!has(E.description) && has(man.entry.description)) E.description = clone(man.entry.description);
		if (sum && dl) E.extraDownloads = (Number(E.extraDownloads) || 0) + dl;
		M.mods = (M.mods || []).filter(m => m !== man.entry);
	};
	if (X.id && Y.id) {
		M.merges = (M.merges || []).filter(g => String(g.from) !== Y.id && String(g.from) !== X.id);
		for (const g of M.merges) if (String(g.into) === Y.id) g.into = X.id; // duplikaty duplikatu przechodzą na mod, który zostaje
		M.merges.push({ into: X.id, from: Y.id, sum: !!sum });
		if (X.entry && !has(X.entry.description) && has(Y.entry?.description)) X.entry.description = clone(Y.entry.description);
	} else if (!X.id && Y.id) fold(X, Y);
	else if (X.id && !Y.id) fold(Y, X);
	else return toast('Żaden z tych wpisów nie ma linku do KingMods — nie ma czego łączyć. Usuń jeden z nich zwykłym koszem.', 'err');
	saveDraft(); listView.redraw?.();
	toast(`Połączono: „${Y.title}” jest teraz częścią „${X.title}”. Kliknij „Opublikuj”.`, 'ok', { label: 'Cofnij', fn: () => { S.draft.site.modding = JSON.parse(snap); saveDraft(); go(S.section); } });
}
function mergeDialog(X, preset = '') {
	const mg = mergesOf(S.draft.site.modding || {});
	const cand = mergeUniverse().filter(o => (o.id ? o.id !== X.id && !mg.has(o.id) : o.entry !== X.entry) && (X.id || o.id));
	const sumBox = h('input', { type: 'checkbox', checked: true });
	const search = h('input', { type: 'search', class: 'grow', placeholder: 'Szukaj duplikatu po nazwie, twórcy albo numerze z KingMods…', value: preset, autofocus: true });
	const list = h('div', { class: 'pick-list' }), merged = h('div');
	let m;
	const fmtD = d => d ? fmtDate(String(d).slice(0, 10)) : '';
	const drawMerged = () => { const info = mergeInfo(X.id); merged.replaceChildren(...(info.dups.length ? [h('h3', { text: 'Już połączone z tym modem' }), h('div', { class: 'items' }, info.dups.map(d => { const L = liveAny(d.from); return h('div', { class: 'item' }, h('span'), thumb(L?.image), h('div', { class: 'tt' }, h('b', { text: L?.title || `Mod ${d.from}` }), h('div', { class: 'meta' }, h('span', { text: `KingMods nr ${d.from}` }), d.sum ? h('span', { text: `+${fmtNum(L?.downloads || 0)} pobrań doliczone` }) : h('span', { text: 'pobrania nie są doliczane' }))), h('div', { class: 'acts' }, h('button', { class: 'btn small', onclick: () => { unmerge(d.from); m.close(); } }, 'Rozłącz'))); }))] : [])); };
	const draw = () => {
		const q = search.value.trim();
		const rows = cand.map(o => [o, titleSim(o.title, X.title)]).filter(([o]) => matchQ(q, o.title, o.author, o.id)).sort((a, b) => b[1] - a[1] || String(b[0].date || '').localeCompare(String(a[0].date || ''))).slice(0, 60);
		list.replaceChildren(...(rows.length ? rows.map(([o, sim]) => h('button', { class: 'pick', type: 'button', onclick: async () => {
			const what = X.id && o.id ? `„${o.title}” (${o.author}) zniknie z list i katalogu, jego stary adres będzie prowadził do „${X.title}”${sumBox.checked ? ', a pobrania obu się zsumują' : ''}. Połączenie można w każdej chwili cofnąć przyciskiem „Rozłącz”.`
				: `Wpis ręczny i mod z KingMods staną się jedną pozycją: zostanie link i dane z KingMods oraz Twój opis${sumBox.checked ? ', a pobrania wpisane ręcznie doliczą się do tych z KingMods' : ''}. Tego połączenia nie da się potem rozłączyć (jest tylko „Cofnij” zaraz po kliknięciu).`;
			if (!(await confirmBox(`Połączyć z „${X.title}”?`, what, { ok: 'Połącz' }))) return;
			doMerge(X, o, sumBox.checked); m.close();
		} },
			h('img', { src: srcFor(o.image) || '', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
			h('span', {}, h('b', { text: o.title }), h('small', { text: [o.author, fmtD(o.date), o.downloads != null ? `⬇ ${fmtNum(o.downloads)}` : '', o.id ? `KingMods nr ${o.id}` : 'wpis ręczny (bez KingMods)', sim >= .6 ? '★ podobna nazwa' : ''].filter(Boolean).join(' · ') })))) : [h('p', { class: 'desc', text: 'Nic nie pasuje.' })]));
	};
	search.addEventListener('input', draw);
	m = openModal([
		h('h2', { text: `Połącz duplikat z: ${X.title}` }),
		h('p', { class: 'desc', text: X.id ? 'Ten mod zostaje. Kliknij jego duplikat (np. ten sam mod wrzucony drugi raz albo wpis dodany ręcznie, zanim mod trafił na KingMods) — zniknie z list, a jego adres przekieruje tutaj.' : 'Ten wpis dodałeś ręcznie, bez KingMods. Kliknij ten sam mod na KingMods — oba staną się jedną pozycją z Twoim opisem i danymi z KingMods.' }),
		merged,
		h('label', { class: 'switch merge-sum' }, sumBox, 'Zsumuj pobrania obu'),
		h('div', { class: 'toolbar' }, search),
		list], { wide: true });
	drawMerged(); draw();
}
const mergeBtn = X => icoBtn('merge', 'Połącz z duplikatem (ten sam mod opublikowany dwa razy)', () => mergeDialog(X));
// opis połączeń w wierszu listy
function mergeMeta(id) {
	const info = mergeInfo(id), out = [];
	if (info.into) out.push(h('span', { text: `🔗 dołączony do „${liveAny(info.into)?.title || 'mod ' + info.into}” — nie pokazuje się osobno` }));
	if (info.dups.length) out.push(h('span', { text: `🔗 zawiera ${info.dups.length === 1 ? 'duplikat' : info.dups.length + ' duplikaty'}: ${info.dups.map(d => liveAny(d.from)?.title || d.from).join(', ')}` }));
	return out;
}
/* podpowiedź: pozycje o tej samej nazwie (pomija już połączone i pary oznaczone „to nie duplikat”) */
function dupBanner() {
	const M = S.draft.site.modding || {}, mg = mergesOf(M), no = new Set(M.notDup || []), groups = new Map();
	for (const o of mergeUniverse()) { if (o.id && mg.has(o.id)) continue; const k = normTitle(o.title).replace(/ /g, ''); if (k.length < 5) continue; (groups.get(k) || groups.set(k, []).get(k)).push(o); }
	const key = g => g.map(o => o.id || 'r:' + normTitle(o.title)).sort().join('|');
	const list = [...groups.values()].filter(g => g.length > 1 && g.some(o => o.id) && !no.has(key(g)));
	if (!list.length) return '';
	return h('div', { class: 'banner warn detected' }, h('div', {}, h('b', { text: list.length === 1 ? 'Wygląda na to, że jeden mod jest na liście dwa razy.' : `Wygląda na to, że ${list.length} mody są na liście po dwa razy.` }), h('br'), 'Te same nazwy u różnych pozycji. „Połącz” zostawia jedną — z sumą pobrań i przekierowaniem starego adresu.'),
		h('div', { class: 'items' }, list.map(g => { const keep = g.filter(o => o.id).sort((a, b) => (b.entry && !b.entry.auto ? 1 : 0) - (a.entry && !a.entry.auto ? 1 : 0) || (Number(b.downloads) || 0) - (Number(a.downloads) || 0))[0];
			return h('div', { class: 'item' }, h('span'), thumb(keep.image), h('div', { class: 'tt' }, h('b', { text: keep.title }), h('div', { class: 'meta' }, g.map(o => h('span', { text: `${o.author} · ${o.id ? 'KingMods nr ' + o.id : 'wpis ręczny'} · ⬇ ${fmtNum(o.downloads || 0)}` })))),
				h('div', { class: 'acts' }, h('button', { class: 'btn small primary', onclick: () => mergeDialog(keep, keep.title) }, svgEl('merge'), 'Połącz…'),
					h('button', { class: 'btn small', onclick: () => { (M.notDup ||= []).push(key(g)); saveDraft(); listView.redraw?.(); } }, 'To nie duplikat'))); })));
}
function openDrawer({ sec, fields, obj, isNew = false, heading, commit }) {
	const errs = {};
	const body = h('div', { class: 'body' });
	const drawForm = () => body.replaceChildren(...renderFields(fields, obj, { errs, onChange: () => {}, sec, redraw: () => drawForm() }));
	drawForm();
	const ov = h('div', { class: 'overlay' });
	const dr = h('div', { class: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': isNew ? heading : 'Edycja' },
		h('header', {}, h('h2', { text: heading }), h('button', { class: 'btn ghost icon', 'aria-label': 'Zamknij', onclick: () => tryClose() }, '✕')),
		body,
		h('footer', {}, h('span', { class: 'left', text: 'Zmiany trafią na stronę po kliknięciu „Opublikuj”.' }), h('button', { class: 'btn', onclick: () => tryClose() }, 'Anuluj'), h('button', { class: 'btn primary', onclick: save }, isNew ? 'Dodaj' : 'Zapisz')));
	document.body.append(ov, dr); arm();
	requestAnimationFrame(() => { ov.classList.add('on'); dr.classList.add('on'); setTimeout(() => dr.querySelector('input, textarea, select')?.focus(), 350); });
	const start = JSON.stringify(obj);
	const close = () => { ov.classList.remove('on'); dr.classList.remove('on'); setTimeout(() => { ov.remove(); dr.remove(); }, 450); document.removeEventListener('keydown', onKey); };
	async function tryClose() { if (JSON.stringify(obj) !== start && !(await confirmBox('Zamknąć bez zapisywania?', 'Wprowadzone tu zmiany zostaną utracone.', { ok: 'Zamknij bez zapisu', danger: true }))) return; close(); }
	function save() {
		const list = validate(obj, fields);
		Object.keys(errs).forEach(k => delete errs[k]);
		list.forEach(e => (errs[e.k] = e.msg));
		if (list.length) { drawForm(); body.querySelector('.field.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast('Popraw zaznaczone pola.', 'err'); return; }
		const msg = commit();
		saveDraft(); close(); listView.redraw?.();
		toast(msg, 'ok');
	}
	const onKey = e => { if (e.key === 'Escape' && !layer) tryClose(); if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } };
	document.addEventListener('keydown', onKey);
	ov.addEventListener('click', tryClose);
}

/* ================================================================ widok sekcji-obiektu (formularz) */
function objectView(c, sec) {
	const obj = getPath(S.draft.site, sec.path);
	const errs = {};
	const form = h('div', { class: 'form-card glass' });
	const draw = () => {
		Object.keys(errs).forEach(k => delete errs[k]);
		validate(obj, sec.fields).forEach(e => (errs[e.k] = e.msg));
		form.replaceChildren(...renderFields(sec.fields, obj, { errs, onChange: () => saveDraft(), sec, live: true }));
	};
	c.replaceChildren(h('h1', { text: sec.label }), h('p', { class: 'desc', text: sec.desc + ' Zmiany zapisują się na bieżąco jako szkic — na stronę trafią po kliknięciu „Opublikuj”.' }), form);
	draw();
}

/* ================================================================ pola formularza */
function renderFields(fields, obj, ctx) {
	return fields.map(f => renderField(f, obj, ctx));
}
function wrapField(f, ctx, ...control) {
	const e = ctx.errs?.[f.k];
	const w = h('div', { class: 'field' + (e ? ' invalid' : ''), 'data-k': f.k },
		h('div', { class: 'lbl' }, f.label, f.required ? h('span', { class: 'req', title: 'Wymagane', text: '*' }) : null),
		...control, f.hint ? h('span', { class: 'hint', text: f.hint }) : null, e ? h('span', { class: 'err', text: e }) : null);
	// po poprawieniu pola komunikat o błędzie znika od razu
	const clear = () => { if (!w.classList.contains('invalid')) return; w.classList.remove('invalid'); w.querySelector(':scope > .err')?.remove(); if (ctx.errs) delete ctx.errs[f.k]; };
	w.addEventListener('input', clear); w.addEventListener('change', clear);
	return w;
}
function renderField(f, obj, ctx) {
	const el = renderFieldRaw(f, obj, ctx);
	if (f.reset) (el.querySelector('.lbl') || el).append(h('button', { type: 'button', class: 'link-reset', title: 'Wstaw z powrotem dane z KingMods', onclick: () => { obj[f.k] = f.reset(); ctx.onChange(); ctx.redraw?.(); } }, f.resetLabel || '↺ z KingMods'));
	return el;
}
function renderFieldRaw(f, obj, ctx) {
	const set = v => { obj[f.k] = v; ctx.onChange(); if (ctx.errs?.[f.k] && ctx.live) { /* odśwież komunikat przy następnym rysowaniu */ } };
	const id = 'f' + Math.random().toString(36).slice(2, 8);
	switch (f.t) {
		case 'text': case 'url': case 'number': case 'date': {
			const inp = h('input', { id, type: f.t === 'text' ? (f.type || 'text') : (f.page ? 'text' : f.t), value: obj[f.k] ?? '', placeholder: f.placeholder || '', min: f.min, inputmode: f.t === 'number' ? 'numeric' : null,
				oninput: e => {
					let v = e.target.value; if (f.t === 'number') v = v === '' ? '' : Number(v);
					set(v);
					const km = f.k === 'url' && ctx.sec?.id === 'mods' && !obj.title && /kingmods\.net\/.+\/mods\/\d+\/([^/?#]+)/.exec(v);
					if (km) {
						obj.title = km[1].split('-').map(w => w.length > 3 ? w[0].toUpperCase() + w.slice(1) : w).join(' ');
						const t = document.querySelector('[data-k="title"] input'); if (t) { t.value = obj.title; toast('Uzupełniono nazwę z linku — sprawdź, czy jest poprawna.'); }
					}
				} });
			const extra = f.t === 'date' ? h('button', { class: 'btn small', type: 'button', onclick: () => { const d = new Date().toISOString().slice(0, 10); inp.value = d; set(d); } }, 'Dziś') : null;
			return wrapField(f, ctx, extra ? h('div', { class: 'row-inline' }, inp, extra) : inp);
		}
		case 'area':
			return wrapField(f, ctx, h('textarea', { id, value: obj[f.k] ?? '', oninput: e => set(e.target.value) }));
		case 'i18n': case 'i18nArea': case 'i18nTitle': {
			const v = (obj[f.k] && typeof obj[f.k] === 'object') ? obj[f.k] : (obj[f.k] = { pl: obj[f.k] || '', en: '' });
			const mk = lang => {
				const props = { value: v[lang] || '', placeholder: lang === 'pl' ? (f.placeholder || '') : (lang === 'en' ? 'English version (optional)' : ''), oninput: e => { v[lang] = e.target.value; ctx.onChange(); } };
				const ctl = f.t === 'i18n' ? h('input', { type: 'text', ...props }) : h('textarea', { ...props, class: f.t === 'i18nTitle' ? 'short' : f.tall ? 'tall' : '' });
				const copy = lang === 'en' ? h('button', { type: 'button', title: 'Wstaw tekst z wersji polskiej (do przetłumaczenia)', onclick: () => { v.en = v.pl; ctl.value = v.pl; ctx.onChange(); } }, '⇣ skopiuj z PL') : null;
				return h('div', { class: 'lang-box' }, h('small', {}, lang === 'pl' ? '🇵🇱 Polski' : '🇬🇧 English', copy), ctl);
			};
			const tip = f.t === 'i18nTitle' ? h('span', { class: 'hint' }, 'Wskazówka: ', h('code', { text: '*tekst*' }), ' = kolorowy gradient, Enter = nowa linia.') : null;
			return wrapField(f, ctx, h('div', { class: 'two' }, mk('pl'), mk('en')), tip);
		}
		case 'select':
			return wrapField(f, ctx, h('select', { id, onchange: e => set(e.target.value) }, f.options.map(([v, l]) => h('option', { value: v, text: l, selected: (obj[f.k] ?? '') === v }))));
		case 'note':
			return h('p', { class: 'desc field-note', text: f.text });
		case 'node':
			return f.el();
		case 'images':
			return imagesField(f, obj, ctx);
		case 'videos':
			return videosField(f, obj, ctx);
		case 'check':
			return h('div', { class: 'field' }, h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: f.off ? obj[f.k] === true : obj[f.k] !== false, onchange: e => set(e.target.checked) }), f.label), f.hint ? h('span', { class: 'hint', text: f.hint }) : null);
		case 'icon': {
			const grid = h('div', { class: 'icon-grid', role: 'radiogroup' }, ICON_CHOICES.map(([k, l]) => h('button', { type: 'button', class: obj[f.k] === k ? 'on' : '', title: l, 'aria-label': l, svg: ICONS[k], onclick: e => { set(k); grid.querySelectorAll('button').forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); } })));
			return wrapField(f, ctx, grid);
		}
		case 'color': {
			const sw = h('div', { class: 'swatches' }, COLOR_CHOICES.map(([k, l]) => h('button', { type: 'button', class: `sw-${k}` + (obj[f.k] === k ? ' on' : ''), title: l, 'aria-label': l, onclick: e => { set(k); sw.querySelectorAll('button').forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); } })));
			return wrapField(f, ctx, sw);
		}
		case 'modCategory': {
			const cur = MOD_CATEGORIES.findIndex(c => c.pl === obj.category?.pl);
			const isAuto = !!f.auto && !obj.category?.pl; // mody współtwórców: bez własnej kategorii = ta z KingMods
			const custom = h('div', { hidden: cur >= 0 || isAuto },
				h('div', { class: 'two' },
					h('div', { class: 'lang-box' }, h('small', { text: '🇵🇱 Własna kategoria' }), h('input', { type: 'text', value: obj.category?.pl || '', oninput: e => { obj.category = { ...(obj.category || {}), pl: e.target.value }; } })),
					h('div', { class: 'lang-box' }, h('small', { text: '🇬🇧 English' }), h('input', { type: 'text', value: obj.category?.en || '', oninput: e => { obj.category = { ...(obj.category || {}), en: e.target.value }; } }))),
				h('div', { class: 'lang-box' }, h('small', { text: 'Pod którym filtrem pokazać' }), h('select', { onchange: e => (obj.filter = e.target.value) }, FILTERS.map(([v, l]) => h('option', { value: v, text: l, selected: obj.filter === v })))));
			const sel = h('select', { onchange: e => {
				if (e.target.value === 'auto') { delete obj.category; delete obj.filter; custom.hidden = true; custom.querySelectorAll('input').forEach(i => (i.value = '')); return; }
				if (e.target.value === 'x') { custom.hidden = false; obj.filter ||= 'tractor'; return; }
				const c = MOD_CATEGORIES[+e.target.value]; obj.category = { pl: c.pl, en: c.en }; obj.filter = c.filter; custom.hidden = true;
			} }, f.auto ? h('option', { value: 'auto', text: f.autoLabel ? `Automatycznie — ${f.autoLabel}` : 'Automatycznie (z KingMods)', selected: isAuto }) : null, MOD_CATEGORIES.map((c, i) => h('option', { value: i, text: c.pl, selected: i === cur })), h('option', { value: 'x', text: 'Inna (wpiszę sam)…', selected: cur < 0 && !isAuto }));
			return wrapField(f, ctx, sel, custom);
		}
		case 'image': return imageField(f, obj, ctx, set);
		case 'i18nList': {
			const arr = obj[f.k] ||= [];
			const box = h('div', { class: 'mini-list' });
			const draw = () => box.replaceChildren(...arr.map((v, i) => h('div', { class: 'mini-row' },
				h('input', { type: 'text', value: v.pl || '', placeholder: '🇵🇱 polski', 'aria-label': 'Polski', oninput: e => { v.pl = e.target.value; ctx.onChange(); } }),
				h('input', { type: 'text', value: v.en || '', placeholder: '🇬🇧 English', 'aria-label': 'English', oninput: e => { v.en = e.target.value; ctx.onChange(); } }),
				h('div', { class: 'acts' }, icoBtn('up', 'Wyżej', () => { if (i) { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; ctx.onChange(); draw(); } }), icoBtn('trash', 'Usuń', () => { arr.splice(i, 1); ctx.onChange(); draw(); })))),
				h('button', { type: 'button', class: 'btn small', onclick: () => { arr.push({ pl: '', en: '' }); ctx.onChange(); draw(); box.querySelectorAll('input')[arr.length * 2 - 2]?.focus(); } }, svgEl('plus'), f.addLabel || 'Dodaj'));
			draw();
			return wrapField(f, ctx, box);
		}
		case 'list': {
			const arr = obj[f.k] ||= [];
			const box = h('div');
			const draw = (openIdx = -1) => box.replaceChildren(...arr.map((it, i) => {
				const d = h('details', { class: 'sub', open: i === openIdx },
					h('summary', {}, h('span', { class: 't', text: (f.itemTitle && f.itemTitle(it)) || `Pozycja ${i + 1}` }),
						icoBtn('up', 'Wyżej', e => { e.preventDefault(); if (i) { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; ctx.onChange(); draw(); } }),
						icoBtn('down', 'Niżej', e => { e.preventDefault(); if (i < arr.length - 1) { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; ctx.onChange(); draw(); } }),
						icoBtn('trash', 'Usuń', async e => { e.preventDefault(); if (await confirmBox('Usunąć tę pozycję?', (f.itemTitle && f.itemTitle(it)) || '', { ok: 'Usuń', danger: true })) { arr.splice(i, 1); ctx.onChange(); draw(); } })),
					h('div', { class: 'inner' }, renderFields(f.fields, it, { ...ctx, errs: {}, onChange: () => { ctx.onChange(); d.querySelector('.t').textContent = (f.itemTitle && f.itemTitle(it)) || `Pozycja ${i + 1}`; } })));
				return d;
			}), h('button', { type: 'button', class: 'btn small', onclick: () => { arr.push(f.newItem()); ctx.onChange(); draw(arr.length - 1); } }, svgEl('plus'), f.addLabel || 'Dodaj'));
			draw();
			return h('div', { class: 'field' }, h('div', { class: 'lbl', text: f.label }), box, f.hint ? h('span', { class: 'hint', text: f.hint }) : null);
		}
		case 'group': {
			const sub = obj[f.k] ||= {};
			return h('fieldset', { class: 'group' }, h('legend', { text: f.label }), renderFields(f.fields, sub, { ...ctx, errs: {} }));
		}
		case 'statsInfo': {
			const st = modStats(S.draft.site);
			return h('div', { class: 'field' }, h('div', { class: 'lbl', text: f.label }), h('div', { class: 'stats-info' }, h('div', {}, h('b', { text: st.count }), 'widocznych modów'), h('div', {}, h('b', { text: fmtNum(st.downloads) }), 'pobrań na KingMods (suma)')));
		}
	}
	return h('div');
}
/* filmy YouTube moda: kolejność, usuwanie, dodawanie z linku (watch, youtu.be, shorts) */
function videosField(f, obj, ctx) {
	const arr = Array.isArray(obj[f.k]) ? obj[f.k] : (obj[f.k] = []);
	const grid = h('div', { class: 'img-list' }), info = h('span', { class: 'hint' });
	const swap = (i, j) => { if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; ctx.onChange(); draw(); };
	const draw = () => grid.replaceChildren(...(arr.length ? arr.map((v, i) => h('div', { class: 'img-it' },
		h('a', { href: `https://www.youtube.com/watch?v=${v}`, target: '_blank', rel: 'noopener noreferrer', title: 'Otwórz na YouTube' }, h('img', { src: `https://i.ytimg.com/vi/${v}/hqdefault.jpg`, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' })),
		h('div', { class: 'img-tags' }, i ? null : h('span', { text: 'pierwszy' }), h('span', { text: '▶ ' + v })),
		h('div', { class: 'img-acts' }, icoBtn('up', 'Przesuń wcześniej', () => swap(i, i - 1), 'btn ghost icon small'), icoBtn('down', 'Przesuń dalej', () => swap(i, i + 1), 'btn ghost icon small'),
			icoBtn('trash', 'Usuń ten film', () => { arr.splice(i, 1); ctx.onChange(); draw(); }, 'btn ghost icon small')))) : [h('div', { class: 'empty', text: 'Brak filmów.' })]));
	const url = h('input', { type: 'url', class: 'grow', placeholder: 'Wklej link do filmu (youtube.com/watch?v=…, youtu.be/…, shorts/…)' });
	const add = () => { const v = ytId(url.value); if (!v) { info.textContent = '⚠ To nie wygląda na link do filmu YouTube.'; return; } if (arr.includes(v)) { info.textContent = 'Ten film już jest na liście.'; return; } arr.push(v); url.value = ''; info.textContent = ''; ctx.onChange(); draw(); };
	url.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
	draw();
	return wrapField(f, ctx, grid, h('div', { class: 'row-inline img-add' }, url, h('button', { type: 'button', class: 'btn', onclick: add }, svgEl('plus'), 'Dodaj film')), info);
}
/* lista zdjęć strony moda: usuwanie, kolejność, dodawanie z dysku albo z linku */
function imagesField(f, obj, ctx) {
	const arr = Array.isArray(obj[f.k]) ? obj[f.k] : (obj[f.k] = []);
	const grid = h('div', { class: 'img-list' }), info = h('span', { class: 'hint' });
	const swap = (i, j) => { if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; ctx.onChange(); draw(); };
	const draw = () => grid.replaceChildren(...(arr.length ? arr.map((u, i) => h('div', { class: 'img-it' },
		h('img', { src: srcFor(u), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
		h('div', { class: 'img-tags' }, i ? null : h('span', { text: 'główne' }), /^https:\/\/www\.kingmods\.net\//.test(u) ? null : h('span', { class: 'own', text: 'dodane u nas' })),
		h('div', { class: 'img-acts' }, icoBtn('up', 'Przesuń wcześniej', () => swap(i, i - 1), 'btn ghost icon small'), icoBtn('down', 'Przesuń dalej', () => swap(i, i + 1), 'btn ghost icon small'),
			icoBtn('trash', 'Usuń to zdjęcie ze strony moda', () => { arr.splice(i, 1); ctx.onChange(); draw(); }, 'btn ghost icon small')))) : [h('div', { class: 'empty', text: 'Brak zdjęć.' })]));
	const url = h('input', { type: 'url', class: 'grow', placeholder: '…albo wklej link do zdjęcia (https://…)' });
	const addUrl = () => { const u = url.value.trim(); if (!/^https:\/\/\S+\.\S+/.test(u)) { info.textContent = '⚠ Link musi zaczynać się od https://'; return; } if (!arr.includes(u)) arr.push(u); url.value = ''; info.textContent = ''; ctx.onChange(); draw(); };
	url.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } });
	const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: async e => {
		const files = [...e.target.files]; e.target.value = '';
		for (const [n, fl] of files.entries()) { info.textContent = `Przygotowywanie zdjęcia ${n + 1} z ${files.length}…`; try { arr.push(await addUpload(fl, {})); ctx.onChange(); draw(); } catch (er) { toast(er.message, 'err'); } }
		info.textContent = files.length ? '✓ Dodane zdjęcia zostaną wysłane przy publikacji.' : '';
	} });
	draw();
	return wrapField(f, ctx, grid, h('div', { class: 'row-inline img-add' }, h('button', { type: 'button', class: 'btn', onclick: () => file.click() }, svgEl('upload'), 'Dodaj zdjęcia z komputera'), url, h('button', { type: 'button', class: 'btn', onclick: addUrl }, 'Dodaj z linku')), info, file);
}
function imageField(f, obj, ctx, set) {
	const prev = h('div', { class: 'thumb' });
	const url = h('input', { type: 'url', placeholder: '…albo wklej link do obrazka (https://…)', value: /^https?:/.test(obj[f.k] || '') ? obj[f.k] : '' });
	const info = h('span', { class: 'hint' });
	const show = () => {
		const s = srcFor(obj[f.k]);
		prev.replaceChildren(s ? h('img', { src: s, alt: '', referrerpolicy: 'no-referrer', onerror: () => { prev.replaceChildren(h('span', { text: '⚠ nie udało się wczytać obrazka z tego linku' })); } }) : h('span', { text: 'Brak zdjęcia' }));
		info.textContent = S.uploads.has(obj[f.k]) ? '✓ Nowe zdjęcie — zostanie wysłane przy publikacji.' : (/^images\//.test(obj[f.k] || '') ? '✓ Zdjęcie z serwera strony.' : '');
	};
	const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: e => e.target.files[0] && take(e.target.files[0]) });
	const drop = h('div', { class: 'drop' }, prev, h('div', { class: 'ctl' },
		h('div', { class: 'row-inline' }, h('button', { type: 'button', class: 'btn', onclick: () => file.click() }, svgEl('upload'), 'Wgraj z komputera'), obj[f.k] ? h('button', { type: 'button', class: 'btn ghost small', onclick: () => { set(''); url.value = ''; show(); } }, 'Usuń zdjęcie') : null),
		url, info, file));
	url.addEventListener('change', () => { set(url.value.trim()); show(); });
	url.addEventListener('input', () => { if (/^https?:\/\/\S+\.\S+/.test(url.value.trim())) { set(url.value.trim()); show(); } });
	async function take(fl) {
		drop.classList.add('busy'); info.textContent = ctx.sec?.id === 'gallery' ? 'Przygotowywanie zdjęcia (zmniejszanie, znak wodny Siemanek × Dodos Company)…' : 'Przygotowywanie zdjęcia (zmniejszanie i optymalizacja)…';
		let wm = false;
		if (ctx.sec?.id === 'gallery') { drop.classList.remove('busy'); wm = await wmDialog([fl]); if (!wm) { info.textContent = ''; return; } drop.classList.add('busy'); }
		if (ctx.sec?.id === 'photos') wm = { photo: true };
		try { const p = await addUpload(fl, { watermark: wm }); set(p); if (ctx.sec?.id === 'gallery' && fl.lastModified) obj.taken = new Date(fl.lastModified).toISOString(); url.value = ''; show(); drop.dispatchEvent(new Event('change', { bubbles: true })); toast('Zdjęcie gotowe.', 'ok'); }
		catch (e) { info.textContent = '⚠ ' + e.message; toast(e.message, 'err'); }
		finally { drop.classList.remove('busy'); }
	}
	drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
	drop.addEventListener('dragleave', () => drop.classList.remove('over'));
	drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); const fl = e.dataTransfer.files[0]; if (fl) take(fl); });
	drop.addEventListener('paste', e => { const fl = [...(e.clipboardData?.files || [])][0]; if (fl) { e.preventDefault(); take(fl); } });
	show();
	return wrapField(f, ctx, drop);
}

/* ================================================================ podgląd */
const PREVIEW_PAGES = [['index.html', 'Strona główna'], ['oferta.html', 'Oferta'], ['modding-fs25.html', 'Modding FS25'], ['detailing.html', 'Detailing']];
function previewHtml(page, lang) {
	const files = renderSite(S.draft.site, S.draft.images, S.live);
	const map = { 'index.html': 'index.html', 'oferta.html': 'services.html', 'modding-fs25.html': 'fs25-modding.html', 'detailing.html': 'detailing.html' };
	const f = lang === 'pl' ? page : 'en/' + map[page];
	let html = files[f];
	for (const u of S.uploads.values()) for (const file of u.files) {
		const mime = file.path.endsWith('.webp') ? 'image/webp' : file.path.endsWith('.png') ? 'image/png' : 'image/jpeg';
		const data = `data:${mime};base64,${file.base64}`;
		html = html.split('../' + file.path).join(data).split(file.path).join(data);
	}
	return html.replace('<head>', `<head><base href="/${lang === 'en' ? 'en/' : ''}">`).replace(/action="https:\/\/formspree[^"]*"/, 'action="#"');
}
function preview(page) {
	const sec = SECTIONS.find(s => s.id === S.section);
	let cur = page || sec?.page || 'index.html', lang = 'pl', mobile = false;
	const frame = h('iframe', { title: 'Podgląd strony' });
	const wrap = h('div', { class: 'frame-wrap' }, frame);
	const seg = (opts, get, setv) => { const box = h('div', { class: 'seg' }); const draw = () => box.replaceChildren(...opts.map(([v, l]) => h('button', { class: get() === v ? 'on' : '', onclick: () => { setv(v); draw(); load(); } }, l))); draw(); return box; };
	function load() { wrap.classList.toggle('mobile', mobile); frame.srcdoc = previewHtml(cur, lang); }
	let pm;
	pm = openModal([h('div', { class: 'preview-bar' },
		h('b', { text: 'Podgląd (jeszcze nie opublikowany)' }), h('span', { class: 'grow' }),
		seg(PREVIEW_PAGES, () => cur, v => (cur = v)),
		seg([['pl', 'PL'], ['en', 'EN']], () => lang, v => (lang = v)),
		seg([[false, '🖥 Komputer'], [true, '📱 Telefon']], () => mobile, v => (mobile = v)),
		h('button', { class: 'btn small', onclick: () => pm.close() }, 'Zamknij')), wrap], { wide: true });
	load();
}

/* ================================================================ walidacja całości */
function validateAll() {
	const out = [];
	const walk = (fields, obj, where, open) => {
		for (const e of validate(obj, fields)) out.push({ where, msg: `${fields.find(f => f.k === e.k)?.label}: ${e.msg}`, open });
		for (const f of fields) {
			if (f.t === 'list') (obj[f.k] || []).forEach((it, i) => walk(f.fields, it, `${where} → ${f.label} → ${(f.itemTitle && f.itemTitle(it)) || i + 1}`, open));
			if (f.t === 'group') walk(f.fields, obj[f.k] || {}, `${where} → ${f.label}`, open);
		}
	};
	for (const s of SECTIONS) {
		const v = getPath(S.draft.site, s.path);
		if (s.kind === 'list' || s.kind === 'partners') (v || []).forEach((it, i) => walk(s.fields, it, `${s.label} → ${s.itemTitle(it)}`, () => { go(s.id); editItem(s, i); }));
		else walk(s.fields, v || {}, s.label, () => go(s.id));
	}
	return out;
}

/* ================================================================ publikacja */
async function publish() {
	const ch = changedSections();
	if (!ch.length) return;
	const problems = validateAll();
	if (problems.length) {
		const m = openModal([h('h2', { text: 'Najpierw popraw kilka rzeczy' }), h('p', { text: 'Te pola są puste albo mają błąd. Kliknij, żeby przejść do miejsca:' }),
			h('ul', {}, problems.slice(0, 12).map(p => h('li', {}, h('a', { href: '#', onclick: e => { e.preventDefault(); m.close(); p.open(); } }, p.where), ' — ', p.msg))),
			h('div', { class: 'acts' }, h('button', { class: 'btn primary', onclick: () => m.close() }, 'OK'))]);
		return;
	}
	const msg = h('input', { type: 'text', placeholder: 'np. Dodany nowy mod Ursus 1614', maxlength: 120 });
	const prog = h('div', { class: 'progress' });
	const acts = h('div', { class: 'acts' });
	const m = openModal([h('h2', { text: 'Opublikować zmiany na stronie?' }),
		h('p', { text: 'Zmienione sekcje:' }), h('ul', {}, ch.map(c => h('li', { text: c.label }))),
		h('div', { class: 'field' }, h('label', { text: 'Krótki opis zmian (opcjonalnie, pomaga w historii)' }), msg),
		prog, acts]);
	const go2 = h('button', { class: 'btn ok', onclick: () => run() }, svgEl('rocket'), 'Opublikuj teraz');
	acts.replaceChildren(h('button', { class: 'btn', onclick: () => m.close() }, 'Anuluj'), h('button', { class: 'btn', onclick: () => { m.close(); preview(); } }, svgEl('eye'), 'Najpierw podgląd'), go2);
	const step = (t, state = 'act') => { const d = h('div', { class: state, text: t }); prog.append(d); return d; };
	async function run() {
		acts.replaceChildren(); prog.replaceChildren();
		let s1 = step('Budowanie stron…');
		try {
			const version = `${new Date().toISOString()} ${S.user.login}`;
			const site = clone(S.draft.site); site._version = version;
			// zdjęcia: tylko te wgrane, które są faktycznie używane
			const used = JSON.stringify(site);
			const images = clone(S.draft.images);
			for (const p of Object.keys(images.images || {})) if (/^images\/(uploads|gallery)\//.test(p) && !used.includes(p)) delete images.images[p];
			S.live = (await loadLive()) || S.live; // najświeższe dane z KingMods
			adopt(site);
			const pages = renderSite(site, images, S.live);
			const files = [
				{ path: 'content/site.json', text: JSON.stringify(site, null, 1) + '\n' },
				{ path: 'content/images.json', text: JSON.stringify(images, null, 1) + '\n' },
				// strony modów i indeks wyszukiwarki buduje bot KingMods (ma pełne opisy z KingMods) — uruchamia się sam po publikacji
				...Object.entries(pages).filter(([p]) => !/^(en\/)?mod-\d+\.html$/.test(p) && p !== 'content/mods-index.json').map(([p, t]) => ({ path: p, text: p.endsWith('.html') ? t.replace(/\r?\n/g, '\r\n') : t })),
			];
			for (const [p, u] of S.uploads) if (used.includes(p)) files.push(...u.files);
			s1.className = 'done';
			s1 = step('Wysyłanie na GitHub…');
			const desc = msg.value.trim() || ch.map(c => c.label).join(', ');
			const done = await S.gh.commitFiles(files, `Panel: ${desc} (${S.user.login})`, { expect: S.base.shas, onProgress: t => (s1.textContent = t) });
			s1.className = 'done'; s1.textContent = 'Zmiany zapisane.';
			S.base = { site: clone(site), images: clone(images), shas: { 'content/site.json': done.blobs['content/site.json'], 'content/images.json': done.blobs['content/images.json'] } };
			S.draft = { site: clone(site), images: clone(images) };
			localStorage.removeItem(LS.draft); await idb.clear(); S.uploads = new Map();
			go(S.section);
			const s3 = step('Strona się aktualizuje (zwykle 1–2 minuty)…');
			acts.replaceChildren(h('button', { class: 'btn', onclick: () => m.close() }, 'Zamknij — sprawdzę później'));
			const ok = await waitLive(version);
			s3.className = 'done';
			s3.textContent = ok ? 'Gotowe! Zmiany są już widoczne na stronie.' : 'Zmiany zapisane. Strona odświeży się za chwilę (GitHub ma dziś opóźnienie).';
			acts.replaceChildren(h('a', { class: 'btn', href: '../', target: '_blank', rel: 'noopener' }, svgEl('globe'), 'Zobacz stronę'), h('button', { class: 'btn primary', onclick: () => m.close() }, 'Zamknij'));
			toast(ok ? 'Opublikowano! ✓' : 'Opublikowano — strona odświeży się za chwilę.', 'ok');
		} catch (e) {
			s1.className = ''; s1.textContent = '⚠ ' + e.message;
			if (e.kind === 'stale') {
				acts.replaceChildren(h('button', { class: 'btn', onclick: () => m.close() }, 'Anuluj'), h('button', { class: 'btn primary', onclick: async () => { const merged = await mergeRemote(); if (merged) run(); else m.close(); } }, 'Połącz z ich zmianami i opublikuj'));
			} else {
				acts.replaceChildren(h('button', { class: 'btn', onclick: () => m.close() }, 'Zamknij'), h('button', { class: 'btn primary', onclick: () => run() }, 'Spróbuj ponownie'));
			}
		}
	}
}
async function waitLive(version) {
	const t0 = Date.now();
	while (Date.now() - t0 < 4 * 60 * 1000) {
		await new Promise(r => setTimeout(r, 6000));
		try { const r = await fetch('../content/site.json?t=' + Date.now(), { cache: 'no-store' }); if (r.ok && (await r.json())._version === version) return true; } catch (_) { /* */ }
	}
	return false;
}
/* ktoś inny opublikował w międzyczasie: łączymy na poziomie sekcji */
async function mergeRemote() {
	const [site, images] = await Promise.all([S.gh.readText('content/site.json'), S.gh.readText('content/images.json')]);
	const remote = { site: JSON.parse(site.text), images: JSON.parse(images.text) };
	[S.base.site, S.draft.site, remote.site].forEach(adopt); // te same dane z KingMods w każdej wersji, żeby nie wyglądały na czyjąś zmianę
	const merged = clone(remote.site);
	const conflicts = [];
	for (const s of SECTIONS) {
		const mine = sectionSig(s, S.draft.site) !== sectionSig(s, S.base.site);
		const theirs = sectionSig(s, remote.site) !== sectionSig(s, S.base.site);
		if (mine && theirs && sectionSig(s, remote.site) !== sectionSig(s, S.draft.site)) conflicts.push(s);
		if (mine) copySection(s, S.draft.site, merged);
	}
	if (conflicts.length && !(await confirmBox('Te same sekcje zmienił ktoś inny', `Sekcje: ${conflicts.map(c => c.label).join(', ')}. Jeśli kontynuujesz, w tych sekcjach zostanie Twoja wersja (zmiany drugiej osoby w nich znikną). Pozostałe zmiany obu osób zostaną zachowane.`, { ok: 'Zachowaj moją wersję', cancel: 'Anuluj' }))) {
		return false;
	}
	const imgs = clone(remote.images); imgs.images = { ...(remote.images.images || {}), ...(S.draft.images.images || {}) };
	S.base = { site: remote.site, images: remote.images, shas: { 'content/site.json': site.sha, 'content/images.json': images.sha } };
	S.draft = { site: merged, images: imgs };
	saveDraft();
	return true;
}
function copySection(s, from, to) {
	if (s.id === 'modsettings') { const src = getPath(from, 'modding'); const dst = getPath(to, 'modding'); for (const k of Object.keys(src)) if (!['mods', 'projects', 'gallery', 'vehicles', 'partners', 'merges', 'modEdits', 'notDup'].includes(k)) dst[k] = clone(src[k]); return; }
	if (s.id === 'mods') for (const k of ['merges', 'modEdits', 'notDup']) { const v = from.modding?.[k]; if (v == null) delete to.modding[k]; else to.modding[k] = clone(v); }
	setPath(to, s.path, clone(getPath(from, s.path)));
}

/* ================================================================ historia */
async function historyView(c) {
	c.replaceChildren(h('h1', { text: 'Historia zmian' }), h('p', { class: 'desc', text: 'Każda publikacja jest zapisywana. Możesz wczytać dowolną wcześniejszą wersję i — jeśli chcesz ją przywrócić — opublikować ją ponownie.' }), h('div', { class: 'progress' }, h('div', { class: 'act', text: 'Wczytywanie…' })));
	try {
		const list = await S.gh.history('content/site.json', 40);
		c.lastChild.replaceWith(h('div', { class: 'hist' }, list.map((cm, i) => h('div', { class: 'h' },
			h('img', { src: cm.author?.avatar_url || '../images/brand/icon-32.png', alt: '' }),
			h('div', {}, h('b', { text: cm.commit.message.split('\n')[0] }), h('small', { text: `${new Date(cm.commit.author.date).toLocaleString('pl-PL')} · ${cm.author?.login || cm.commit.author.name}${i === 0 ? ' · obecna wersja' : ''}` })),
			h('div', { class: 'row-inline' },
				h('a', { class: 'btn small ghost', href: cm.html_url, target: '_blank', rel: 'noopener', title: 'Szczegóły na GitHubie' }, 'Szczegóły'),
				i === 0 ? null : h('button', { class: 'btn small', onclick: () => restore(cm) }, svgEl('undo'), 'Wczytaj tę wersję'))))));
	} catch (e) { c.lastChild.replaceWith(h('div', { class: 'banner warn' }, h('span', { text: e.message }))); }
}
async function restore(cm) {
	if (!(await confirmBox('Wczytać tę wersję?', `Wersja z ${new Date(cm.commit.author.date).toLocaleString('pl-PL')} zastąpi Twój obecny szkic. Na stronę trafi dopiero po kliknięciu „Opublikuj”.`, { ok: 'Wczytaj' }))) return;
	try {
		const site = await S.gh.readText('content/site.json', cm.sha);
		let images = S.draft.images;
		try { images = JSON.parse((await S.gh.readText('content/images.json', cm.sha)).text); } catch (_) { /* starsza wersja bez rejestru */ }
		S.draft = { site: JSON.parse(site.text), images: { images: { ...(S.base.images.images || {}), ...(images.images || {}) } } };
		adopt(S.draft.site); saveDraft(); go('mods');
		toast('Wczytano wcześniejszą wersję. Sprawdź ją w podglądzie i kliknij „Opublikuj”, żeby ją przywrócić.', 'ok');
	} catch (e) { toast(e.message, 'err'); }
}


/* ================================================================ statystyki pobrań (content/stats-history.json zapisuje bot KingMods raz dziennie) */
const SVGNS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); for (const k of kids.flat()) if (k) e.append(k); return e; };
/* ================================================================ ruch na stronie (licznik na Cloudflare) */
// Kto: „Ty” (właściciel repo), „obsługa” (inne konta z dostępem do panelu — urządzenia oznaczone przy logowaniu),
// „odwiedzający” (reszta), boty osobno. Dane: Worker z cloudflare/stats, czytany kluczem GitHub z panelu.
async function trafficBox() {
	const url = (S.draft.site.settings?.statsUrl || '').replace(/\/$/, '');
	const box = h('div', { class: 'traffic' });
	if (!url) {
		box.append(h('div', { class: 'banner info' }, h('span', { text: 'Licznik ruchu na stronie jeszcze nie jest włączony. Po założeniu darmowego konta Cloudflare wklej adres licznika w Ustawienia → Kontakt i linki → „Licznik ruchu”. Instrukcja: cloudflare/README.md.' })));
		return box;
	}
	let range = 30;
	const KIND = [['user', 'Odwiedzający'], ['owner', 'Ty'], ['staff', 'Obsługa'], ['bot', 'Boty']];
	const draw = async () => {
		box.replaceChildren(h('p', { class: 'desc', text: 'Wczytuję ruch…' }));
		let D;
		// sieć bywa kapryśna (chwilowy brak połączenia, bloker reklam): trzy próby, potem komunikat z przyciskiem
		let err = null;
		for (let i = 0; i < 3 && !D; i++) {
			if (i) await new Promise(r => setTimeout(r, 900 * i));
			// tylko adres własny strony: zapytanie niesie klucz z panelu, więc nie może iść pod adres wpisany w ustawieniach
			try { const r = await fetch(`${location.origin}/api/m/s?days=${range}`, { headers: { authorization: `Bearer ${S.gh.token}` }, cache: 'no-store' }); if (r.ok) D = await r.json(); else err = { http: r.status }; }
			catch (e) { err ||= { net: e.message }; }
			if (err?.http && err.http < 500) break;
		}
		if (!D) {
			const why = err?.http === 401 ? 'licznik nie rozpoznał Twojego klucza GitHub (kod 401) — wyloguj się i zaloguj ponownie kluczem z prawem zapisu do repozytorium'
				: err?.http ? `licznik odpowiedział błędem ${err.http} — spróbuj za chwilę`
				: 'przeglądarka nie połączyła się z licznikiem. Najczęściej to chwilowy brak sieci albo bloker reklam/śledzenia (uBlock, Brave Shields, AdGuard). Wyłącz blokowanie dla dodoscompany.com i spróbuj ponownie';
			box.replaceChildren(h('div', { class: 'banner warn' }, h('span', { text: `Nie udało się pobrać ruchu z licznika: ${why}.` }), h('button', { class: 'btn small', onclick: () => draw() }, 'Spróbuj ponownie')));
			return;
		}
		const sum = (rows, k) => rows.filter(x => !k || x.kind === k).reduce((a, x) => a + x.n, 0);
		const table = (title, rows, col, fmt = x => x) => h('div', {}, h('h3', { text: title }), h('div', { class: 'dl-table' }, rows.length ? rows.map(r => h('div', { class: 'dl-row t2' }, h('span', { text: fmt(r[col]) || '(bezpośrednio / zakładka)', title: fmt(r[col]) || '' }), h('b', { text: fmtNum(r.n) }))) : h('p', { class: 'desc', text: 'Brak danych.' })));
		box.replaceChildren(
			h('div', { class: 'toolbar' }, h('div', { class: 'seg' }, [[7, '7 dni'], [30, '30 dni'], [90, '3 miesiące']].map(([n, l]) => h('button', { class: 'btn small' + (n === range ? ' primary' : ''), onclick: () => { range = n; draw(); } }, l)))),
			h('div', { class: 'stat-cards' }, KIND.map(([k, l]) => h('div', { class: 'stat-card' }, h('small', { text: `${l} — unikalni / wyświetlenia` }), h('b', { text: `${fmtNum(sum(D.uniq, k))} / ${fmtNum(sum(D.daily, k))}` })))),
			trafficChart(D, range),
			h('div', { class: 'traffic-grid' },
				table('Najczęściej oglądane (odwiedzający)', D.pages, 'path'),
				table('Skąd przychodzą', D.refs, 'ref'),
				table('Kraje', D.countries, 'country'),
				table('Kliknięcia „Pobierz” u nas', D.downloads, 'path', p => `${p}`)));
	};
	draw();
	return box;
}

// wykres ruchu: słupki dzień po dniu, ułożone wg rodzaju odwiedzającego; legenda z sumami — kliknięcie ukrywa/pokazuje serię
const T_KINDS = [['user', 'Odwiedzający', '#5ac8fa'], ['owner', 'Ty', '#30d158'], ['staff', 'Obsługa', '#ff9f0a'], ['bot', 'Boty', '#8e8e93']];
const T_STATE = { mode: 'uniq', off: new Set(['bot']) };
function trafficChart(D, range) {
	const wrap = h('div', { class: 'card dl-chart-box t-chart' });
	const pad = n => String(n).padStart(2, '0');
	const dayStr = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
	const to = D.to || dayStr(Date.now());
	const days = []; for (let i = range - 1; i >= 0; i--) days.push(dayStr(new Date(to + 'T12:00:00').getTime() - i * 864e5));
	const render = () => {
		const src = T_STATE.mode === 'uniq' ? D.uniq : D.daily;
		const val = (d, k) => (src.find(x => x.day === d && x.kind === k) || {}).n || 0;
		const on = T_KINDS.filter(([k]) => !T_STATE.off.has(k));
		const W = 900, Hh = 280, L = 52, R = 12, T = 14, B = 34, n = days.length;
		const max = Math.max(1, ...days.map(d => on.reduce((a, [k]) => a + val(d, k), 0)));
		const nice = (() => { const m = Math.pow(10, Math.floor(Math.log10(max))); return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(f => f * m).find(v => v >= max) || max; })();
		const y = v => T + (Hh - T - B) * (1 - v / nice);
		const bw = (W - L - R) / n, gap = Math.min(6, bw * .25);
		const svg = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'dl-chart', role: 'img', 'aria-label': 'Wykres ruchu na stronie' });
		for (let g = 0; g <= 4; g++) { const v = nice * g / 4; svg.append(sv('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }), sv('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, document.createTextNode(fmtNum(Math.round(v))))); }
		const step = Math.max(1, Math.ceil(n / 10));
		days.forEach((d, i) => {
			const x0 = L + i * bw + gap / 2;
			let acc = 0;
			for (const [k, name, col] of on) {
				const v = val(d, k); if (!v) continue;
				svg.append(sv('rect', { x: x0, y: y(acc + v), width: Math.max(1, bw - gap), height: Math.max(0, y(acc) - y(acc + v)), fill: col, rx: 2 }, sv('title', {}, document.createTextNode(`${d.split('-').reverse().join('.')} · ${name}: ${fmtNum(v)}`))));
				acc += v;
			}
			if (i % step === 0 || i === n - 1) svg.append(sv('text', { x: x0 + (bw - gap) / 2, y: Hh - 10, 'text-anchor': 'middle' }, document.createTextNode(d.slice(5).split('-').reverse().join('.'))));
		});
		const total = k => src.filter(x => x.kind === k).reduce((a, x) => a + x.n, 0);
		wrap.replaceChildren(...[
			h('div', { class: 't-chart-head' },
				h('b', { text: T_STATE.mode === 'uniq' ? 'Unikalni odwiedzający dziennie' : 'Wyświetlenia stron dziennie' }),
				h('div', { class: 'seg' }, [['uniq', 'Unikalni'], ['pv', 'Wyświetlenia']].map(([m, l]) => h('button', { class: 'btn small' + (T_STATE.mode === m ? ' primary' : ''), onclick: () => { T_STATE.mode = m; render(); } }, l)))),
			svg,
			h('div', { class: 'dl-legend t-legend' }, T_KINDS.map(([k, name, col]) => h('button', { type: 'button', class: 't-leg' + (T_STATE.off.has(k) ? ' off' : ''), title: T_STATE.off.has(k) ? 'Pokaż na wykresie' : 'Ukryj na wykresie', onclick: () => { T_STATE.off.has(k) ? T_STATE.off.delete(k) : T_STATE.off.add(k); render(); } }, h('i', { class: `tk-${k}` }), `${name} `, h('small', { text: fmtNum(total(k)) })))),
			max <= 1 && !src.length ? h('p', { class: 'desc', text: 'Na razie brak danych — słupki pojawią się po pierwszych wejściach na stronę.' }) : null].filter(Boolean));
	};
	render();
	return wrap;
}

/* ================================================================ czat ze strony (zaplecze: cloudflare/src/chat.js) */
// Rozmowy z okienka czatu na stronie „Kontakt” (firma i Dodos Modding). Dostęp: każdy, kto może publikować w repozytorium strony.
// To samo widać na prywatnym kanale #site-chat na Fluxerze — odpowiedź z jednego miejsca pojawia się w drugim i u gościa.
const CHAT = { timer: null, bg: null, open: null, dead: false };
async function chatApi(path, body) {
	const r = await fetch('/api/chat/admin/' + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${S.gh.token}`, ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}) }, body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined, cache: 'no-store' });
	if (!r.ok) { const e = new Error(r.status === 401 ? (S.user?.panel ? 'Zostałeś wylogowany — poproś właściciela strony o nowe hasło jednorazowe.' : 'Brak dostępu — klucz GitHub musi mieć prawo zapisu do repozytorium strony.') : r.status === 404 ? 'Czat nie odpowiada pod tym adresem. Otwórz panel na dodoscompany.com/admin/ (czat działa na serwerze Cloudflare).' : r.status === 413 ? 'Pliki są za duże albo jest ich za dużo (do 5 plików, razem 5 MB).' : r.status === 415 ? 'Tego typu pliku czat nie przyjmuje.' : r.status === 507 ? 'Brak miejsca na pliki czatu. Usuń stare rozmowy z plikami.' : `Błąd serwera czatu (${r.status}).`); e.status = r.status; throw e; }
	return r.json();
}
const chatWhen = t => { const d = new Date(t * 1000), n = new Date(); const hm = d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === n.toDateString() ? hm : d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) + ', ' + hm; };
function chatBadge(list) {
	const n = (list || []).filter(t => t.unread).length, el = $('#chat-unread');
	if (el) el.replaceChildren(n ? h('span', { class: 'dot', title: 'Nieprzeczytane' }) : '', n ? String(n) : '');
	const tab = $('#chat-unread-tab'); if (tab) { tab.hidden = !n; tab.textContent = n > 9 ? '9+' : n; }
}
// w tle (co minutę): licznik nieprzeczytanych przy „Czat ze strony” w menu
function chatBackground() {
	clearInterval(CHAT.bg);
	const tick = async () => { if (CHAT.dead || document.hidden || S.section === 'chat') return; try { chatBadge((await chatApi('list')).threads); } catch (e) { if (e.status === 404 || e.status === 401) CHAT.dead = true; } };
	tick(); CHAT.bg = setInterval(tick, 60000);
}
// załączniki czatu: te same limity co na serwerze (cloudflare/src/files.js)
const CHAT_ATT = { files: 5, total: 5 * 1024 * 1024, ext: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'pdf', 'txt', 'log', 'csv', 'xml', 'doc', 'docx', 'odt', 'xls', 'xlsx', 'ods'] };
const chatSize = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
function chatFile(f) {
	if (!f.k) return h('p', { class: 'ca-gone', text: `📎 ${f.n} (plik usunięty po 30 dniach)` });
	const href = '/api/chat/file?k=' + encodeURIComponent(f.k), img = /\.(jpe?g|png|webp|gif)$/i.test(f.n);
	return h('a', { class: 'ca-att' + (img ? ' img' : ''), href, target: '_blank', rel: 'noopener' }, img ? h('img', { src: href, alt: f.n, loading: 'lazy' }) : `📎 ${f.n} (${chatSize(f.s)})`);
}
async function chatView(c) {
	clearTimeout(CHAT.timer);
	const listEl = h('div', { class: 'ca-list' }), pane = h('div', { class: 'ca-thread' }, h('p', { class: 'desc ca-empty', text: 'Wybierz rozmowę z listy.' })), note = h('div');
	c.replaceChildren(h('h1', { text: 'Czat ze strony' }),
		h('p', { class: 'desc', text: 'Wiadomości z okienka czatu na stronie „Kontakt” (firma i Dodos Modding). Odpisz tutaj albo na kanale #site-chat na Fluxerze — gość zobaczy odpowiedź w swoim okienku.' }),
		note, h('div', { class: 'chat-admin' }, listEl, pane));
	// telefon: lista i rozmowa na zmianę, na pełnym ekranie
	const phoneThread = on => c.classList.toggle('in-thread', on);
	CHAT.back = () => { CHAT.open = null; phoneThread(false); pane.replaceChildren(h('p', { class: 'desc ca-empty', text: 'Wybierz rozmowę z listy.' })); drawList(); };
	phoneThread(false);
	let threads = [], shown = 0;
	const label = t => t.name || 'Anonim';
	const drawList = () => {
		listEl.replaceChildren(...(threads.length ? threads.map(t => h('button', { type: 'button', class: 'ca-item' + (CHAT.open === t.id ? ' on' : '') + (t.unread ? ' unread' : ''), onclick: () => openThread(t.id) },
			h('span', { class: 'ca-top' }, h('b', { text: label(t) }), h('span', { class: 'ca-code', text: '#' + t.code }), h('time', { text: chatWhen(t.updated) })),
			h('span', { class: 'ca-last', text: t.last || '' }),
			h('span', { class: 'ca-meta' }, h('span', { class: 'ca-tag', text: t.origin === 'modding' ? 'Modding' : 'Firma' }), h('span', { class: 'ca-tag', text: t.lang.toUpperCase() }), t.status !== 'open' ? h('span', { class: 'ca-tag ' + t.status, text: t.status === 'closed' ? 'zamknięta' : 'zablokowana' }) : null, h('span', { class: 'ca-n', text: t.n + ' wiad.' })))) : [h('p', { class: 'desc ca-empty', text: 'Nie ma jeszcze żadnych rozmów. Pojawią się tu, gdy ktoś napisze na czacie na stronie Kontakt.' })]));
		chatBadge(threads);
	};
	const bubble = m => h('div', { class: 'ca-msg ' + (m.s === 'v' ? 'guest' : 'team') }, h('small', { text: (m.s === 'v' ? 'Gość' : (m.a || 'Zespół') + (m.via === 'fluxer' ? ' · z Fluxera' : m.via === 'discord' ? ' · z Discorda' : '')) + ' · ' + chatWhen(m.t) }), m.b ? h('p', { text: m.b }) : null, (m.f || []).map(chatFile));
	async function openThread(id, quiet) {
		let T;
		try { T = await chatApi('thread?id=' + encodeURIComponent(id)); } catch (e) { if (!quiet) { toast(e.status === 404 && threads.length ? 'Tej rozmowy już nie ma.' : e.message, 'err'); CHAT.back(); } return; }
		if (S.section !== 'chat' || (quiet && CHAT.open !== id)) return; // w międzyczasie ktoś wyszedł z rozmowy
		pushClear('czat-' + id).catch(() => { });
		const fresh = CHAT.open !== id || !pane.querySelector('.ca-log');
		CHAT.open = id; phoneThread(true); if (isPhone()) arm();
		const th = threads.find(t => t.id === id); if (th) th.unread = false;
		if (!fresh) { // tylko dopisz nowe wiadomości — nie ruszaj pisanej właśnie odpowiedzi
			const log = pane.querySelector('.ca-log'), stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 30;
			T.msgs.filter(m => m.id > shown).forEach(m => { log.append(bubble(m)); shown = m.id; });
			if (stick) log.scrollTop = log.scrollHeight;
			drawList(); return;
		}
		shown = T.msgs.length ? T.msgs[T.msgs.length - 1].id : 0;
		const log = h('div', { class: 'ca-log' }, T.msgs.map(bubble));
		const ta = h('textarea', { rows: '3', maxlength: '1500', placeholder: isPhone() ? 'Napisz odpowiedź…' : 'Napisz odpowiedź… (Ctrl+Enter wysyła)' });
		const send = async () => {
			const text = ta.value.trim(); if ((!text && !files.length) || sendBtn.disabled) return;
			sendBtn.disabled = clipBtn.disabled = true;
			let body = { id, text };
			if (files.length) { body = new FormData(); body.append('id', id); body.append('text', text); files.forEach(f => body.append('files', f, f.name)); }
			try { const r = await chatApi('reply', body); log.append(bubble(r.msg)); shown = r.msg.id; ta.value = ''; files = []; drawFiles(); log.scrollTop = log.scrollHeight; refresh(true); }
			catch (e) { toast(e.message, 'err'); }
			sendBtn.disabled = clipBtn.disabled = false; ta.focus();
		};
		let files = [];
		const fileList = h('div', { class: 'ca-files' }), fileIn = h('input', { type: 'file', multiple: true, hidden: true, accept: CHAT_ATT.ext.map(e => '.' + e).join(',') });
		const drawFiles = () => fileList.replaceChildren(...files.map(f => h('span', { class: 'ca-tag' }, `${f.name} (${chatSize(f.size)}) `, h('button', { type: 'button', 'aria-label': 'Usuń załącznik: ' + f.name, onclick: () => { if (clipBtn.disabled) return; files = files.filter(o => o !== f); drawFiles(); } }, '×'))));
		fileIn.addEventListener('change', () => {
			for (const f of fileIn.files) {
				const bad = !f.size ? 'Plik jest pusty' : !CHAT_ATT.ext.includes((/\.([a-z0-9]+)$/i.exec(f.name) || [])[1]?.toLowerCase()) ? 'Tego typu pliku czat nie przyjmuje' : files.length >= CHAT_ATT.files ? 'Najwyżej 5 plików' : files.reduce((n, o) => n + o.size, f.size) > CHAT_ATT.total ? 'Razem najwyżej 5 MB' : '';
				if (bad) toast(`${bad}: ${f.name}`, 'err'); else files.push(f);
			}
			fileIn.value = ''; drawFiles();
		});
		const clipBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => fileIn.click() }, 'Dodaj załącznik');
		const sendBtn = h('button', { class: 'btn primary', type: 'button', onclick: send }, 'Wyślij odpowiedź');
		ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
		const setStatus = async st => { try { await chatApi('status', { id, status: st }); toast(st === 'open' ? 'Rozmowa otwarta.' : st === 'closed' ? 'Rozmowa zamknięta — gość zobaczy o tym informację.' : 'Gość zablokowany w tej rozmowie.'); await refresh(true); pane.replaceChildren(); openThread(id); } catch (e) { toast(e.message, 'err'); } };
		const del = async () => {
			if (!(await confirmBox('Usunąć tę rozmowę?', 'Rozmowa zniknie z panelu i z okienka gościa. Wiadomości już wysłane na kanał Fluxera tam zostaną. Tego nie da się cofnąć.', { ok: 'Usuń rozmowę', danger: true }))) return;
			try { await chatApi('delete', { id }); CHAT.open = null; phoneThread(false); pane.replaceChildren(h('p', { class: 'desc ca-empty', text: 'Rozmowa usunięta.' })); refresh(true); } catch (e) { toast(e.message, 'err'); }
		};
		pane.replaceChildren(
			h('div', { class: 'ca-head' }, icoBtn('back', 'Wróć do listy rozmów', () => CHAT.back(), 'btn ghost icon ca-back'), h('div', {}, h('b', { text: (T.name || 'Anonim') + ' ' }), h('span', { class: 'ca-code', text: '#' + T.code }), h('small', { text: `${T.origin === 'modding' ? 'Dodos Modding' : 'Dodos Company'} · ${T.lang.toUpperCase()} · od ${chatWhen(T.created)}${T.status === 'closed' ? ' · zamknięta' : T.status === 'blocked' ? ' · zablokowana' : ''}` })),
				h('div', { class: 'ca-actions' },
					T.status === 'open' ? h('button', { class: 'btn ghost', type: 'button', onclick: () => setStatus('closed') }, 'Zamknij') : h('button', { class: 'btn ghost', type: 'button', onclick: () => setStatus('open') }, 'Otwórz ponownie'),
					T.status !== 'blocked' ? h('button', { class: 'btn ghost', type: 'button', onclick: () => setStatus('blocked'), title: 'Gość nie będzie mógł pisać w tej rozmowie' }, 'Zablokuj') : null,
					h('button', { class: 'btn ghost danger', type: 'button', onclick: del }, 'Usuń'))),
			log, h('div', { class: 'ca-reply' }, ta, fileList, fileIn, h('div', { class: 'ca-send' }, clipBtn, sendBtn)));
		log.scrollTop = log.scrollHeight;
		drawList();
	}
	async function refresh(quiet) {
		let D;
		try { D = await chatApi('list'); }
		catch (e) { if (!quiet) note.replaceChildren(h('div', { class: 'banner warn' }, h('span', { text: e.message }))); return false; }
		threads = D.threads;
		// stan mostów: prywatne kanały zespołu na Fluxerze i Discordzie (oba połączone też ze sobą)
		const on = [D.fluxer ? 'Fluxer (#site-chat)' : '', D.discord ? 'Discord (#integracja-fluxer-strona)' : ''].filter(Boolean);
		const off = [D.fluxer ? '' : 'Fluxera — sekret FLUXER_BOT_TOKEN', D.discord ? '' : 'Discorda — sekret DISCORD_BOT_TOKEN'].filter(Boolean);
		note.replaceChildren(
			on.length ? h('div', { class: 'banner ok' }, h('span', { text: `Most działa: ${on.join(' i ')}. Wiadomości gości trafiają też tam; żeby odpisać stamtąd, użyj „Odpowiedz” na wiadomości bota albo zacznij wiadomość od #KODU rozmowy.${on.length === 2 ? ' Oba kanały są połączone: co napiszesz na jednym, bot przepisze na drugi (do minuty).' : ''}` })) : '',
			off.length ? h('div', { class: 'banner info' }, h('span', { text: `Wyłączony most do ${off.join(' oraz do ')} (Cloudflare → Workers → dodoscompany → Settings → Variables and Secrets). ${on.length ? '' : 'Do tego czasu czat działa w tym panelu.'}` })) : '');
		drawList();
		return true;
	}
	if (!(await refresh())) return;
	if (CHAT.open) openThread(CHAT.open);
	// na żywo: co 6 s lista i otwarta rozmowa, dopóki ta zakładka jest na wierzchu
	const loop = async () => {
		if (S.section !== 'chat' || !document.body.contains(listEl)) return;
		if (!document.hidden) { await refresh(true); if (CHAT.open) await openThread(CHAT.open, true); }
		CHAT.timer = setTimeout(loop, 6000);
	};
	CHAT.timer = setTimeout(loop, 6000);
}

/* ================================================================ powiadomienia push na tym urządzeniu */
async function pushView(c) {
	const box = h('div'), listEl = h('div');
	c.replaceChildren(h('h1', { text: 'Powiadomienia' }), h('p', { class: 'desc', text: 'Gdy ktoś napisze na czacie na stronie, telefon lub komputer od razu Cię powiadomi, także przy zamkniętym panelu. Dotknięcie powiadomienia otwiera rozmowę.' }), box, listEl);
	const act = (btn, fn) => async () => { btn.disabled = true; try { await fn(); } catch (e) { toast(e.message, 'err'); } btn.disabled = false; };
	const button = (cls, label, fn) => { const b = h('button', { class: 'btn ' + cls, type: 'button' }, label); b.addEventListener('click', act(b, fn)); return b; };
	const draw = async () => {
		let devices;
		try { ({ devices } = await chatApi('push/list', {})); } catch (e) { box.replaceChildren(h('div', { class: 'banner warn' }, h('span', { text: e.message }))); return; }
		if (!document.body.contains(box)) return;
		const on = pushSupported() && Notification.permission === 'granted' && devices.some(d => d.id === pushId());
		box.replaceChildren(!pushSupported()
			? h('div', { class: 'banner warn' }, h('span', { text: /iPhone|iPad/.test(navigator.userAgent) ? 'Na iPhonie najpierw dodaj panel do ekranu początkowego (Udostępnij → Do ekranu początkowego) i otwórz go stamtąd.' : 'Ta przeglądarka nie obsługuje powiadomień. Użyj aplikacji na Androida albo Chrome.' }))
			: h('div', { class: 'glass form-card push-card' }, h('div', { class: 'push-state' + (on ? ' on' : '') }, svgEl('bell'), h('div', {}, h('b', { text: on ? 'Włączone na tym urządzeniu' : 'Wyłączone na tym urządzeniu' }), h('small', { text: on ? 'Wyloguj się albo wyłącz, jeśli oddajesz telefon.' : 'Telefon zapyta o zgodę. Wybierz „Zezwól”.' }))),
				h('div', { class: 'acts' }, on
					? [button('primary', 'Wyślij próbne', async () => { try { await chatApi('push/test', { id: pushId() }); toast('Wysłane. Powiadomienie powinno pojawić się za chwilę.', 'ok'); } catch (e) { throw e.status === 502 ? new Error('Nie udało się dostarczyć powiadomienia. Wyłącz je i włącz ponownie.') : e.status === 429 ? new Error('Za dużo prób. Odczekaj minutę.') : e; } }), button('', 'Wyłącz', async () => { await pushOff(chatApi); await draw(); })]
					: button('primary', 'Włącz powiadomienia', async () => { await pushOn(chatApi); toast('Powiadomienia włączone.', 'ok'); await draw(); }))));
		const day = t => new Date(t * 1000).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' });
		listEl.replaceChildren(devices.length ? h('h2', { class: 'push-h', text: 'Urządzenia zespołu z powiadomieniami' }) : '', h('div', { class: 'hist' }, devices.map(d => h('div', { class: 'h push-dev' }, h('div', {}, h('b', { text: `${d.name} · ${d.device}${d.id === pushId() ? ' (to urządzenie)' : ''}` }), h('small', { text: `Panel otwarty ostatnio: ${day(d.seen)}` })),
			d.id === pushId() ? null : button('small', 'Usuń', async () => { try { await chatApi('push/off', { id: d.id }); } catch (e) { throw e.status === 403 ? new Error('Cudze urządzenie może usunąć tylko właściciel.') : e; } await draw(); })))));
	};
	await draw();
}

async function downloadsView(c) {
	c.replaceChildren(h('h1', { text: 'Statystyki' }), h('h2', { text: 'Ruch na stronie' }), await trafficBox(), h('h2', { text: 'Pobrania modów z KingMods' }), h('p', { class: 'desc', text: 'Pobrania modów z KingMods dzień po dniu — Twoje i współtwórców. Bot zapisuje stan raz dziennie (ostatni odczyt dnia).' }), h('div', { class: 'empty', text: 'Wczytywanie…' }));
	let H;
	try { H = JSON.parse((await S.gh.readText('content/stats-history.json')).text); S.live = (await loadLive()) || S.live; }
	catch (_) { c.lastChild.replaceWith(h('div', { class: 'banner info' }, h('span', { text: 'Historia pobrań jeszcze się nie zapisała — bot KingMods zrobi to przy najbliższym przebiegu (co 30 minut). Zajrzyj tu za chwilę.' }))); return; }
	const days = H.days || [], N = days.length;
	const names = { siemanek: 'Siemanek' }; for (const p of S.draft.site.modding.partners || []) { const sl = ((/kingmods\.net\/[a-z]{2}\/[a-z]+\/([^/?#]+)/i.exec(p.profile || '') || [])[1] || '').toLowerCase(); if (sl) names[sl] = p.name; }
	const titleOf = id => S.live?.mods?.[id]?.title || Object.values(S.live?.partners || {}).map(p => p.mods?.[id]?.title).find(Boolean) || `Mod ${id}`;
	// wartość moda w dniu i (brak odczytu = ostatnia znana wartość wcześniej)
	const at = (arr, i) => { for (let j = Math.min(i, arr.length - 1); j >= 0; j--) if (arr[j] != null) return arr[j]; return null; };
	const ranges = [[7, '7 dni'], [30, '30 dni'], [90, '3 miesiące'], [N, 'Wszystko']];
	let range = Math.min(30, N), who = 'all', mode = 'day';
	const box = h('div');
	c.lastChild.replaceWith(box);
	const draw = () => {
		const ids = Object.keys(H.mods || {}).filter(id => who === 'all' || (H.who || {})[id] === who);
		const i1 = N - 1, i0 = Math.max(0, N - range);
		const total = i => ids.reduce((s, id) => s + (at(H.mods[id], i) || 0), 0);
		const now = total(i1), then = total(i0), gain = now - then;
		const rows = ids.map(id => { const a = at(H.mods[id], i1) || 0, b = at(H.mods[id], i0); return { id, a, d: b == null ? null : a - b, who: (H.who || {})[id] }; }).sort((x, y) => (y.d ?? -1) - (x.d ?? -1) || y.a - x.a);
		const sumAt = (k, i) => ids.filter(id => (H.who || {})[id] === k).reduce((s, id) => s + (at(H.mods[id], i) || 0), 0);
		// „dziennie”: ile pobrań przybyło każdego dnia (dzień 0 = różnica do poprzedniego zapisanego dnia)
		const series = Object.keys(names).filter(k => who === 'all' || k === who).map(k => ({ k, name: names[k], pts: Array.from({ length: i1 - i0 + 1 }, (_, n) => mode === 'day' ? (i0 + n > 0 ? Math.max(0, sumAt(k, i0 + n) - sumAt(k, i0 + n - 1)) : 0) : sumAt(k, i0 + n)) })).filter(x => x.pts.some(Boolean));
		box.replaceChildren(
			h('div', { class: 'toolbar' },
				h('div', { class: 'seg' }, ranges.filter(([n], k) => k === ranges.length - 1 || n < N).map(([n, l]) => h('button', { class: 'btn small' + (n === range ? ' primary' : ''), onclick: () => { range = n; draw(); } }, l))),
				h('div', { class: 'seg' }, [['day', 'Przyrost dzienny'], ['sum', 'Łącznie']].map(([m, l]) => h('button', { class: 'btn small' + (m === mode ? ' primary' : ''), onclick: () => { mode = m; draw(); } }, l))),
				h('select', { 'aria-label': 'Twórca', onchange: e => { who = e.target.value; draw(); } }, h('option', { value: 'all', text: 'Wszyscy twórcy' }), Object.entries(names).map(([k, n]) => h('option', { value: k, text: n, selected: k === who ? 'selected' : null })))),
			h('div', { class: 'stat-cards' },
				h('div', { class: 'stat-card' }, h('small', { text: 'Łącznie pobrań' }), h('b', { text: fmtNum(now) })),
				h('div', { class: 'stat-card' }, h('small', { text: N > 1 ? `Przyrost (${days[i0]} → ${days[i1]})` : 'Przyrost' }), h('b', { text: N > 1 ? `+${fmtNum(gain)}` : '—' })),
				h('div', { class: 'stat-card' }, h('small', { text: 'Średnio dziennie' }), h('b', { text: N > 1 && i1 > i0 ? fmtNum(gain / (i1 - i0)) : '—' })),
				h('div', { class: 'stat-card' }, h('small', { text: 'Mody' }), h('b', { text: String(ids.length) }))),
			N > 1 ? chart(series, days.slice(i0, i1 + 1)) : h('div', { class: 'banner info' }, h('span', { text: `Historia zbiera się od ${days[0] || 'dziś'}. Wykres i przyrosty pojawią się od jutra.` })),
			h('h2', { text: N > 1 ? 'Mody — przyrost w wybranym okresie' : 'Mody — liczba pobrań' }),
			h('div', { class: 'dl-table' }, h('div', { class: 'dl-row head' }, h('span', { text: 'Mod' }), h('span', { text: 'Twórca' }), h('span', { text: 'Przyrost' }), h('span', { text: 'Razem' })),
				rows.slice(0, 50).map(r => h('div', { class: 'dl-row' }, h('a', { href: `../mod-${r.id}`, target: '_blank', rel: 'noopener', text: titleOf(r.id) }), h('span', { text: names[r.who] || r.who || '' }), h('b', { class: r.d > 0 ? 'up' : '', text: r.d == null ? 'nowy' : (r.d > 0 ? '+' : '') + fmtNum(r.d) }), h('span', { text: fmtNum(r.a) })))));
	};
	draw();
}
/* ================================================================ Cloudflare — podgląd przyszłej wersji z kontami */
// Prawdziwe strony serwisu w ramce + prawdziwy interfejs kont (assets/account.js); serwer kont udaje assets/account-demo.js.
// Nic z tego nie jest widoczne dla odwiedzających — podgląd działa tylko tutaj, a jego dane zostają w tej przeglądarce.
const CF_STEPS = [
	['ok', 'Serwer na Cloudflare Workers', 'Te same strony co dziś + API kont (cloudflare/src).'],
	['ok', 'Baza kont (D1)', 'Konta, ulubione, oceny, komentarze, powiadomienia, wiadomości (cloudflare/schema.sql).'],
	['ok', 'Ulubione, oceny, obserwowanie twórców, komentarze', 'Z odpowiedziami, zgłaszaniem i limitem spamu.'],
	['ok', 'Czat z moderacją', 'Użytkownik pisze z konta, odpowiada „Moderacja”, skrzynkę widzą wszyscy admini.'],
	['ok', 'Konta twórców', 'Prośba + kod na profilu KingMods + zatwierdzenie przez admina.'],
	['ok', 'Powiadomienia', 'Nowy mod obserwowanego twórcy, aktualizacja ulubionego, odpowiedź na komentarz lub wiadomość.'],
	['ok', 'RODO', 'Pobranie swoich danych i usunięcie konta jednym przyciskiem.'],
	['sleep', 'Automatyczna publikacja z GitHuba', 'Uśpiona — włącza ją zmienna CF_DEPLOY = 1 w ustawieniach repo.'],
	['wait', 'Konto Cloudflare i przeniesienie DNS', 'Twoja decyzja; dopiero gdy obecny hosting przestanie wystarczać.'],
	['wait', 'Baza w UE i lista adminów', 'npx wrangler d1 create … --jurisdiction eu; ADMINS w wrangler.jsonc.'],
	['wait', 'Klucze logowania', 'Discord, Google, GitHub, Resend (e-mail). Steam działa bez klucza.'],
	['wait', 'Polityka prywatności i regulamin', 'Przed włączeniem kont dla wszystkich (ACCOUNTS: "on").']
];
function cloudflareView(c) {
	const PAGES = [['mod-85030.html', 'Strona moda (Krone BigX)'], ['modding-fs25.html', 'Strona główna modów'], ['mody-fs25.html', 'Katalog modów'], ['en/mod-85030.html', 'Strona moda (EN)']];
	const ROLES = [['', 'Gość (niezalogowany)'], ['gracz', 'Gracz'], ['admin', 'Administrator']];
	const st = { page: PAGES[0][0], role: 'gracz', phone: true };
	const frame = h('iframe', { class: 'cf-frame phone', title: 'Podgląd wersji z kontami', src: 'about:blank' });
	const demo = () => frame.contentWindow?.__dodoDemo;
	const KEY = 'dodo-cf-demo';
	const setRole = r => { let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { } if (d) { d.session = r || null; localStorage.setItem(KEY, JSON.stringify(d)); } else localStorage.setItem(KEY + '-role', r); };
	// po wczytaniu strony w ramce dokładamy skrypt podglądu, styl i prawdziwy skrypt kont
	frame.addEventListener('load', () => {
		const doc = frame.contentDocument; if (!doc || !doc.body || doc.location.href === 'about:blank') return;
		if (doc.querySelector('script[data-cf-demo]')) return;
		const base = new URL('../', location.href).href;
		const css = doc.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'assets/account.css?v=' + Date.now(); doc.head.append(css);
		const a = doc.createElement('script'); a.src = base + 'assets/account-demo.js?v=' + Date.now(); a.async = false; a.dataset.cfDemo = '1';
		const b = doc.createElement('script'); b.src = base + 'assets/account.js?v=' + Date.now(); b.async = false; b.dataset.accounts = 'on';
		a.addEventListener('load', () => { const r = localStorage.getItem(KEY + '-role'); if (r !== null) { demo()?.setRole(r); localStorage.removeItem(KEY + '-role'); } doc.body.append(b); });
		doc.body.append(a);
	});
	const open = () => { setRole(st.role); frame.src = '../' + st.page + (st.page.includes('?') ? '&' : '?') + 'podglad=' + Date.now(); };
	const seg = (items, cur, on) => h('div', { class: 'seg' }, items.map(([v, l]) => h('button', { class: 'btn small' + (v === cur() ? ' primary' : ''), onclick: e => { on(v); e.currentTarget.parentNode.querySelectorAll('.btn').forEach(x => x.classList.toggle('primary', x === e.currentTarget)); } }, l)));
	const icon = k => ({ ok: '✓', sleep: '◐', wait: '…' })[k];
	c.replaceChildren(
		h('h1', { text: 'Cloudflare (podgląd)' }),
		h('p', { class: 'desc', text: 'Tak będzie wyglądał serwis po przeprowadzce na Cloudflare: konta, ulubione, oceny, komentarze i czat z moderacją. Poniżej prawdziwe strony z prawdziwym interfejsem kont — tylko serwer jest udawany, a dane podglądu zostają w tej przeglądarce. Odwiedzający stronę nic z tego nie widzą.' }),
		h('div', { class: 'cf-grid' },
			h('div', { class: 'cf-side' },
				h('h2', { text: 'Stan przeprowadzki' }),
				h('ul', { class: 'cf-steps' }, CF_STEPS.map(([k, t, d]) => h('li', { class: 'cf-' + k }, h('i', { text: icon(k) }), h('div', {}, h('b', { text: t }), h('small', { text: d }))))),
				h('p', { class: 'desc', text: 'Szczegóły i kroki: cloudflare/README.md w repozytorium oraz dokument „Serwis modderski Dodos — hosting i konta”.' })),
			h('div', { class: 'cf-main' },
				h('div', { class: 'toolbar cf-tools' },
					h('select', { 'aria-label': 'Strona', onchange: e => { st.page = e.target.value; open(); } }, PAGES.map(([v, l]) => h('option', { value: v, text: l }))),
					seg(ROLES, () => st.role, v => { st.role = v; open(); }),
					seg([[true, 'Telefon'], [false, 'Komputer']], () => st.phone, v => { st.phone = v; frame.classList.toggle('phone', v); }),
					h('button', { class: 'btn small ghost', onclick: async () => { if (await confirmBox('Wyczyścić dane podglądu?', 'Komentarze, ulubione i wiadomości z podglądu wrócą do przykładowych.', { ok: 'Wyczyść' })) { localStorage.removeItem(KEY); open(); } } }, svgEl('undo'), 'Wyczyść podgląd')),
				h('p', { class: 'cf-hint', text: 'Wskazówki: kliknij ikonę konta w prawym górnym rogu strony. Jako Gracz napisz do moderacji (link pod komentarzami), a potem przełącz na Administratora i odpowiedz — zobaczysz obie strony rozmowy.' }),
				h('div', { class: 'cf-stage' }, frame))));
	open();
}

// wykres liniowy (SVG): łączne pobrania każdego twórcy dzień po dniu
function chart(series, labels) {
	const W = 900, Hh = 300, L = 70, R = 16, T = 16, B = 34, n = labels.length;
	const max = Math.max(1, ...series.flatMap(s => s.pts)), min = Math.min(...series.flatMap(s => s.pts));
	const lo = min < max * .3 ? 0 : Math.max(0, min - (max - min) * .1), hi = max + (max - lo) * .05;
	const x = i => L + (n > 1 ? i * (W - L - R) / (n - 1) : 0), y = v => T + (Hh - T - B) * (1 - (v - lo) / (hi - lo || 1));
	const COL = ['#5ac8fa', '#30d158', '#ff9f0a', '#bf5af2', '#ff375f'];
	const svg = sv('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'dl-chart', role: 'img', 'aria-label': 'Wykres pobrań' });
	for (let g = 0; g <= 4; g++) { const v = lo + (hi - lo) * g / 4; svg.append(sv('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }), sv('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, document.createTextNode(fmtNum(v)))); }
	const step = Math.max(1, Math.ceil(n / 8));
	labels.forEach((d, i) => { if (i % step === 0 || i === n - 1) svg.append(sv('text', { x: x(i), y: Hh - 10, 'text-anchor': 'middle' }, document.createTextNode(d.slice(5).split('-').reverse().join('.')))); });
	series.forEach((s, k) => {
		svg.append(sv('polyline', { points: s.pts.map((v, i) => `${x(i)},${y(v)}`).join(' '), fill: 'none', stroke: COL[k % COL.length], 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
		s.pts.forEach((v, i) => svg.append(sv('circle', { cx: x(i), cy: y(v), r: 3, fill: COL[k % COL.length] }, sv('title', {}, document.createTextNode(`${s.name} · ${labels[i]}: ${fmtNum(v)}`)))));
	});
	return h('div', { class: 'card dl-chart-box' }, svg, h('div', { class: 'dl-legend' }, series.map((s, k) => h('span', {}, h('i', { class: `c${k % COL.length}` }), s.name))));
}

/* ================================================================ pomoc */
function helpView(c) {
	const P = (...k) => h('p', {}, ...k), B = t => h('b', { text: t }), C = t => h('code', { text: t });
	c.replaceChildren(h('div', { class: 'help' },
		h('h1', { text: 'Pomoc' }),
		h('p', { class: 'desc', text: 'Krótka instrukcja dla całego zespołu Dodos Company.' }),
		h('h2', { text: 'Jak to działa w 3 krokach' }),
		h('ol', {}, h('li', {}, B('Wybierz sekcję'), ' z menu po lewej (np. „Mody”).'), h('li', {}, B('Dodaj, edytuj albo usuń'), ' — zmiany zapisują się automatycznie jako szkic na tym komputerze.'), h('li', {}, B('Kliknij „Opublikuj”'), ' (niebieski przycisk na górze). Po 1–2 minutach zmiany są na dodoscompany.com.')),
		h('div', { class: 'tipbox' }, '💡 Zanim opublikujesz, kliknij ', B('Podgląd'), ' — zobaczysz stronę dokładnie tak, jak będzie wyglądać (też na telefonie i po angielsku).'),
		h('h2', { text: 'Dodawanie nowego moda' }),
		P('Twoje mody z KingMods dodają się same: zwykle w ciągu pół godziny są na stronie i na górze listy ', B('Mody'), '. Możesz je od razu edytować. Mod usunięty koszem nie wraca. Ręcznie dodajesz tylko mody spoza KingMods albo takie, których jeszcze nie widać:'),
		h('ol', {}, h('li', {}, 'Sekcja ', B('Mody'), ' → ', B('Dodaj mod'), '.'), h('li', {}, 'Wklej ', B('link do moda'), ' z KingMods — nazwa uzupełni się sama (sprawdź ją).'), h('li', {}, B('Miniaturka'), ': na KingMods kliknij prawym przyciskiem na obrazek moda → „Kopiuj adres obrazu” i wklej w pole linku. Możesz też wgrać zdjęcie z komputera.'), h('li', {}, 'Wybierz kategorię, wpisz liczbę pobrań i krótki opis po polsku. Angielski opis jest mile widziany, ale nieobowiązkowy.'), h('li', {}, B('Dodaj'), ', potem ', B('Opublikuj'), '.')),
		P('Kolejność modów na stronie = kolejność na liście. Przeciągnij za ', C('⋮⋮'), ' albo użyj strzałek. Możesz też ustawić ją od najnowszych listą ', B('Ustaw kolejność na stronie'), '.'),
		P('Pasek z wyszukiwarką, filtrami i sortowaniem w sekcjach ', B('Mody'), ' i ', B('Pojazdy i 3D'), ' zmienia tylko to, co widzisz w panelu. Gdy jest włączony, strzałki i przeciąganie są schowane. ', B('Wyczyść'), ' przywraca całą listę.'),
		P('Suma pobrań i liczba modów liczą się same. Gdy aktualizujesz liczby pobrań, ustaw też datę „Stan na…” w sekcji ', B('Statystyki i teksty'), ' (przycisk „Dziś”).'),
		h('h2', { text: 'Mody innych twórców' }),
		P('W sekcji ', B('Mody'), ' pod Twoją listą jest ', B('Mody współtwórców'), '. Przycisk ', B('Edytuj'), ' otwiera mod z tym, co jest teraz na stronie: nazwa, miniaturka, kategoria, krótki i pełny opis, zdjęcia, link pobierania. Możesz to poprawiać, usuwać zdjęcia i dodawać własne — zapisują się tylko różnice względem KingMods, a wyczyszczone pole wraca do danych z KingMods. Pobrania, ocena, wersja i data zawsze pochodzą z KingMods. Tak samo działa „Edytuj” przy Twoich modach.'),
		P('Sekcja ', B('Współpraca'), ' pokazuje każdego twórcę z danymi z jego profilu KingMods (awatar, subskrybenci, liczba modów) i tym, ile jego modów jest u nas. ', B('Edytuj dane'), ' zmienia opis, linki i próg dat; po rozwinięciu ', B('Mody twórcy'), ' dodasz mod z linku, ukryjesz go albo otworzysz do edycji. Dopisek „poza progiem dat” oznacza, że mod jest na liście, ale strona go nie pokazuje.'),
		h('h2', { text: 'Nowa wersja moda z pojazdami' }),
		P('W sekcji ', B('Pojazdy i 3D'), ' (albo przy modzie na liście ', B('Mody'), ') kliknij ', B('Aktualizuj plik'), ' i wskaż nowy plik .zip. Panel odświeży moc, wersje i ikony, a obrót 3D, własne nazwy i konfiguracje zostawi. Jeśli jakiegoś pojazdu nie ma w nowym pliku, zapyta, co z nim zrobić.'),
		h('h2', { text: 'Ten sam mod dwa razy? Połącz' }),
		P('Gdy mod został opublikowany dwa razy (np. ponownie wrzucony na KingMods albo najpierw dodany u nas ręcznie, a potem wykryty na KingMods), kliknij ikonę ', B('łańcucha'), ' przy modzie, który ma zostać, i wybierz duplikat. Duplikat znika z list, jego stary adres prowadzi do moda głównego, a pobrania się sumują. ', B('Rozłącz'), ' cofa połączenie.'),
		h('h2', { text: 'Konta dla obsługi (e‑mail i hasło)' }),
		P('Właściciel strony (logowanie kluczem GitHub) ma w menu zakładkę ', B('Konta panelu'), '. Dodaje tam e‑mail i hasło jednorazowe dla osoby z obsługi i przekazuje jej te dane — ta osoba loguje się nimi raz na ekranie logowania panelu i zostaje zalogowana na swoim urządzeniu (hasło po użyciu znika). Takie konto edytuje i publikuje treść strony, odpisuje na czacie i widzi statystyki; nie zarządza kontami. Na kolejne urządzenie albo po wylogowaniu wydaje się nowe hasło jednorazowe. Konto można w każdej chwili wylogować, wyłączyć albo usunąć.'),
		h('h2', { text: 'Panel w telefonie' }),
		P('Aplikacja ', B('Panel Dodo'), ' na Androida otwiera ten sam panel na pełnym ekranie. Zaloguj się w niej kontem z zakładki ', B('Konta panelu'), ' (hasło jednorazowe wystarczy wpisać raz), a potem w zakładce ', B('Powiadomienia'), ' kliknij ', B('Włącz powiadomienia'), '. Zgubiony telefon odetniesz przyciskiem ', B('Wyloguj'), ' przy tym koncie.'),
		h('h2', { text: 'Zdjęcia' }),
		P('Przeciągnij zdjęcie na pole albo kliknij ', B('Wgraj z komputera'), '. Panel sam je zmniejszy i przygotuje lekkie wersje dla telefonów — nie musisz niczego obrabiać. W galerii możesz wgrać kilka zdjęć naraz.'),
		h('h2', { text: 'Formatowanie tekstu' }),
		h('ul', {}, h('li', {}, C('**tekst**'), ' → ', B('pogrubienie')), h('li', {}, C('*tekst*'), ' w tytułach → kolorowy gradient'), h('li', {}, B('Enter'), ' w tytule → nowa linia'), h('li', {}, 'W opisach modów i projektów: ', C('{mody}'), ' i ', C('{pobrania}'), ' wstawią aktualne liczby.')),
		h('h2', { text: 'Pomyłka? Nic się nie stało' }),
		h('ul', {}, h('li', {}, 'Przed publikacją: ', B('Odrzuć zmiany'), ' (na górze) przywraca wersję ze strony.'), h('li', {}, 'Po usunięciu czegoś pojawia się przycisk ', B('Cofnij'), '.'), h('li', {}, 'Po publikacji: ', B('Historia zmian'), ' → „Wczytaj tę wersję” → „Opublikuj”.')),
		h('h2', { text: 'Dwie osoby edytują jednocześnie' }),
		P('Nic się nie zepsuje. Jeśli ktoś opublikuje przed Tobą, panel zaproponuje połączenie zmian. Konflikt może wystąpić tylko, gdy obie osoby zmieniły tę samą sekcję — wtedy panel zapyta, czyją wersję zostawić.'),
		h('h2', { text: 'Dla właściciela: jak dodać osobę do zespołu' }),
		h('ol', {}, h('li', {}, 'Osoba zakłada darmowe konto na ', h('a', { href: 'https://github.com/signup', target: '_blank', rel: 'noopener' }, 'github.com'), ' i podaje Ci swoją nazwę użytkownika.'), h('li', {}, 'Wejdź na ', h('a', { href: `https://github.com/${REPO.owner}/${REPO.repo}/settings/access`, target: '_blank', rel: 'noopener' }, `GitHub → ${REPO.owner}/${REPO.repo} → Settings → Collaborators`), ' → ', B('Add people'), ' → wpisz jej nazwę.'), h('li', {}, 'Osoba akceptuje zaproszenie (przyjdzie mailem), tworzy klucz dostępu według instrukcji na ekranie logowania i może działać.'), h('li', {}, 'Żeby odebrać dostęp — usuń ją z listy Collaborators.')),
		h('h2', { text: 'Bezpieczeństwo' }),
		h('ul', {}, h('li', {}, 'Klucz dostępu jest jak hasło — nie wysyłaj go nikomu. Zostaje tylko w Twojej przeglądarce.'), h('li', {}, 'Na cudzym komputerze odznacz „Zapamiętaj mnie” i wyloguj się po pracy.'), h('li', {}, 'Klucz wygasa po czasie, który wybrałeś. Wtedy po prostu utwórz nowy (instrukcja na ekranie logowania).'), h('li', {}, 'Zgubiony klucz unieważnisz na ', h('a', { href: 'https://github.com/settings/tokens', target: '_blank', rel: 'noopener' }, 'github.com/settings/tokens'), '.'))));
}

/* ================================================================ start */
window.addEventListener('beforeunload', e => { if (S.base && changedSections().length) { e.preventDefault(); e.returnValue = ''; } });
(async () => {
	const t = localStorage.getItem(LS.token) || sessionStorage.getItem(LS.token);
	if (!t) return loginView();
	const enter = async () => {
		try { await start(t, !!localStorage.getItem(LS.token)); }
		catch (e) {
			// wylogowujemy tylko, gdy dostęp naprawdę wygasł. Brak zasięgu albo chwilowy błąd nie może skasować sesji, bo hasło jest jednorazowe
			if (['auth', 'perm', 'norepo'].includes(e.kind)) { localStorage.removeItem(LS.token); sessionStorage.removeItem(LS.token); return loginView(e.message); }
			$('#root').replaceChildren(h('div', { class: 'login' }, h('div', { class: 'login-card glass' }, h('h1', { text: 'Nie udało się połączyć' }), h('p', { class: 'hint', text: e.message }), h('div', { class: 'acts' }, h('button', { class: 'btn primary', type: 'button', onclick: enter }, 'Spróbuj ponownie')))));
		}
	};
	await enter();
})();
