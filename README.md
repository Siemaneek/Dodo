# Dodos Company — strona dodoscompany.com

Strona działa na Cloudflare Workers (Worker `dodoscompany`, katalog `cloudflare/`). Każda zmiana na gałęzi `main`
trafia na dodoscompany.com sama po 1–2 minutach, także zapisy bota i publikacje z panelu. Szczegóły: [cloudflare/README.md](cloudflare/README.md).

## Edycja treści — panel dla zespołu

**https://dodoscompany.com/admin/**

W panelu można dodawać, edytować, usuwać i układać: mody FS25, najnowsze projekty, galerię, statystyki,
teksty strony głównej, oferty i detailingu oraz dane kontaktowe. Przycisk **Opublikuj** zapisuje zmiany
i po 1–2 minutach są one na stronie. Pełna instrukcja jest w zakładce **Pomoc** w panelu.

Dostęp: e‑mail i hasło jednorazowe od właściciela strony albo konto GitHub dodane jako współpracownik repozytorium
(Settings → Collaborators) + klucz dostępu (instrukcja na ekranie logowania panelu).
Zapis bota w trakcie publikowania nie jest konfliktem. Panel pyta o połączenie wersji tylko wtedy, gdy ktoś inny zmienił treść strony.

## Jak to działa (dla programistów)

- `content/site.json` — cała treść strony (PL/EN). Edytowana przez panel.
- `content/images.json` — rejestr zdjęć (rozmiary i wersje WebP), uzupełniany automatycznie przy wgrywaniu.
- `admin/engine/render.js` — generator: z treści tworzy wszystkie strony HTML. Ten sam kod działa w panelu i w Node.
- `node admin/engine/build.mjs` — ręczne przebudowanie stron po edycji `content/*.json` w edytorze.
- `cloudflare/` — serwer strony: czat, konta panelu, ceny w Konfiguratorze PC, licznik ruchu.
- `assets/` — wygląd (CSS), animacje i efekt Liquid Glass.
- Wygenerowane pliki (`*.html`, `en/*.html`, `sitemap.xml`) nie powinny być edytowane ręcznie — zostaną nadpisane przy następnej publikacji.

- Zmiana pliku w `assets/` wymaga podniesienia `ASSET_V` w `admin/engine/render.js`, inaczej przeglądarki użyją starej wersji.

### Testy

`node --test "tests/*.test.mjs"` (Node 22, bez instalowania czegokolwiek i bez internetu). GitHub uruchamia je przy pull requestach zmieniających kod.

### Zmiany w kodzie

W pull requeście nie trzeba umieszczać wygenerowanych stron: po zmianie w `admin/engine/` bot przebuduje je sam (jedna runda „Aktualizacja z KingMods”).

### Polityka prywatności

Tekst jest w `admin/engine/render.js` (`PRIV`), strony: `polityka-prywatnosci.html` i `en/privacy-policy.html`.
Po zmianie w czacie, formularzu, liczniku lub Konfiguratorze trzeba poprawić też ten tekst i datę `PRIV_DATE`.

Adresy: PL `/`, `/oferta`, `/modding-fs25`, `/detailing` (pliki mają końcówkę `.html`, adresy nie; stare adresy z `.html` przekierowuje serwer); EN `/en/…`; krótki link do modów `/fs25/` (EN) i `/fs25/pl/` (PL).

## Automatyczne dane z KingMods

`.github/workflows/kingmods.yml` uruchamia co ~25 minut `scripts/kingmods-sync.mjs`, który pobiera z KingMods
liczby pobrań, oceny, wersje i daty modów Siemanka, liczbę subskrybentów oraz wykrywa nowe mody z profilu.
Wynik trafia do `content/kingmods.json` (nie edytuj ręcznie), po czym strony są przebudowywane i publikowane.
Treść z panelu (nazwy, opisy, kolejność) ma pierwszeństwo; nowe mody pojawiają się same na stronie
i na górze listy w panelu (wpis z `auto: true` idzie w całości za KingMods, dopóki ktoś go nie zmieni; kosz usuwa go na stałe). Ręcznie: Actions → „Aktualizacja z KingMods” → Run workflow.

