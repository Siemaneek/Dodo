// Formularz kontaktowy z załącznikami. Wiadomości bez plików idą jak dotąd przez Formspree (assets/site.js), a tu trafiają tylko te z plikami:
// serwer sprawdza je i wysyła na skrzynkę zespołu przez Cloudflare Email Service (powiązanie EMAIL w wrangler.jsonc). Plików nigdzie nie zapisujemy.
// Jednorazowe ustawienie w panelu Cloudflare: cloudflare/README.md → „Załączniki w formularzu”.
import { json, err, rateOk, clean, sameOrigin, ipHash } from './util.js';
import { readForm, takeFiles, isMultipart, line } from './files.js';

export async function handleContact(req, env, url) {
	if (req.method !== 'POST') return err(405, 'zla_metoda');
	if (!sameOrigin(req, url)) return err(403, 'obce_zrodlo');
	if (!env.EMAIL || !env.CONTACT_TO || !env.CONTACT_FROM || !env.DB) return err(503, 'nie_skonfigurowano');
	if (!isMultipart(req)) return err(400, 'zle_dane');

	await env.DB.prepare('CREATE TABLE IF NOT EXISTS rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL)').run();
	const ip = await ipHash(req, env, 'mail', 48);
	if (!(await rateOk(env.DB, 'mail_ip:' + ip, 5, 600)) || !(await rateOk(env.DB, 'mail_day:' + ip, 20, 86400)) || !(await rateOk(env.DB, 'mail_all', 200, 86400))) return err(429, 'za_szybko');

	const { form: f, error } = await readForm(req);
	if (error) return error;
	if (f.get('_gotcha')) return json({ ok: true }); // pułapka na automaty

	const name = line(f.get('name'), 120), email = line(f.get('email'), 200), subject = line(f.get('subject'), 160), message = clean(f.get('message'), 5000);
	if (!name || !message || !/^[^\s@<>",;:]+@[^\s@<>",;:]+\.[^\s@<>",;:]+$/.test(email)) return err(400, 'zle_dane');

	const t = await takeFiles(f);
	if (t.error) return t.error;
	if (!t.files.length) return err(400, 'brak_plikow');
	const attachments = t.files.map(x => ({ filename: x.name, type: x.type, disposition: 'attachment', content: x.data }));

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
