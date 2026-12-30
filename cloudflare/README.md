# Serwer strony dodoscompany.com (Cloudflare Workers)

Worker `dodoscompany` serwuje całą stronę i jej API. Każda zmiana na `main` publikuje się sama (Cloudflare Workers Builds).
Działają: strona, czat (`src/chat.js`), panel (`src/panel.js`), Konfigurator PC (`src/pc.js`) i osobny Worker licznika ruchu (`stats/`).
**Konta odwiedzających są wyłączone** (`ACCOUNTS = off`). Ich skrypt i styl (`assets/account.js`, `assets/account.css`) dokleja dopiero serwer, gdy konta są włączone.

Limity tempa liczą się na skrócie adresu IP z tajną solą. Sól powstaje sama w bazie D1 (`kv` → `ip_salt`); można ją zastąpić sekretem `IP_SALT`.

## Konta odwiedzających: co jest gotowe

| Element | Plik | Stan |
|---|---|---|
| Serwer: te same strony co dziś + API | `src/index.js` | przetestowany lokalnie |
| Baza kont (D1, SQLite) | `schema.sql` | przetestowana lokalnie |
| Logowanie: Discord, Google, GitHub (OAuth), Steam (OpenID 2.0), link e-mail (Resend) | `src/auth.js` | czeka na klucze |
| Ulubione, obserwowanie twórców, oceny, komentarze z odpowiedziami, zgłoszenia, moderacja | `src/api.js` | przetestowane lokalnie |
| Powiadomienia: nowy mod obserwowanego twórcy, aktualizacja ulubionego moda, odpowiedź na komentarz | `src/api.js` (cron co godzinę) | przetestowane lokalnie |
| Konta twórców: prośba + kod do wklejenia na profilu KingMods + zatwierdzenie przez admina | `src/api.js` | przetestowane lokalnie |
| Wiadomości do moderacji (czat): użytkownik pisze ze swojego konta, odpowiada „Moderacja”, skrzynkę widzą wszyscy admini (otwarte/zamknięte, kto odpisał) | `src/api.js`, `../assets/account.js` | przetestowane lokalnie |
| RODO: pobranie wszystkich danych, usunięcie konta jednym przyciskiem | `src/api.js` | przetestowane lokalnie |
| Interfejs: przycisk konta w nagłówku, panel, serduszko w podglądzie moda, ocena, komentarze | `../assets/account.js`, `../assets/account.css` | przetestowany (komputer i telefon) |
| Automatyczna publikacja z GitHuba | `../.github/workflows/cloudflare.yml` | nieużywana: publikuje Cloudflare Workers Builds (zmienna `CF_DEPLOY` zostaje wyłączona) |

Obroty 3D i obrazy zostają zwykłymi plikami strony: Workers serwuje pliki statyczne bez limitu transferu,
więc osobny magazyn R2 nie jest na start potrzebny. Serwer włącza się tylko dla stron HTML i `/api`
(obrazy, skrypty, obroty 3D idą prosto z CDN i nie zużywają darmowego limitu 100 tys. zapytań dziennie).

## Przełącznik kont (`ACCOUNTS` w `wrangler.jsonc`)

- `off` — **ustawienie obecne**. Zwykła strona bez kont.
- `admin` — tryb testów. Konta działają tylko dla osób z listy `ADMINS`; reszta odwiedzających nic nie widzi.
  Admin wchodzi na `/konto` i się loguje.
- `on` — publikacja kont dla wszystkich (po regulaminie i uzupełnieniu polityki prywatności o konta).

## Stan przeprowadzki (18.12.2026)

