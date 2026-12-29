#!/usr/bin/env bash
# Jedna runda aktualizacji z KingMods: pobierz dane → przebuduj strony → zapisz → opublikuj → ogłoś na Fluxerze.
# Uruchamia ją .github/workflows/kingmods.yml (raz albo w pętli co ~25 min).
set -u
git fetch -q origin main && git reset -q --hard origin/main
cp content/mods-index.json /tmp/old-index.json 2>/dev/null || true
node scripts/kingmods-sync.mjs || { echo "Pobieranie z KingMods nieudane — następna runda spróbuje ponownie."; exit 0; }
node admin/engine/build.mjs || { echo "Budowanie stron nieudane — pomijam rundę."; exit 0; }
node scripts/kingmods-trim.mjs || echo "Pomijam odchudzanie — zapisuję wszystkie strony."

FILES=(content/kingmods.json content/mods content/mods-index.json content/stats-history.json '*.html' en sitemap.xml feed.xml)
git add -A "${FILES[@]}"
if git diff --cached --quiet; then echo "Bez zmian."; exit 0; fi
git commit -qm "KingMods: aktualizacja statystyk modów"
pushed=0
for i in 1 2 3; do
	if git push -q origin HEAD:main; then pushed=1; break; fi
	# ktoś w międzyczasie opublikował zmiany z panelu → weź je i zbuduj strony jeszcze raz
	cp content/kingmods.json /tmp/kingmods.json; cp content/stats-history.json /tmp/stats-history.json 2>/dev/null || true; rm -rf /tmp/mods; cp -r content/mods /tmp/mods
	git fetch -q origin main && git reset -q --hard origin/main
	cp /tmp/kingmods.json content/kingmods.json; cp /tmp/stats-history.json content/ 2>/dev/null || true; cp -r /tmp/mods/. content/mods/
	node admin/engine/build.mjs || { echo "Budowanie stron po połączeniu zmian nieudane — pomijam rundę."; exit 0; }
	node scripts/kingmods-trim.mjs || echo "Pomijam odchudzanie — zapisuję wszystkie strony."
	git add -A "${FILES[@]}"
	git diff --cached --quiet && exit 0
	git commit -qm "KingMods: aktualizacja statystyk modów"
	sleep 5
done
[ "$pushed" = 1 ] || { echo "Nie udało się wypchnąć zmian."; exit 0; }

# commity zrobione przez GITHUB_TOKEN nie zawsze uruchamiają publikację GitHub Pages — wymuszamy ją
gh api -X POST "repos/${GITHUB_REPOSITORY}/pages/builds" >/dev/null 2>&1 || echo "Pages zbuduje się samo."

# nowe mody i aktualizacje → kanał #new-mods na serwerze Fluxer (gdy jest token bota)
if [ -n "${FLUXER_BOT_TOKEN:-}" ]; then
	node fluxer-bot/bot.mjs announce --old /tmp/old-index.json --new content/mods-index.json || echo "Ogłoszenia: błąd (strona zaktualizowana normalnie)."
fi
