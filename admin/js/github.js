/* Połączenie z GitHubem: odczyt treści i publikacja zmian jednym commitem. */
export const REPO = { owner: 'Siemaneek', repo: 'Dodo', branch: 'main' };
const API = 'https://api.github.com';

export class GitHubError extends Error {
	constructor(message, status, kind) { super(message); this.status = status; this.kind = kind; }
}

const b64encode = str => { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); };
const b64decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
export const toBase64 = b64encode;
const b64bytes = b64 => Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0));
const bytesB64 = bytes => { let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); };
// suma pliku taka jak w gicie: sha1("blob <rozmiar>\0" + treść)
async function gitSha(bytes) {
	const head = new TextEncoder().encode(`blob ${bytes.length}\0`), all = new Uint8Array(head.length + bytes.length);
	all.set(head); all.set(bytes, head.length);
	return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map(b => b.toString(16).padStart(2, '0')).join('');
}
const SENT_KEY = 'dodo-admin-sent-blobs';
// pliki wysłane przy przerwanej publikacji: { suma: kiedy }. GitHub z czasem kasuje pliki, które nie trafiły do commita, więc starszym nie ufamy
const SENT_TTL = 6 * 3600e3;
function readSent() {
	let o = null; try { o = JSON.parse(localStorage.getItem(SENT_KEY) || 'null'); } catch (_) { /* uszkodzony wpis */ }
	return new Map(o && !Array.isArray(o) ? Object.entries(o).filter(([, t]) => Date.now() - t < SENT_TTL) : []); // tablica = stary zapis bez dat
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

export class GitHub {
	// api: adres GitHuba albo pośrednika serwera strony (/api/panel/gh) dla kont panelu zakładanych przez właściciela (e‑mail + hasło)
	constructor(token, api = API) { this.token = token; this.api = api; this.panel = api !== API; }

	async req(path, opts = {}) {
		let r;
		try {
			r = await fetch(this.api + path, {
				...opts,
				headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
				cache: 'no-store',
			});
		} catch (e) {
			throw new GitHubError(this.panel ? 'Brak połączenia z serwerem strony. Sprawdź internet i spróbuj ponownie.' : 'Brak połączenia z GitHubem. Sprawdź internet i spróbuj ponownie.', 0, 'network');
		}
		if (r.status === 401) throw new GitHubError(this.panel ? 'Zostałeś wylogowany (konto wyłączone albo sesja wygasła). Poproś właściciela strony o nowe hasło jednorazowe.' : 'Klucz dostępu jest nieprawidłowy albo wygasł. Wygeneruj nowy i zaloguj się ponownie.', 401, 'auth');
		if (this.panel && r.status === 503) throw new GitHubError('Konta e‑mail nie są jeszcze podłączone do GitHuba — właściciel musi dodać sekret PANEL_GH_TOKEN w Cloudflare.', 503, 'other');
		if (this.panel && r.status === 403) { let j = {}; try { j = await r.json(); } catch (_) { /* */ } throw new GitHubError(j.error === 'niedozwolony_plik' ? `To konto nie może zmieniać pliku „${j.path || '?'}”. Konta e‑mail publikują tylko treść strony.` : 'Ta operacja jest dostępna tylko dla właściciela (logowanie kluczem GitHub).', 403, 'perm'); }
		if ((r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') || r.status === 429) { const e = new GitHubError('GitHub chwilowo ogranicza liczbę zapytań. Odczekaj kilka minut.', r.status, 'rate'); e.retryAfter = +r.headers.get('retry-after') || 0; throw e; }
		if (!r.ok) {
			let msg = '';
			try { msg = (await r.json()).message || ''; } catch (_) { /* */ }
			const e = new GitHubError(msg || `Błąd GitHub (${r.status})`, r.status, r.status === 404 ? 'notfound' : r.status === 409 || r.status === 422 ? 'conflict' : /secondary rate limit/i.test(msg) ? 'rate' : 'other');
			e.retryAfter = +r.headers.get('retry-after') || 0;
			throw e;
		}
		return r.status === 204 ? null : r.json();
	}

	/* kto jest zalogowany i czy może publikować */
	async whoami() {
		const user = await this.req('/user');
		let repo;
		try { repo = await this.req(`/repos/${REPO.owner}/${REPO.repo}`); }
		catch (e) { if (e.kind === 'notfound') throw new GitHubError('Ten klucz nie ma dostępu do repozytorium strony.', 404, 'norepo'); throw e; }
		const canPush = !!(repo.permissions && (repo.permissions.push || repo.permissions.admin || repo.permissions.maintain));
		return { login: user.login, name: user.name || user.login, avatar: user.avatar_url, canPush };
	}

	/* plik tekstowy z gałęzi (lub z konkretnej wersji) */
	async readText(path, ref = REPO.branch) {
		const f = await this.req(`/repos/${REPO.owner}/${REPO.repo}/contents/${path}?ref=${encodeURIComponent(ref)}`);
		if (f.content && f.encoding === 'base64') return { text: b64decode(f.content), sha: f.sha };
		// pliki > 1 MB - przez blob
		const blob = await this.req(`/repos/${REPO.owner}/${REPO.repo}/git/blobs/${f.sha}`);
		return { text: b64decode(blob.content), sha: f.sha };
	}

	async headSha() {
		const ref = await this.req(`/repos/${REPO.owner}/${REPO.repo}/git/ref/heads/${REPO.branch}`);
		return ref.object.sha;
	}

	async history(path, n = 30) {
		return this.req(`/repos/${REPO.owner}/${REPO.repo}/commits?path=${encodeURIComponent(path)}&sha=${REPO.branch}&per_page=${n}`);
	}

	/* publikacja: wiele plików w jednym commicie (Git Data API).
	   files: [{ path, text }] albo [{ path, base64 }]; expect: { ścieżka: sha pliku }, na którym opieraliśmy zmiany.
	   Bot KingMods zapisuje swoje pliki co ok. 25 minut — to nie jest konflikt. Pytamy tylko, gdy ktoś zmienił pliki z „expect”.
	   Zwraca { sha, blobs }: nowy commit i sumy wysłanych plików. */
	async commitFiles(files, message, opts = {}) {
		for (let attempt = 1; ; attempt++) {
			// czubek gałęzi przesunął się w trakcie wysyłania: składamy commit jeszcze raz na nowym (wysłane pliki już są na GitHubie)
			try { return await this.commitOnce(files, message, opts); }
			catch (e) { if (e.kind !== 'moved' || attempt >= 4) throw e.kind === 'moved' ? new GitHubError('Strona jest właśnie aktualizowana przez kogoś innego. Spróbuj ponownie za chwilę.', 409, 'other') : e; await new Promise(r => setTimeout(r, 1500 * attempt)); }
		}
	}
	async commitOnce(files, message, { expect = {}, onProgress = () => {} } = {}) {
		const base = `/repos/${REPO.owner}/${REPO.repo}`;
		const moved = e => e.status === 409 || (e.status === 422 && /fast.forward/i.test(e.message)) ? new GitHubError('Gałąź się przesunęła.', 409, 'moved') : e;
		const head = await this.headSha();
		const headCommit = await this.req(`${base}/git/commits/${head}`);
		// 1) pliki, które już są na GitHubie w tej samej postaci, pomijamy (porównanie sumy SHA-1 jak w gicie) — zwykle zostaje kilka plików zamiast setek
		onProgress('Sprawdzanie, co się zmieniło…');
		let remote = new Map();
		try { const t = await this.req(`${base}/git/trees/${headCommit.tree.sha}?recursive=1`); if (!t.truncated) remote = new Map(t.tree.filter(x => x.type === 'blob').map(x => [x.path, x.sha])); } catch (_) { /* bez porównania — wyślemy wszystko */ }
		for (const [path, sha] of Object.entries(expect)) {
			if (sha && (remote.get(path) || (await this.readText(path, head)).sha) !== sha) throw new GitHubError('Ktoś inny opublikował zmiany w międzyczasie.', 409, 'stale');
		}
		const prepared = await Promise.all(files.map(async f => { const bytes = f.base64 != null ? b64bytes(f.base64) : new TextEncoder().encode(f.text); return { path: f.path, bytes, sha: await gitSha(bytes) }; }));
		const changed = prepared.filter(f => remote.get(f.path) !== f.sha);
		// 2) pliki wysłane przy poprzedniej, przerwanej próbie już są na GitHubie — nie wysyłamy ich drugi raz
		const sent = readSent(), fresh = new Set();
		const remember = sha => { fresh.add(sha); sent.set(sha, Date.now()); try { localStorage.setItem(SENT_KEY, JSON.stringify(Object.fromEntries([...sent].slice(-4000)))); } catch (_) { /* pełna pamięć */ } };
		// 3) wysyłanie w spokojnym tempie (GitHub blokuje zbyt szybkie tworzenie plików), a przy blokadzie — czekamy i wznawiamy sami
		let done = 0, last = 0, todo = [];
		const pace = async () => { const wait = last + 900 - Date.now(); last = Math.max(Date.now(), last + 900); if (wait > 0) await new Promise(r => setTimeout(r, wait)); };
		const send = async f => {
			for (let attempt = 0; ; attempt++) {
				await pace();
				try { await this.req(`${base}/git/blobs`, { method: 'POST', body: JSON.stringify({ content: bytesB64(f.bytes), encoding: 'base64' }) }); remember(f.sha); return; }
				catch (e) {
					const limited = e.kind === 'rate' || e.status === 429 || (e.status === 403 && /rate limit|abuse/i.test(e.message));
					if (!limited || attempt >= 6) throw e;
					const secs = Math.min(300, e.retryAfter || 60 * (attempt + 1));
					for (let t = secs; t > 0; t--) { onProgress(`GitHub prosi o chwilę przerwy — wznawiam za ${t} s (wysłano ${done}/${todo.length})`); await new Promise(r => setTimeout(r, 1000)); }
				}
			}
		};
		const upload = async list => {
			todo = list; done = 0; let next = 0;
			const worker = async () => { while (next < todo.length) { const f = todo[next++]; await send(f); onProgress(`Wysyłanie plików… (${++done}/${todo.length})${changed.length < files.length ? ` · bez zmian: ${files.length - changed.length}` : ''}`); } };
			await Promise.all(Array.from({ length: Math.min(3, todo.length) }, worker));
		};
		await upload(changed.filter(f => !sent.has(f.sha)));
		const tree = changed.map(f => ({ path: f.path, mode: '100644', type: 'blob', sha: f.sha }));
		const blobs = Object.fromEntries(prepared.map(f => [f.path, f.sha]));
		if (!tree.length) return { sha: head, blobs }; // nic się nie zmieniło
		onProgress('Zapisywanie zmian…');
		let newTree;
		for (let attempt = 0; !newTree; attempt++) {
			try { newTree = await this.req(`${base}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: headCommit.tree.sha, tree }) }); }
			catch (e) {
				if (e.status !== 422) throw moved(e);
				// 422: GitHub nie widzi któregoś pliku. Najpierw dosyłamy to, co pominęliśmy jako „już wysłane”, potem dajemy mu chwilę na zapisanie świeżych
				const skipped = changed.filter(f => !fresh.has(f.sha));
				if (skipped.length) await upload(skipped);
				else if (attempt < 3) await sleep(2000 * (attempt + 1));
				else { localStorage.removeItem(SENT_KEY); throw new GitHubError(`GitHub nie przyjął zmian: ${e.message}. Kliknij „Spróbuj ponownie”, a jeśli błąd wróci, prześlij ten komunikat.`, 422, 'other'); }
				onProgress('Zapisywanie zmian…');
			}
		}
		let commit;
		try { commit = await this.req(`${base}/git/commits`, { method: 'POST', body: JSON.stringify({ message, tree: newTree.sha, parents: [head] }) }); }
		catch (e) { throw moved(e); }
		try {
			await this.req(`${base}/git/refs/heads/${REPO.branch}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
		} catch (e) {
			throw moved(e);
		}
		localStorage.removeItem(SENT_KEY); // wszystko jest już w commicie
		return { sha: commit.sha, blobs };
	}
}