- [x] Konto Cloudflare (Dominik, logowanie Google), adres `*.kto-niosl-serwer.workers.dev`
- [x] Baza kont `dodos-modding` w UE (D1, jurysdykcja EU), 15 tabel z `schema.sql`, id wpisane w `wrangler.jsonc`
- [x] `ADMINS = github:Siemaneek`
- [ ] Klucze logowania (GitHub OAuth App na start), wpisane jako sekrety Workera
- [x] Decyzja: cała strona na Cloudflare pod `dodoscompany.com` (Worker `dodoscompany`, konta wyłączone `ACCOUNTS = off`), www → bez www
- [x] Domena dodana w Cloudflare (plan Free), rekordy przeniesione 1:1 (GitHub Pages, poczta Google: MX/SPF/DKIM), SSL „Full”
- [x] DNSSEC wyłączony w Squarespace (18.12 22:58), serwery nazw → `denver.ns.cloudflare.com`, `nelly.ns.cloudflare.com` (19.12 03:38), strefa aktywna, certyfikat Universal aktywny, domeny przepięte na Worker (19.12 ok. 04:10)
- [ ] DNSSEC włączyć w Cloudflare (DNS → Settings) po ok. 2 dniach i wpisać rekord DS w Squarespace
- [x] Worker `dodoscompany` publikowany automatycznie z repo (Cloudflare Workers Builds, katalog `cloudflare`, aplikacja GitHub tylko dla Siemaneek/Dodo) — każdy push na main = nowa wersja, także z bota KingMods
- [x] Własne domeny `dodoscompany.com` i `www` podpięte pod Worker (stare rekordy GitHub Pages w strefie Cloudflare usunięte: A 185.199.108–111.153, www CNAME siemaneek.github.io)
- [ ] GitHub Pages zostaje jako zapas do czasu sprawdzenia

## Kroki przeprowadzki (zapis historyczny; strona jest już przeniesiona)

1. **Konto Cloudflare** i dodanie domeny `dodoscompany.com` (DNS — patrz dokument „hosting i konta”: import rekordów, porównanie, potem serwery nazw).
2. **Baza w UE:** `cd cloudflare && npx wrangler d1 create dodos-modding --jurisdiction eu` → wkleić `database_id` do `wrangler.jsonc`.
3. **Admini:** w `wrangler.jsonc` → `ADMINS`, np. `"discord:123456789012345678,github:Siemaneek"`.
4. **Klucze logowania** (każdy osobno, wystarczy jeden na start):
   - Discord Developer Portal → aplikacja → OAuth2 → Redirect: `https://mods.dodoscompany.com/api/auth/discord/callback`
   - Google Cloud → OAuth client → Redirect: `…/api/auth/google/callback`
   - GitHub → Settings → Developer settings → OAuth App → Callback: `…/api/auth/github/callback`
   - Steam działa bez klucza; `STEAM_API_KEY` tylko dociąga nick i awatar.
   - E-mail: konto Resend, potwierdzona domena, `MAIL_FROM` w `wrangler.jsonc`.
   - Wpisanie: `npx wrangler secret put DISCORD_CLIENT_ID` (i analogicznie pozostałe).
