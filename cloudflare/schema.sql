-- Dodos Modding — baza kont (Cloudflare D1, SQLite). Wgrywanie:
--   npx wrangler d1 execute dodos-modding --remote --file=schema.sql
-- Wszystkie polecenia są idempotentne (IF NOT EXISTS), więc plik można puścić ponownie po zmianach.

PRAGMA foreign_keys = ON;

-- konto użytkownika; minimum danych (RODO): nick, awatar, opcjonalnie e-mail
CREATE TABLE IF NOT EXISTS users (
	id TEXT PRIMARY KEY,                -- losowe id (nie numer z bazy, żeby nie zdradzać liczby kont)
	name TEXT NOT NULL,
	avatar TEXT,
	email TEXT,
	role TEXT NOT NULL DEFAULT 'user', -- user | creator | admin
	creator_slug TEXT,                 -- profil KingMods twórcy (po ręcznym zatwierdzeniu)
	banned INTEGER NOT NULL DEFAULT 0,
	created_at INTEGER NOT NULL,
	last_seen INTEGER
);

-- metody logowania podpięte do konta (jedno konto może mieć ich kilka)
CREATE TABLE IF NOT EXISTS identities (
	provider TEXT NOT NULL,            -- discord | google | github | steam | email
	subject TEXT NOT NULL,             -- id u dostawcy (SteamID, id Discorda, adres e-mail…)
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	label TEXT,                        -- czytelna nazwa (nick u dostawcy), pokazywana w ustawieniach konta
	created_at INTEGER NOT NULL,
	PRIMARY KEY (provider, subject)
);
CREATE INDEX IF NOT EXISTS identities_user ON identities(user_id);

