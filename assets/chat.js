/* Czat z zespołem na stronie kontaktowej (firma i Dodos Modding — ta sama skrzynka).
   Gość pisze bez konta: anonimowo albo pod nazwą, którą sam poda. Rozmowa jest zapamiętana w tej przeglądarce
   (localStorage 'dodo-chat': identyfikator i tajny klucz rozmowy), więc po powrocie widać odpowiedź zespołu.
   Zaplecze: cloudflare/src/chat.js (/api/chat/send, /api/chat/poll). */
(() => {
	'use strict';
	const box = document.querySelector('[data-chat]');
	if (!box) return;
	const pl = box.dataset.lang !== 'en', KEY = 'dodo-chat', API = '/api/chat/';
	const T = pl
		? { hello: 'Cześć! Napisz, w czym możemy pomóc — odpisze ktoś z zespołu Dodos.', wait: 'Wiadomość dostarczona. Odpiszemy tutaj — możesz zostawić tę stronę otwartą albo wrócić później.', team: 'Zespół Dodos', you: 'Ty', sending: 'Wysyłanie…', fast: 'Za szybko — odczekaj chwilę i spróbuj ponownie.', many: 'Za dużo nowych rozmów z tego połączenia. Spróbuj za godzinę albo użyj formularza.', blocked: 'Ta rozmowa została zablokowana przez zespół.', off: 'Czat jest chwilowo niedostępny — skorzystaj z formularza albo napisz maila.', closed: 'Zespół zamknął tę rozmowę. Napisz kolejną wiadomość, żeby ją wznowić.', lost: 'Nie znaleziono tej rozmowy — zacznij nową.', anon: 'Anonim', today: 'Dziś', code: 'Numer rozmowy', files: 'Wysyłanie plików…', full: 'Nie możemy teraz przyjąć plików na czacie. Wyślij je przez formularz.', gone: 'plik usunięty po 30 dniach', newQ: 'Zacząć nową rozmowę? Obecna zniknie z tej przeglądarki (zespół nadal ją widzi).' }
		: { hello: 'Hi! Tell us how we can help — someone from the Dodos team will reply.', wait: 'Message delivered. We will reply here — keep this page open or come back later.', team: 'Dodos team', you: 'You', sending: 'Sending…', fast: 'Too fast — wait a moment and try again.', many: 'Too many new conversations from this connection. Try again in an hour or use the form.', blocked: 'This conversation was blocked by the team.', off: 'The chat is temporarily unavailable — please use the form or email us.', closed: 'The team closed this conversation. Send another message to reopen it.', lost: 'This conversation was not found — start a new one.', anon: 'Anonymous', today: 'Today', code: 'Conversation number', files: 'Sending files…', full: 'We cannot accept files in the chat right now. Please send them with the form.', gone: 'file deleted after 30 days', newQ: 'Start a new conversation? The current one will disappear from this browser (the team can still see it).' };
	const $ = s => box.querySelector(s);
	const log = $('.chat-log'), form = $('.chat-form'), text = form.elements.text, nameIn = $('.chat-name'), anonBtn = $('.chat-anon'), status = $('.chat-status'), newBtn = $('.chat-new'), go = $('.chat-go');
	let A = null, pick = null;
	const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };

	let S = {};
	try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
	const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
	let last = 0, lastActivity = Date.now(), timer = null, busy = false, seen = new Set();

	/* ---------- kto pisze: anonimowo albo pod nazwą */
	function who() {
		const anon = S.anon !== false;
		anonBtn.setAttribute('aria-checked', String(anon));
		nameIn.hidden = anon;
		if (!anon && document.activeElement === anonBtn) nameIn.focus();
	}
	anonBtn.addEventListener('click', () => { S.anon = S.anon === false; save(); who(); });
	nameIn.value = S.name || '';
	nameIn.addEventListener('input', () => { S.name = nameIn.value.trim().slice(0, 40); save(); });
	who();

	/* ---------- rozmowa */
	const fmtTime = t => { const d = new Date(t * 1000), n = new Date(); const hm = d.toLocaleTimeString(pl ? 'pl-PL' : 'en-GB', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === n.toDateString() ? hm : d.toLocaleDateString(pl ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'short' }) + ', ' + hm; };
	function note(txt, cls) { const n = el('p', 'chat-note' + (cls ? ' ' + cls : ''), txt); log.append(n); log.scrollTop = log.scrollHeight; return n; }
	// załącznik w dymku: zdjęcie jako miniatura, reszta jako odnośnik; po 30 dniach sama nazwa
	function fileEl(f) {
		const size = A ? A.size(f.s) : '';
		if (!f.k) return el('p', 'chat-file-gone', '📎 ' + f.n + ' (' + T.gone + ')');
		const a = el('a', 'chat-att'); a.href = API + 'file?k=' + encodeURIComponent(f.k); a.target = '_blank'; a.rel = 'noopener';
		if (/\.(jpe?g|png|webp|gif)$/i.test(f.n)) {
			const i = el('img'); i.alt = f.n; i.src = a.href; a.classList.add('img');
			const end = log.scrollTop + log.clientHeight >= log.scrollHeight - 60;
			i.addEventListener('load', () => { if (end) log.scrollTop = log.scrollHeight; });
			i.addEventListener('error', () => { a.classList.remove('img'); a.textContent = '📎 ' + f.n; });
			a.append(i);
		} else a.append(el('span', '', '📎 ' + f.n), el('small', '', size));
		return a;
	}
	function bubble(m) {
		if (seen.has(m.id)) return;
		seen.add(m.id); last = Math.max(last, m.id);
		const mine = m.s === 'v';
		const b = el('div', 'chat-msg ' + (mine ? 'me' : 'team'));
		b.append(el('small', '', (mine ? T.you : (m.a ? m.a + ' · ' + T.team : T.team)) + ' · ' + fmtTime(m.t)));
		if (m.b) b.append(el('p', '', m.b));
		(m.f || []).forEach(f => b.append(fileEl(f)));
		log.append(b);
		log.scrollTop = log.scrollHeight;
	}
	function reset(intro) {
		log.replaceChildren(); seen = new Set(); last = 0;
		if (intro) { const b = el('div', 'chat-msg team intro'); b.append(el('small', '', T.team), el('p', '', T.hello)); log.append(b); }
		newBtn.hidden = !S.id;
		box.classList.toggle('has-thread', !!S.id);
	}
	const say = (txt, bad) => { status.textContent = txt || ''; status.classList.toggle('err', !!bad); };

	/* ---------- załączniki: wybór i lista wspólne z formularzem (assets/site.js) */
	// site.js stoi na stronie po tym skrypcie, więc czekamy, aż wykonają się wszystkie (DOMContentLoaded)
	document.addEventListener('DOMContentLoaded', () => {
		A = window.__dodoAttach || null; if (!A) return;
		const parts = { button: '.chat-clip', 'input[type=file]': '.chat-file', '.attach-list': '.attach-list' };
		pick = A.pick({ querySelector: s => $(parts[s]) }, say);
		$('.chat-clip').hidden = false;
	});

	async function api(path, opt) {
		const r = await fetch(API + path, opt);
		let d = {}; try { d = await r.json(); } catch (e) { }
		return { ok: r.ok, status: r.status, d };
	}

	async function poll() {
		if (!S.id || busy) return;
		let r;
		try { r = await api(`poll?id=${encodeURIComponent(S.id)}&token=${encodeURIComponent(S.token)}&after=${last}`); } catch (e) { return; }
		if (r.status === 404 && r.d.error === 'brak_rozmowy') { S = { anon: S.anon, name: S.name }; save(); reset(true); note(T.lost); return; }
		if (!r.ok) return;
		const before = last;
		(r.d.msgs || []).forEach(bubble);
		if (last !== before) lastActivity = Date.now();
		box.dataset.status = r.d.status || 'open';
		const cl = log.querySelector('.chat-note.closed');
		if (r.d.status === 'closed' && !cl) note(T.closed, 'closed'); else if (r.d.status !== 'closed' && cl) cl.remove();
		if (r.d.status === 'blocked') { say(T.blocked, true); text.disabled = go.disabled = true; }
	}
	// odpytywanie: co 5 s, gdy rozmowa jest świeża; rzadziej, gdy od dawna nic się nie dzieje; wcale, gdy karta jest w tle
	function schedule() {
		clearTimeout(timer);
		if (!S.id || document.hidden) return;
		const idle = Date.now() - lastActivity;
		const wait = idle < 10 * 60e3 ? 5000 : idle < 60 * 60e3 ? 20000 : 0;
		if (!wait) return;
		timer = setTimeout(async () => { await poll(); schedule(); }, wait);
	}
	document.addEventListener('visibilitychange', async () => { if (!document.hidden && S.id) { lastActivity = Date.now(); await poll(); } schedule(); });
	addEventListener('focus', () => { if (S.id) { lastActivity = Date.now(); schedule(); } });

	/* ---------- wysyłanie */
	const grow = () => { text.style.height = 'auto'; text.style.height = Math.min(text.scrollHeight, 160) + 'px'; };
	text.addEventListener('input', grow);
	text.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
	form.addEventListener('submit', async e => {
		e.preventDefault();
		const body = text.value.trim(), files = pick ? pick.files : [];
		if ((!body && !files.length) || busy) return;
		busy = true; go.disabled = true; if (pick) pick.busy = true; say(files.length ? T.files : T.sending);
		const anon = S.anon !== false;
		const payload = { text: body, name: anon ? '' : (nameIn.value.trim().slice(0, 40)), lang: pl ? 'pl' : 'en', origin: box.dataset.origin || 'firma', hp: form.elements.hp.value };
		if (S.id) { payload.id = S.id; payload.token = S.token; }
		let r = null;
		let opt = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) };
		if (files.length) {
			const fd = new FormData();
			Object.entries(payload).forEach(([k, v]) => fd.append(k, v)); files.forEach(f => fd.append('files', f, f.name));
			opt = { method: 'POST', body: fd };
		}
		try { r = await api('send', opt); } catch (e) { }
		busy = false; go.disabled = false; if (pick) pick.busy = false;
		if (r && [413, 415, 507].includes(r.status)) { say((A && A.err[r.d.error]) || T.full, true); return; }
		if (!r || (!r.ok && ![429, 403, 400].includes(r.status))) { say(T.off, true); return; }
		if (r.status === 429) { say(r.d.error === 'za_duzo_rozmow' ? T.many : T.fast, true); return; }
		if (r.status === 403) { say(r.d.error === 'zablokowana' ? T.blocked : T.off, true); return; }
		if (!r.ok) { say('', false); return; }
		const first = !S.id;
		if (r.d.token) { S.id = r.d.id; S.token = r.d.token; S.code = r.d.code; save(); }
		if (first) { log.querySelector('.intro')?.remove(); newBtn.hidden = false; box.classList.add('has-thread'); }
		if (r.d.msg) bubble(r.d.msg);
		text.value = ''; if (pick) pick.clear(); grow(); say('');
		if (first) note(T.wait + ' ' + T.code + ': #' + (S.code || ''));
		lastActivity = Date.now(); schedule();
		text.focus();
	});
	newBtn.addEventListener('click', () => {
		if (!confirmNew()) return;
		S = { anon: S.anon, name: S.name }; save(); clearTimeout(timer);
		text.disabled = go.disabled = false; say('');
		reset(true);
	});
	// bez okienek systemowych (confirm): drugie kliknięcie w ciągu 4 s potwierdza
	let armed = 0;
	function confirmNew() {
		if (Date.now() - armed < 4000) { armed = 0; return true; }
		armed = Date.now(); say(T.newQ); setTimeout(() => { if (armed && Date.now() - armed >= 4000) { armed = 0; if (status.textContent === T.newQ) say(''); } }, 4100);
		return false;
	}

	/* ---------- start */
	reset(!S.id);
	if (S.id) poll().then(schedule);
	// ?czat w adresie albo #czat: od razu do okienka
	if (location.hash === '#czat') setTimeout(() => text.focus({ preventScroll: false }), 400);
})();
