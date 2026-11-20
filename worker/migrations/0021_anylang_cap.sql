-- The any-language layer's lifetime cap and its order of spending (add-on 0072-add211 §2, add-on 0072-add212 §1;
-- worker/src/anylang/spend.ts, warm.ts, ui.ts). Additive: two new tables, nothing changed in the others. The lifetime
-- total itself is a row of spend_daily (migration 0019: scope «anylang_life», day «total»). Each read by its key
-- (CLAUDE.md §12). Nothing here holds a question, an address or a device key.

-- An interface string once translated and reviewed in a language, by its English: a part made again for a new version of
-- the interface (anylang-ui-source.json `version`, a hash of every string) takes each string kept here and pays only for
-- the strings that are new, so nothing translated is paid for twice (add212 §1).
CREATE TABLE IF NOT EXISTS anylang_ui_str (
  lang TEXT NOT NULL,
  en TEXT NOT NULL,        -- the interface string's English, as the source has it
  text TEXT NOT NULL,      -- its translation that passed the review, the Arabic slots put back
  created TEXT NOT NULL,
  PRIMARY KEY (lang, en)
);

-- Where the warm-up has passed a phase for a language (phase «ui», «content»), and once every listed language has passed
-- both, the row (lang «*», phase «short»): the on-demand long texts wait for it while anylang.json onDemandLong is
-- «after_warm».
CREATE TABLE IF NOT EXISTS anylang_warm_done (
  lang TEXT NOT NULL,
  phase TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (lang, phase)
);

-- An on-demand text the models failed, by its pending key (content.ts, rich.ts: «text:…», «rich:…»): after its second
-- failure it is never paid for again (decision 220 (ج)); it is the Claude Code work of add212 §1. Read by its key.
CREATE TABLE IF NOT EXISTS anylang_failed (
  key TEXT PRIMARY KEY,
  n INTEGER NOT NULL,      -- the paid attempts that failed
  at TEXT NOT NULL         -- the last one
);
