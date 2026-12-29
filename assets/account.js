/* Dodos Modding — konta. Ten plik NIE jest dołączany do stron na GitHub Pages:
   dokleja go dopiero serwer Cloudflare (cloudflare/src/index.js), gdy konta są włączone.
   data-accounts="admin" → widoczne tylko dla administratorów (testy), "on" → dla wszystkich. */
(() => {
	'use strict';
	const S = document.currentScript, MODE = S?.dataset.accounts || 'off';
	if (MODE === 'off') return;
	const PL = document.documentElement.lang !== 'en';
	const t = (pl, en) => PL ? pl : en;
	const API = '/api';
	const PREFIX = location.pathname.startsWith('/en/') ? '/en/' : '/';

	const h = (tag, attrs = {}, ...kids) => {
		const el = document.createElement(tag);
		for (const [k, v] of Object.entries(attrs || {})) {
			if (v == null || v === false) continue;
			if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
			else if (k === 'text') el.textContent = v;
			else el.setAttribute(k, v === true ? '' : v);
		}
		for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
		return el;
	};
	const svg = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = d; return s; };
	const ICON = {
		user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
		heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
		bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
		star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
		shield: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
		chat: '<path d="M4 5h16v11H9l-5 4z"/>'
	};

	async function api(path, opts = {}) {
		const r = await fetch(API + path, { credentials: 'same-origin', headers: opts.body ? { 'content-type': 'application/json' } : {}, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
		const data = await r.json().catch(() => ({}));
		if (!r.ok) throw Object.assign(new Error(data.error || r.status), { code: data.error, status: r.status });
		return data;
	}

	const ERR = {
		zamkniete: t('Konta są jeszcze w testach — logować mogą się tylko administratorzy.', 'Accounts are still being tested — only administrators can sign in.'),
		konto_zajete: t('Ta metoda logowania należy już do innego konta.', 'This sign-in method already belongs to another account.'),
		anulowano: t('Logowanie przerwane.', 'Sign-in cancelled.'),
		inne_konto: t('Ten link dodaje e‑mail do innego konta. Zaloguj się na konto, z którego go zamówiono, i wyślij link jeszcze raz.', 'This link adds an email to a different account. Sign in to the account that requested it and send the link again.'),
		link_wygasl: t('Link logowania wygasł albo został już użyty.', 'The sign-in link has expired or was already used.'),
		zablokowane: t('To konto jest zablokowane.', 'This account is blocked.'),
		blad: t('Nie udało się zalogować. Spróbuj ponownie.', 'Sign-in failed. Please try again.'),
		za_czesto: t('Za dużo prób — spróbuj za chwilę.', 'Too many attempts — try again shortly.')
	};
	const PROV = { discord: 'Discord', google: 'Google', github: 'GitHub', steam: 'Steam', email: 'E-mail', dev: t('Test (lokalnie)', 'Test (local)') };

	let ME = null, INDEX = null;
	const index = async () => INDEX || (INDEX = await fetch('/content/mods-index.json').then(r => r.json()).then(d => Object.fromEntries((d.mods || []).map(m => [String(m.id), m]))).catch(() => ({})));

	/* ------------------------------------------------------------ przycisk w nagłówku */
	const navBtn = h('button', { type: 'button', class: 'acct-nav', 'aria-label': t('Konto', 'Account'), hidden: true, onclick: () => openPanel() });
	function paintNav() {
		navBtn.replaceChildren();
		if (ME?.user?.avatar) navBtn.append(h('img', { src: ME.user.avatar, alt: '', width: 26, height: 26, referrerpolicy: 'no-referrer' }));
		else navBtn.append(svg(ICON.user));
		const n = (ME?.unread || 0) + (ME?.inbox || 0) + (ME?.modInbox || 0);
		if (n) navBtn.append(h('span', { class: 'acct-dot', text: n > 9 ? '9+' : String(n) }));
		navBtn.hidden = MODE === 'admin' && !ME?.user && location.hash !== '#konto';
	}
	document.querySelector('.nav-actions')?.prepend(navBtn);

	/* ------------------------------------------------------------ panel konta */
	const dlg = h('dialog', { class: 'acct-dialog', 'aria-label': t('Konto', 'Account') });
	dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
	dlg.addEventListener('close', () => { if (location.hash === '#konto') history.replaceState(null, '', location.pathname + location.search.replace(/([?&])konto=[^&]*&?/, '$1').replace(/[?&]$/, '')); });
	document.body.append(dlg);

	const closeBtn = () => h('button', { type: 'button', class: 'acct-x', 'aria-label': t('Zamknij', 'Close'), onclick: () => dlg.close(), text: '×' });
	const section = (title, ...kids) => h('div', { class: 'acct-sec' }, h('h3', { text: title }), ...kids);
	const msg = (text, kind = '') => h('p', { class: 'acct-msg ' + kind, text });

	async function openPanel() {
		dlg.replaceChildren(closeBtn(), h('p', { class: 'acct-msg', text: t('Ładowanie…', 'Loading…') }));
		if (!dlg.open) dlg.showModal();
		try { ME = await api('/me'); } catch { ME = { user: null }; }
		paintNav();
		dlg.replaceChildren(closeBtn(), ...(ME.user ? await accountView() : await loginView()));
	}

	async function loginView() {
		const out = [h('h2', { text: t('Zaloguj się', 'Sign in') })];
		const code = new URLSearchParams(location.search).get('konto');
		if (code && ERR[code]) out.push(msg(ERR[code], 'bad'));
		if (MODE === 'admin') out.push(msg(t('Tryb testowy: konta widzą tylko administratorzy.', 'Test mode: only administrators can see accounts.')));
		let list = [];
		try { list = (await api('/auth/providers')).providers; } catch { }
		const next = location.pathname + location.search.replace(/([?&])konto=[^&]*&?/, '$1').replace(/[?&]$/, '');
		const btns = h('div', { class: 'acct-providers' }, list.filter(p => p !== 'email').map(p =>
			h('a', { class: 'btn acct-p acct-p-' + p, href: `${API}/auth/${p}/start?next=${encodeURIComponent(next)}` }, t('Przez ', 'With ') + PROV[p])));
		out.push(btns);
		if (list.includes('email')) out.push(emailForm(next, false));
		out.push(h('p', { class: 'acct-fine', text: t('Zapisujemy tylko nick, awatar i metodę logowania. Konto usuniesz jednym przyciskiem.', 'We only store your nickname, avatar and sign-in method. You can delete your account with one button.') }));
		return out;
	}

	function emailForm(next, link) {
		const input = h('input', { type: 'email', required: true, placeholder: t('Twój e-mail', 'Your email'), autocomplete: 'email' });
		const note = h('p', { class: 'acct-msg' });
		return h('form', { class: 'acct-email', onsubmit: async e => {
			e.preventDefault(); note.textContent = '…';
			try { await api('/auth/email/start', { method: 'POST', body: { email: input.value, next, link, lang: PL ? 'pl' : 'en' } }); note.textContent = t('Wysłaliśmy link — sprawdź skrzynkę (działa 15 minut).', 'We sent you a link — check your inbox (valid for 15 minutes).'); }
			catch (er) { note.textContent = ERR[er.code] || t('Nie udało się wysłać linku.', 'Could not send the link.'); }
		} }, input, h('button', { class: 'btn', type: 'submit', text: t('Wyślij link', 'Send link') }), note);
	}

	async function accountView() {
		const u = ME.user, idx = await index();
		const name = h('input', { value: u.name, maxlength: 40, 'aria-label': t('Nazwa', 'Name') });
		const out = [h('div', { class: 'acct-head' },
			u.avatar ? h('img', { src: u.avatar, alt: '', width: 56, height: 56, referrerpolicy: 'no-referrer' }) : h('span', { class: 'acct-ava' }, svg(ICON.user)),
			h('div', {}, h('h2', { text: u.name }), h('small', { text: { admin: t('Administrator', 'Administrator'), creator: t('Twórca', 'Creator') + (u.creator ? ` · ${u.creator}` : ''), user: t('Gracz', 'Player') }[u.role] || '' })))];

		// admin: skrzynka moderacji na samej górze (najważniejsza codzienna sprawa)
		if (u.role === 'admin') out.push(section(t('Moderacja', 'Moderation'), await modInboxBox()));

		// powiadomienia
		const nl = h('ul', { class: 'acct-list' });
		try {
			const { notifications } = await api('/notifications');
			if (!notifications.length) nl.append(h('li', { class: 'acct-empty', text: t('Brak powiadomień.', 'No notifications.') }));
			for (const n of notifications) nl.append(h('li', { class: n.read_at ? '' : 'unread' }, h('a', { href: n.url ? (PREFIX === '/en/' ? n.url.replace(/^\/mod-/, '/en/mod-') : n.url) : '#', text: n.title }), h('time', { text: new Date(n.created_at * 1000).toLocaleDateString(PL ? 'pl-PL' : 'en-GB') })));
			if (ME.unread) api('/notifications/read', { method: 'POST' }).then(() => { ME.unread = 0; paintNav(); }).catch(() => {});
		} catch { }
		out.push(section(t('Powiadomienia', 'Notifications'), nl));

		// ulubione i obserwowani
		const fl = h('div', { class: 'acct-favs' });
		if (!ME.favorites.length) fl.append(h('p', { class: 'acct-empty', text: t('Kliknij serduszko na stronie moda, żeby go tu zapisać.', 'Tap the heart on a mod page to save it here.') }));
		for (const id of ME.favorites) { const m = idx[id]; fl.append(h('a', { class: 'acct-fav', href: `${PREFIX}mod-${id}.html` }, m?.image ? h('img', { src: m.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : null, h('span', { text: m?.title || `#${id}` }))); }
		out.push(section(t('Ulubione mody', 'Favourite mods'), fl));
		if (ME.follows.length) out.push(section(t('Obserwowani twórcy', 'Followed creators'), h('p', { class: 'acct-tags' }, ME.follows.map(c => h('span', { class: 'acct-tag' }, Object.values(idx).find(m => m.a === c)?.author || c, h('button', { type: 'button', 'aria-label': t('Przestań obserwować', 'Unfollow'), text: '×', onclick: async () => { await api(`/follows/${c}`, { method: 'DELETE' }); openPanel(); } }))))));

		// admin: skrzynka moderacji od razu pod nagłówkiem; zwykły użytkownik: jego wiadomości do moderacji
		if (u.role !== 'admin') out.push(await inboxSection());

		// ustawienia: nazwa i metody logowania
		const have = new Set(ME.identities.map(i => i.provider));
		out.push(section(t('Ustawienia', 'Settings'),
			h('form', { class: 'acct-row', onsubmit: async e => { e.preventDefault(); try { await api('/me', { method: 'PATCH', body: { name: name.value } }); openPanel(); } catch { } } }, name, h('button', { class: 'btn small', type: 'submit', text: t('Zapisz', 'Save') })),
			h('ul', { class: 'acct-list' }, ME.identities.map(i => h('li', {}, h('b', { text: PROV[i.provider] || i.provider }), h('span', { text: i.label || '' }),
				ME.identities.length > 1 ? h('button', { type: 'button', class: 'btn small', text: t('Odłącz', 'Unlink'), onclick: async () => { await api(`/me/identities/${i.provider}`, { method: 'DELETE' }); openPanel(); } }) : null))),
			h('div', { class: 'acct-providers' }, ME.providers.filter(p => !have.has(p) && p !== 'email' && p !== 'dev').map(p => h('a', { class: 'btn small', href: `${API}/auth/${p}/start?link=1&next=${encodeURIComponent(location.pathname)}`, text: '+ ' + PROV[p] }))),
			ME.providers.includes('email') && !have.has('email') ? emailForm(location.pathname, true) : null));

		// konto twórcy
		if (u.role === 'user' && !u.creator) {
			const inp = h('input', { placeholder: 'kingmods.net/en/profile/…', required: true });
			const note = h('p', { class: 'acct-msg', text: ME.claim ? (ME.claim.status === 'pending' ? t(`Prośba o profil „${ME.claim.creator_slug}” czeka na sprawdzenie.`, `Request for “${ME.claim.creator_slug}” is waiting for review.`) : t('Prośba odrzucona — napisz do nas.', 'Request rejected — contact us.')) : '' });
			out.push(section(t('Jesteś twórcą?', 'Are you a creator?'),
				h('p', { class: 'acct-fine', text: t('Połącz konto z profilem KingMods. Dostaniesz kod do wklejenia w opisie profilu — po nim potwierdzimy, że profil jest Twój.', 'Link your account to your KingMods profile. You will get a code to paste into your profile description — that is how we confirm the profile is yours.') }),
				h('form', { class: 'acct-row', onsubmit: async e => { e.preventDefault(); try { const r = await api('/creator/claim', { method: 'POST', body: { creator: inp.value } }); note.textContent = t(`Wklej ten kod w opisie profilu KingMods: ${r.code}`, `Paste this code into your KingMods profile description: ${r.code}`); } catch { note.textContent = t('Podaj adres profilu KingMods.', 'Enter your KingMods profile address.'); } } }, inp, h('button', { class: 'btn small', type: 'submit', text: t('Wyślij', 'Send') })), note));
		}

		if (u.role === 'admin') out.push(await adminView());

		// RODO i wylogowanie
		const del = h('button', { type: 'button', class: 'btn small acct-danger', text: t('Usuń konto', 'Delete account'), onclick: async () => {
			if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = t('Na pewno? Kliknij jeszcze raz — usuniemy wszystko', 'Sure? Click again — everything will be deleted'); return; }
			await api('/me', { method: 'DELETE' }); location.reload();
		} });
		out.push(h('div', { class: 'acct-foot' },
			h('a', { class: 'btn small', href: `${API}/me/export`, download: 'dodos-modding-konto.json', text: t('Pobierz moje dane', 'Download my data') }), del,
			h('button', { type: 'button', class: 'btn small', text: t('Wyloguj', 'Sign out'), onclick: async () => { await api('/me/logout', { method: 'POST' }); location.reload(); } })));
		return out;
	}

	async function adminView() {
		const box = h('div');
		try {
			const [st, rep, cl] = await Promise.all([api('/admin/stats'), api('/admin/reports'), api('/admin/claims')]);
			box.append(h('p', { class: 'acct-tags' }, [[t('kont', 'accounts'), st.users], [t('komentarzy', 'comments'), st.comments], [t('ulubionych', 'favourites'), st.favorites], [t('ocen', 'ratings'), st.ratings], [t('zgłoszeń', 'reports'), st.openReports]].map(([k, v]) => h('span', { class: 'acct-tag', text: `${v} ${k}` }))));
			const rl = h('ul', { class: 'acct-list' });
			for (const r of rep.reports) rl.append(h('li', {}, h('a', { href: `/mod-${r.mod_id}.html#komentarze`, text: `${r.author}: ${r.body.slice(0, 80)}` }), h('span', { text: `×${r.n}${r.reason ? ' — ' + r.reason : ''}` }),
				h('button', { type: 'button', class: 'btn small', text: t('Ukryj', 'Hide'), onclick: async () => { await api(`/comments/${r.comment_id}/hide`, { method: 'POST', body: { hidden: true } }); openPanel(); } }),
				h('button', { type: 'button', class: 'btn small', text: t('W porządku', 'Fine'), onclick: async () => { await api(`/comments/${r.comment_id}/hide`, { method: 'POST', body: { hidden: false } }); openPanel(); } })));
			if (!rep.reports.length) rl.append(h('li', { class: 'acct-empty', text: t('Brak zgłoszeń.', 'No reports.') }));
			box.append(h('h4', { text: t('Zgłoszone komentarze', 'Reported comments') }), rl);
			const cll = h('ul', { class: 'acct-list' });
			for (const c of cl.claims) {
				const res = h('span');
				cll.append(h('li', {}, h('b', { text: c.name }), h('a', { href: `https://www.kingmods.net/en/profile/${c.creator_slug}`, target: '_blank', rel: 'noopener', text: c.creator_slug }), h('code', { text: c.code || '' }), res,
					h('button', { type: 'button', class: 'btn small', text: t('Sprawdź kod', 'Check code'), onclick: async () => { const r = await api(`/admin/claims/${c.user_id}/check`, { method: 'POST' }).catch(() => ({ found: null })); res.textContent = r.found ? t(' ✓ kod jest na profilu', ' ✓ code found') : r.found === false ? t(' ✗ brak kodu', ' ✗ no code') : t(' ? KingMods nie odpowiada', ' ? KingMods not responding'); } }),
					h('button', { type: 'button', class: 'btn small', text: t('Zatwierdź', 'Approve'), onclick: async () => { await api(`/admin/claims/${c.user_id}`, { method: 'POST', body: { approve: true } }); openPanel(); } }),
					h('button', { type: 'button', class: 'btn small', text: t('Odrzuć', 'Reject'), onclick: async () => { await api(`/admin/claims/${c.user_id}`, { method: 'POST', body: { approve: false } }); openPanel(); } })));
			}
			if (!cl.claims.length) cll.append(h('li', { class: 'acct-empty', text: t('Brak próśb o konto twórcy.', 'No creator requests.') }));
			box.append(h('h4', { text: t('Prośby o konto twórcy', 'Creator requests') }), cll);
		} catch { box.append(msg(t('Nie udało się wczytać panelu.', 'Could not load the panel.'), 'bad')); }
		return section(t('Administracja', 'Administration'), box);
	}

	/* ------------------------------------------------------------ wiadomości do moderacji (czat) */
	const fmtTime = at => new Date(at * 1000).toLocaleString(PL ? 'pl-PL' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' });
	let poll = null;
	dlg.addEventListener('close', () => { clearInterval(poll); poll = null; });

	async function inboxSection() {
		const list = h('ul', { class: 'acct-list acct-threads' });
		try {
			const { threads } = await api('/messages');
			if (!threads.length) list.append(h('li', { class: 'acct-empty', text: t('Masz pytanie, problem z modem albo coś do zgłoszenia? Napisz do nas.', 'A question, a problem with a mod or something to report? Write to us.') }));
			for (const th of threads) list.append(h('li', { class: th.unread ? 'unread' : '' },
				h('button', { type: 'button', class: 'acct-thread', onclick: () => openThread(th.id) },
					h('b', { text: th.subject }), h('span', { text: (th.status === 'closed' ? t('zamknięta · ', 'closed · ') : '') + (th.last_from === 'mod' ? t('odpowiedź moderacji', 'moderation replied') : t('czeka na odpowiedź', 'waiting for reply')) + ' · ' + fmtTime(th.updated_at) }))));
		} catch { }
		return section(t('Wiadomości do moderacji', 'Messages to moderation'), list,
			h('button', { type: 'button', class: 'btn small', onclick: () => newThread() }, svg(ICON.chat), t('Nowa wiadomość', 'New message')));
	}

	function newThread(mod) {
		clearInterval(poll);
		const subj = h('input', { maxlength: 120, required: true, placeholder: t('Temat, np. „Błąd w modzie Krone BigX”', 'Subject, e.g. “Bug in Krone BigX mod”') });
		if (mod) subj.value = (idxTitle(mod) || '') ;
		const ta = h('textarea', { maxlength: 4000, rows: 6, required: true, placeholder: t('Opisz sprawę. Odpowiedź dostaniesz tutaj i w powiadomieniach.', 'Describe the issue. You will get the reply here and in notifications.') });
		const note = h('p', { class: 'acct-msg' });
		dlg.replaceChildren(closeBtn(),
			h('button', { type: 'button', class: 'acct-back', onclick: () => openPanel(), text: '← ' + t('Konto', 'Account') }),
			h('h2', { text: t('Napisz do moderacji', 'Write to moderation') }),
			h('p', { class: 'acct-fine', text: t('Wiadomość trafia do całego zespołu Dodos. Odpowie Ci „Moderacja”.', 'Your message goes to the whole Dodos team. “Moderation” will reply.') }),
			h('form', { class: 'acct-cform', onsubmit: async e => {
				e.preventDefault(); note.textContent = '…';
				try { const r = await api('/messages', { method: 'POST', body: { subject: subj.value, body: ta.value, mod } }); openThread(r.id); }
				catch (er) { note.textContent = ERR[er.code] || t('Nie udało się wysłać.', 'Could not send.'); }
			} }, subj, ta, h('button', { class: 'btn', type: 'submit', text: t('Wyślij', 'Send') }), note));
		if (!dlg.open) dlg.showModal();
		subj.focus();
	}
	const idxTitle = id => INDEX?.[id]?.title;

	async function openThread(id) {
		clearInterval(poll);
		await index();
		if (!dlg.open) dlg.showModal();
		const box = h('div', { class: 'acct-chat', 'aria-live': 'polite' });
		const ta = h('textarea', { maxlength: 4000, rows: 2, placeholder: t('Napisz wiadomość…', 'Write a message…') });
		const note = h('p', { class: 'acct-msg' });
		let data, lastCount = -1;
		const head = h('div', { class: 'acct-chat-head' });
		const form = h('form', { class: 'acct-chat-form', onsubmit: async e => {
			e.preventDefault(); if (!ta.value.trim()) return;
			try { await api(`/messages/${id}`, { method: 'POST', body: { body: ta.value } }); ta.value = ''; note.textContent = ''; await load(); }
			catch (er) { note.textContent = er.code === 'watek_zamkniety' ? t('Ta rozmowa jest zamknięta — napisz nową wiadomość.', 'This conversation is closed — start a new message.') : (ERR[er.code] || t('Nie udało się wysłać.', 'Could not send.')); }
		} }, ta, h('button', { class: 'btn small', type: 'submit', text: t('Wyślij', 'Send') }));
		ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
		dlg.replaceChildren(closeBtn(), h('button', { type: 'button', class: 'acct-back', onclick: () => openPanel(), text: '← ' + t('Konto', 'Account') }), head, box, form, note);

		async function load() {
			try { data = await api(`/messages/${id}`); } catch { box.replaceChildren(msg(t('Nie znaleziono rozmowy.', 'Conversation not found.'), 'bad')); clearInterval(poll); return; }
			const th = data.thread, mod = data.asMod;
			head.replaceChildren(...[
				h('div', {}, h('h2', { text: th.subject }), h('small', { text: (mod ? `${th.user.name} · ` : '') + (th.status === 'closed' ? t('rozmowa zamknięta', 'conversation closed') : t('rozmowa otwarta', 'conversation open')) + (th.mod_id ? ' · ' : '') }, th.mod_id ? h('a', { href: `${PREFIX}mod-${th.mod_id}.html`, text: idxTitle(th.mod_id) || `mod ${th.mod_id}` }) : null)),
				mod ? h('button', { type: 'button', class: 'btn small', text: th.status === 'closed' ? t('Otwórz ponownie', 'Reopen') : t('Zamknij sprawę', 'Close case'), onclick: async () => { await api(`/messages/${id}/${th.status === 'closed' ? 'reopen' : 'close'}`, { method: 'POST' }); load(); } }) : null].filter(Boolean));
			// zamknięta sprawa: użytkownik nie pisze dalej, tylko może zacząć nową wiadomość
			const closedForUser = !mod && th.status === 'closed';
			form.hidden = closedForUser;
			note.replaceChildren(...(closedForUser ? [t('Sprawa zamknięta przez moderację. ', 'Case closed by moderation. '), h('button', { type: 'button', class: 'acct-linkbtn', onclick: () => newThread(th.mod_id), text: t('Napisz nową wiadomość', 'Write a new message') })] : []));
			if (data.messages.length === lastCount) return;
			lastCount = data.messages.length;
			box.replaceChildren(...data.messages.map(m => {
				const mine = mod ? m.mod : !m.mod;
				const who = m.mod ? (mod && m.by ? t(`Moderacja (${m.by})`, `Moderation (${m.by})`) : t('Moderacja', 'Moderation')) : (mod ? th.user.name : t('Ty', 'You'));
				return h('div', { class: 'acct-bubble' + (mine ? ' mine' : '') + (m.mod ? ' mod' : '') },
					h('div', { class: 'acct-bubble-who' }, m.mod ? svg(ICON.shield) : null, h('b', { text: who }), h('time', { text: fmtTime(m.at) })),
					h('p', { text: m.body }));
			}));
			box.scrollTop = box.scrollHeight;
			ME = await api('/me').catch(() => ME); paintNav();
		}
		await load();
		poll = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 10000);
		ta.focus();
	}

	async function modInboxBox() {
		const wrap = h('div');
		const render = async status => {
			let list = []; try { list = (await api('/admin/messages?status=' + status)).threads; } catch { }
			const ul = h('ul', { class: 'acct-list acct-threads' });
			if (!list.length) ul.append(h('li', { class: 'acct-empty', text: status === 'open' ? t('Brak otwartych spraw.', 'No open cases.') : t('Brak zamkniętych spraw.', 'No closed cases.') }));
			for (const th of list) ul.append(h('li', { class: th.unread ? 'unread' : '' },
				h('button', { type: 'button', class: 'acct-thread', onclick: () => openThread(th.id) },
					h('b', { text: `${th.user_name}: ${th.subject}` }), h('span', { text: th.last }), h('span', { text: (th.last_from === 'mod' ? t('odpowiedziano · ', 'answered · ') : t('czeka · ', 'waiting · ')) + fmtTime(th.updated_at) }))));
			wrap.replaceChildren(h('h4', {}, t('Skrzynka moderacji', 'Moderation inbox'), ' ',
				h('button', { type: 'button', class: 'acct-tab' + (status === 'open' ? ' on' : ''), onclick: () => render('open'), text: t('Otwarte', 'Open') }),
				h('button', { type: 'button', class: 'acct-tab' + (status === 'closed' ? ' on' : ''), onclick: () => render('closed'), text: t('Zamknięte', 'Closed') })), ul);
		};
		await render('open');
		return wrap;
	}

	const needLogin = () => { if (!ME?.user) { openPanel(); return true; } };
	function favButton(id, on) {
		const fav = h('button', { type: 'button', class: 'btn acct-fav-btn' + (on ? ' on' : ''), 'aria-pressed': String(!!on), onclick: async e => {
			e.stopPropagation();
			if (needLogin()) return;
			const now = fav.classList.toggle('on'); fav.setAttribute('aria-pressed', String(now));
			try { await api(`/favorites/${id}`, { method: now ? 'PUT' : 'DELETE' }); ME.favorites = now ? [...new Set([id, ...ME.favorites])] : ME.favorites.filter(x => x !== id); }
			catch { fav.classList.toggle('on'); }
		} }, svg(ICON.heart), t('Ulubione', 'Favourite'));
		return fav;
	}

	/* ------------------------------------------------------------ okno podglądu moda (katalog i strony modów): serduszko */
	function watchSheet() {
		const body = document.querySelector('.sheet .sheet-body');
		if (!body) return;
		const check = () => {
			const acts = body.querySelector('.sheet-head .actions');
			const m = /\/mod-(\d+)(?:\.html)?$/.exec(location.pathname);
			if (!acts || !m || acts.querySelector('.acct-fav-btn')) return;
			acts.append(favButton(m[1], ME?.favorites?.includes(m[1])));
		};
		new MutationObserver(check).observe(body, { childList: true });
		check();
	}

	/* ------------------------------------------------------------ strona moda: ulubione, ocena, obserwowanie, komentarze */
	async function modPage(id) {
		const actions = document.querySelector('.mod-page .actions');
		if (!actions) return;
		let st; try { st = await api(`/mods/${id}`); } catch { return; }
		const idx = await index(), mod = idx[id];
		const logged = !!ME?.user;
		const need = () => { if (!logged) { openPanel(); return true; } };

		const fav = favButton(id, st.fav);
		const pair = h('div', { class: 'acct-pair' }, fav);
		actions.append(pair);

		if (mod?.a) {
			const isOn = () => ME?.follows?.includes(mod.a);
			const fol = h('button', { type: 'button', class: 'btn acct-follow' + (isOn() ? ' on' : ''), onclick: async () => {
				if (need()) return;
				const on = !fol.classList.contains('on');
				await api(`/follows/${mod.a}`, { method: on ? 'PUT' : 'DELETE' }).then(() => { fol.classList.toggle('on', on); fol.lastChild.textContent = on ? t('Obserwujesz twórcę', 'Following creator') : t('Obserwuj twórcę', 'Follow creator'); }).catch(() => {});
			} }, svg(ICON.bell), h('span', { text: isOn() ? t('Obserwujesz twórcę', 'Following creator') : t('Obserwuj twórcę', 'Follow creator') }));
			pair.append(fol);
		}

		const stars = h('div', { class: 'acct-stars', role: 'radiogroup', 'aria-label': t('Twoja ocena', 'Your rating') });
		const paint = n => [...stars.children].forEach((b, i) => b.classList.toggle('on', i < n));
		for (let i = 1; i <= 5; i++) stars.append(h('button', { type: 'button', role: 'radio', 'aria-label': `${i}/5`, onclick: async () => { if (need()) return; await api(`/mods/${id}/rating`, { method: 'PUT', body: { stars: i } }).catch(() => {}); paint(i); st.mine = i; } }, svg(ICON.star)));
		stars.addEventListener('mouseleave', () => paint(st.mine || 0));
		[...stars.children].forEach((b, i) => b.addEventListener('mouseenter', () => paint(i + 1)));
		paint(st.mine || 0);
		actions.after(h('div', { class: 'acct-rate' }, h('span', { text: t('Twoja ocena', 'Your rating') }), stars,
			st.ratings ? h('small', { text: t(`Dodos: ${st.rating} (${st.ratings})`, `Dodos: ${st.rating} (${st.ratings})`) }) : null));

		// komentarze
		const art = document.querySelector('.mod-desc')?.parentNode || document.querySelector('.mod-page article');
		if (!art) return;
		const wrap = h('div', { class: 'acct-comments', id: 'komentarze' }, h('h2', { text: t('Komentarze', 'Comments') }));
		art.append(wrap);
		const list = h('div', { class: 'acct-clist' });
		const form = (parent, onDone) => {
			const ta = h('textarea', { maxlength: 2000, rows: 3, required: true, placeholder: logged ? t('Napisz komentarz…', 'Write a comment…') : t('Zaloguj się, żeby komentować', 'Sign in to comment') });
			const note = h('p', { class: 'acct-msg' });
			return h('form', { class: 'acct-cform', onsubmit: async e => {
				e.preventDefault(); if (need()) return;
				try { await api(`/mods/${id}/comments`, { method: 'POST', body: { body: ta.value, parent } }); ta.value = ''; onDone?.(); load(); }
				catch (er) { note.textContent = ERR[er.code] || t('Nie udało się dodać komentarza.', 'Could not post the comment.'); }
			} }, ta, h('button', { class: 'btn small', type: 'submit', text: parent ? t('Odpowiedz', 'Reply') : t('Dodaj', 'Post') }), note);
		};
		const item = c => {
			const body = h('div', { class: 'acct-c' + (c.hidden ? ' hidden' : '') },
				h('div', { class: 'acct-cmeta' }, c.author.avatar ? h('img', { src: c.author.avatar, alt: '', width: 28, height: 28, referrerpolicy: 'no-referrer' }) : h('span', { class: 'acct-ava sm' }, svg(ICON.user)),
					h('b', { text: c.author.name }), c.author.role === 'creator' || c.author.creator ? h('span', { class: 'acct-badge', text: t('Twórca', 'Creator') }) : null, c.author.role === 'admin' ? h('span', { class: 'acct-badge', text: 'Dodos' }) : null,
					h('time', { text: new Date(c.at * 1000).toLocaleString(PL ? 'pl-PL' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) })),
				h('p', { text: c.body }));
			const tools = h('div', { class: 'acct-ctools' });
			if (logged && !c.parent) tools.append(h('button', { type: 'button', text: t('Odpowiedz', 'Reply'), onclick: () => { if (!tools.nextSibling?.matches?.('form')) tools.after(form(c.id)); } }));
			if (c.mine || ME?.user?.role === 'admin') tools.append(h('button', { type: 'button', text: t('Usuń', 'Delete'), onclick: async () => { await api(`/comments/${c.id}`, { method: 'DELETE' }); load(); } }));
			if (logged && !c.mine) tools.append(h('button', { type: 'button', text: t('Zgłoś', 'Report'), onclick: async e => { await api(`/comments/${c.id}/report`, { method: 'POST', body: {} }).catch(() => {}); e.target.textContent = t('Zgłoszono', 'Reported'); e.target.disabled = true; } }));
			body.append(tools);
			return body;
		};
		async function load() {
			let data; try { data = await api(`/mods/${id}/comments`); } catch { return; }
			list.replaceChildren();
			const top = data.comments.filter(c => !c.parent);
			if (!top.length) list.append(h('p', { class: 'acct-empty', text: t('Nikt jeszcze nie skomentował. Bądź pierwszy!', 'No comments yet. Be the first!') }));
			for (const c of top) { const node = item(c); for (const r of data.comments.filter(x => x.parent === c.id)) node.append(h('div', { class: 'acct-reply' }, item(r))); list.append(node); }
		}
		wrap.append(form(null), list, h('p', { class: 'acct-fine' }, h('button', { type: 'button', class: 'acct-linkbtn', onclick: () => { if (needLogin()) return; newThread(id); }, text: t('Problem z tym modem? Napisz do moderacji', 'Problem with this mod? Write to moderation') })));
		load();
	}

	/* ------------------------------------------------------------ start */
	(async () => {
		try { ME = await api('/me'); } catch { ME = { user: null }; }
		if (MODE === 'admin' && ME.user?.role !== 'admin') { if (location.hash === '#konto') { paintNav(); openPanel(); } return; }
		paintNav();
		const wid = new URLSearchParams(location.search).get('wiadomosc');
		if (wid && ME.user) openThread(wid);
		else if (location.hash === '#konto') openPanel();
		window.addEventListener('hashchange', () => { if (location.hash === '#konto') openPanel(); });
		const m = /\/mod-(\d+)\.html$/.exec(location.pathname);
		watchSheet();
		if (m) modPage(m[1]);
	})();
})();