Mod znika ze strony dopiero, gdy KingMods nie pokazuje go w co najmniej 3 odczytach z rzędu przez co najmniej 12 godzin.
Liczby pobrań na listach odświeżają się co rundę, a na osobnych stronach modów raz na dobę (`scripts/kingmods-trim.mjs`).

### Podgląd moda i galeria
- Kliknięcie moda na stronie „Modding FS25” otwiera podgląd (`assets/mod-sheet.js`) z danymi z `content/mods/<id>.json`
  (zdjęcia, opis PL/EN, ocena, wersja, historia zmian, komentarze, link do pobrania z ModsFire i strona na KingMods).
  Link bezpośredni: `modding-fs25.html#mod-<id>`. Pliki uzupełnia bot co ~30 min.
- Galeria: na stronie modów 9 najnowszych zdjęć, wszystkie na `galeria-fs25.html` / `en/fs25-gallery.html`.
  Kolejność wg pola `taken` (data modyfikacji pliku, zapisywana przez panel przy wgrywaniu).

### Ochrona zdjęć galerii
- Każde zdjęcie galerii ma wtopiony znak wodny (logo Siemanek w rogu, wzór „dodoscompany.com”, dodo na środku).
  Fotografie na podstronie „Fotografia” (`images/foto/`) mają zamiast logo Siemanek podpis „© Dodos Company”.
  Panel nakłada go sam przy wgrywaniu (`admin/js/images.js`), a `python3 scripts/watermark.py` oznacza zdjęcia, które go jeszcze nie mają.
  Pliki ze znakiem leżą w `images/gallery/`, w rejestrze mają `"wm": 1`. Zdjęcia bez wtopionego znaku dostają logo nad zdjęciem.
- Blokady: brak menu „Zapisz obraz”, przeciągania i długiego przytrzymania; przezroczysta warstwa w podglądzie; informacja o prawach;
  zakaz dla botów AI w robots.txt; dane o autorze i zastrzeżeniu praw (JSON-LD) dla wyszukiwarek.
- Przy wgrywaniu do galerii panel pokazuje okno „Znak wodny na zdjęciu”: położenie logo (9 pozycji albo przeciąganie),
  wielkość i krycie logo, siła wzoru i dodo. Logo Siemanek jest zawsze obecne. Ustawienia zapamiętują się w przeglądarce.
- Zasady korzystania z prac: `prawa-autorskie.html` / `en/copyright.html` (link w stopce i pod galerią).

### Pojazdy w modach i podgląd 3D
- Lista pojazdów każdego moda jest w `content/site.json` → `modding.vehicles` (odczytana z XML modów: `python3 scripts/vehicles.py <folder z zipami>`
  albo w panelu: Pojazdy i 3D → „Dodaj pojazdy z pliku moda”). Strona dostaje z tego `content/vehicles.json`.
- Obrót 3D: rendery `<nazwa>_000.png … _345.png` (+ `<nazwa>.json`) z folderu `galeria_dodos\<nazwa>\` → panel „Wgraj obrót 3D”
  albo `python3 scripts/vehicles.py --spin <klucz> <folder>`. Klatki: `images/vehicles/spin/<klucz>-<wersja>/NNN.webp` (1200 px, z logo).

## Bot Fluxer — Dodos Company Modding BOT

Serwer „Dodos Company Modding Team” na Fluxer konfiguruje bot z folderu `fluxer-bot/`.
- `fluxer-bot/server.json` — role, kategorie, kanały, uprawnienia (główny język: angielski, `#polski-czat` po polsku). Po zmianie i wypchnięciu bot sam ustawia serwer.
- Twórcy z panelu („Współpraca”) dostają automatycznie rolę i prywatny kanał. Bot pomija twórcę, którego nazwa lub profil pokrywa się z rolą albo kanałem serwera (ostrzeżenie w logu). Ukrycie twórcy przełącznikiem odbiera mu dostęp do kanału (historia zostaje).
- Moderacja: GitHub → Actions → „Dodos Company Modding BOT” → Run workflow → akcja (kick, ban, timeout, purge, role-add…).
- Token bota jest tylko w sekrecie `FLUXER_BOT_TOKEN` (Settings → Secrets and variables → Actions). Nigdy nie wpisuj go do plików.
