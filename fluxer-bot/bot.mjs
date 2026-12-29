/* Dodos Company Modding BOT — konfiguracja i moderacja serwera Fluxer „Dodos Company Modding Team”.
   Działa w GitHub Actions (.github/workflows/fluxer-bot.yml). Token bota jest w sekrecie FLUXER_BOT_TOKEN — nigdy w repozytorium.

   Użycie: node fluxer-bot/bot.mjs <akcja> [opcje]
     sync                         ustawia role, kategorie, kanały i uprawnienia wg fluxer-bot/server.json
                                  (+ prywatny kanał i rola dla każdego twórcy z panelu strony „Współpraca”)
     post                         publikuje / aktualizuje wiadomości z fluxer-bot/messages (zasady, linki)
     status                       wypisuje role, kanały i członków
     role-add|role-remove  --user <id> --role <nazwa>
     kick  --user <id> [--reason]
     ban   --user <id> [--reason] [--hours N] [--delete-hours N]      (bez --hours = na stałe)
     unban --user <id>
     timeout --user <id> --minutes N [--reason]                      (0 = zdejmij wyciszenie)
     purge --channel <nazwa> --count N                               (usuwa ostatnie N wiadomości, max 100)
     say   --channel <nazwa> --text "…"
     youtube                      nowe filmy z kanału YouTube (server.json → youtube) → kanał #renders-and-3d
     announce --old <mods-index.json> --new <mods-index.json>       (nowe mody i aktualizacje → #new-mods; uruchamia bot KingMods)
   Opcja --dry pokazuje, co by się zmieniło, bez zmieniania. Bot niczego nie kasuje przy sync. */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { norm, slug, checkPartners } from './partners.mjs';

const DIR = dirname(fileURLToPath(import.meta.url)), ROOT = join(DIR, '..');
const API = (process.env.FLUXER_API || 'https://api.fluxer.app/v1').replace(/\/$/, '');
const TOKEN = (process.env.FLUXER_BOT_TOKEN || '').trim();
const [action = 'sync', ...rest] = process.argv.slice(2);
const opt = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) { const k = rest[i].slice(2); const v = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; opt[k] = v; }
const DRY = !!opt.dry || process.env.DRY_RUN === 'true';
const CFG = JSON.parse(readFileSync(join(DIR, 'server.json'), 'utf8'));
const G = CFG.guild;

