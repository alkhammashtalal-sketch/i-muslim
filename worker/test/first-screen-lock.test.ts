import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// The visual lock's references (add-on 0072-add28 §4; CLAUDE.md §8): the welcome page, its language picker and the first
// screen of «يومك», taken from build 17 (1071514). They change only with the coordinator's approval line in relay, named
// in web/e2e/first-screen-lock.json beside each image's hash: an image changed without that record fails here.
const WEB = path.resolve(__dirname, '../../web')
const DIR = path.join(WEB, 'e2e/v2-0072-first-screen-lock.spec.ts-snapshots')
const LOCK = JSON.parse(fs.readFileSync(path.join(WEB, 'e2e/first-screen-lock.json'), 'utf8')) as {
  approval: string
  approvedBy?: string
  date?: string
  words?: string
  correction?: { date: string; relay: string; words: string; cancels: string }
  approved?: { date: string; relay: string; words: string }
  from: string
  files: Record<string, string>
  add177?: { approval: string; relay: string; date: string; files: string[]; above: string }
  add179?: { approval: string; relay: string; date: string; words: string; files: string[]; above: string }
  'home-1.3'?: { approval: string; date: string; relay: string[]; words: { date: string; words: string }[]; canvas: string; from: string; files: Record<string, string>; above: string }
  'merge32-1.3.1'?: { approval: string; approvedBy: string; date: string; reason: string; relay: string[]; from: string; files: Record<string, string>; above: string; note?: string }
  add254?: { approval: string; approvedBy: string; relay: string; date: string; words: string; from: string; files: Record<string, string>; above: string; note?: string }
  add257?: { approval: string; approvedBy: string; note: string; relay: string[]; date: string; words: string; from: string; files: Record<string, string>; previous: Record<string, string>; launch: { file: string; sha256: string; previous: string; made: string }; kept: string }
  add255?: { approval: string; approvedBy: string; relay: string; date: string; words: { date: string; words: string }[]; from: string; files: Record<string, string>; kept: string; crescent?: { note: string; date: string; order: string; from: string; previous: Record<string, string>; changed: string } }
  add265?: { approval: string; approvedBy: string; date: string; relay: string[]; words: string; contrast: { approvedBy: string; date: string; decision: string; rule: string; change: string; inTheseImages: string }; from: string; files: Record<string, string>; previous: Record<string, string>; changed: string; kept: string }
  'welcome-premium-140'?: { approval: string; approvedBy: string; note: string; relay: string[]; date: string; words: string; recommendation: string; steps: string; reason: string; from: string; files: Record<string, string>; previous: Record<string, string>; launch: { file: string; sha256: string; previous: string; made: string }; where: string; rendered: string; kept: string }
  'talal-1216'?: { approval: string; approvedBy: string; confirmed: string; note: string; relay: string[]; date: string; words: { date: string; words: string }[]; reason: string; from: string; files: Record<string, string>; previous: Record<string, string>; diff: Record<string, Record<string, number>>; rendered: string; kept: string }
  'home-line-1225'?: { approval: string; approvedBy: string; date: string; relay: string[]; words: string; condition: { words: string; met: string; answer: string }; pictures: { words: string; state: string }; files: Record<string, string> }
  'rules8-1224'?: { approval: string; approvedBy: string; notApproved: string; note: string; date: string; rule: { date: string; where: string; words: string }; reason: string; from: string; files: Record<string, string>; moved: Record<string, Record<string, { x: number; y: number }>>; diff: Record<string, { changed: number; outside: number; total: number }>; rendered: string; kept: string }
  'welcome-cloud-140'?: { approval: string; ruling: string; approvedBy: string; note: string; relay: string[]; date: string; words: { date: string; words: string }[]; reason: string; from: string; files: Record<string, string>; previous: Record<string, string>; launch: { file: string; sha256: string; previous: string; made: string }; rendered: string; kept: string }
  'welcome-label-140'?: { approval: string; approvedBy: string; relay: string[]; date: string; reason: string; from: string; files: Record<string, string>; previous: Record<string, string>; rendered: string; kept: string }
  'welcome-flower-140'?: { approval: string; approvedBy: string; note: string; relay: string[]; date: string; words: { date: string; words: string }[]; reason: string; from: string; files: Record<string, string>; launch: { prepared: Record<'@3x' | '@2x', string>; made: string; shipped: string }; rendered: string; kept: string }
  'welcome-island-140'?: { approval: string; approvedBy: string; note: string; relay: string[]; date: string; words: { date: string; words: string }[]; reason: string; from: string; files: Record<string, string>; label: { approval: string; approvedBy: string; date: string; size: number; words: string }; diff: Record<string, { changed: number; total: number; where?: string } | string>; launch: { file: string; sha256: string; file2x: string; sha256_2x: string; edge: string; previous: string; made: string; shipped: string; isle: string; jump: string }; rendered: string; kept: string }
}
/** The references a later approval line took again: their hashes are that line's, not home-1.3's. */
const LATER = new Set([...Object.keys(LOCK['merge32-1.3.1']?.files ?? {}), ...Object.keys(LOCK.add254?.files ?? {})])
/** The welcome references before add257 took them again (its `previous`): the earlier entries' checks are on these. */
const BEFORE_257: Record<string, string> = { ...LOCK.files, ...(LOCK.add257?.previous ?? {}) }
/** Taken again after merge32-1.3.1 (add254): their hashes are add254's. */
const AFTER_MERGE32 = new Set(Object.keys(LOCK.add254?.files ?? {}))
/** The «السماء في المحراب» references as add255 left them (add265 took them again, its `previous`): the earlier entries'
 *  checks are on these. */