-- sesje: w bazie trzymamy tylko skrót tokenu, sam token jest w ciasteczku HttpOnly
CREATE TABLE IF NOT EXISTS sessions (
	token_hash TEXT PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

-- linki logowania wysłane e-mailem (jednorazowe, ważne 15 minut)
CREATE TABLE IF NOT EXISTS email_tokens (
	token_hash TEXT PRIMARY KEY,
	email TEXT NOT NULL,
	link_user_id TEXT,
	next TEXT,
	expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	mod_id TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	PRIMARY KEY (user_id, mod_id)
);
CREATE INDEX IF NOT EXISTS favorites_mod ON favorites(mod_id);

-- obserwowani twórcy (slug profilu KingMods, np. siemanek, agro-kamilos)
CREATE TABLE IF NOT EXISTS follows (
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	creator TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	PRIMARY KEY (user_id, creator)
);
CREATE INDEX IF NOT EXISTS follows_creator ON follows(creator);

CREATE TABLE IF NOT EXISTS ratings (
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	mod_id TEXT NOT NULL,
	stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
	updated_at INTEGER NOT NULL,
	PRIMARY KEY (user_id, mod_id)
);
CREATE INDEX IF NOT EXISTS ratings_mod ON ratings(mod_id);

CREATE TABLE IF NOT EXISTS comments (
	id TEXT PRIMARY KEY,
	mod_id TEXT NOT NULL,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	parent_id TEXT,
	body TEXT NOT NULL,
	hidden INTEGER NOT NULL DEFAULT 0, -- ukryty przez moderację
	created_at INTEGER NOT NULL,
	edited_at INTEGER
);
CREATE INDEX IF NOT EXISTS comments_mod ON comments(mod_id, created_at);

CREATE TABLE IF NOT EXISTS reports (
	comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	reason TEXT,
	created_at INTEGER NOT NULL,
	resolved INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (comment_id, user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
	id TEXT PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	kind TEXT NOT NULL,                -- new_mod | mod_update | reply | creator_ok
	mod_id TEXT,
	title TEXT NOT NULL,
	url TEXT,
	created_at INTEGER NOT NULL,
	read_at INTEGER
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id, created_at);

-- prośby o konto twórcy (powiązanie z profilem KingMods), zatwierdzane ręcznie przez admina
CREATE TABLE IF NOT EXISTS creator_claims (
	user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
	creator_slug TEXT NOT NULL,
	note TEXT,
	code TEXT,                         -- kod do wklejenia w opisie profilu KingMods (dowód, że profil jest jego)
	status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected
	created_at INTEGER NOT NULL
);

-- limity tempa (np. komentarze), okno minutowe
CREATE TABLE IF NOT EXISTS rate (
	k TEXT PRIMARY KEY,
	n INTEGER NOT NULL,
	reset_at INTEGER NOT NULL
);

-- drobny stan serwera (np. ostatnio widziana lista modów do powiadomień)
CREATE TABLE IF NOT EXISTS kv (
	k TEXT PRIMARY KEY,
	v TEXT NOT NULL
);

-- wiadomości do moderacji (czat jak na KingMods): użytkownik pisze ze swojego konta,
-- odpowiada „Moderacja” — wątki widzą wszyscy administratorzy
CREATE TABLE IF NOT EXISTS threads (
	id TEXT PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	subject TEXT NOT NULL,
	mod_id TEXT,                       -- opcjonalnie: mod, którego dotyczy wiadomość
	status TEXT NOT NULL DEFAULT 'open', -- open | closed
	last_from TEXT NOT NULL DEFAULT 'user', -- user | mod
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL,
	user_read_at INTEGER NOT NULL DEFAULT 0,
	mod_read_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS threads_user ON threads(user_id, updated_at);
CREATE INDEX IF NOT EXISTS threads_status ON threads(status, updated_at);

CREATE TABLE IF NOT EXISTS messages (
	id TEXT PRIMARY KEY,
	thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
	from_mod INTEGER NOT NULL DEFAULT 0, -- 1 = odpowiedź moderacji (użytkownik widzi „Moderacja”)
	author_id TEXT REFERENCES users(id) ON DELETE SET NULL, -- który admin odpisał (widzą tylko admini)
	body TEXT NOT NULL,
	created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_thread ON messages(thread_id, created_at);

-- czat ze strony kontaktowej (bez kont): tabele zakłada sam Worker przy pierwszym użyciu (src/chat.js); tu dla porządku
CREATE TABLE IF NOT EXISTS chat_threads (
	id TEXT PRIMARY KEY,
	code TEXT NOT NULL UNIQUE,            -- krótki kod rozmowy (#AB2CD) — po nim zespół odpisuje z Fluxera
	token_hash TEXT NOT NULL,             -- skrót tajnego klucza z przeglądarki gościa
	name TEXT NOT NULL DEFAULT '',        -- puste = anonim
	lang TEXT NOT NULL DEFAULT 'pl',
	origin TEXT NOT NULL DEFAULT 'firma', -- firma | modding
	status TEXT NOT NULL DEFAULT 'open',  -- open | closed | blocked
	last_from TEXT NOT NULL DEFAULT 'v',  -- v (gość) | s (zespół)
	created_at INTEGER NOT NULL,
	updated_at INTEGER NOT NULL,
	staff_read_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS chat_threads_upd ON chat_threads(updated_at);
CREATE TABLE IF NOT EXISTS chat_msgs (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	thread_id TEXT NOT NULL,
	sender TEXT NOT NULL,                 -- v | s
	author TEXT NOT NULL DEFAULT '',      -- kto z zespołu odpisał
	via TEXT NOT NULL DEFAULT 'site',     -- site | panel | fluxer
	body TEXT NOT NULL,
	fx_id TEXT,                           -- id wiadomości na Fluxerze (do odpowiedzi przez Reply)
	dc_id TEXT,                           -- id wiadomości na Discordzie (to samo; w działającej bazie kolumnę dokłada sam serwer)
	created_at INTEGER NOT NULL,
	files TEXT                            -- załączniki: JSON [{k: klucz, n: nazwa, s: rozmiar}]; w działającej bazie kolumnę dokłada sam serwer
);
-- pliki czatu (src/files.js), kasowane po 30 dniach
CREATE TABLE IF NOT EXISTS chat_files (k TEXT PRIMARY KEY, thread_id TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS chat_files_thread ON chat_files(thread_id);
CREATE TABLE IF NOT EXISTS chat_chunks (k TEXT NOT NULL, n INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (k, n));
CREATE INDEX IF NOT EXISTS chat_msgs_thread ON chat_msgs(thread_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS chat_msgs_fx ON chat_msgs(fx_id) WHERE fx_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS chat_msgs_dc ON chat_msgs(dc_id) WHERE dc_id IS NOT NULL;

-- kliknięcia „Pobierz” dla modów spoza KingMods (src/clicks.js)
CREATE TABLE IF NOT EXISTS mod_clicks (mod TEXT PRIMARY KEY, n INTEGER NOT NULL);
