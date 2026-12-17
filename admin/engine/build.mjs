// Budowanie strony z linii poleceń (dla programistów): node admin/engine/build.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSite } from './render.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const C = JSON.parse(readFileSync(join(root, 'content/site.json'), 'utf8'));
const IMG = JSON.parse(readFileSync(join(root, 'content/images.json'), 'utf8'));
const KP = join(root, 'content/kingmods.json');
const LIVE = existsSync(KP) ? JSON.parse(readFileSync(KP, 'utf8')) : null;
// opisy modów (z podglądu moda) — wyszukiwarka szuka też w opisach
import { readdirSync } from 'node:fs';
const DETAILS = {};
const MD = join(root, 'content/mods');
if (existsSync(MD)) for (const f of readdirSync(MD)) if (f.endsWith('.json')) { try { const d = JSON.parse(readFileSync(join(MD, f), 'utf8')); DETAILS[String(d.id || f.replace('.json', ''))] = { pl: d.description?.pl || '', en: d.description?.en || '' }; } catch (_) { /* pomiń */ } }
const out = renderSite(C, IMG, LIVE, DETAILS);
const target = process.argv[2] || root;
for (const [f, html] of Object.entries(out)) {
	mkdirSync(dirname(join(target, f)), { recursive: true });
	writeFileSync(join(target, f), f.endsWith('.html') ? html.replace(/\r?\n/g, '\r\n') : html);
}
console.log('Zbudowano', Object.keys(out).length, 'plików');