5. **GitHub → Settings → Secrets and variables → Actions:** sekrety `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, zmienna `CF_DEPLOY = 1`.
   Od tej chwili każda publikacja strony trafia też na Cloudflare.
6. **Domena:** odkomentować `routes` w `wrangler.jsonc` (`mods.dodoscompany.com`).
7. **Testy adminów** w trybie `admin`, potem polityka prywatności i `ACCOUNTS: "on"`.

## Test lokalny

```bash
cd cloudflare && npm install
printf 'ACCOUNTS=admin\nDEV_LOGIN=1\nADMINS=dev:admin\n' > .dev.vars
npm run db:init:local
npx wrangler dev
# http://localhost:8787/api/auth/dev/start?name=admin&next=/mod-85030.html  → zalogowany admin
```

`DEV_LOGIN` działa wyłącznie na `localhost` — na prawdziwej domenie jest wyłączony.

## Bezpieczeństwo w skrócie

- Sesja w ciasteczku `HttpOnly` + `Secure` + `SameSite=Lax`; w bazie tylko skrót tokenu.
- Każda zmiana (POST/PUT/PATCH/DELETE) wymaga nagłówka `Origin` naszej strony (ochrona przed CSRF).
- Przekierowania po logowaniu tylko wewnątrz serwisu; stan logowania sprawdzany ciasteczkiem i bazą.
- Steam: odpowiedź weryfikowana bezpośrednio u Steam (`check_authentication`).
- Komentarze: 5 na minutę i 60 na dobę na konto (atomowy licznik), treść wstawiana jako tekst (bez HTML).
- Tryb `admin`: całe API, łącznie z odczytem komentarzy, widzą tylko administratorzy.

## Licznik ruchu
> **Stan (18.12.2026):** licznik działa na koncie Cloudflare Dominika (logowanie Google): Worker `dodos-stats` → https://dodos-stats.kto-niosl-serwer.workers.dev, baza D1 `dodos-stats`, cron `17 3 * * *`. Założony ręcznie w panelu Cloudflare, więc kroki z tokenem i `CF_STATS` poniżej nie są potrzebne. Po zmianie `cloudflare/stats/src/index.js` wklej nowy kod w Cloudflare → Workers → dodos-stats → Edit code → Deploy.

Mały osobny Worker `cloudflare/stats` na adresie `…workers.dev`. Zlicza wyświetlenia stron i kliknięcia „Pobierz” u nas — bez ciasteczek i bez zapisywania adresów IP
(unikalnych liczy po skrócie z dzienną solą, którą po 2 dniach kasujemy). Z jednego łącza przyjmuje do 1500 zgłoszeń na dobę i tylko adresy w takiej postaci, jaką mają strony serwisu.
Podział „Ty / obsługa / odwiedzający” podaje przeglądarka, więc jest orientacyjny.
Podział: **Ty** (urządzenia, na których logowałeś się do panelu jako właściciel repo), **obsługa** (inne konta z dostępem do panelu),
**odwiedzający**, **boty** (osobno, rozpoznawane po przeglądarce).

1. Darmowe konto na cloudflare.com (bez dodawania domeny). W panelu Workers raz wybrać własny adres `…workers.dev`.
2. My Profile → API Tokens → Create Token → szablon „Edit Cloudflare Workers” (+ uprawnienie D1: Edit).
3. GitHub → Siemaneek/Dodo → Settings → Secrets and variables → Actions: sekrety `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, zmienna `CF_STATS = 1`.
4. GitHub → Actions → „Licznik ruchu (Cloudflare)” → Run workflow. W logu publikacji jest adres, np. `https://dodos-stats.twojanazwa.workers.dev`.
5. Panel → Ustawienia → Kontakt i linki → „Licznik ruchu” → wkleić ten adres → Opublikuj. Wyniki: panel → Statystyki.
6. Swój telefon oznaczasz jako „Ty”, logując się na nim raz do panelu.

## Załączniki w formularzu

Wiadomość bez plików idzie przez Formspree. Wiadomość z plikami (do 5, razem 5 MB) przyjmuje `src/contact.js` (sprawdzanie plików: `src/files.js`) i wysyła na `CONTACT_TO` przez Cloudflare Email Service. Plików nie zapisujemy.
W darmowym planie Workers wysyłka działa tylko na potwierdzone adresy, więc raz trzeba w panelu Cloudflare (Compute → Email Service):

1. Email Sending → Onboard Domain → `dodoscompany.com`, subdomena `formularz` (zrobione 30.12.2026). Osobna subdomena, żeby rekordy (w tym DMARC `p=reject`) nie dotyczyły zwykłej poczty w Google.
2. Email Routing → Destination Addresses → dodać `dodo@dodoscompany.com` i kliknąć link z maila. Samego Email Routing nie włączać (poczta jest w Google).

## Czat ze strony kontaktowej

Okienko czatu jest na `kontakt.html` / `en/contact.html` (firma) oraz `kontakt-modding.html` / `en/modding-contact.html` — to jedna, wspólna skrzynka.
Gość pisze bez konta, anonimowo albo pod nazwą; rozmowa jest zapamiętana w jego przeglądarce.

