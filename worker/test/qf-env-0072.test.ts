import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// Add-ons 0072-add81 §1 and 0072-add82: env next asks Quran Foundation's production hosts (src/qf.ts reads QF_ENV);
// the frozen top level and env v11 do not carry it.
const cfg = fs.readFileSync(path.resolve(import.meta.dirname, '../wrangler.jsonc'), 'utf8')

describe('QF_ENV on next (add-on 0072-add82)', () => {
  it('next is set to production, once, inside env next', () => {
    expect(cfg.match(/"QF_ENV": "production"/g)).toHaveLength(1)
    const at = cfg.indexOf('"QF_ENV": "production"')
    expect(cfg.lastIndexOf('"name": "i-muslim-next"', at)).toBeGreaterThan(cfg.lastIndexOf('"name": "i-muslim-v11"', at))
  })
})
