// vitest globalSetup: splits data/processed/hadith.jsonl once, before any test file, so the test files read only the
// languages or ids they check (hadith-data.ts). Without the file (outside this machine's data) it does nothing.
import { ensureHadithCache, HAS_HADITH } from './hadith-data'

export default function setup() {
  if (HAS_HADITH) ensureHadithCache()
}