const PERM = { CREATE_INSTANT_INVITE: 1n, KICK_MEMBERS: 2n, BAN_MEMBERS: 4n, ADMINISTRATOR: 8n, MANAGE_CHANNELS: 16n, VIEW_CHANNEL: 1n << 10n, SEND_MESSAGES: 1n << 11n, MANAGE_MESSAGES: 1n << 13n, MANAGE_ROLES: 1n << 28n, MODERATE_MEMBERS: 1n << 40n };
const TYPE = { text: 0, voice: 2, category: 4, announcement: 5, forum: 15 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hex = c => typeof c === 'number' ? c : parseInt(String(c || '0').replace('#', ''), 16) || 0;
const bits = list => (list || []).reduce((a, k) => a | (PERM[k] ?? 0n), 0n).toString();
const log = (...a) => console.log(...a);
const fail = msg => { console.error('✖ ' + msg); process.exitCode = 1; };

async function api(method, path, body, tries = 4) {
	if (DRY && method !== 'GET') { log(`  [dry] ${method} ${path}${body ? ' ' + JSON.stringify(body).slice(0, 160) : ''}`); return null; }
	for (let i = 1; i <= tries; i++) {
		const r = await fetch(API + path, { method, headers: { Authorization: `Bot ${TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'DodosCompanyModdingBOT (https://dodoscompany.com, 1.0)', 'X-Audit-Log-Reason': encodeURIComponent(opt.reason || 'Dodos Company Modding BOT') }, body: body ? JSON.stringify(body) : undefined });
		if (r.status === 429) { const j = await r.json().catch(() => ({})); const wait = Math.ceil((j.retry_after || 2) * 1000); log(`  limit — czekam ${wait} ms`); await sleep(wait); continue; }
		if (r.status === 204) return null;
		const txt = await r.text();
		if (!r.ok) throw new Error(`${method} ${path} → HTTP ${r.status} ${txt.slice(0, 300)}`);
		return txt ? JSON.parse(txt) : null;
	}
	throw new Error(`${method} ${path} → za dużo prób (limit zapytań)`);
}

const find = (list, name, aliases = [], pred = () => true) => { const want = [name, ...aliases].map(norm); return list.find(x => pred(x) && want.includes(norm(x.name))); };
async function roleByName(name) { const roles = await api('GET', `/guilds/${G}/roles`); const r = find(roles, name, []); if (!r) throw new Error(`Nie ma roli „${name}”`); return r; }
async function channelByName(name) { const chs = await api('GET', `/guilds/${G}/channels`); const c = find(chs, name, [], x => x.type !== TYPE.category); if (!c) throw new Error(`Nie ma kanału „${name}”`); return c; }
const need = (k, what) => { if (!opt[k] || opt[k] === true) throw new Error(`Brak --${k} (${what})`); return String(opt[k]); };

/* ------------------------------------------------------------------ sync: role, kategorie, kanały, uprawnienia */
function websitePartners() {
	try {
		const site = JSON.parse(readFileSync(join(ROOT, 'content/site.json'), 'utf8'));
		return (site.modding?.partners || []).filter(p => p.name).map(p => {
			const key = slug(((/kingmods\.net\/[a-z]{2}\/[a-z]+\/([^/?#]+)/i.exec(p.profile || '') || [])[1]) || p.name);
			return { name: p.name, key, visible: p.visible !== false, url: `https://dodoscompany.com/en/fs25-collabs.html#${key}` };
		});
	} catch (_) { return []; }
}

async function sync() {
	// lista twórców pochodzi z panelu strony, więc nie może zmieniać ról i kanałów, które należą do serwera
	const { ok: partners, rejected } = checkPartners(websitePartners(), CFG);
	for (const r of rejected) log(`::warning::Pomijam twórcę „${r.name}”: ${r.why}. Zmień nazwę lub profil w panelu strony.`);
	let roles = await api('GET', `/guilds/${G}/roles`);
	const everyone = roles.find(r => r.id === G) || roles.find(r => r.name === '@everyone');
	const roleCfg = [...CFG.roles, ...partners.map(p => ({ name: p.name, color: p.color || '#64d2ff', partner: true }))];
	const roleId = {};
	log('Role:');
	for (const rc of roleCfg) {
		let r = find(roles, rc.name, rc.aliases);
		if (!r) {
			log(`  + ${rc.name}`);
			r = await api('POST', `/guilds/${G}/roles`, { name: rc.name, color: hex(rc.color), ...(rc.permissions ? { permissions: bits(rc.permissions) } : {}) }) || { id: `dry-${rc.name}`, name: rc.name };
		}
		const patch = {};
		if (r.name !== rc.name) patch.name = rc.name;
		if (rc.color && !rc.partner && r.color !== hex(rc.color)) patch.color = hex(rc.color); // kolory twórców ustawiasz ręcznie
		if (rc.hoist != null && !!r.hoist !== rc.hoist) patch.hoist = rc.hoist;
		if (rc.permissions && String(r.permissions) !== bits(rc.permissions)) patch.permissions = bits(rc.permissions);
		if (Object.keys(patch).length && !String(r.id).startsWith('dry')) { log(`  ~ ${r.name} → ${JSON.stringify(patch)}`); await api('PATCH', `/guilds/${G}/roles/${r.id}`, patch); }
		roleId[rc.name] = r.id;
	}
	const staff = CFG.roles.filter(r => r.staff).map(r => roleId[r.name]).filter(Boolean);

	let chs = await api('GET', `/guilds/${G}/channels`);
	const overwrite = async (ch, id, allow, deny, label) => {
		const cur = (ch.permission_overwrites || []).find(o => o.id === id);
		if (cur && String(cur.allow) === String(allow) && String(cur.deny) === String(deny)) return;
		log(`    🔒 ${ch.name}: ${label}`);
		await api('PUT', `/channels/${ch.id}/permissions/${id}`, { type: 0, allow: String(allow), deny: String(deny) });
	};
	const V = PERM.VIEW_CHANNEL, S = PERM.SEND_MESSAGES;
	log('Kanały:');
	for (const cc of CFG.categories) {
		let cat = find(chs, cc.name, cc.aliases, x => x.type === TYPE.category);
		if (!cat) { log(`  + kategoria ${cc.name}`); cat = await api('POST', `/guilds/${G}/channels`, { type: TYPE.category, name: cc.name }) || { id: 'dry', name: cc.name }; }
		else if (cat.name !== cc.name) { log(`  ~ kategoria ${cat.name} → ${cc.name}`); await api('PATCH', `/channels/${cat.id}`, { name: cc.name }); }
		if (cat.id !== 'dry') {
			if (cc.private) { await overwrite(cat, everyone.id, 0n, V, '@everyone nie widzi'); for (const id of staff) await overwrite(cat, id, V | S, 0n, 'zarząd widzi'); }
			if (cc.readOnly) { await overwrite(cat, everyone.id, 0n, S, '@everyone tylko czyta'); for (const id of staff) await overwrite(cat, id, S, 0n, 'zarząd pisze'); }
		}
		const list = [...cc.channels];
		if (cc.partnersFromWebsite) for (const p of partners) list.push({ name: p.key, aliases: [p.name], topic: (CFG.partnerChannel?.topic || '').replace('{name}', p.name).replace('{url}', p.url), partner: p });
		for (const c of list) {
			const type = TYPE[c.type || 'text'];
			let ch = find(chs, c.name, c.aliases, x => x.type === type || (type === TYPE.text && x.type === TYPE.announcement));
			if (ch && c.partner && cat.id !== 'dry' && ch.parent_id !== cat.id) {
				// kanał o tej nazwie leży poza kategorią współprac, więc nie jest prywatnym kanałem twórcy: nie przenosimy go i nie dajemy do niego dostępu (możemy go tylko odebrać)
				log(`::warning::#${ch.name} jest poza kategorią „${cc.name}” — nie zmieniam go dla twórcy „${c.partner.name}”.`);
				const rid = roleId[c.partner.name];
				if (!c.partner.visible && rid && !String(rid).startsWith('dry') && (ch.permission_overwrites || []).some(o => o.id === rid)) await overwrite(ch, rid, 0n, V, `${c.partner.name} — dostęp wyłączony (ukryty w panelu)`);
				continue;
			}
			if (!ch) {
				log(`  + #${c.name}`);
				ch = await api('POST', `/guilds/${G}/channels`, { type, name: c.name, parent_id: cat.id === 'dry' ? undefined : cat.id, ...(c.topic && type !== TYPE.voice ? { topic: c.topic } : {}) }) || { id: 'dry', name: c.name };
			} else {
				const patch = {};
				if (norm(ch.name) !== norm(c.name)) patch.name = c.name;
				if (c.topic && type !== TYPE.voice && ch.topic !== c.topic) patch.topic = c.topic;
				if (cat.id !== 'dry' && ch.parent_id !== cat.id) patch.parent_id = cat.id;
				if (Object.keys(patch).length) { log(`  ~ #${ch.name} → ${JSON.stringify(patch)}`); await api('PATCH', `/channels/${ch.id}`, patch); }
			}
			if (ch.id === 'dry') continue;
			// kategorie prywatne/tylko do czytania przenoszą uprawnienia na kanały
			if (cc.private) { await overwrite(ch, everyone.id, 0n, V, '@everyone nie widzi'); for (const id of staff) await overwrite(ch, id, V | S, 0n, 'zarząd widzi'); }
			if (cc.readOnly) { await overwrite(ch, everyone.id, 0n, S, '@everyone tylko czyta'); for (const id of staff) await overwrite(ch, id, S, 0n, 'zarząd pisze'); }
			if (c.partner) {
				const rid = roleId[c.partner.name];
				// twórca ukryty w panelu strony (np. wycofał się) → traci dostęp do swojego kanału; kanał i historia zostają
				if (rid && !String(rid).startsWith('dry')) await overwrite(ch, rid, c.partner.visible ? V | S : 0n, c.partner.visible ? 0n : V, c.partner.visible ? `${c.partner.name} widzi` : `${c.partner.name} — dostęp wyłączony (ukryty w panelu)`);
			}
		}
	}
	const known = new Set([...CFG.categories.flatMap(c => [c.name, ...(c.aliases || []), ...c.channels.flatMap(x => [x.name, ...(x.aliases || [])])]), ...partners.flatMap(p => [p.key, p.name])].map(norm));
	const extra = (await api('GET', `/guilds/${G}/channels`)).filter(c => !known.has(norm(c.name)));
	if (extra.length) log('Kanały spoza server.json (zostawiam bez zmian):', extra.map(c => c.name).join(', '));
	log(DRY ? 'Podgląd zakończony — nic nie zmieniono.' : 'Gotowe.');
}

/* ------------------------------------------------------------------ wiadomości: zasady, linki (edytuje swoją poprzednią zamiast dublować) */
async function post() {
	const me = await api('GET', '/users/@me');
	for (const m of CFG.messages || []) {
		const ch = await channelByName(m.channel);
		const content = readFileSync(join(DIR, m.file), 'utf8').trim();
		const mine = ((await api('GET', `/channels/${ch.id}/messages?limit=50`)) || []).find(x => x.author?.id === me.id);
		if (mine && mine.content === content) { log(`#${ch.name}: bez zmian`); continue; }
		const msg = mine ? await api('PATCH', `/channels/${ch.id}/messages/${mine.id}`, { content }) : await api('POST', `/channels/${ch.id}/messages`, { content, allowed_mentions: { parse: [] } });
		log(`#${ch.name}: ${mine ? 'zaktualizowano' : 'opublikowano'} (${m.file})`);
		if (m.pin && msg?.id && !mine) await api('PUT', `/channels/${ch.id}/pins/${msg.id}`).catch(e => log('  przypięcie: ' + e.message));
	}
}

/* ------------------------------------------------------------------ ogłoszenia: nowe mody i aktualizacje (porównanie indeksu modów przed i po synchronizacji z KingMods) */
const SITE = 'https://dodoscompany.com/';
async function announce() {
	const read = f => { try { return JSON.parse(readFileSync(f, 'utf8')).mods || []; } catch (_) { return null; } };
	const before = read(need('old', 'stary indeks')), after = read(need('new', 'nowy indeks'));
	if (!before || !after) return log('Brak indeksu modów — nic nie ogłaszam.');
	const prev = new Map(before.filter(m => m.id).map(m => [String(m.id), m]));
	const fresh = m => m.date && Date.now() - Date.parse(m.date) < 36 * 36e5; // tylko z ostatnich 36 godzin (bez zalewu przy dodaniu starszych modów)
	const news = [];
	for (const m of after) {
		if (!m.id || !fresh(m)) continue;
		const o = prev.get(String(m.id));
		if (!o) news.push({ m, kind: m.upd ? 'upd' : 'new' });
		else if (o.version !== m.version && m.version) news.push({ m, kind: 'upd', from: o.version });
	}
	if (!news.length) return log('Brak nowych modów ani aktualizacji.');
	const ch = await channelByName('new-mods');
	news.sort((a, b) => String(a.m.date).localeCompare(String(b.m.date)));
	for (const { m, kind, from } of news.slice(-5)) { // najwyżej 5 naraz
		const head = kind === 'new' ? '🆕 **New mod**' : '🔄 **Update**';
		const line2 = [m.cat?.en, m.brand?.name, m.version ? (from ? `v${from} → v${m.version}` : `v${m.version}`) : ''].filter(Boolean).join(' · ');
		const content = `${head} — **${m.title}** by ${m.author}\n${line2}\n${SITE}en/mod-${m.id}`;
		await api('POST', `/channels/${ch.id}/messages`, { content, allowed_mentions: { parse: [] } });
		log(`#${ch.name}: ${kind} ${m.title}`);
		await sleep(1200);
	}
	if (news.length > 5) log(`(pominięto ${news.length - 5} starszych)`);
}

/* ------------------------------------------------------------------ YouTube: nowe filmy z kanału → #renders-and-3d (bez listy w repozytorium: bot sprawdza, co już wrzucił) */
async function youtube() {
	const Y = CFG.youtube; if (!Y?.channelId) return log('Brak youtube.channelId w server.json.');
	// YouTube bywa chwilowo niedostępny (HTTP 5xx, 429, brak odpowiedzi): próbujemy 4 razy, a potem odpuszczamy bez błędu —
	// następny przebieg nadrobi, bo bot i tak porównuje filmy z tym, co już jest na kanale. Inne błędy (np. zły channelId) nadal zgłaszamy.
	let r = null, why = '';
	for (const wait of [0, 5000, 15000, 40000]) {
		if (wait) await sleep(wait);
		r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${Y.channelId}`, { signal: AbortSignal.timeout(20000) }).catch(e => { why = e.message; return null; });
		if (r?.ok) break;
		if (r) { why = `HTTP ${r.status}`; if (r.status < 500 && r.status !== 429) throw new Error(`YouTube: ${why}`); }
		log(`YouTube: ${why}`);
	}
	if (!r?.ok) return log(`::warning::YouTube chwilowo nie odpowiada (${why}) — nowe filmy sprawdzę w następnym przebiegu.`);
	const xml = await r.text();
	const dec = t => t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
	const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => ({ id: (/<yt:videoId>([^<]+)</.exec(m[1]) || [])[1], title: dec((/<title>([^<]*)</.exec(m[1]) || [])[1] || '').replace(/\s+/g, ' ').trim(), date: (/<published>([^<]+)</.exec(m[1]) || [])[1] || '' })).filter(v => v.id);
	if (!videos.length) return log('YouTube: brak filmów w kanale RSS.');
	const ch = await channelByName(Y.channel || 'renders-and-3d');
	// co już jest na kanale (ostatnie 100 wiadomości) — po identyfikatorze filmu
	const recent = (await api('GET', `/channels/${ch.id}/messages?limit=100`)) || [];
	const posted = new Set(recent.flatMap(m => [...String(m.content || '').matchAll(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/g)].map(x => x[1])));
	const todo = videos.filter(v => !posted.has(v.id)).sort((a, b) => a.date.localeCompare(b.date));
	if (!todo.length) return log('YouTube: wszystkie filmy już są na kanale.');
	for (const v of todo) {
		await api('POST', `/channels/${ch.id}/messages`, { content: `🎬 **${v.title}**\nhttps://www.youtube.com/watch?v=${v.id}`, allowed_mentions: { parse: [] } });
		log(`#${ch.name}: ${v.title} (${v.date.slice(0, 10)})`);
		await sleep(1500);
	}
}

/* ------------------------------------------------------------------ moderacja */
async function status() {
	const [roles, chs, members] = await Promise.all([api('GET', `/guilds/${G}/roles`), api('GET', `/guilds/${G}/channels`), api('GET', `/guilds/${G}/members?limit=1000`)]);
	log('Role:', roles.map(r => r.name).join(', '));
	const cats = chs.filter(c => c.type === TYPE.category);
	for (const c of [...cats, { id: null, name: '(bez kategorii)' }]) { const k = chs.filter(x => (x.parent_id || null) === c.id && x.type !== TYPE.category); if (k.length) log(`${c.name}: ${k.map(x => x.name).join(', ')}`); }
	log(`Członkowie (${members.length}):`);
	for (const m of members) log(`  ${m.user?.username}${m.user?.bot ? ' [bot]' : ''} — id ${m.user?.id} — role: ${(m.roles || []).map(id => roles.find(r => r.id === id)?.name).filter(Boolean).join(', ') || '—'}`);
}

async function main() {
	if (!TOKEN) throw new Error('Brak FLUXER_BOT_TOKEN (sekret w GitHub → Settings → Secrets and variables → Actions).');
	switch (action) {
		case 'sync': return sync();
		case 'post': return post();
		case 'status': return status();
		case 'announce': return announce();
		case 'youtube': return youtube();
		case 'role-add': case 'role-remove': { const u = need('user', 'ID użytkownika'), r = await roleByName(need('role', 'nazwa roli')); await api(action === 'role-add' ? 'PUT' : 'DELETE', `/guilds/${G}/members/${u}/roles/${r.id}`); return log(`${action === 'role-add' ? 'Dodano' : 'Zabrano'} rolę ${r.name} użytkownikowi ${u}`); }
		case 'kick': { const u = need('user', 'ID użytkownika'); await api('DELETE', `/guilds/${G}/members/${u}`); return log(`Wyrzucono ${u}`); }
		case 'ban': { const u = need('user', 'ID użytkownika'); await api('PUT', `/guilds/${G}/bans/${u}`, { ...(opt.reason ? { reason: String(opt.reason) } : {}), delete_message_seconds: Math.min(604800, (+opt['delete-hours'] || 0) * 3600), ban_duration_seconds: opt.hours ? Math.max(60, +opt.hours * 3600) : 0 }); return log(`Zbanowano ${u}${opt.hours ? ` na ${opt.hours} h` : ' na stałe'}`); }
		case 'unban': { const u = need('user', 'ID użytkownika'); await api('DELETE', `/guilds/${G}/bans/${u}`); return log(`Odbanowano ${u}`); }
		case 'timeout': { const u = need('user', 'ID użytkownika'), min = +need('minutes', 'minuty'); await api('PATCH', `/guilds/${G}/members/${u}`, { communication_disabled_until: min > 0 ? new Date(Date.now() + min * 60000).toISOString() : null, ...(opt.reason ? { timeout_reason: String(opt.reason) } : {}) }); return log(min > 0 ? `Wyciszono ${u} na ${min} min` : `Zdjęto wyciszenie ${u}`); }
		case 'purge': { const ch = await channelByName(need('channel', 'nazwa kanału')), n = Math.min(100, Math.max(1, +need('count', 'liczba'))); const ids = ((await api('GET', `/channels/${ch.id}/messages?limit=${n}`)) || []).map(m => m.id); if (!ids.length) return log('Brak wiadomości.'); if (ids.length === 1) await api('DELETE', `/channels/${ch.id}/messages/${ids[0]}`); else await api('POST', `/channels/${ch.id}/messages/bulk-delete`, { message_ids: ids }); return log(`Usunięto ${ids.length} wiadomości z #${ch.name}`); }
		case 'say': { const ch = await channelByName(need('channel', 'nazwa kanału')); await api('POST', `/channels/${ch.id}/messages`, { content: need('text', 'treść'), allowed_mentions: { parse: [] } }); return log(`Wysłano na #${ch.name}`); }
		default: throw new Error(`Nieznana akcja „${action}”`);
	}
}
main().catch(e => fail(e.message));
