// logowanie: Discord, Google, GitHub (OAuth 2), Steam (OpenID 2.0) i link e-mail (Resend)
// Własna, krótka implementacja zamiast biblioteki: zero zależności, łatwo sprawdzić, co robi.
import { now, randomId, sha256, json, err, cookies, setCookie, isSecure, safeNext, sameOrigin, body, rateOk, clean, ipHash } from './util.js';

const SESSION_COOKIE = 'dodo_s';
const SESSION_DAYS = 60;

const OAUTH = {
	discord: {
		auth: 'https://discord.com/oauth2/authorize', token: 'https://discord.com/api/oauth2/token', scope: 'identify',
		id: e => e.DISCORD_CLIENT_ID, secret: e => e.DISCORD_CLIENT_SECRET,
		async profile(token) {
			const u = await getJson('https://discord.com/api/users/@me', token);
			return { subject: u.id, name: u.global_name || u.username, label: u.username, avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128` : null };
		}
	},
	google: {
		auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', scope: 'openid profile',
		id: e => e.GOOGLE_CLIENT_ID, secret: e => e.GOOGLE_CLIENT_SECRET,
		async profile(token) {
			const u = await getJson('https://openidconnect.googleapis.com/v1/userinfo', token);
			return { subject: u.sub, name: u.name || 'Google', label: u.name, avatar: u.picture || null };
		}
	},
	github: {
		auth: 'https://github.com/login/oauth/authorize', token: 'https://github.com/login/oauth/access_token', scope: 'read:user',
		id: e => e.GITHUB_CLIENT_ID, secret: e => e.GITHUB_CLIENT_SECRET,
		async profile(token) {
			const u = await getJson('https://api.github.com/user', token);
			return { subject: String(u.id), name: u.name || u.login, label: u.login, avatar: u.avatar_url || null };
		}
	}
};

async function getJson(url, token) {
	const r = await fetch(url, { headers: { authorization: `Bearer ${token}`, accept: 'application/json', 'user-agent': 'DodosModding' } });
	if (!r.ok) throw new Error(`profil ${r.status}`);
	return r.json();
}

// które metody są skonfigurowane (pokazujemy tylko te przyciski)
export function providers(env) {
	const list = Object.entries(OAUTH).filter(([, p]) => p.id(env) && p.secret(env)).map(([k]) => k);
	list.push('steam'); // Steam działa bez klucza (klucz Web API tylko dociąga nick i awatar)
	if (env.RESEND_API_KEY && env.MAIL_FROM) list.push('email');
	if (env.DEV_LOGIN === '1') list.push('dev');
	return list;
}

/* ---------------------------------------------------------------- sesje */
export async function currentUser(req, env) {
	const t = cookies(req)[SESSION_COOKIE]; if (!t) return null;
	const h = await sha256(t);
	const row = await env.DB.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').bind(h, now()).first();
	if (!row || row.banned) return null;
	if (!row.last_seen || now() - row.last_seen > 3600) await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(now(), row.id).run();
	return row;
}

async function startSession(env, url, userId) {
	const token = randomId(32);
	await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').bind(await sha256(token), userId, now(), now() + SESSION_DAYS * 86400).run();
	return setCookie(SESSION_COOKIE, token, { maxAge: SESSION_DAYS * 86400, secure: isSecure(url) });
}

export async function logout(req, env, url) {
	const t = cookies(req)[SESSION_COOKIE];
	if (t) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(t)).run();
	return json({ ok: true }, 200, { 'set-cookie': setCookie(SESSION_COOKIE, '', { maxAge: 0, secure: isSecure(url) }) });
}

/* ---------------------------------------------------------------- admini i tryb „tylko admin” */
// ADMINS: lista „dostawca:id” lub „github:login”, np. "discord:123456789,github:Siemaneek,email:dodo@dodoscompany.com"
function isAdminIdentity(env, provider, subject, label) {
	const list = String(env.ADMINS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
	return list.includes(`${provider}:${String(subject).toLowerCase()}`) || (label && list.includes(`${provider}:${String(label).toLowerCase()}`));
}

/* ---------------------------------------------------------------- wspólne zakończenie logowania */
async function finishLogin(req, env, url, provider, prof, st) {
	const db = env.DB;
	const admin = isAdminIdentity(env, provider, prof.subject, prof.label);
	const existing = await db.prepare('SELECT user_id FROM identities WHERE provider = ? AND subject = ?').bind(provider, prof.subject).first();
	let userId = existing?.user_id;
	const linkTo = st.link ? (await currentUser(req, env))?.id : null;

	if (linkTo) {
		if (userId && userId !== linkTo) return back(url, st.next, 'konto_zajete'); // ta metoda należy już do innego konta
		if (!userId) await db.prepare('INSERT INTO identities (provider, subject, user_id, label, created_at) VALUES (?, ?, ?, ?, ?)').bind(provider, prof.subject, linkTo, prof.label || null, now()).run();
		userId = linkTo;
	} else if (!userId) {
		// tryb „tylko admin”: nowe konta zakładają wyłącznie admini z listy ADMINS
		if (env.ACCOUNTS !== 'on' && !admin) return back(url, st.next, 'zamkniete');
		userId = randomId(12);
		await db.batch([
			db.prepare('INSERT INTO users (id, name, avatar, email, role, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(userId, clean(prof.name, 40) || 'Gracz', prof.avatar, prof.email || null, admin ? 'admin' : 'user', now(), now()),
			db.prepare('INSERT INTO identities (provider, subject, user_id, label, created_at) VALUES (?, ?, ?, ?, ?)').bind(provider, prof.subject, userId, prof.label || null, now())
		]);
	}
	if (admin) await db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").bind(userId).run();
	const user = await db.prepare('SELECT role, banned FROM users WHERE id = ?').bind(userId).first();
	if (!user || user.banned) return back(url, st.next, 'zablokowane');
	if (env.ACCOUNTS !== 'on' && user.role !== 'admin') return back(url, st.next, 'zamkniete');
	const headers = new Headers({ location: safeNext(st.next) + (safeNext(st.next).includes('#') ? '' : '#konto') });
	if (!linkTo) headers.append('set-cookie', await startSession(env, url, userId));
	headers.append('set-cookie', setCookie('dodo_st', '', { maxAge: 0, secure: isSecure(url) }));
	return new Response(null, { status: 302, headers });
}

function back(url, next, code) {
	const n = safeNext(next).split('#')[0];
	return Response.redirect(new URL(n + (n.includes('?') ? '&' : '?') + 'konto=' + code + '#konto', url.origin).toString(), 302);
}

/* ---------------------------------------------------------------- stan logowania (zabezpieczenie przed podmianą) */
async function saveState(env, url, data) {
	const state = randomId(18);
	await env.DB.prepare('INSERT INTO kv (k, v) VALUES (?, ?)').bind('st:' + state, JSON.stringify({ ...data, exp: now() + 600 })).run();
	return { state, cookie: setCookie('dodo_st', state, { maxAge: 600, secure: isSecure(url) }) };
}
async function takeState(req, env, state) {
	if (!state || cookies(req).dodo_st !== state) return null;
	const row = await env.DB.prepare('SELECT v FROM kv WHERE k = ?').bind('st:' + state).first();
	await env.DB.prepare("DELETE FROM kv WHERE k = ? OR (k LIKE ? AND json_extract(v, '$.exp') < ?)").bind('st:' + state, 'st:%', now()).run();
	if (!row) return null;
	const d = JSON.parse(row.v);
	return d.exp > now() ? d : null;
}

/* ---------------------------------------------------------------- router /api/auth/* */
export async function handleAuth(req, env, url, parts) {
	const [provider, step] = parts; // /api/auth/<provider>/<start|callback>
	const next = url.searchParams.get('next');
	const callback = `${url.origin}/api/auth/${provider}/callback`;

	if (OAUTH[provider]) {
		const p = OAUTH[provider];
		if (!p.id(env) || !p.secret(env)) return err(503, 'nie_skonfigurowano');
		if (step === 'start') {
			const { state, cookie } = await saveState(env, url, { p: provider, next, link: url.searchParams.get('link') === '1' });
			const q = new URLSearchParams({ client_id: p.id(env), redirect_uri: callback, response_type: 'code', scope: p.scope, state });
			if (provider === 'google') q.set('prompt', 'select_account');
			return new Response(null, { status: 302, headers: { location: `${p.auth}?${q}`, 'set-cookie': cookie } });
		}
		if (step === 'callback') {
			const st = await takeState(req, env, url.searchParams.get('state'));
			if (!st || st.p !== provider) return back(url, '/', 'blad');
			const code = url.searchParams.get('code'); if (!code) return back(url, st.next, 'anulowano');
			const r = await fetch(p.token, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
				body: new URLSearchParams({ client_id: p.id(env), client_secret: p.secret(env), code, redirect_uri: callback, grant_type: 'authorization_code' }) });
			const tok = await r.json().catch(() => ({}));
			if (!tok.access_token) return back(url, st.next, 'blad');
			let prof; try { prof = await p.profile(tok.access_token); } catch { return back(url, st.next, 'blad'); }
			return finishLogin(req, env, url, provider, prof, st);
		}
	}

	if (provider === 'steam') {
		if (step === 'start') {
			const { state, cookie } = await saveState(env, url, { p: 'steam', next, link: url.searchParams.get('link') === '1' });
			const q = new URLSearchParams({
				'openid.ns': 'http://specs.openid.net/auth/2.0', 'openid.mode': 'checkid_setup',
				'openid.return_to': `${callback}?state=${state}`, 'openid.realm': url.origin,
				'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select', 'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select'
			});
			return new Response(null, { status: 302, headers: { location: `https://steamcommunity.com/openid/login?${q}`, 'set-cookie': cookie } });
		}
		if (step === 'callback') {
			const st = await takeState(req, env, url.searchParams.get('state'));
			if (!st || st.p !== 'steam') return back(url, '/', 'blad');
			const sp = url.searchParams;
			if (sp.get('openid.mode') !== 'id_res' || !String(sp.get('openid.return_to') || '').startsWith(callback) || sp.get('openid.op_endpoint') !== 'https://steamcommunity.com/openid/login') return back(url, st.next, 'anulowano');
			const m = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(sp.get('openid.claimed_id') || '');
			if (!m) return back(url, st.next, 'blad');
			// Steam sam potwierdza, że odpowiedź pochodzi od niego (check_authentication)
			const verify = new URLSearchParams();
			for (const [k, v] of sp) if (k.startsWith('openid.')) verify.set(k, v);
			verify.set('openid.mode', 'check_authentication');
			const ok = await fetch('https://steamcommunity.com/openid/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: verify }).then(r => r.text()).catch(() => '');
			if (!/is_valid\s*:\s*true/.test(ok)) return back(url, st.next, 'blad');
			const prof = { subject: m[1], name: 'Steam', label: m[1], avatar: null };
			if (env.STEAM_API_KEY) {
				const d = await fetch(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${env.STEAM_API_KEY}&steamids=${m[1]}`).then(r => r.json()).catch(() => null);
				const pl = d?.response?.players?.[0];
				if (pl) { prof.name = pl.personaname || prof.name; prof.label = pl.personaname || prof.label; prof.avatar = pl.avatarfull || pl.avatarmedium || null; }
			}
			return finishLogin(req, env, url, 'steam', prof, st);
		}
	}

	if (provider === 'email') {
		if (!env.RESEND_API_KEY || !env.MAIL_FROM) return err(503, 'nie_skonfigurowano');
		if (step === 'start' && req.method === 'POST') {
			if (!sameOrigin(req, url)) return err(403, 'zle_zrodlo');
			const b = await body(req);
			const email = clean(b.email, 120).toLowerCase();
			if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return err(400, 'zly_email');
			if (!(await rateOk(env.DB, 'mail:' + email, 3, 3600)) || !(await rateOk(env.DB, 'mailip:' + await ipHash(req, env, 'mail'), 10, 3600))) return err(429, 'za_czesto');
			const linkUser = b.link ? (await currentUser(req, env))?.id || null : null;
			const token = randomId(32);
			await env.DB.prepare('INSERT INTO email_tokens (token_hash, email, link_user_id, next, expires_at) VALUES (?, ?, ?, ?, ?)').bind(await sha256(token), email, linkUser, safeNext(b.next), now() + 900).run();
			const link = `${url.origin}/api/auth/email/callback?token=${token}`;
			const pl = !String(b.lang || 'pl').startsWith('en');
			const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
				body: JSON.stringify({ from: env.MAIL_FROM, to: email, subject: pl ? 'Logowanie — Dodos Modding' : 'Sign in — Dodos Modding',
					html: pl ? `<p>Kliknij, aby się zalogować do Dodos Modding:</p><p><a href="${link}">Zaloguj się</a></p><p>Link działa 15 minut. Jeśli to nie Ty, zignoruj tę wiadomość.</p>`
						: `<p>Click to sign in to Dodos Modding:</p><p><a href="${link}">Sign in</a></p><p>The link works for 15 minutes. If this wasn't you, ignore this email.</p>` }) });
			if (!r.ok) return err(502, 'wysylka_nieudana');
			return json({ ok: true });
		}
		if (step === 'callback') {
			const h = await sha256(url.searchParams.get('token') || '');
			const row = await env.DB.prepare('SELECT * FROM email_tokens WHERE token_hash = ?').bind(h).first();
			await env.DB.prepare('DELETE FROM email_tokens WHERE token_hash = ? OR expires_at < ?').bind(h, now()).run();
			if (!row || row.expires_at < now()) return back(url, '/', 'link_wygasl');
			// link „dodaj e‑mail do konta” działa tylko w przeglądarce zalogowanej na to samo konto, które o niego poprosiło
			if (row.link_user_id && (await currentUser(req, env))?.id !== row.link_user_id) return back(url, row.next, 'inne_konto');
			const st = { next: row.next, link: !!row.link_user_id };
			return finishLogin(req, env, url, 'email', { subject: row.email, name: row.email.split('@')[0], label: row.email, avatar: null, email: row.email }, st);
		}
	}

	// logowanie testowe — tylko lokalnie (wrangler dev) i tylko z DEV_LOGIN=1
	if (provider === 'dev' && env.DEV_LOGIN === '1' && ['localhost', '127.0.0.1'].includes(url.hostname)) {
		const name = clean(url.searchParams.get('name') || 'Tester', 30);
		const prof = { subject: name.toLowerCase(), name, label: name, avatar: null };
		return finishLogin(req, env, url, 'dev', prof, { next, link: false });
	}

	return err(404, 'nie_ma');
}

// odłączenie metody logowania (zostaje co najmniej jedna)
export async function unlink(env, user, provider) {
	// musi zostać metoda INNEGO dostawcy (jedno konto może mieć np. dwa adresy e‑mail, a odłączamy wszystkie naraz)
	const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM identities WHERE user_id = ? AND provider <> ?').bind(user.id, provider).first();
	if (!n?.n) return err(400, 'ostatnia_metoda');
	await env.DB.prepare('DELETE FROM identities WHERE user_id = ?1 AND provider = ?2 AND EXISTS (SELECT 1 FROM identities WHERE user_id = ?1 AND provider <> ?2)').bind(user.id, provider).run();
	return json({ ok: true });
}
