-- «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218; decision 231): «الصحيح المسند من الأحاديث القدسية» لمصطفى
-- العدوي (دار الصحابة للتراث), source ج (shamela.ws/book/9230), one row per hadith in the book's own numbering 1…M.
-- Rows come from data/processed/qudsi-1.3.json (scripts/ingest/qudsi-build.mjs) through scripts/index/qudsi-sql.mjs.
-- Read by its primary key only (worker/src/qudsi.ts, CLAUDE.md §12).
CREATE TABLE IF NOT EXISTS qudsi (
  n INTEGER PRIMARY KEY,        -- the book's number
  text TEXT NOT NULL,           -- the hadith as the page gives it (the footnote markers apart), paragraphs by line breaks
  grade TEXT NOT NULL,          -- al-ʿAdawi's grade as written («صحيح», «حسن لغيره», «إسناده صحيح» …)
  takhrij TEXT NOT NULL,        -- his takhrij as written, with its brackets: «(خ، م)»
  more TEXT,                    -- JSON [{ text, takhrij?, grade? }]: what the book adds in the same entry, in its order
  page_id INTEGER NOT NULL,     -- the Shamela page where it begins
  page_num INTEGER NOT NULL,    -- the printed page
  url TEXT NOT NULL,            -- https://shamela.ws/book/9230/<page_id>
  he_id TEXT                    -- HadeethEnc's id of the same hadith (matched by text and takhrij, reviewed), or NULL
);
