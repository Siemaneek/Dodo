// drobne narzędzia wspólne dla całego Workera (bez zależności z npm)

export const now = () => Math.floor(Date.now() / 1000);

const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const randomId = (n = 18) => b64url(crypto.getRandomValues(new Uint8Array(n)));

export async function sha256(text) {
	const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function json(data, status = 200, headers = {}) {
	return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}
export const err = (status, code, extra = {}) => json({ error: code, ...extra }, status);

export function cookies(req) {
	const out = {};
	for (const part of (req.headers.get('cookie') || '').split(';')) {
		const i = part.indexOf('='); if (i < 0) continue;
		out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
	}
	return out;
}

export function setCookie(name, value, { maxAge, secure = true, httpOnly = true, sameSite = 'Lax' } = {}) {
	return [`${name}=${encodeURIComponent(value)}`, 'Path=/', maxAge != null ? `Max-Age=${maxAge}` : '', httpOnly ? 'HttpOnly' : '', secure ? 'Secure' : '', `SameSite=${sameSite}`].filter(Boolean).join('; ');
}

export const isSecure = url => url.protocol === 'https:';

// tylko przekierowania wewnątrz serwisu (ochrona przed „open redirect”)
export function safeNext(next) {
	const s = String(next || '/');
	return s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\') ? s.slice(0, 300) : '/';
}

// zmiany stanu tylko z naszej strony: JSON + nagłówek Origin zgodny z adresem (ochrona przed CSRF)
export function sameOrigin(req, url) {
	const o = req.headers.get('origin');
	return !!o && o === url.origin;
}

export async function body(req) {
	try { return await req.json(); } catch { return {}; }
}

// limit tempa w oknie minutowym (np. komentarze); zwraca true, gdy wolno
export async function rateOk(db, key, max, windowSec = 60) {
	// jedno atomowe zapytanie — równoczesne żądania nie prześlizgną się przez limit
	const t = now();
	const row = await db.prepare(`INSERT INTO rate (k, n, reset_at) VALUES (?1, 1, ?2 + ?3)
		ON CONFLICT(k) DO UPDATE SET n = CASE WHEN reset_at <= ?2 THEN 1 ELSE n + 1 END, reset_at = CASE WHEN reset_at <= ?2 THEN ?2 + ?3 ELSE reset_at END
		RETURNING n`).bind(key, t, windowSec).first();
	return (row?.n || 1) <= max;
}

export const modId = s => /^\d{3,9}$/.test(String(s)) ? String(s) : null;
export const slug = s => /^[a-z0-9][a-z0-9-]{0,60}$/.test(String(s)) ? String(s) : null;
export const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