- Zaplecze: `src/chat.js` (adresy `/api/chat/…`), tabele `chat_threads` i `chat_msgs` w bazie D1 — Worker zakłada je sam przy pierwszej wiadomości.
- Zespół odpisuje w panelu strony (zakładka „Czat ze strony”; dostęp ma każdy, kto może publikować w repozytorium) **albo** na prywatnym kanale `#site-chat` na Fluxerze („Odpowiedz” na wiadomość bota lub wiadomość zaczynająca się od `#KOD`). ✅ pod odpowiedzią na Fluxerze = dotarła na stronę.
- Most do Fluxera włącza sekret `FLUXER_BOT_TOKEN` (Cloudflare → Workers & Pages → dodoscompany → Settings → Variables and Secrets → Add → typ „Secret”). Bez niego czat działa tylko w panelu. Kanał zakłada bot z `fluxer-bot/server.json` (kategoria „🔒 Staff”).
- Most do Discorda (serwer „Dodo's Company”, prywatny kanał `#integracja-fluxer-strona`, id w zmiennej `DISCORD_CHAT_CHANNEL`) włącza sekret `DISCORD_BOT_TOKEN` — token bota z Discord Developer Portal. Bot musi mieć włączone „Message Content Intent” i dostęp do kanału (View Channel, Send Messages, Read Message History, Add Reactions).
- Oba kanały są połączone ze sobą: wiadomość gościa trafia na oba, odpowiedź z jednego („Odpowiedz” albo `#KOD`) idzie na stronę i na drugi kanał, a zwykłą wiadomość zespołu bot przepisuje na drugi kanał. Nasłuch: co minutę z crona, a przy otwartym czacie co kilka sekund. Edycje i usunięcia wiadomości nie są przenoszone.
- Załączniki (`src/files.js`): do 5 plików, razem 5 MB, w obie strony. Pliki leżą w D1 (`chat_files`, `chat_chunks`, łącznie do 250 MB) i znikają po 30 dniach. Na kanały zespołu idzie odnośnik; pliki dołączone do odpowiedzi na Discordzie lub Fluxerze serwer kopiuje i pokazuje gościowi.
- Wyłączenie czatu: zmienna `CHAT` = `off` w `wrangler.jsonc`.
- Ochrona: limity tempa (nowe rozmowy i wiadomości), pułapka na automaty, blokowanie rozmowy z panelu. Adresy IP nie są zapisywane; rozmowy bez aktywności przez 180 dni są kasowane.

## Konta panelu administracyjnego (e‑mail + hasło)

- Osoba zalogowana kluczem GitHub z prawem publikacji w repozytorium (nigdy konto e‑mail) zakłada konta w panelu → „Konta panelu”, podając e‑mail i **hasło jednorazowe** (skrót PBKDF2‑SHA256, 100 000 rund, osobna sól, w `panel_users`). Hasło działa raz i najpóźniej przez 7 dni: przy udanym logowaniu serwer je kasuje, a osoba dostaje sesję (`panel_sessions`), która odnawia się przy używaniu i wygasa po 90 dniach bezczynności. „Nowe hasło” wydaje kolejne jednorazowe (np. na drugie urządzenie, bez wylogowania), „Wyloguj” kończy wszystkie sesje.
- Konto loguje się na ekranie logowania panelu („Mam e‑mail i hasło”). Panel rozmawia wtedy z GitHubem przez `/api/panel/gh/…`, a serwer używa klucza z sekretu `PANEL_GH_TOKEN` (GitHub → Settings → Developer settings → Fine-grained tokens: tylko repozytorium `Siemaneek/Dodo`, uprawnienie **Contents: Read and write**). Bez sekretu konta się logują, ale nie czytają ani nie publikują treści.
- Pośrednik przepuszcza tylko zapytania, których potrzebuje panel, i pozwala zapisywać wyłącznie: `content/**.json`, zdjęcia w `images/**`, strony `*.html` w katalogu głównym i `/en`, `sitemap.xml`, `feed.xml`. Każda zmiana musi powstać na aktualnym czubku gałęzi `main` i na niego trafić (bez `force`); gdy gałąź się przesunie, panel składa zmianę od nowa. Kodu serwera, panelu, skryptów i automatyzacji nie da się przez niego zmienić.
- Strony HTML dostają nagłówek `Content-Security-Policy` z serwera (te same zasady co w `<meta>`), więc nawet podmieniona strona nie uruchomi obcego ani wpisanego skryptu.
- Limity logowania: 12 prób na 15 minut z jednego adresu i 6 na jeden e‑mail. Konto panelu ma dostęp do czatu i statystyk, nie do zarządzania kontami.

