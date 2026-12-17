/* Połączenie z GitHubem: odczyt treści i publikacja zmian jednym commitem. */
export const REPO = { owner: 'Siemaneek', repo: 'Dodo', branch: 'main' };
const API = 'https://api.github.com';

export class GitHubError extends Error {
	constructor(message, status, kind) { super(message); this.status = status; this.kind = kind; }
}

const b64encode = str => { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); };
const b64decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
export const toBase64 = b64encode;

export class GitHub {
	constructor(token) { this.token = token; }

	async req(path, opts = {}) {
		let r;
		try {
			r = await fetch(API + path, {
				...opts,
				headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
				cache: 'no-store',
			});
		} catch (e) {
			throw new GitHubError('Brak połączenia z GitHubem. Sprawdź internet i spróbuj ponownie.', 0, 'network');
		}
		if (r.status === 401) throw new GitHubError('Klucz dostępu jest nieprawidłowy albo wygasł. Wygeneruj nowy i zaloguj się ponownie.', 401, 'auth');
		if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') throw new GitHubError('GitHub chwilowo ogranicza liczbę zapytań. Odczekaj kilka minut.', 403, 'rate');
		if (!r.ok) {
			let msg = '';
			try { msg = (await r.json()).message || ''; } catch (_) { /* */ }
			throw new GitHubError(msg || `Błąd GitHub (${r.status})`, r.status, r.status === 404 ? 'notfound' : r.status === 409 || r.status === 422 ? 'conflict' : 'other');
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
	   files: [{ path, text }] albo [{ path, base64 }]; expectHead: sha, na którym opieraliśmy zmiany */
	async commitFiles(files, message, { expectHead, onProgress = () => {} } = {}) {
		const base = `/repos/${REPO.owner}/${REPO.repo}`;
		const head = await this.headSha();
		if (expectHead && head !== expectHead) throw new GitHubError('Ktoś inny opublikował zmiany w międzyczasie.', 409, 'stale');
		const headCommit = await this.req(`${base}/git/commits/${head}`);
		// pliki wysyłane po kilka naraz (np. 360 klatek obrotu 3D nie czeka jedna za drugą)
		const tree = new Array(files.length);
		let next = 0, done = 0;
		const worker = async () => {
			while (next < files.length) {
				const k = next++, f = files[k];
				const blob = await this.req(`${base}/git/blobs`, { method: 'POST', body: JSON.stringify(f.base64 != null ? { content: f.base64, encoding: 'base64' } : { content: b64encode(f.text), encoding: 'base64' }) });
				tree[k] = { path: f.path, mode: '100644', type: 'blob', sha: blob.sha };
				onProgress(`Wysyłanie plików… (${++done}/${files.length})`);
			}
		};
		await Promise.all(Array.from({ length: Math.min(6, files.length) }, worker));
		onProgress('Zapisywanie zmian…');
		const newTree = await this.req(`${base}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: headCommit.tree.sha, tree }) });
		const commit = await this.req(`${base}/git/commits`, { method: 'POST', body: JSON.stringify({ message, tree: newTree.sha, parents: [head] }) });
		try {
			await this.req(`${base}/git/refs/heads/${REPO.branch}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
		} catch (e) {
			if (e.kind === 'conflict') throw new GitHubError('Ktoś inny opublikował zmiany w tej samej chwili.', 409, 'stale');
			throw e;
		}
		return commit.sha;
	}
}
