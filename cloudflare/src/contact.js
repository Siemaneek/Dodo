// Formularz kontaktowy z załącznikami. Wiadomości bez plików idą jak dotąd przez Formspree (assets/site.js), a tu trafiają tylko te z plikami:
// serwer sprawdza je i wysyła na skrzynkę zespołu przez Cloudflare Email Service (powiązanie EMAIL w wrangler.jsonc). Plików nigdzie nie zapisujemy.
// Jednorazowe ustawienie w panelu Cloudflare: cloudflare/README.md → „Załączniki w formularzu”.
import { json, err, rateOk, clean, sameOrigin, ipHash } from './util.js';

// te same limity i rozszerzenia są w assets/site.js (pilnuje tego tests/zalaczniki.test.mjs)
export const MAX_FILES = 5, MAX_TOTAL = 5 * 1024 * 1024;
const MAX_BODY = MAX_TOTAL + 128 * 1024; // pliki + pola formularza
// typ nadajemy sami po rozszerzeniu, nie ufamy temu z przeglądarki. Bez programów, stron HTML, SVG i archiwów (Gmail potrafi odrzucić całą wiadomość z archiwum)
export const TYPES = {
	jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif',
	pdf: 'application/pdf', txt: 'text/plain', log: 'text/plain', csv: 'text/csv', xml: 'text/xml',
	doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', odt: 'application/vnd.oasis.opendocument.text',
	xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ods: 'application/vnd.oasis.opendocument.spreadsheet',
};
const line = (s, max) => clean(String(s ?? '').replace(/[\r\n\t]+/g, ' '), max);
const ext = name => (/\.([a-z0-9]+)$/i.exec(name)?.[1] || '').toLowerCase();

// treść zapytania z twardym limitem: za duże przerywamy w trakcie, nie po wczytaniu całości
async function readBody(req) {
	if (Number(req.headers.get('content-length')) > MAX_BODY || !req.body) return null;
	const parts = [], rd = req.body.getReader();
	let n = 0;
	for (;;) {
		const { done, value } = await rd.read();
		if (done) break;
		if ((n += value.byteLength) > MAX_BODY) { await rd.cancel().catch(() => { }); return null; }
		parts.push(value);
	}
	return new Blob(parts);
}

export async function handleContact(req, env, url) {
	if (req.method !== 'POST') return err(405, 'zla_metoda');
	if (!sameOrigin(req, url)) return err(403, 'obce_zrodlo');
	if (!env.EMAIL || !env.CONTACT_TO || !env.CONTACT_FROM || !env.DB) return err(503, 'nie_skonfigurowano');
	const type = req.headers.get('content-type') || '';
	if (!type.startsWith('multipart/form-data')) return err(400, 'zle_dane');

	await env.DB.prepare('CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL)').run();
	const ip = await ipHash(req, env, 'mail', 48);
	if (!(await rateOk(env.DB, 'mail_ip:' + ip, 5, 600)) || !(await rateOk(env.DB, 'mail_day:' + ip, 20, 86400)) || !(await rateOk(env.DB, 'mail_all', 200, 86400))) return err(429, 'za_szybko');

	const raw = await readBody(req);
	if (!raw) return err(413, 'za_duze');
	let f;
	try { f = await new Response(raw, { headers: { 'content-type': type } }).formData(); } catch { return err(400, 'zle_dane'); }
	if (f.get('_gotcha')) return json({ ok: true }); // pułapka na automaty

	const name = line(f.get('name'), 120), email = line(f.get('email'), 200), subject = line(f.get('subject'), 160), message = clean(f.get('message'), 5000);
	if (!name || !message || !/^[^\s@<>",;:]+@[^\s@<>",;:]+\.[^\s@<>",;:]+$/.test(email)) return err(400, 'zle_dane');

	const files = f.getAll('files').filter(x => typeof x !== 'string' && x.size);
	if (!files.length) return err(400, 'brak_plikow');
	if (files.length > MAX_FILES) return err(413, 'za_duzo_plikow');
	if (files.reduce((n, x) => n + x.size, 0) > MAX_TOTAL) return err(413, 'za_duze');
	if (files.some(x => !Object.hasOwn(TYPES, ext(x.name)))) return err(415, 'zly_typ');
	const attachments = await Promise.all(files.map(async x => {
		const e = ext(x.name), base = line(x.name.slice(0, -e.length - 1).replace(/[\\/:*?"<>|]/g, '_'), 80) || 'plik';
		return { filename: `${base}.${e}`, type: TYPES[e], disposition: 'attachment', content: await x.arrayBuffer() };
	}));

	try {
		await env.EMAIL.send({
			from: { email: env.CONTACT_FROM, name: 'Formularz dodoscompany.com' }, to: env.CONTACT_TO, replyTo: email,
			subject: subject || line(f.get('_subject'), 160) || 'Wiadomość ze strony dodoscompany.com',
			text: `Od: ${name} <${email}>\nTemat: ${subject || '(brak)'}\nStrona: ${line(f.get('page'), 200)}\nZałączniki: ${attachments.map(a => a.filename).join(', ')}\n\n${message}\n`,
			attachments,
		});
	} catch (e) { console.error('formularz', e?.code || '', e?.message || e); return err(502, 'nie_wyslano'); }
	return json({ ok: true });
}
