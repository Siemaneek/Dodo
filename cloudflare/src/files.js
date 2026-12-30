// Załączniki wspólne dla formularza (contact.js) i czatu (chat.js): odczyt formularza z limitem rozmiaru, sprawdzanie plików
// oraz krótkotrwały schowek plików czatu w bazie D1 (podzielonych na kawałki, bo wiersz D1 ma limit 2 MB).
import { now, randomId, clean, err } from './util.js';

// te same limity i rozszerzenia są w assets/site.js i admin/js/app.js (pilnuje tego tests/zalaczniki.test.mjs)
export const MAX_FILES = 5, MAX_TOTAL = 5 * 1024 * 1024;
const MAX_BODY = MAX_TOTAL + 128 * 1024; // pliki + pola formularza
export const KEEP_FILES_DAYS = 30;
const STORE_MAX = 250 * 1024 * 1024, CHUNK = 900 * 1024; // darmowa baza D1 mieści 500 MB; base64 dokłada 1/3
// typ nadajemy sami po rozszerzeniu, nie ufamy temu z przeglądarki. Bez programów, stron HTML, SVG i archiwów (Gmail potrafi odrzucić całą wiadomość z archiwum)
export const TYPES = {
	jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif',
	pdf: 'application/pdf', txt: 'text/plain', log: 'text/plain', csv: 'text/csv', xml: 'text/xml',
	doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', odt: 'application/vnd.oasis.opendocument.text',
	xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ods: 'application/vnd.oasis.opendocument.spreadsheet',
};
const INLINE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
export const line = (s, max) => clean(String(s ?? '').replace(/[\r\n\t]+/g, ' '), max);
const ext = name => (/\.([a-z0-9]+)$/i.exec(name)?.[1] || '').toLowerCase();
export const allowed = name => Object.hasOwn(TYPES, ext(name));
export const isMultipart = req => (req.headers.get('content-type') || '').startsWith('multipart/form-data');

// strumień z twardym limitem: za duży przerywamy w trakcie, nie po wczytaniu całości
export async function readLimited(stream, max) {
	const parts = [], rd = stream.getReader();
	let n = 0;
	for (;;) {
		const { done, value } = await rd.read();
		if (done) break;
		if ((n += value.byteLength) > max) { await rd.cancel().catch(() => { }); return null; }
		parts.push(value);
	}
	return new Blob(parts);
}
// { form } albo { error: odpowiedź }
export async function readForm(req) {
	if (Number(req.headers.get('content-length')) > MAX_BODY) return { error: err(413, 'za_duze') };
	const raw = req.body ? await readLimited(req.body, MAX_BODY) : new Blob([]);
	if (!raw) return { error: err(413, 'za_duze') };
	try { return { form: await new Response(raw, { headers: { 'content-type': req.headers.get('content-type') } }).formData() }; } catch { return { error: err(400, 'zle_dane') }; }
}
export function fileMeta(name) {
	const e = ext(name), base = line(name.slice(0, -e.length - 1).replace(/[\\/:*?"<>|]/g, '_'), 80) || 'plik';
	return { name: `${base}.${e}`, type: TYPES[e] };
}
// { files: [{ name, type, size, data }] } albo { error }
export async function takeFiles(form) {
	const list = form.getAll('files').filter(x => typeof x !== 'string' && x.size);
	if (list.length > MAX_FILES) return { error: err(413, 'za_duzo_plikow') };
	if (list.reduce((n, x) => n + x.size, 0) > MAX_TOTAL) return { error: err(413, 'za_duze') };
	if (list.some(x => !allowed(x.name))) return { error: err(415, 'zly_typ') };
	return { files: await Promise.all(list.map(async x => ({ ...fileMeta(x.name), size: x.size, data: await x.arrayBuffer() }))) };
}

/* ------------------------------------------------------------------ schowek plików czatu */
export const FILES_SCHEMA = [
	`CREATE TABLE IF NOT EXISTS chat_files (k TEXT PRIMARY KEY, thread_id TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL)`,
	`CREATE INDEX IF NOT EXISTS chat_files_thread ON chat_files(thread_id)`,
	`CREATE TABLE IF NOT EXISTS chat_chunks (k TEXT NOT NULL, n INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (k, n))`,
];
const toB64 = u8 => {
	if (u8.toBase64) return u8.toBase64();
	let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192));
	return btoa(s);
};
const fromB64 = s => Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s), c => c.charCodeAt(0));

// zapis; zwraca opis do kolumny chat_msgs.files albo null, gdy brak miejsca. Klucz jest losowy i działa jak hasło do pliku
export async function storeFiles(db, threadId, files) {
	const used = (await db.prepare('SELECT COALESCE(SUM(size), 0) AS n FROM chat_files').first()).n;
	if (used + files.reduce((n, f) => n + f.size, 0) > STORE_MAX) return null;
	const out = files.map(f => ({ k: randomId(24), n: f.name, s: f.size }));
	try {
		for (const [i, f] of files.entries()) {
			const u8 = new Uint8Array(f.data);
			await db.prepare('INSERT INTO chat_files (k, thread_id, name, type, size, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(out[i].k, threadId, f.name, f.type, f.size, now()).run();
			for (let n = 0; n * CHUNK < u8.length; n++) await db.prepare('INSERT INTO chat_chunks (k, n, data) VALUES (?1, ?2, ?3)').bind(out[i].k, n, toB64(u8.subarray(n * CHUNK, (n + 1) * CHUNK))).run();
		}
	} catch (e) { await dropFiles(db, out).catch(() => { }); throw e; }
	return out;
}
const dropWhere = (db, where, v) => [
	db.prepare(`DELETE FROM chat_chunks WHERE k IN (SELECT k FROM chat_files WHERE ${where})`).bind(v),
	db.prepare(`DELETE FROM chat_files WHERE ${where}`).bind(v),
];
export const dropFiles = (db, list) => db.batch(list.flatMap(f => dropWhere(db, 'k = ?1', f.k)));
export const dropThreadFiles = (db, id) => dropWhere(db, 'thread_id = ?1', id);
export const dropOldFiles = db => dropWhere(db, 'created_at < ?1', now() - KEEP_FILES_DAYS * 86400);

// opis plików dla przeglądarki: po terminie sama nazwa, bez klucza
export function pubFiles(m) {
	if (!m.files) return undefined;
	let l; try { l = JSON.parse(m.files); } catch { return undefined; }
	return m.created_at < now() - KEEP_FILES_DAYS * 86400 ? l.map(({ n, s }) => ({ n, s })) : l;
}

export async function serveFile(db, key) {
	const f = /^[\w-]{32}$/.test(key || '') ? await db.prepare('SELECT * FROM chat_files WHERE k = ?1').bind(key).first() : null;
	if (!f || f.created_at < now() - KEEP_FILES_DAYS * 86400) return err(404, 'brak_pliku');
	const rows = (await db.prepare('SELECT data FROM chat_chunks WHERE k = ?1 ORDER BY n').bind(key).all()).results;
	return new Response(new Blob(rows.map(r => fromB64(r.data))), { headers: {
		'content-type': f.type, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'private, max-age=3600', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer',
		'content-disposition': `${INLINE.has(f.type) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`,
	} });
}
