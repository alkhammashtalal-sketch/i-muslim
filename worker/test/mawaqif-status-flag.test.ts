import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { mawaqifShown } from '../../web/src/v2/daily/mawaqif/mawaqif-shown'

// «أذكار المواقف»'s status before the first screen (add-on 0072-add160 §ب12, build 41): the home page asks whether the
// situations show with the table's status alone. Importing the status from data/mawaqif.json put the whole table
// (74 KB, ≈20 KB gzip) before the first screen; vite.config.ts now writes it as the literal __MAWAQIF_STATUS__.
const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

describe('the situations’ status, without the table before the first screen', () => {
  it('mawaqif-shown.ts reads the build’s constant, never the JSON', () => {
    const s = read('web/src/v2/daily/mawaqif/mawaqif-shown.ts')
    expect(s).toMatch(/__MAWAQIF_STATUS__/)
    expect(s).not.toMatch(/import[^\n]*mawaqif\.json/)
  })
  it('vite.config.ts writes the constant from data/mawaqif.json’s own status', () => {
    expect(read('web/vite.config.ts')).toMatch(/__MAWAQIF_STATUS__: JSON\.stringify\(\(JSON\.parse\(fs\.readFileSync\(path\.resolve\(here, '\.\.\/data\/mawaqif\.json'\)/)
  })
  it('outside a build the table reads as reviewed, as data/mawaqif.json says', () => {
    expect((JSON.parse(read('data/mawaqif.json')) as { status: string }).status).toBe('reviewed')
    expect(mawaqifShown()).toBe(true)
  })
})