const BEFORE_265: Record<string, string> = { ...LOCK.files, ...(LOCK.add265?.previous ?? {}) }
/** The welcome references as add257 left them (the premium welcome took them again, its `previous`): add257's and
 *  add265's checks are on these, so add257 stays as Talal approved it on 27 November. */
const BEFORE_PREMIUM: Record<string, string> = { ...LOCK.files, ...(LOCK['welcome-label-140']?.previous ?? {}), ...(LOCK['welcome-cloud-140']?.previous ?? {}), ...(LOCK['welcome-premium-140']?.previous ?? {}) }
/** The welcome references as the premium welcome left them (B7 took them again, its `previous`): the premium entry's
 *  checks are on these, so it stays as approved on 12 December. */
const BEFORE_B7: Record<string, string> = { ...LOCK.files, ...(LOCK['welcome-label-140']?.previous ?? {}), ...(LOCK['welcome-cloud-140']?.previous ?? {}) }
/** The welcome references as B7 left them (B8's label took them again, its `previous`): B7's checks are on these. */
const BEFORE_LABEL: Record<string, string> = { ...LOCK.files, ...(LOCK['welcome-label-140']?.previous ?? {}) }
/** The «السماء في المحراب» references as add265 left them (talal-1216 took them again, its `previous`): add265's and the
 *  welcome entries' checks are on these. */
const BEFORE_1216: Record<string, string> = { ...LOCK.files, ...(LOCK['talal-1216']?.previous ?? {}) }

