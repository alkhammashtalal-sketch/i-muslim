-- The any-language layer (add-on 0072-add179 §1, add-on 0072-add181; worker/src/anylang/): what the models made, kept
-- for everyone, each read by its key (CLAUDE.md §12: every read on the user's path by its key). Nothing here holds a
-- question, an address or a device key.

-- A world language's interface, part by part (worker/src/config/anylang-ui-source.json `version`, its rows in parts of
-- anylang.json uiPartSize): the strings that passed the review, by table id and dotted key, and the part's numbers.
CREATE TABLE IF NOT EXISTS anylang_ui (
  lang TEXT NOT NULL,
  version TEXT NOT NULL,
  part INTEGER NOT NULL,
  strings TEXT NOT NULL,   -- JSON {"<table id>": {"<dotted key>": "<text>"}}
  stats TEXT NOT NULL,     -- JSON {asked, ok, retried, failed, ident, tokens}
  created TEXT NOT NULL,
  PRIMARY KEY (lang, version, part)
);

-- The language's glossary (method 2's glossary for a language with none of ours): the base terms in the language,
-- each kept only when the review's back-translation found the term again.
CREATE TABLE IF NOT EXISTS anylang_glossary (
  lang TEXT PRIMARY KEY,
  terms TEXT NOT NULL,     -- JSON [{"term": "Allah", "form": "…"}]
  created TEXT NOT NULL
);

-- An explanation, the names' explanation, a scholar's words … translated on first request (kind, id: the Arabic's
-- own id in our data; never an ayah's or a hadith's own text).
CREATE TABLE IF NOT EXISTS anylang_text (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  lang TEXT NOT NULL,
  text TEXT NOT NULL,
  back TEXT,               -- the reviewer's English back-translation
  score REAL,              -- its chrF against the reviewed English where there is one, else null
  model TEXT NOT NULL,
  reviewer TEXT NOT NULL,
  created TEXT NOT NULL,
  PRIMARY KEY (kind, id, lang)
);

-- One translation under way (a part or a text), so two readers choosing the same new language at once do not pay twice.
CREATE TABLE IF NOT EXISTS anylang_pending (
  key TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);

-- The layer's spend by Riyadh day (anylang.json dailyBudgetUsd), both models, and when the alert line was crossed.
CREATE TABLE IF NOT EXISTS spend_daily (
  day TEXT NOT NULL,
  scope TEXT NOT NULL,
  tokens_in INTEGER NOT NULL DEFAULT 0,
  tokens_out INTEGER NOT NULL DEFAULT 0,
  usd REAL NOT NULL DEFAULT 0,
  calls INTEGER NOT NULL DEFAULT 0,
  alerted TEXT,
  PRIMARY KEY (day, scope)
);
