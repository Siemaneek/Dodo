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