describe('the first screens are locked to their approved references', () => {
  it('the record names its approval and the build the references come from', () => {
    expect(LOCK.approval).toMatch(/^relay\/w1\/\S+\.md/)
    expect(LOCK.from).toMatch(/^[0-9a-f]{7}$/)
  })
  // Talal's direct order of 1 November 10:00: the lock on the model he approved (build 17), not on the current build;
  // the record keeps who approved, when, and his words, and his correction of 12:31 (add-on 0072-add62 §1: the welcome
  // on every launch, which cancels «لا تظهر الترحيب مرة ثانية»).
  it('the references are build 17\'s, and the approval is Talal\'s with its date and his words of 10:00 and 12:31', () => {
    expect(LOCK.correction?.date).toMatch(/^2026-11-01T12:31/)
    expect(LOCK.correction?.relay).toBe('relay/w1/0072-add62.md §1')
    expect(LOCK.correction?.words).toMatch(/لازم في كل مرة الواحد يفتحها يشوف الصفحة/)
    expect(LOCK.correction?.cancels).toBe('لا تظهر الترحيب مرة ثانية')
    // and his approval of the design at 12:43 (add-on 0072-add63)
    expect(LOCK.approved).toEqual({ date: '2026-11-01T12:43+03:00', relay: 'relay/w1/0072-add63.md', words: 'اعتمد الترحيب الحالي. موافق' })
    expect(LOCK.from).toBe('1071514')
    expect(LOCK.approvedBy).toBe('Talal')
    expect(LOCK.date).toMatch(/^2026-11-01T10:00/)
    expect(LOCK.words).toMatch(/نموذج البناء 17/)
    expect(LOCK.words).toMatch(/حدّث القفل البصري على النموذج المعتمد لا على الحالي/)
  })
  // Add-on 0072-add177 §0 (Talal, 15 November 20:44): «يومك» under the date card with every card folded, two more
  // references under their own approval line; the six above the date card unchanged.
  it('the folded cards under the date card: two references under Talal’s line of 15 November 20:44 (add177 §0)', () => {
    expect(LOCK.add177?.approval).toBe('قرار طلال 15/11 20:44 (0072-add177 §٠)')
    expect(LOCK.add177?.relay).toBe('relay/w1/0072-add177.md §0')
    expect(LOCK.add177?.date).toMatch(/^2026-11-15T20:44/)
    expect(LOCK.add177?.files.sort()).toEqual(['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png'])
  })
  // Add-on 0072-add179 §2 (Talal, 17 November 10:42): the «شاركهم الأجر» card of «يومك» after «من أقوال السلف» moves the
  // folded cards under the date card down; the two references of add177 taken again under the coordinator's line for
  // its effect there, above the date card still build 17's to the pixel.
  it('the «شاركهم الأجر» card under the date card: the two references again under Talal’s line of 17 November 10:42 and the coordinator’s (add179 §2)', () => {
    expect(LOCK.add179?.approval).toBe('قرار طلال 17/11 10:42 (0072-add179 §٢)، واعتماد المنسّق w1 لأثره على كروت ما تحت بطاقة التاريخ')
    expect(LOCK.add179?.relay).toBe('relay/w1/0072-add179.md §2')
    expect(LOCK.add179?.date).toMatch(/^2026-11-17T10:42/)
    expect(LOCK.add179?.words).toMatch(/موافق، حقق كل شيء طلبته بدون أي نقص/)
    expect(LOCK.add179?.words).toMatch(/شاركهم الأجر/)
    expect(LOCK.add179?.files.sort()).toEqual(['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png'])
    expect(LOCK.add179?.above).toMatch(/0 of 267,520 pixels \(16 Pro Max\) and 0 of 211,125 \(SE\)/)
  })
  // Decision 260(أ) (Talal's approval of the new home, add-on 0072-add220 §0, 20 November 17:47, and his «نفذ», add-on
  // 0072-add223, 18:14): «السماء» the default top, the four «يومك» references taken again; the welcome and the language
  // picker untouched.
  it('the new home (decision 260(أ)): the four «يومك» references under Talal’s words of 17:47 and 18:14, the welcome and language unchanged', () => {
    const h = LOCK['home-1.3']!
    expect(h.relay).toEqual(['relay/w1/0072-add220.md §0', 'relay/w1/0072-add223.md §0', 'relay/w1/0072-review-queue/decisions-1.3.md 260(أ)'])
    expect(h.words).toEqual([
      { date: '2026-11-20T17:47+03:00', words: 'صراحة بالنسبة لي أنا موافق' },
      { date: '2026-11-20T18:14+03:00', words: 'نفذ' },
    ])
    expect(h.canvas).toBe('https://claude.ai/artifact/MmpPpPFMNRpHEGTSn9hKVV')
    expect(h.from).toMatch(/^[0-9a-f]{7,}$/)
    expect(h.date).toMatch(/^2026-11-2\dT\d\d:\d\d\+03:00$/)
    expect(Object.keys(h.files).sort()).toEqual(['today-16promax-mobile-darwin.png', 'today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png', 'today-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(h.files)) if (!LATER.has(f)) expect(LOCK.files[f], f).toBe(hash)
    // the welcome and the language picker: build 17's, untouched
    expect(BEFORE_257['welcome-16promax-mobile-darwin.png']).toBe('511a2ed6b6f5a6c397de809492c58e97c2b51709574f082f611dcd4f445d2d37')
    expect(BEFORE_257['welcome-se-mobile-darwin.png']).toBe('5ec61f3d8c5d4f9314f1917e31413ab83887491661a3d92e04bc7f2ae7d68e86')
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
  })
  // The coordinator's line of 24 November (merge32-1.3.1): add247 §2.3, the ornament band edge to edge and the header's
  // cap behind the scrolled sky; only the two today-cards references, the first screen above them unchanged.
  it('the band edge to edge (merge32-1.3.1): only the two today-cards references, under the coordinator’s line', () => {
    const m = LOCK['merge32-1.3.1']!
    expect(m.approvedBy).toBe('w1-coordinator')
    expect(m.date).toBe('2026-11-24')
    expect(m.reason).toBe('add247 §2.3 (Talal): ornament band edge to edge; header cap behind scrolled sky')
    expect(m.from).toMatch(/^[0-9a-f]{7,}$/)
    expect(Object.keys(m.files).sort()).toEqual(['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(m.files)) if (!AFTER_MERGE32.has(f)) expect(LOCK.files[f], f).toBe(hash)
    // the first screen of «يومك» stays home-1.3's
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
  })
  // Add-on 0072-add254 (Talal, 26 November 11:55): his default order of the «يومك» tiles and the ornament band ending on
  // whole tiles; the coordinator's line on the add177 precedent. Only the two today-cards references, above them 0 pixels
  // changed; the welcome, the language picker and the first screen of «يومك» stay as they were.
  it('the tiles\' order and the band (add254): only the two today-cards references, under Talal’s line of 26 November 11:55', () => {
    const a = LOCK.add254!
    expect(a.approval).toBe('قرار طلال 26/11 11:55 (0072-add254)')
    expect(a.relay).toBe('relay/w1/0072-add254.md')
    expect(a.date).toMatch(/^2026-11-26T11:55/)
    expect(a.words).toMatch(/هذا هو الترتيب الأساسي/)
    expect(a.words).toMatch(/أبغاه من أول الصفحة لين آخرها يكون خط مكتمل/)
    expect(a.above).toMatch(/0 of 193,160 pixels \(16 Pro Max\) and 0 of 142,500 \(SE\)/)
    expect(Object.keys(a.files).sort()).toEqual(['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) expect(LOCK.files[f], f).toBe(hash)
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
  })
  // Add-on 0072-add255 §2 (Talal, 26 November 14:19 «موافق» and 14:25 «نضيفها في 1.3.1»): the new default home «السماء في
  // المحراب». Its first screen has two references of its own under the coordinator's line; the references of «السماء»
  // stay as they were and are checked with «السماء» chosen; the welcome and the language picker 0 pixels changed.
  it('the new default «السماء في المحراب» (add255): two references of its own, everything before it kept', () => {
    const a = LOCK.add255!
    expect(a.approval).toBe('المنسّق 26 نوفمبر: الرئيسية الافتراضية الجديدة "السماء في المحراب" بأمر طلال (add255، 14:19 و14:25)؛ صفحة الترحيب واختيار اللغة بلا تغيير، 0 بكسل')
    expect(a.relay).toBe('relay/w1/0072-add255.md')
    expect(a.words).toEqual([
      { date: '2026-11-26T14:19+03:00', words: 'موافق' },
      { date: '2026-11-26T14:25+03:00', words: 'نضيفها في 1.3.1' },
    ])
    expect(Object.keys(a.files).sort()).toEqual(['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) expect(BEFORE_265[f], f).toBe(hash)
    // the crescent correction (Talal, 26 November 21:20): the two references taken again under this same entry
    expect(a.crescent?.note).toBe('تصحيح الهلال، طلال 26 نوفمبر 21:20')
    expect(a.crescent?.date).toBe('2026-11-26T21:20+03:00')
    expect(a.crescent?.previous).toEqual({
      'today-mihrab-16promax-mobile-darwin.png': '131234fe116738af188a3fd5cf1186044d7a9561fbf64aebacbc4257557a6f7c',
      'today-mihrab-se-mobile-darwin.png': '208a4571dc51dae45a79963fe4717b5eeccd9e2d0007c54aec6ceee2d43d094f',
    })
    for (const f of Object.keys(a.files)) expect(a.files[f], f).not.toBe(a.crescent!.previous[f])
    // nothing before it changed
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
    for (const f of ['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK.add254!.files[f])
    expect(BEFORE_257['welcome-16promax-mobile-darwin.png']).toBe('511a2ed6b6f5a6c397de809492c58e97c2b51709574f082f611dcd4f445d2d37')
    expect(BEFORE_257['welcome-se-mobile-darwin.png']).toBe('5ec61f3d8c5d4f9314f1917e31413ab83887491661a3d92e04bc7f2ae7d68e86')
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
  })
  // Add-on 0072-add257 (Talal, 27 November 17:12 «ممتاز اعتمده»; the coordinator's line in the brief, §5.6): the new
  // welcome page (B5, no tagline, the pill between the lamp and the ring, the reference under the ring). Only the two
  // welcome references are taken again, with the old hashes kept; the language picker and «يومك» untouched.
  it('the new welcome page (add257): only the two welcome references, under the coordinator’s line, the old ones kept', () => {
    const a = LOCK.add257!
    expect(a.note).toBe('صفحة الترحيب الجديدة، طلال 27 نوفمبر 17:12 (add257)')
    expect(a.approvedBy).toBe('w1-coordinator')
    expect(a.date).toBe('2026-11-27T17:12+03:00')
    expect(Object.keys(a.files).sort()).toEqual(['welcome-16promax-mobile-darwin.png', 'welcome-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) expect(BEFORE_PREMIUM[f], f).toBe(hash)
    // the values Talal approved on 27 November, by their letters (the independent review of welcome-premium-140, L2)
    expect(a.files).toEqual({
      'welcome-16promax-mobile-darwin.png': '36d1b2869a983c0fe88a41a09225e1dabcec11ff55633abf8582786864081019',
      'welcome-se-mobile-darwin.png': 'ba030191013c1932951dffbe2c900fecc2112f6de72f0237259aa879fedc59e3',
    })
    expect(a.launch.sha256).toBe('430caff0082bf58688ead0b4f801e5be6e58b9f8f37a07881f37db60ddde9d5b')
    expect(a.previous).toEqual({
      'welcome-16promax-mobile-darwin.png': '511a2ed6b6f5a6c397de809492c58e97c2b51709574f082f611dcd4f445d2d37',
      'welcome-se-mobile-darwin.png': '5ec61f3d8c5d4f9314f1917e31413ab83887491661a3d92e04bc7f2ae7d68e86',
    })
    // its launch image was taken again by the premium welcome (01190ba62): add257's fingerprint is that entry's previous
    expect(a.launch.sha256).toBe(LOCK['welcome-premium-140']!.launch.previous)
    // nothing else changed
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
    for (const f of ['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK.add254!.files[f])
    for (const f of ['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png']) expect(BEFORE_265[f], f).toBe(LOCK.add255!.files[f])
  })
  // Add-on 0072-add265 §4 (Talal's vote of 30 November 22:11, decision 408: the qibla band «موافق»): the band holds the
  // Kaaba compass, the gold tube gone. Only the two «السماء في المحراب» references are taken again, add255's kept as
  // `previous`; the coordinator's contrast fix of the prayer card (decision 428, CLAUDE.md §8) recorded beside it.
  it('the qibla band (add265 §4): only the two «السماء في المحراب» references, under Talal’s vote, the old ones kept', () => {
    const a = LOCK.add265!
    expect(a.approvedBy).toBe('Talal')
    expect(a.date).toBe('2026-11-30T22:11+03:00')
    expect(a.relay).toEqual(['relay/w1/0072-add265.md §4', 'relay/w1/0072-review-queue/decisions-1.3.md 408'])
    expect(a.words).toMatch(/وشريط القبلة «موافق»/)
    expect(a.contrast).toMatchObject({ approvedBy: 'w1-coordinator', date: '2026-12-01', decision: 'decision 428', rule: 'CLAUDE.md §8 «تباين AA لكل نص»' })
    expect(a.from).toMatch(/^[0-9a-f]{7,}$/)
    expect(Object.keys(a.files).sort()).toEqual(['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) expect(BEFORE_1216[f], f).toBe(hash)
    expect(a.previous).toEqual(LOCK.add255!.files)
    for (const f of Object.keys(a.files)) expect(a.files[f], f).not.toBe(a.previous[f])
    // nothing else changed
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
    for (const f of ['welcome-16promax-mobile-darwin.png', 'welcome-se-mobile-darwin.png']) expect(BEFORE_PREMIUM[f], f).toBe(LOCK.add257!.files[f])
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
    for (const f of ['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK.add254!.files[f])
  })
  it('the eight references (three screens of build 17 and the folded cards, two phones) are there, each with the hash the record approves', () => {
    const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.png')).sort()
    expect(files).toEqual(Object.keys(LOCK.files).sort())
    for (const kind of ['welcome', 'language', 'today', 'today-cards']) for (const size of ['16promax', 'se']) expect(files.some((f) => f.startsWith(`${kind}-${size}-`)), `${kind} ${size}`).toBe(true)
    for (const f of files) expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f))).digest('hex'), f).toBe(LOCK.files[f])
  })
  // QUEUE B1 (Talal, 12 December 18:00 «موافق على كل توصياتك»; the coordinator's recommendation «نوافق على الشكل، والدمج
  // يصير فقط إذا نجحت الفحوص الناقصة», relay/w1/topics/welcome-approval.md): the premium welcome. Only the two welcome
  // references and the launch fingerprint are taken again (report-3.md category 1), add257's kept as `previous`.
  it('the premium welcome (QUEUE B1): only the two welcome references and the launch fingerprint, under Talal’s word, the old ones kept', () => {
    const a = LOCK['welcome-premium-140']!
    expect(a.approvedBy).toBe('w1-coordinator')
    expect(a.date).toBe('2026-12-12T18:00+03:00')
    expect(a.words).toMatch(/^موافق على كل توصياتك/)
    expect(a.relay).toContain('relay/w1/topics/welcome-approval.md')
    expect(a.from).toMatch(/^[0-9a-f]{7,}$/)
    expect(Object.keys(a.files).sort()).toEqual(['welcome-16promax-mobile-darwin.png', 'welcome-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) expect(BEFORE_B7[f], f).toBe(hash)
    expect(a.previous).toEqual(LOCK.add257!.files)
    for (const f of Object.keys(a.files)) expect(a.files[f], f).not.toBe(a.previous[f])
    expect(a.launch.file).toBe(LOCK.add257!.launch.file)
    // its launch image was taken again by B7 (welcome-cloud-140): the premium fingerprint is that entry's previous
    expect(a.launch.sha256).toBe(LOCK['welcome-cloud-140']!.launch.previous)
    expect(a.launch.sha256).toBe('4499787670f6096477de79e799c795789a82f079a1b07a0ca5dd430a7cd92c9a')
    expect(a.launch.previous).toBe(LOCK.add257!.launch.sha256)
    // nothing else changed
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
    for (const f of ['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK.add254!.files[f])
    for (const f of ['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png']) expect(BEFORE_1216[f], f).toBe(LOCK.add265!.files[f])
  })
  // B7 (Talal, 13 December 11:32 and 11:43, relay/w1/topics/welcome-cloud-fix.md item 7): the cloud mended. Only the two
  // welcome references and the launch fingerprint are taken again, the premium welcome's kept as `previous`.
  it('the cloud mended (B7): only the two welcome references and the launch fingerprint, under Talal’s words of 11:32 and 11:43', () => {
    const a = LOCK['welcome-cloud-140']!
    expect(a.approval).toBe('طلال 13 ديس 11:32 و11:43، topics/welcome-cloud-fix.md')
    // the foot's bottom and LABEL_GAP: the coordinator's numbers, ruled by the coordinator (not Talal's), 13 December 18:15
    expect(a.ruling).toBe('حكم المنسّق 13 ديس 18:15، القدم 100 وLABEL_GAP 21 (QUEUE.md)')
    expect(a.approvedBy).toBe('Talal')
    expect(a.date).toBe('2026-12-13T11:43+03:00')
    expect(a.relay).toContain('relay/w1/topics/welcome-cloud-fix.md')
    expect(a.words.map((w) => w.date)).toEqual(['2026-12-13T11:32+03:00', '2026-12-13T11:43+03:00'])
    expect(a.words[1].words).toMatch(/لازم تكون ناعمة من الأسفل/)
    expect(Object.keys(a.files).sort()).toEqual(['welcome-16promax-mobile-darwin.png', 'welcome-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) expect(BEFORE_LABEL[f], f).toBe(hash)
    expect(a.previous).toEqual(LOCK['welcome-premium-140']!.files)
    for (const f of Object.keys(a.files)) expect(a.files[f], f).not.toBe(a.previous[f])
    expect(a.launch.file).toBe(LOCK['welcome-premium-140']!.launch.file)
    // its launch image was taken again by the island (welcome-island-140): B7's fingerprint is that entry's previous
    expect(LOCK['welcome-island-140']!.launch.previous).toBe(a.launch.sha256)
    expect(a.launch.previous).toBe(LOCK['welcome-premium-140']!.launch.sha256)
    // nothing else changed
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
    for (const f of ['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK.add254!.files[f])
    for (const f of ['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png']) expect(BEFORE_1216[f], f).toBe(LOCK.add265!.files[f])
  })
  // Talal's phone review of 16 December (relay/w1/topics/talal-1216-review.md §4, 11:37): the default look without the
  // two gold side lines and the palmettes on them. Only the two «السماء في المحراب» references are taken again, add265's
  // kept as `previous`; the pixels that changed are on the lines' and the palmettes' places only (`diff`), and the
  // status area of §2 (11:36) is not in these images (no safe area in the lock's runs).
  it('the default look without its side lines (talal-1216 §4): only the two «السماء في المحراب» references, the old ones kept', () => {
    const a = LOCK['talal-1216']!
    expect(a.approval).toBe('النافذة 1، 16 ديس، من QUEUE 16 ديس 11:58')
    expect(a.approvedBy).toBe('Talal')
    // the coordinator's confirmation of the re-take, in its words (review of 61e442068, condition 3)
    expect(a.confirmed).toMatch(/^I, window 1 the coordinator, confirm the re-take of today-mihrab-\{16promax,se\} for the side rails, the band bead and the bottom colophon line of the default look \(Talal 16 Dec 11:37: /)
    expect(a.relay).toContain('relay/w1/topics/talal-1216-review.md')
    expect(a.words.map((w) => w.date)).toEqual(['2026-12-16T11:36+03:00', '2026-12-16T11:37+03:00'])
    expect(a.words[1].words).toMatch(/أشيل الخطين الذهبية/)
    expect(Object.keys(a.files).sort()).toEqual(['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) expect(LOCK.files[f], f).toBe(hash)
    expect(a.previous).toEqual(LOCK.add265!.files)
    for (const f of Object.keys(a.files)) expect(a.files[f], f).not.toBe(a.previous[f])
    // by region: the side lines and the palmettes changed, nothing else
    for (const f of Object.keys(a.files)) {
      expect(a.diff[f].rails, f).toBeGreaterThan(0)
      expect(a.diff[f].outside, f).toBe(0)
      // the closing rule under the page is a region of its own, below the first screen
      expect(a.diff[f].colophon, f).toBe(0)
    }
    // nothing else changed
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
    for (const f of ['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK.add254!.files[f])
    // the welcome as talal-1216 found it (B8's label, merged after it, took it again: its `previous`)
    for (const f of ['welcome-16promax-mobile-darwin.png', 'welcome-se-mobile-darwin.png']) expect(BEFORE_LABEL[f], f).toBe(LOCK['welcome-cloud-140']!.files[f])
  })
  // B8 (Talal, 13 December 16:34–17:03, relay/w1/topics/welcome-flower-arch.md item 7): the flower-arch welcome, a third
  // design behind VITE_WELCOME_DESIGN=flower. Its two references are added beside the default's (named welcome-flower-*),
  // nothing of the default's taken again; its launch images prepared, not shipped until it is made the default.
  it('the flower arch (B8): two references of its own beside the default\'s, under Talal\'s words of 16:34–17:03; its launch images prepared', () => {
    const a = LOCK['welcome-flower-140']!
    expect(a.approval).toBe('طلال 13 ديس 16:34–17:03، topics/welcome-flower-arch.md')
    expect(a.approvedBy).toBe('Talal')
    expect(a.date).toBe('2026-12-13T17:03+03:00')
    expect(a.relay).toContain('relay/w1/topics/welcome-flower-arch.md')
    expect(a.words.map((w) => w.date)).toEqual(['2026-12-13T16:34+03:00', '2026-12-13T16:41+03:00', '2026-12-13T16:58+03:00'])
    expect(a.words[2].words).toMatch(/المفروض يكون التصميم متوافق مع الايلاند/)
    expect(Object.keys(a.files).sort()).toEqual(['welcome-flower-16promax-mobile-darwin.png', 'welcome-flower-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) {
      expect(LOCK.files[f], f).toBe(hash)
      expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f))).digest('hex'), f).toBe(hash)
    }
    // the default's welcome references B8's label's (welcome-label-140), its launch image B7's untouched
    const b7 = LOCK['welcome-cloud-140']!
    for (const [f, hash] of Object.entries(LOCK['welcome-label-140']!.files)) expect(LOCK.files[f], f).toBe(hash)
    // B7's launch image stood until the island shipped B8's prepared ones (welcome-island-140)
    expect(LOCK['welcome-island-140']!.launch.previous).toBe(b7.launch.sha256)
    expect(LOCK['welcome-island-140']!.launch.sha256).toBe(a.launch.prepared['@3x'])
    expect(LOCK['welcome-island-140']!.launch.sha256_2x).toBe(a.launch.prepared['@2x'])
    expect(Object.keys(a.launch.prepared).sort()).toEqual(['@2x', '@3x'])
    expect(a.launch.made).toMatch(/--top chain/)
    expect(a.launch.shipped).toMatch(/DEFAULT_DESIGN = 'flower'/)
    // the lock spec names a flower build's references apart
    expect(fs.readFileSync(path.join(WEB, 'e2e/v2-0072-first-screen-lock.spec.ts'), 'utf8')).toContain("`welcome${flower ? '-flower' : ''}-${name}.png`")
    // nothing else changed
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
  })
  // B8 (the coordinator's ruling of 13 December 18:15 and its follow-up): «سورة الرعد» set by its ink between the foot's
  // gold and the ring in both engines, on the default welcome too. Only its two welcome references are taken again, B7's
  // kept as `previous`; the launch image (which leaves the label out) is B7's.
  it('«سورة الرعد» by its ink (B8, the coordinator\'s ruling): only the default\'s two welcome references, B7\'s kept', () => {
    const a = LOCK['welcome-label-140']!
    expect(a.approvedBy).toBe('w1-coordinator')
    // exactly what was approved: the placement by the ink and the two bounds, never a size
    expect(a.approval).toBe('حكم المنسّق 18:15: الوضع بالحبر، والحدّان ≥2 و≥4')
    expect(a.date).toBe('2026-12-13T18:15+03:00')
    expect(a.relay).toContain('relay/w1/QUEUE.md')
    expect(Object.keys(a.files).sort()).toEqual(['welcome-16promax-mobile-darwin.png', 'welcome-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) {
      expect(LOCK.files[f], f).toBe(hash)
      expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f))).digest('hex'), f).toBe(hash)
    }
    expect(a.previous).toEqual(LOCK['welcome-cloud-140']!.files)
    for (const f of Object.keys(a.files)) expect(a.files[f], f).not.toBe(a.previous[f])
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
  })
  // The island (relay/w1/topics/welcome-island.md, QUEUE 15 Dec 10:52): the flower arch the default, option A round the
  // island. The default build is checked against the flower references, which keep B8's hashes: the sky and the frame
  // need a measured cutout, and the lock's runs have none.
  it('the flower arch the default with option A (welcome-island-140): the flower references kept, nothing else changed', () => {
    const a = LOCK['welcome-island-140']!
    expect(a.approval).toBe('النافذة 1، 15 ديس، من QUEUE 15 ديس 10:52')
    expect(a.approvedBy).toBe('Talal')
    expect(a.relay).toContain('relay/w1/topics/welcome-island.md')
    expect(a.words.map((w) => w.date)).toEqual(['2026-12-15T10:45+03:00', '2026-12-15T10:48+03:00'])
    expect(a.words[0].words).toBe('هذا الي عجبني لاكن محتاج تشوف حل لتصميم الايلاند الي فوق')
    expect(a.words[1].words).toBe('هذا')
    expect(fs.readFileSync(path.join(WEB, 'src/v2/welcome/design.ts'), 'utf8')).toMatch(/DEFAULT_DESIGN: WelcomeDesign = 'flower'/)
    expect(Object.keys(a.files).sort()).toEqual(['welcome-flower-16promax-mobile-darwin.png', 'welcome-flower-se-mobile-darwin.png'])
    for (const [f, hash] of Object.entries(a.files)) {
      expect(LOCK.files[f], f).toBe(hash)
      expect(LOCK['welcome-flower-140']!.files[f], f).toBe(hash)
      expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f))).digest('hex'), f).toBe(hash)
    }
    // the launch image the flower arch's: B8's prepared images, shipped, B7's kept as previous
    const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(WEB, '..', f))).digest('hex')
    expect(a.launch.file).toBe(LOCK['welcome-cloud-140']!.launch.file)
    expect(sha(a.launch.file)).toBe(a.launch.sha256)
    expect(sha(a.launch.file2x)).toBe(a.launch.sha256_2x)
    expect(sha('web/ios/App/App/Assets.xcassets/LaunchWelcomeEdge.imageset/launch-edge.png')).toBe(a.launch.edge)
    expect([a.launch.sha256, a.launch.sha256_2x]).toEqual([LOCK['welcome-flower-140']!.launch.prepared['@3x'], LOCK['welcome-flower-140']!.launch.prepared['@2x']])
    expect(a.launch.previous).toBe(LOCK['welcome-cloud-140']!.launch.sha256)
    expect(a.launch.shipped).toMatch(/^Yes/)
    expect(a.launch.jump).toMatch(/is 0,0 on the 17 Pro Max/)
    // «سورة الرعد» at the size it has in the model he chose, and in the code
    expect([a.label.size, a.label.approvedBy]).toEqual([27, 'w1-coordinator'])
    expect(a.label.words).toMatch(/نموذج الخيار \(أ\) الذي اختاره طلال/)
    expect(fs.readFileSync(path.join(WEB, 'src/v2/welcome/cloud.ts'), 'utf8')).toMatch(/LABEL_SIZE = 27 \/ 3\b/)
    // nothing else changed: the language picker, «يومك» and the garden's welcome as the lines before left them
    expect(LOCK.files['language-16promax-mobile-darwin.png']).toBe('01729acc7568427f39c475f57b261083102f02e08cead77e3f8bd60bfa9abf7d')
    expect(LOCK.files['language-se-mobile-darwin.png']).toBe('a3e980ebd995d220f88a2405fd0d63d95cdd82eb7049f1e5c5e5bafc18eb8c87')
    for (const f of ['today-16promax-mobile-darwin.png', 'today-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['home-1.3']!.files[f])
    for (const f of ['today-cards-16promax-mobile-darwin.png', 'today-cards-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK.add254!.files[f])
    for (const f of ['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['talal-1216']!.files[f])
    for (const [f, hash] of Object.entries(LOCK['welcome-label-140']!.files)) expect(LOCK.files[f], f).toBe(hash)
  })

  // The coordinator, 25 December, items 18 and 21: the five changes of the first screen (the list of 24 December that Talal approved),
  // his line letter for letter. No reference is taken again under it before «حبر» comes: they are drawn once, then.
  it('the home’s line in the hint’s place and four changes with it (home-line-1225): the coordinator’s line, its condition met, no reference taken yet', () => {
    const a = LOCK['home-line-1225']!
    expect(a.approval).toBe('25 ديسمبر 2026، المنسّق: سطر المناسبة مكان عبارة القبلة، والشريط أعلى، والخيط على شكل العقد، والتاريخ الميلادي كحلي، و«اختر مدينتك»')
    expect(a.approvedBy).toBe('w1-coordinator')
    expect(a.date).toBe('2026-12-25T15:19+03:00')
    // «the hint comes back on a day with no occasion»: the page says it so (MihrabHome.tsx data-line)
    expect(a.condition.words).toContain('تعود في اليوم الذي لا مناسبة فيه')
    expect(fs.readFileSync(path.join(WEB, 'src/v2/home/mihrab/MihrabHome.tsx'), 'utf8')).toContain("data-line={lined ? (counts ? 'counts' : '') : undefined}")
    expect(a.pictures.words).toBe('والصور المرجعية مرة واحدة بعد حزمة «حبر» كما قلت.')
    expect(a.files).toEqual({})
    for (const f of ['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['talal-1216']!.files[f])
  })
  // Item rules8-1224: two frames of the default look's first screen moved to their middle by their ink («العربية», the
  // «الصلاة القادمة» title), under Talal's standing rule of 3 December 09:43 (CLAUDE.md §8 «التوسيط البصري»). The line says
  // what was approved, the rule, and what was not, the image; no reference is taken again, and the move is within the
  // lock's own tolerance (1 %).
  it('the first screen’s two frames centred by their ink (rules8-1224): under the standing rule, the image not claimed as approved, no reference changed', () => {
    const a = LOCK['rules8-1224']!
    expect(a.rule.date).toMatch(/^2026-12-03T09:43/)
    expect(a.rule.where).toMatch(/^CLAUDE\.md §8/)
    expect(a.rule.words).toMatch(/ما يكون نازل بزيادة/)
    expect(a.approvedBy).toBe('Talal (the standing rule, not this image)')
    expect(a.notApproved).toMatch(/^Talal has not approved this image/)
    expect(a.files).toEqual({})
    for (const size of ['16promax', 'se']) {
      expect(Object.keys(a.moved[size]), size).toContain('العربية')
      for (const [k, m] of Object.entries(a.moved[size])) expect(Math.max(Math.abs(m.x), Math.abs(m.y)), `${size} ${k}`).toBeLessThanOrEqual(5)
      expect(a.diff[size].outside, size).toBe(0)
      expect(a.diff[size].changed / a.diff[size].total, size).toBeLessThan(0.01)
    }
    for (const f of ['today-mihrab-16promax-mobile-darwin.png', 'today-mihrab-se-mobile-darwin.png']) expect(LOCK.files[f], f).toBe(LOCK['talal-1216']!.files[f])
  })
})
