// The interface strings a world language's pack is made of (add-on 0072-add179 §1, add-on 0072-add181 §3): every string a
// later language's pack must hold (scripts/i18n/pack-lib.ts: each table's English where the eight translate it), with
// a plural's English forms (one, other) each as its own string, and the any-language layer's own few strings
// (web/src/anylang/strings.ts, shown in a world language alone), then the lessons' own words. Into worker/src/config/anylang-ui-source.json, which
// the Worker translates part by part on a language's first choice (worker/src/anylang/ui.ts) and never takes from the
// app; its `version` (a hash of the strings) is in every stored part, so a changed string makes a new pack.
//   cd worker && npx vite-node ../scripts/anylang/ui-source-build.ts   (writes it)
// Checked as up to date by worker/test/anylang-1.3.test.ts; written by ui-source-build.ts.
import crypto from 'node:crypto'
import { flatten, loadTables, needsOf } from '../i18n/pack-lib'
import { ANYLANG_TABLE_ID, ANYLANG_EN } from '../../web/src/anylang/strings'
import LESSONS from '../../web/src/lessons/tr/source.json'

/** The lessons' own words (web/src/lessons/tr/source.json, by their keys; web/src/lessons/tr.ts reads them from the world
 *  pack in a world language): last, as a reader meets the lessons after the frame. */
export const LESSONS_TABLE_ID = 'web/src/lessons/tr/source.json'

// The tables a reader meets first go first (the first parts arrive first): the frame, «يومك», the settings, the picker.
const FIRST = [ANYLANG_TABLE_ID, 'web/src/i18n#STRINGS', 'web/src/v2/home/strings.ts#HOME', 'web/src/v2/home/yourday/strings.ts#HOME_CARDS', 'web/src/v2/daily/strings-today.ts#TODAY', 'web/src/v2/lang/strings.ts#LANG_PICKER', 'web/src/v2/welcome/strings.ts#WELCOME']

export async function uiSource() {
  const tables = [...(await loadTables()).values()]
  const rows: { t: string; k: string; en: string }[] = []
  for (const [k, en] of Object.entries(ANYLANG_EN)) rows.push({ t: ANYLANG_TABLE_ID, k, en })
  for (const t of tables) {
    const { needs } = needsOf(t)
    const flat = flatten(t.base.en)
    for (const n of needs) {
      if (n.plural) {
        for (const form of ['one', 'other']) {
          const en = flat[`${n.plural}.${form}`]
          if (typeof en === 'string' && en.trim()) rows.push({ t: t.id, k: `${n.plural}.${form}`, en })
        }
      } else rows.push({ t: t.id, k: n.key, en: n.en })
    }
  }
  for (const r of (LESSONS as { rows: { k: string; en: string }[] }).rows) if (r.en.trim()) rows.push({ t: LESSONS_TABLE_ID, k: r.k, en: r.en })
  const rank = (id: string) => (FIRST.includes(id) ? FIRST.indexOf(id) : id === LESSONS_TABLE_ID ? FIRST.length + 1 : FIRST.length)
  rows.sort((a, b) => rank(a.t) - rank(b.t))
  const version = crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 12)
  return { version, rows }
}

