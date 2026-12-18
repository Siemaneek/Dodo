// API kont: /api/me, ulubione, obserwowanie, oceny, komentarze, powiadomienia, konta twórców, moderacja
import { now, randomId, json, err, sameOrigin, body, rateOk, modId, slug, clean } from './util.js';
import { currentUser, handleAuth, logout, providers, unlink } from './auth.js';

const pub = u => u && ({ id: u.id, name: u.name, avatar: u.avatar, role: u.role, creator: u.creator_slug || null });

export async function handleApi(req, env, url) {
	const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
	const mode = env.ACCOUNTS || 'off';
	const M = req.method;

	if (parts[0] === 'health') return json({ ok: true, accounts: mode });
	if (mode === 'off') return err(404, 'nie_ma');
	if (!env.DB) return err(503, 'brak_bazy');

	if (parts[0] === 'auth') {
		if (parts[1] === 'providers') return json({ providers: providers(env), mode });
		return handleAuth(req, env, url, parts.slice(1));
	}

	const user = await currentUser(req, env);
	// tryb „tylko admin”: całe API (także odczyty) widzą wyłącznie administratorzy
	if (mode !== 'on' && user?.role !== 'admin') return parts[0] === 'me' && M === 'GET' ? json({ user: null }) : err(404, 'nie_ma');

	// każda zmiana stanu: tylko z naszej strony
	if (M !== 'GET' && M !== 'HEAD' && !sameOrigin(req, url)) return err(403, 'zle_zrodlo');
	const db = env.DB;
	const need = () => user ? null : err(401, 'zaloguj');

	switch (parts[0]) {
		case 'me': {
			if (parts[1] === 'logout' && M === 'POST') return logout(req, env, url);
			if (!user) return json({ user: null });
			if (M === 'GET' && !parts[1]) {
				const [ids, favs, fol, unread] = await Promise.all([
					db.prepare('SELECT provider, label, created_at FROM identities WHERE user_id = ? ORDER BY created_at').bind(user.id).all(),
					db.prepare('SELECT mod_id FROM favorites WHERE user_id = ? ORDER BY created_at DESC').bind(user.id).all(),
					db.prepare('SELECT creator FROM follows WHERE user_id = ?').bind(user.id).all(),
					db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL').bind(user.id).first()
				]);
				const claim = await db.prepare('SELECT creator_slug, status FROM creator_claims WHERE user_id = ?').bind(user.id).first();
				const inbox = await db.prepare("SELECT COUNT(*) AS n FROM threads WHERE user_id = ? AND last_from = 'mod' AND updated_at > user_read_at").bind(user.id).first();
				const modInbox = user.role === 'admin' ? await db.prepare("SELECT COUNT(*) AS n FROM threads WHERE status = 'open' AND last_from = 'user' AND updated_at > mod_read_at").first() : null;
				return json({ user: pub(user), identities: ids.results, favorites: favs.results.map(r => r.mod_id), follows: fol.results.map(r => r.creator), unread: unread?.n || 0, inbox: inbox?.n || 0, modInbox: modInbox?.n || 0, claim: claim || null, providers: providers(env) });
			}
			if (M === 'PATCH' && !parts[1]) {
				const b = await body(req);
				const name = clean(b.name, 40);
				if (name.length < 2) return err(400, 'za_krotka_nazwa');
				await db.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, user.id).run();
				return json({ ok: true });
			}
			if (parts[1] === 'identities' && M === 'DELETE' && parts[2]) return unlink(env, user, parts[2]);
			if (parts[1] === 'export' && M === 'GET') {
				// RODO: wszystkie dane konta w jednym pliku
				const q = sql => db.prepare(sql).bind(user.id).all().then(r => r.results);
				const data = { user: await db.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first(), identities: await q('SELECT provider, subject, label, created_at FROM identities WHERE user_id = ?'),
					favorites: await q('SELECT * FROM favorites WHERE user_id = ?'), follows: await q('SELECT * FROM follows WHERE user_id = ?'), ratings: await q('SELECT * FROM ratings WHERE user_id = ?'),
					comments: await q('SELECT * FROM comments WHERE user_id = ?'), notifications: await q('SELECT * FROM notifications WHERE user_id = ?'),
					messages: await q("SELECT t.subject, t.created_at AS thread_created, m.body, CASE m.from_mod WHEN 1 THEN 'Moderacja' ELSE 'Ty' END AS author, m.created_at FROM threads t JOIN messages m ON m.thread_id = t.id WHERE t.user_id = ? ORDER BY m.created_at") };
				return json(data, 200, { 'content-disposition': 'attachment; filename="dodos-modding-konto.json"' });
			}
			if (M === 'DELETE' && !parts[1]) {
				// usunięcie konta jednym przyciskiem: wszystko znika (ON DELETE CASCADE), komentarze też
				await db.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
				return logout(req, env, url);
			}
			break;
		}

		case 'favorites': {
			const id = modId(parts[1]); if (!id) return err(400, 'zly_mod');
			const no = need(); if (no) return no;
			if (M === 'PUT') { await db.prepare('INSERT OR IGNORE INTO favorites (user_id, mod_id, created_at) VALUES (?, ?, ?)').bind(user.id, id, now()).run(); return json({ ok: true, on: true }); }
			if (M === 'DELETE') { await db.prepare('DELETE FROM favorites WHERE user_id = ? AND mod_id = ?').bind(user.id, id).run(); return json({ ok: true, on: false }); }
			break;
		}

		case 'follows': {
			const c = slug(parts[1]); if (!c) return err(400, 'zly_tworca');
			const no = need(); if (no) return no;
			if (M === 'PUT') { await db.prepare('INSERT OR IGNORE INTO follows (user_id, creator, created_at) VALUES (?, ?, ?)').bind(user.id, c, now()).run(); return json({ ok: true, on: true }); }
			if (M === 'DELETE') { await db.prepare('DELETE FROM follows WHERE user_id = ? AND creator = ?').bind(user.id, c).run(); return json({ ok: true, on: false }); }
			break;
		}

		case 'mods': {
			const id = modId(parts[1]); if (!id) return err(400, 'zly_mod');
			// /api/mods/<id> — oceny, liczba ulubionych, moja ocena
			if (!parts[2] && M === 'GET') {
				const [r, f] = await Promise.all([
					db.prepare('SELECT ROUND(AVG(stars), 2) AS avg, COUNT(*) AS n FROM ratings WHERE mod_id = ?').bind(id).first(),
					db.prepare('SELECT COUNT(*) AS n FROM favorites WHERE mod_id = ?').bind(id).first()
				]);
				const mine = user ? await db.prepare('SELECT stars FROM ratings WHERE user_id = ? AND mod_id = ?').bind(user.id, id).first() : null;
				const fav = user ? !!(await db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND mod_id = ?').bind(user.id, id).first()) : false;
				return json({ rating: r?.avg || null, ratings: r?.n || 0, favorites: f?.n || 0, mine: mine?.stars || null, fav });
			}
			if (parts[2] === 'rating') {
				const no = need(); if (no) return no;
				if (M === 'PUT') {
					const stars = Number((await body(req)).stars);
					if (!(stars >= 1 && stars <= 5 && Number.isInteger(stars))) return err(400, 'zla_ocena');
					await db.prepare('INSERT INTO ratings (user_id, mod_id, stars, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, mod_id) DO UPDATE SET stars = excluded.stars, updated_at = excluded.updated_at').bind(user.id, id, stars, now()).run();
					return json({ ok: true });
				}
				if (M === 'DELETE') { await db.prepare('DELETE FROM ratings WHERE user_id = ? AND mod_id = ?').bind(user.id, id).run(); return json({ ok: true }); }
			}
			if (parts[2] === 'comments') {
				if (M === 'GET') {
					const rows = await db.prepare(`SELECT c.id, c.parent_id, c.body, c.created_at, c.edited_at, c.hidden, u.id AS uid, u.name, u.avatar, u.role, u.creator_slug
						FROM comments c JOIN users u ON u.id = c.user_id WHERE c.mod_id = ? ORDER BY c.created_at LIMIT 500`).bind(id).all();
					const admin = user?.role === 'admin';
					return json({ comments: rows.results.filter(c => !c.hidden || admin || c.uid === user?.id).map(c => ({ id: c.id, parent: c.parent_id, body: c.body, at: c.created_at, edited: c.edited_at, hidden: !!c.hidden,
						author: { id: c.uid, name: c.name, avatar: c.avatar, role: c.role, creator: c.creator_slug }, mine: c.uid === user?.id })) });
				}
				if (M === 'POST') {
					const no = need(); if (no) return no;
					const b = await body(req);
					const text = clean(b.body, 2000);
					if (text.length < 2) return err(400, 'pusty_komentarz');
					if (!(await rateOk(db, 'c:' + user.id, 5, 60)) || !(await rateOk(db, 'cd:' + user.id, 60, 86400))) return err(429, 'za_czesto');
					let parent = null;
					if (b.parent) { const p = await db.prepare('SELECT id, user_id FROM comments WHERE id = ? AND mod_id = ?').bind(String(b.parent), id).first(); if (!p) return err(400, 'brak_rodzica'); parent = p; }
					const cid = randomId(10);
					await db.prepare('INSERT INTO comments (id, mod_id, user_id, parent_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(cid, id, user.id, parent?.id || null, text, now()).run();
					if (parent && parent.user_id !== user.id) await notify(db, parent.user_id, 'reply', id, `${user.name} odpowiedział(a) na Twój komentarz`, `/mod-${id}.html#komentarze`);
					return json({ ok: true, id: cid }, 201);
				}
			}
			break;
		}

		case 'comments': {
			const no = need(); if (no) return no;
			const c = await db.prepare('SELECT * FROM comments WHERE id = ?').bind(String(parts[1] || '')).first();
			if (!c) return err(404, 'nie_ma');
			const admin = user.role === 'admin';
			if (!parts[2] && M === 'PATCH' && c.user_id === user.id) {
				const text = clean((await body(req)).body, 2000); if (text.length < 2) return err(400, 'pusty_komentarz');
				await db.prepare('UPDATE comments SET body = ?, edited_at = ? WHERE id = ?').bind(text, now(), c.id).run(); return json({ ok: true });
			}
			if (!parts[2] && M === 'DELETE' && (c.user_id === user.id || admin)) { await db.prepare('DELETE FROM comments WHERE id = ? OR parent_id = ?').bind(c.id, c.id).run(); return json({ ok: true }); }
			if (parts[2] === 'report' && M === 'POST') {
				if (!(await rateOk(db, 'r:' + user.id, 10, 3600))) return err(429, 'za_czesto');
				await db.prepare('INSERT OR IGNORE INTO reports (comment_id, user_id, reason, created_at) VALUES (?, ?, ?, ?)').bind(c.id, user.id, clean((await body(req)).reason, 300) || null, now()).run();
				return json({ ok: true });
			}
			if (parts[2] === 'hide' && M === 'POST' && admin) {
				const hidden = (await body(req)).hidden === false ? 0 : 1;
				await db.batch([db.prepare('UPDATE comments SET hidden = ? WHERE id = ?').bind(hidden, c.id), db.prepare('UPDATE reports SET resolved = 1 WHERE comment_id = ?').bind(c.id)]);
				return json({ ok: true });
			}
			break;
		}

		case 'notifications': {
			const no = need(); if (no) return no;
			if (M === 'GET') { const r = await db.prepare('SELECT id, kind, mod_id, title, url, created_at, read_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').bind(user.id).all(); return json({ notifications: r.results }); }
			if (M === 'POST' && parts[1] === 'read') { await db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').bind(now(), user.id).run(); return json({ ok: true }); }
			break;
		}

		case 'creator': {
			// prośba o konto twórcy: powiązanie z profilem KingMods, zatwierdza admin
			const no = need(); if (no) return no;
			if (parts[1] === 'claim' && M === 'POST') {
				const b = await body(req);
				const s = slug(String(b.creator || '').toLowerCase().replace(/^.*\/profile\//, '').replace(/[/?#].*$/, ''));
				if (!s) return err(400, 'zly_profil');
				// kod do wklejenia na profilu KingMods: po nim admin (albo przycisk „sprawdź”) potwierdza, że profil należy do tej osoby
				const code = 'dodos-' + randomId(6).toLowerCase().replace(/[^a-z0-9]/g, 'x');
				await db.prepare("INSERT OR REPLACE INTO creator_claims (user_id, creator_slug, note, code, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)").bind(user.id, s, clean(b.note, 500) || null, code, now()).run();
				return json({ ok: true, code });
			}
			break;
		}

		case 'messages': {
			// czat z moderacją: /api/messages (moje wątki, nowy wątek), /api/messages/<id> (rozmowa, odpowiedź), /close, /reopen
			const no = need(); if (no) return no;
			const admin = user.role === 'admin';
			if (!parts[1]) {
				if (M === 'GET') {
					const r = await db.prepare('SELECT id, subject, mod_id, status, last_from, created_at, updated_at, (last_from = \'mod\' AND updated_at > user_read_at) AS unread FROM threads WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50').bind(user.id).all();
					return json({ threads: r.results });
				}
				if (M === 'POST') {
					const b = await body(req);
					const subject = clean(b.subject, 120), text = clean(b.body, 4000);
					if (subject.length < 3 || text.length < 2) return err(400, 'pusta_wiadomosc');
					if (!(await rateOk(db, 'th:' + user.id, 3, 3600))) return err(429, 'za_czesto');
					const id = randomId(10), t = now();
					await db.batch([
						db.prepare('INSERT INTO threads (id, user_id, subject, mod_id, created_at, updated_at, user_read_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, user.id, subject, modId(b.mod) || null, t, t, t),
						db.prepare('INSERT INTO messages (id, thread_id, from_mod, author_id, body, created_at) VALUES (?, ?, 0, ?, ?, ?)').bind(randomId(10), id, user.id, text, t)
					]);
					return json({ ok: true, id }, 201);
				}
				break;
			}
			const th = await db.prepare('SELECT t.*, u.name AS user_name, u.avatar AS user_avatar FROM threads t JOIN users u ON u.id = t.user_id WHERE t.id = ?').bind(String(parts[1])).first();
			if (!th || (th.user_id !== user.id && !admin)) return err(404, 'nie_ma');
			const asMod = admin && th.user_id !== user.id; // admin we własnym wątku pisze jako użytkownik
			if (!parts[2] && M === 'GET') {
				const r = await db.prepare('SELECT m.id, m.from_mod, m.body, m.created_at, a.name AS author_name FROM messages m LEFT JOIN users a ON a.id = m.author_id WHERE m.thread_id = ? ORDER BY m.created_at LIMIT 500').bind(th.id).all();
				await db.prepare(`UPDATE threads SET ${asMod ? 'mod_read_at' : 'user_read_at'} = ? WHERE id = ?`).bind(now(), th.id).run();
				return json({
					thread: { id: th.id, subject: th.subject, mod_id: th.mod_id, status: th.status, created_at: th.created_at, user: asMod ? { id: th.user_id, name: th.user_name, avatar: th.user_avatar } : null },
					// użytkownik widzi tylko „Moderacja”; admini widzą też, kto odpisał
					messages: r.results.map(m => ({ id: m.id, mod: !!m.from_mod, body: m.body, at: m.created_at, by: m.from_mod && admin ? m.author_name : null })),
					asMod
				});
			}
			if (!parts[2] && M === 'POST') {
				const text = clean((await body(req)).body, 4000);
				if (text.length < 1) return err(400, 'pusta_wiadomosc');
				if (!asMod && th.status === 'closed') return err(409, 'watek_zamkniety');
				if (!(await rateOk(db, 'msg:' + user.id, asMod ? 60 : 10, 60))) return err(429, 'za_czesto');
				const t = now();
				await db.batch([
					db.prepare('INSERT INTO messages (id, thread_id, from_mod, author_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(randomId(10), th.id, asMod ? 1 : 0, user.id, text, t),
					db.prepare(`UPDATE threads SET updated_at = ?, last_from = ?, ${asMod ? 'mod_read_at' : 'user_read_at'} = ?, status = CASE WHEN ? THEN status ELSE 'open' END WHERE id = ?`).bind(t, asMod ? 'mod' : 'user', t, asMod ? 1 : 0, th.id)
				]);
				if (asMod) await notify(db, th.user_id, 'mod_reply', th.mod_id, `Moderacja odpowiedziała: ${th.subject}`, `/modding-fs25.html?wiadomosc=${th.id}#konto`);
				return json({ ok: true }, 201);
			}
			if ((parts[2] === 'close' || parts[2] === 'reopen') && M === 'POST' && asMod) {
				await db.prepare('UPDATE threads SET status = ? WHERE id = ?').bind(parts[2] === 'close' ? 'closed' : 'open', th.id).run();
				return json({ ok: true });
			}
			break;
		}

		case 'admin': {
			if (user?.role !== 'admin') return err(403, 'tylko_admin');
			if (parts[1] === 'reports' && M === 'GET') {
				const r = await db.prepare(`SELECT r.comment_id, r.reason, r.created_at, c.body, c.mod_id, c.hidden, u.name AS author, COUNT(*) OVER (PARTITION BY r.comment_id) AS n
					FROM reports r JOIN comments c ON c.id = r.comment_id JOIN users u ON u.id = c.user_id WHERE r.resolved = 0 ORDER BY r.created_at DESC LIMIT 100`).all();
				return json({ reports: r.results });
			}
			if (parts[1] === 'claims' && M === 'GET') {
				const r = await db.prepare("SELECT c.*, u.name FROM creator_claims c JOIN users u ON u.id = c.user_id WHERE c.status = 'pending' ORDER BY c.created_at").all();
				return json({ claims: r.results });
			}
			if (parts[1] === 'claims' && parts[2] && parts[3] === 'check' && M === 'POST') {
				// czy kod jest na profilu KingMods (opis profilu / bio) — zwykłe pobranie strony, bez obchodzenia zabezpieczeń
				const cl = await db.prepare('SELECT * FROM creator_claims WHERE user_id = ?').bind(parts[2]).first(); if (!cl) return err(404, 'nie_ma');
				const r = await fetch(`https://www.kingmods.net/en/profile/${cl.creator_slug}`).catch(() => null);
				if (!r || !r.ok) return json({ found: null, status: r?.status || 0 });
				return json({ found: (await r.text()).includes(cl.code) });
			}
			if (parts[1] === 'claims' && parts[2] && !parts[3] && M === 'POST') {
				const ok = (await body(req)).approve !== false;
				const cl = await db.prepare('SELECT * FROM creator_claims WHERE user_id = ?').bind(parts[2]).first(); if (!cl) return err(404, 'nie_ma');
				const ops = [db.prepare('UPDATE creator_claims SET status = ? WHERE user_id = ?').bind(ok ? 'approved' : 'rejected', cl.user_id)];
				if (ok) ops.push(db.prepare("UPDATE users SET creator_slug = ?, role = CASE WHEN role = 'admin' THEN role ELSE 'creator' END WHERE id = ?").bind(cl.creator_slug, cl.user_id));
				await db.batch(ops);
				if (ok) await notify(db, cl.user_id, 'creator_ok', null, 'Twoje konto twórcy zostało potwierdzone', '/#konto');
				return json({ ok: true });
			}
			if (parts[1] === 'users' && parts[2] && parts[3] === 'ban' && M === 'POST') {
				const ban = (await body(req)).banned === false ? 0 : 1;
				await db.batch([db.prepare("UPDATE users SET banned = ? WHERE id = ? AND role != 'admin'").bind(ban, parts[2]), ...(ban ? [db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(parts[2])] : [])]);
				return json({ ok: true });
			}
			if (parts[1] === 'messages' && M === 'GET') {
				// skrzynka moderacji: wszystkie wątki, otwarte i nieprzeczytane na górze
				const status = url.searchParams.get('status') === 'closed' ? 'closed' : 'open';
				const r = await db.prepare(`SELECT t.id, t.subject, t.mod_id, t.status, t.last_from, t.updated_at, u.name AS user_name, u.avatar AS user_avatar,
					(t.last_from = 'user' AND t.updated_at > t.mod_read_at) AS unread,
					(SELECT body FROM messages m WHERE m.thread_id = t.id ORDER BY m.created_at DESC LIMIT 1) AS last
					FROM threads t JOIN users u ON u.id = t.user_id WHERE t.status = ? ORDER BY unread DESC, t.updated_at DESC LIMIT 100`).bind(status).all();
				return json({ threads: r.results.map(x => ({ ...x, last: String(x.last || '').slice(0, 140) })) });
			}
			if (parts[1] === 'stats' && M === 'GET') {
				const one = sql => db.prepare(sql).first().then(r => r?.n || 0);
				return json({ users: await one('SELECT COUNT(*) AS n FROM users'), comments: await one('SELECT COUNT(*) AS n FROM comments'), favorites: await one('SELECT COUNT(*) AS n FROM favorites'), ratings: await one('SELECT COUNT(*) AS n FROM ratings'), openReports: await one('SELECT COUNT(DISTINCT comment_id) AS n FROM reports WHERE resolved = 0') });
			}
			break;
		}
	}
	return err(404, 'nie_ma');
}

export async function notify(db, userId, kind, mod, title, url) {
	await db.prepare('INSERT INTO notifications (id, user_id, kind, mod_id, title, url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(randomId(10), userId, kind, mod, title, url, now()).run();
}

// co godzinę (cron): nowe mody i aktualizacje obserwowanych twórców / ulubionych modów → powiadomienia
export async function scanForNotifications(env, origin) {
	if ((env.ACCOUNTS || 'off') === 'off' || !env.DB) return;
	const res = await env.ASSETS.fetch(new Request(origin + '/content/mods-index.json'));
	if (!res.ok) return;
	const idx = await res.json();
	const mods = (idx.mods || []).map(m => ({ id: String(m.id), a: m.a || 'siemanek', title: m.title, v: m.version || m.date || '' }));
	const db = env.DB;
	const prevRow = await db.prepare("SELECT v FROM kv WHERE k = 'seen_mods'").first();
	const prev = prevRow ? JSON.parse(prevRow.v) : null;
	const seen = Object.fromEntries(mods.map(m => [m.id, m.v]));
	await db.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('seen_mods', ?)").bind(JSON.stringify(seen)).run();
	if (!prev) return; // pierwszy przebieg tylko zapamiętuje stan
	for (const m of mods) {
		if (!(m.id in prev)) {
			const f = await db.prepare('SELECT user_id FROM follows WHERE creator = ?').bind(m.a).all();
			for (const r of f.results) await notify(db, r.user_id, 'new_mod', m.id, `Nowy mod: ${m.title}`, `/mod-${m.id}.html`);
		} else if (prev[m.id] !== m.v) {
			const f = await db.prepare('SELECT user_id FROM favorites WHERE mod_id = ?').bind(m.id).all();
			for (const r of f.results) await notify(db, r.user_id, 'mod_update', m.id, `Aktualizacja: ${m.title}`, `/mod-${m.id}.html`);
		}
	}
	// sprzątanie: stare sesje, limity, przeczytane powiadomienia starsze niż 90 dni
	const t = now();
	await db.batch([db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(t), db.prepare('DELETE FROM rate WHERE reset_at < ?').bind(t), db.prepare('DELETE FROM email_tokens WHERE expires_at < ?').bind(t),
		db.prepare('DELETE FROM notifications WHERE read_at IS NOT NULL AND read_at < ?').bind(t - 90 * 86400)]);
}
