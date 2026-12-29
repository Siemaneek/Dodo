/* Po przebudowaniu stron: strony modów (mod-*.html), na których zmieniły się TYLKO liczby pobrań, wracają do wersji z repozytorium.
   Bez tego każda runda bota zapisywała ponad 400 plików. Liczby na listach i w podglądzie moda są świeże co rundę,
   a na stronach modów — raz na dobę (pierwsza runda nowego dnia) i przy każdej innej zmianie na danej stronie.
   Uruchamia: scripts/kingmods-round.sh (przed git add). */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { withoutDownloads } from './kingmods-rules.mjs';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const lastDay = txt => { try { return JSON.parse(txt).days.at(-1); } catch (_) { return null; } };
const H = 'content/stats-history.json';
let before = null; try { before = lastDay(git('show', `HEAD:${H}`)); } catch (_) { /* pierwszy raz */ }
if (before !== lastDay(readFileSync(H, 'utf8'))) { console.log('Pierwsza runda dnia — odświeżam wszystkie strony modów.'); process.exit(0); }

const changed = git('diff', '--name-only', '--diff-filter=M', 'HEAD', '--', 'mod-*.html', 'en/mod-*.html').split('\n').filter(Boolean);
const same = changed.filter(f => withoutDownloads(git('show', `HEAD:${f}`)) === withoutDownloads(readFileSync(f, 'utf8')));
if (same.length) git('checkout', 'HEAD', '--', ...same);
console.log(`Strony modów: ${changed.length - same.length} ze zmianami, ${same.length} tylko z liczbą pobrań (pominięte do jutra).`);
