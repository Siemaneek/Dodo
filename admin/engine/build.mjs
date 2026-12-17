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
const out = renderSite(C, IMG, LIVE);
const target = process.argv[2] || root;
for (const [f, html] of Object.entries(out)) {
	mkdirSync(dirname(join(target, f)), { recursive: true });
	writeFileSync(join(target, f), f.endsWith('.html') ? html.replace(/\r?\n/g, '\r\n') : html);
}
console.log('Zbudowano', Object.keys(out).length, 'plików');
