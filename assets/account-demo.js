/* Dodos Modding — PODGLĄD kont dla panelu administracyjnego (zakładka „Cloudflare (podgląd)”).
   Udaje serwer kont (cloudflare/src/api.js) w przeglądarce: odpowiedzi /api/* powstają tutaj,
   dane podglądu leżą w localStorage tej przeglądarki. Strony serwisu tego pliku nie dołączają —
   wstawia go tylko panel do ramki podglądu. */
(() => {
	'use strict';
	const KEY = 'dodo-cf-demo';
	const now = () => Math.floor(Date.now() / 1000);
	const rid = () => Math.random().toString(36).slice(2, 12);
	const USERS = {
		gracz: { id: 'u-gracz', name: 'Rolnik Janek', avatar: null, role: 'user', creator: null },
		admin: { id: 'u-admin', name: 'Siemanek', avatar: null, role: 'admin', creator: 'siemanek' },
		kamil: { id: 'u-kamil', name: 'Agro Kamilos', avatar: null, role: 'creator', creator: 'agro-kamilos' }
	};
	function seed() {
		const t = now();
		return {
			session: 'gracz', names: {},
			favorites: { 'u-gracz': ['85030'] }, follows: { 'u-gracz': ['dor-jannik'] },
			ratings: { '85030': { 'u-gracz': 4, 'u-kamil': 5 } },
			comments: [
				{ id: 'c1', mod: '85030', uid: 'u-kamil', parent: null, body: 'Świetna robota z tym Krone, konfiguracje silnika działają bez zarzutu.', at: t - 86400 * 2, hidden: 0 },
				{ id: 'c2', mod: '85030', uid: 'u-gracz', parent: 'c1', body: 'Potwierdzam, na Bjornholm śmiga.', at: t - 86400, hidden: 0 },
				{ id: 'c3', mod: '85030', uid: 'u-gracz', parent: null, body: 'Czy będzie wersja z przyczepą do sieczki?', at: t - 7200, hidden: 0 }
			],
			reports: [{ comment: 'c3', uid: 'u-kamil', reason: 'Pytanie nie na temat', at: t - 3600, resolved: 0 }],
			notifications: [{ id: 'n1', uid: 'u-gracz', kind: 'new_mod', mod_id: '85998', title: 'Nowy mod: Realistic discharge animation for forage harvesters', url: '/mod-85998.html', created_at: t - 5400, read_at: null }],
			threads: [{ id: 't1', uid: 'u-gracz', subject: 'Krone BigX 480-630 New Gen', mod_id: '85030', status: 'open', last_from: 'user', created_at: t - 1800, updated_at: t - 1800, user_read_at: t - 1800, mod_read_at: 0 }],
			messages: [{ id: 'm1', thread: 't1', mod: 0, by: 'u-gracz', body: 'Cześć, po załadowaniu moda kombajn nie składa hedera. Mapa Bjornholm, FS25 1.6.', at: t - 1800 }],
			claims: []
		};
	}
	const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { return seed(); } };
	const save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { } };
	const me = d => d.session && USERS[d.session] ? { ...USERS[d.session], name: d.names[USERS[d.session].id] || USERS[d.session].name } : null;
	const nameOf = (d, uid) => { const u = Object.values(USERS).find(x => x.id === uid); return d.names[uid] || u?.name || 'Gracz'; };
	const userOf = uid => Object.values(USERS).find(x => x.id === uid) || { role: 'user' };
	const res = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
	const err = (status, code) => res({ error: code }, status);
	const PROVIDERS = ['discord', 'google', 'github', 'steam', 'email'];

	function api(method, path, body) {
		const d = load(), u = me(d), p = path.split('?')[0].split('/').filter(Boolean);
		const done = (x, s) => { save(d); return res(x, s); };
		const need = () => u ? null : err(401, 'zaloguj');
		switch (p[0]) {
			case 'health': return res({ ok: true, accounts: 'demo' });
			case 'auth':
				if (p[1] === 'providers') return res({ providers: PROVIDERS, mode: 'on' });
				if (p[1] === 'email' && p[2] === 'start') return res({ ok: true });
				break;
			case 'me': {
				if (p[1] === 'logout') { d.session = null; return done({ ok: true }); }
				if (!u) return res({ user: null });
				if (!p[1] && method === 'GET') {
					const inbox = d.threads.filter(t => t.uid === u.id && t.last_from === 'mod' && t.updated_at > t.user_read_at).length;
					const modInbox = u.role === 'admin' ? d.threads.filter(t => t.status === 'open' && t.last_from === 'user' && t.updated_at > t.mod_read_at).length : 0;
					const claim = d.claims.find(c => c.uid === u.id);
					return res({ user: u, identities: [{ provider: 'discord', label: u.name.toLowerCase().replace(/\s+/g, '_'), created_at: now() - 86400 * 30 }],
						favorites: d.favorites[u.id] || [], follows: d.follows[u.id] || [], unread: d.notifications.filter(n => n.uid === u.id && !n.read_at).length,
						inbox, modInbox, claim: claim ? { creator_slug: claim.slug, status: claim.status } : null, providers: PROVIDERS });
				}
				if (!p[1] && method === 'PATCH') { d.names[u.id] = String(body?.name || '').slice(0, 40) || u.name; return done({ ok: true }); }
				if (!p[1] && method === 'DELETE') { d.session = null; return done({ ok: true }); }
				if (p[1] === 'export') return res({ uwaga: 'To jest podgląd — prawdziwy plik zawiera wszystkie dane konta.', user: u });
				if (p[1] === 'identities') return err(400, 'ostatnia_metoda');
				break;
			}
			case 'favorites': {
				const no = need(); if (no) return no;
				const l = d.favorites[u.id] ||= [];
				if (method === 'PUT' && !l.includes(p[1])) l.unshift(p[1]);
				if (method === 'DELETE') d.favorites[u.id] = l.filter(x => x !== p[1]);
				return done({ ok: true, on: method === 'PUT' });
			}
			case 'follows': {
				const no = need(); if (no) return no;
				const l = d.follows[u.id] ||= [];
				if (method === 'PUT' && !l.includes(p[1])) l.push(p[1]);
				if (method === 'DELETE') d.follows[u.id] = l.filter(x => x !== p[1]);
				return done({ ok: true, on: method === 'PUT' });
			}
			case 'mods': {
				const id = p[1], r = d.ratings[id] || {};
				if (!p[2]) {
					const vals = Object.values(r);
					const favs = Object.values(d.favorites).filter(l => l.includes(id)).length;
					return res({ rating: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 100) / 100 : null, ratings: vals.length, favorites: favs, mine: u ? r[u.id] || null : null, fav: u ? (d.favorites[u.id] || []).includes(id) : false });
				}
				if (p[2] === 'rating') { const no = need(); if (no) return no; d.ratings[id] = r; if (method === 'PUT') r[u.id] = body.stars; else delete r[u.id]; return done({ ok: true }); }
				if (p[2] === 'comments') {
					if (method === 'GET') {
						const admin = u?.role === 'admin';
						return res({ comments: d.comments.filter(c => c.mod === id && (!c.hidden || admin || c.uid === u?.id)).map(c => {
							const a = userOf(c.uid);
							return { id: c.id, parent: c.parent, body: c.body, at: c.at, edited: null, hidden: !!c.hidden, author: { id: c.uid, name: nameOf(d, c.uid), avatar: null, role: a.role, creator: a.creator }, mine: c.uid === u?.id };
						}) });
					}
					if (method === 'POST') {
						const no = need(); if (no) return no;
						const text = String(body?.body || '').trim(); if (text.length < 2) return err(400, 'pusty_komentarz');
						const c = { id: rid(), mod: id, uid: u.id, parent: body.parent || null, body: text.slice(0, 2000), at: now(), hidden: 0 };
						d.comments.push(c);
						const parent = d.comments.find(x => x.id === c.parent);
						if (parent && parent.uid !== u.id) d.notifications.unshift({ id: rid(), uid: parent.uid, kind: 'reply', mod_id: id, title: `${u.name} odpowiedział(a) na Twój komentarz`, url: `/mod-${id}.html#komentarze`, created_at: now(), read_at: null });
						return done({ ok: true, id: c.id }, 201);
					}
				}
				break;
			}
			case 'comments': {
				const no = need(); if (no) return no;
				const c = d.comments.find(x => x.id === p[1]); if (!c) return err(404, 'nie_ma');
				if (!p[2] && method === 'DELETE') { d.comments = d.comments.filter(x => x.id !== c.id && x.parent !== c.id); return done({ ok: true }); }
				if (p[2] === 'report') { d.reports.push({ comment: c.id, uid: u.id, reason: body?.reason || null, at: now(), resolved: 0 }); return done({ ok: true }); }
				if (p[2] === 'hide' && u.role === 'admin') { c.hidden = body?.hidden === false ? 0 : 1; d.reports.forEach(r => { if (r.comment === c.id) r.resolved = 1; }); return done({ ok: true }); }
				break;
			}
			case 'notifications': {
				const no = need(); if (no) return no;
				if (method === 'GET') return res({ notifications: d.notifications.filter(n => n.uid === u.id).slice(0, 50) });
				if (p[1] === 'read') { d.notifications.forEach(n => { if (n.uid === u.id && !n.read_at) n.read_at = now(); }); return done({ ok: true }); }
				break;
			}
			case 'creator': {
				const no = need(); if (no) return no;
				const slug = String(body?.creator || '').toLowerCase().replace(/^.*\/profile\//, '').replace(/[/?#].*$/, '');
				if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(slug)) return err(400, 'zly_profil');
				const code = 'dodos-' + rid().slice(0, 8);
				d.claims = d.claims.filter(c => c.uid !== u.id); d.claims.push({ uid: u.id, slug, code, status: 'pending', at: now() });
				return done({ ok: true, code });
			}
			case 'messages': {
				const no = need(); if (no) return no;
				const admin = u.role === 'admin';
				if (!p[1]) {
					if (method === 'GET') return res({ threads: d.threads.filter(t => t.uid === u.id).sort((a, b) => b.updated_at - a.updated_at).map(t => ({ ...t, unread: t.last_from === 'mod' && t.updated_at > t.user_read_at })) });
					const subject = String(body?.subject || '').trim(), text = String(body?.body || '').trim();
					if (subject.length < 3 || text.length < 2) return err(400, 'pusta_wiadomosc');
					const t = { id: rid(), uid: u.id, subject, mod_id: body.mod || null, status: 'open', last_from: 'user', created_at: now(), updated_at: now(), user_read_at: now(), mod_read_at: 0 };
					d.threads.push(t); d.messages.push({ id: rid(), thread: t.id, mod: 0, by: u.id, body: text, at: now() });
					return done({ ok: true, id: t.id }, 201);
				}
				const t = d.threads.find(x => x.id === p[1]);
				if (!t || (t.uid !== u.id && !admin)) return err(404, 'nie_ma');
				const asMod = admin && t.uid !== u.id;
				if (!p[2] && method === 'GET') {
					t[asMod ? 'mod_read_at' : 'user_read_at'] = now(); save(d);
					return res({ thread: { id: t.id, subject: t.subject, mod_id: t.mod_id, status: t.status, created_at: t.created_at, user: asMod ? { id: t.uid, name: nameOf(d, t.uid), avatar: null } : null },
						messages: d.messages.filter(m => m.thread === t.id).map(m => ({ id: m.id, mod: !!m.mod, body: m.body, at: m.at, by: m.mod && admin ? nameOf(d, m.by) : null })), asMod });
				}
				if (!p[2] && method === 'POST') {
					if (!asMod && t.status === 'closed') return err(409, 'watek_zamkniety');
					const text = String(body?.body || '').trim(); if (!text) return err(400, 'pusta_wiadomosc');
					d.messages.push({ id: rid(), thread: t.id, mod: asMod ? 1 : 0, by: u.id, body: text, at: now() });
					Object.assign(t, { updated_at: now(), last_from: asMod ? 'mod' : 'user', [asMod ? 'mod_read_at' : 'user_read_at']: now() });
					if (!asMod) t.status = 'open';
					if (asMod) d.notifications.unshift({ id: rid(), uid: t.uid, kind: 'mod_reply', mod_id: t.mod_id, title: `Moderacja odpowiedziała: ${t.subject}`, url: `/modding-fs25.html?wiadomosc=${t.id}#konto`, created_at: now(), read_at: null });
					return done({ ok: true }, 201);
				}
				if ((p[2] === 'close' || p[2] === 'reopen') && asMod) { t.status = p[2] === 'close' ? 'closed' : 'open'; return done({ ok: true }); }
				break;
			}
			case 'admin': {
				if (u?.role !== 'admin') return err(403, 'tylko_admin');
				if (p[1] === 'stats') return res({ users: 3, comments: d.comments.length, favorites: Object.values(d.favorites).flat().length, ratings: Object.values(d.ratings).reduce((a, r) => a + Object.keys(r).length, 0), openReports: new Set(d.reports.filter(r => !r.resolved).map(r => r.comment)).size });
				if (p[1] === 'reports') return res({ reports: d.reports.filter(r => !r.resolved).map(r => { const c = d.comments.find(x => x.id === r.comment) || {}; return { comment_id: r.comment, reason: r.reason, created_at: r.at, body: c.body || '', mod_id: c.mod, hidden: c.hidden, author: nameOf(d, c.uid), n: d.reports.filter(x => x.comment === r.comment && !x.resolved).length }; }) });
				if (p[1] === 'claims' && !p[2]) return res({ claims: d.claims.filter(c => c.status === 'pending').map(c => ({ user_id: c.uid, creator_slug: c.slug, code: c.code, name: nameOf(d, c.uid) })) });
				if (p[1] === 'claims' && p[3] === 'check') return res({ found: null });
				if (p[1] === 'claims' && p[2]) { const c = d.claims.find(x => x.uid === p[2]); if (c) c.status = body?.approve === false ? 'rejected' : 'approved'; return done({ ok: true }); }
				if (p[1] === 'messages') {
					const st = /status=closed/.test(path) ? 'closed' : 'open';
					return res({ threads: d.threads.filter(t => t.status === st).map(t => { const ms = d.messages.filter(m => m.thread === t.id); return { ...t, user_name: nameOf(d, t.uid), unread: t.last_from === 'user' && t.updated_at > t.mod_read_at, last: (ms[ms.length - 1]?.body || '').slice(0, 140) }; }).sort((a, b) => (b.unread - a.unread) || (b.updated_at - a.updated_at)) });
				}
				break;
			}
		}
		return err(404, 'nie_ma');
	}

	// fetch do /api/* obsługuje podgląd; reszta (np. /content/mods-index.json) idzie normalnie
	const real = window.fetch.bind(window);
	window.fetch = async (input, opts = {}) => {
		const url = new URL(typeof input === 'string' ? input : input.url, location.href);
		if (url.origin === location.origin && url.pathname.startsWith('/api/')) {
			let body = null; try { body = opts.body ? JSON.parse(opts.body) : null; } catch { }
			await new Promise(r => setTimeout(r, 120)); // jak prawdziwy serwer — odpowiedź po chwili
			return api((opts.method || 'GET').toUpperCase(), url.pathname.slice(5) + url.search, body);
		}
		return real(input, opts);
	};
	// przyciski logowania (Discord, Google…) w podglądzie od razu logują jako gracz
	document.addEventListener('click', e => {
		const a = e.target.closest('a[href^="/api/"]');
		if (!a) return;
		e.preventDefault();
		if (!a.getAttribute('href').startsWith('/api/auth/')) return; // np. „Pobierz moje dane” — w podglądzie bez pliku
		const d = load(); d.session = d.session || 'gracz'; save(d);
		location.href = location.pathname + '#konto'; location.reload();
	}, true);
	window.__dodoDemo = { reset: () => { localStorage.removeItem(KEY); }, setRole: r => { const d = load(); d.session = r || null; save(d); } };
})();
