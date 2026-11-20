-- The any-language layer's static language packs (add-on 0072-add210 §1, decision 143 (1); worker/src/anylang/pack.ts,
-- worker/src/anylang/warm.ts). Each read by its key (CLAUDE.md §12). Nothing here holds a question, an address or a
-- device key.

-- A world language's pack: its interface and its short content (the salaf sayings, the names' short meanings, the
-- lessons' scholars' words, the adhkar's notes) in one JSON, sealed by the warm-up from anylang_ui and anylang_text and
-- served whole by GET /api/anylang/pack (one row a chunk, read by the primary key's prefix: one or two rows a download).
-- `chunks`, `version`, `bytes`, `counts` are the same on each of a pack's rows; the body is cut into chunks only so that
-- no row nears D1's row size limit.
CREATE TABLE IF NOT EXISTS anylang_pack (
  lang TEXT NOT NULL,
  chunk INTEGER NOT NULL,
  chunks INTEGER NOT NULL,
  version TEXT NOT NULL,   -- FNV-1a of the pack's content (pack.ts packVersion)
  body TEXT NOT NULL,      -- the pack's JSON, this chunk of it
  bytes INTEGER NOT NULL,  -- the whole pack's UTF-8 size
  counts TEXT NOT NULL,    -- JSON {ui, salaf, names, lessons, adhkar}
  created TEXT NOT NULL,
  PRIMARY KEY (lang, chunk)
);

-- The reviewer's own English of each short text's Arabic (its slots kept): the reference every language's review is
-- held to (method 2), made once for all the languages by the warm-up instead of once a language. `hash`: FNV-1a of the
-- slotted Arabic it was made from, so a changed text is made again.
CREATE TABLE IF NOT EXISTS anylang_ref (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  hash TEXT NOT NULL,
  en TEXT NOT NULL,
  created TEXT NOT NULL,
  PRIMARY KEY (kind, id)
);
