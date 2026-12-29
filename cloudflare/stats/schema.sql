-- Dodos — licznik ruchu na stronie (Cloudflare D1). Bez ciasteczek, bez adresów IP:
-- zapisujemy tylko zliczenia dzienne i jednorazowe skróty (zmieniająca się codziennie „sól”, stare sole są kasowane).
-- Wgrywanie (robi to też automatyczna publikacja): npx wrangler d1 execute dodos-stats --remote --file=stats/schema.sql

-- zliczenia: dzień × rodzaj odwiedzającego × zdarzenie × strona × skąd × kraj
CREATE TABLE IF NOT EXISTS hits (
	day TEXT NOT NULL,          -- RRRR-MM-DD (czas polski)
	kind TEXT NOT NULL,         -- owner (Ty) | staff (obsługa) | user (odwiedzający) | bot
	type TEXT NOT NULL,         -- pv (wyświetlenie strony) | dl (kliknięcie „Pobierz”)
	path TEXT NOT NULL,         -- strona, np. /mod-85030.html
	ref TEXT NOT NULL DEFAULT '',   -- domena, z której ktoś przyszedł (pusta = wpisany adres / zakładka)
	country TEXT NOT NULL DEFAULT '',
	n INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (day, kind, type, path, ref, country)
);

-- unikalni odwiedzający w danym dniu: tylko skrót (sól dnia + IP + przeglądarka), nie da się z niego odtworzyć IP
CREATE TABLE IF NOT EXISTS uniq (
	day TEXT NOT NULL,
	h TEXT NOT NULL,
	kind TEXT NOT NULL,
	PRIMARY KEY (day, h)
);

-- ile zgłoszeń przyszło danego dnia z jednego łącza (skrót z solą dnia) — ochrona przed zaśmiecaniem licznika; kasowane po 2 dniach
CREATE TABLE IF NOT EXISTS cap (
	day TEXT NOT NULL,
	h TEXT NOT NULL,
	n INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (day, h)
);

-- sól na dany dzień (losowa); po dwóch dniach znika, więc wczorajszych skrótów nie da się już powiązać z nikim
CREATE TABLE IF NOT EXISTS salt (
	day TEXT PRIMARY KEY,
	v TEXT NOT NULL
);
