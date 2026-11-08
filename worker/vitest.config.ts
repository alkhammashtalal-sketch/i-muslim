import { defineConfig } from 'vitest/config'

// The tests on the full data read data/processed/hadith.jsonl (322 MB since the languages of add152). They read it
// through test/hadith-data.ts: the globalSetup below splits it once per run into one file per language and an index
// by id, so each test file reads only what it checks (add-on 0072-add158 §2.1). The timeout stays as it was.
export default defineConfig({ test: { testTimeout: 30_000, globalSetup: ['./test/hadith-cache-setup.ts'] } })
