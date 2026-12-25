// The occasions on the welcome page (relay islamic-art-1224.md, its table's last row, approved 24 December 12:03), and the home's words of the
// days the announcement decides (review-moon-1225.md, findings 3 and 4). The nights in doubt themselves: occasions-doubt-1225.test.ts.
//   - the count to an Eid nobody announced has its line on its last two days, an Eid announced has none;
//   - the welcome's lanterns and stars hang from the ayah's cloud, clear of «مسلم»'s medallion and of the roses; the crescent and the sun lit
//     lie over the painting's own;
//   - the date card takes its date again when the day turns; a translation's footnote marks go where its footnotes do not stand.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { eidsOf } from '../../web/src/occasions/eid-rule'
import { withoutMarks } from '../../web/src/quran/footnote-marks'
import { byCalendar, cardHijri } from '../../web/src/v2/home/occasions'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
describe('the count that goes by the calendar says so (home/occasions.ts byCalendar)', () => {
  const eids = (o: object = {}) => eidsOf({ offset: 0, occasions: o as never, at: Date.parse('2027-03-01T10:00:00+03:00'), months: { '1448-09': 0 } }, ['Asia/Riyadh'])
  const line = (day: string, e = eids()) => {
    const c = cardHijri('ar', new Date(`${day}T12:00:00+03:00`), 0, e)
    return { key: c.occasion?.occasion.key, days: c.occasion?.days, note: byCalendar(c.occasion, e) }
  }
  it('an Eid nobody announced: on its last two days, not before', () => {
    expect(line('2027-03-05')).toEqual({ key: 'eid_fitr', days: 4, note: false })
    expect(line('2027-03-06')).toEqual({ key: 'eid_fitr', days: 3, note: true })
    expect(line('2027-03-07')).toEqual({ key: 'eid_fitr', days: 2, note: true })
  })
  it('announced, it is the announcement: no line', () => {
    const told = eids({ eidFitr: { on: true, date: '2027-03-10', zones: ['Asia/Riyadh'] } })
    expect(line('2027-03-08', told)).toEqual({ key: 'eid_fitr', days: 2, note: false })
    expect(line('2027-03-09', told)).toEqual({ key: 'eid_fitr', days: 1, note: false })
  })
  it('Ramadan and Arafah as before: the day before and the day itself; Ramadan no more once the server has named it', () => {
    const o = (key: string, days: number) => ({ occasion: { key } as never, days })
    for (const k of ['ramadan', 'arafah']) expect([0, 1, 2].map((d) => byCalendar(o(k, d)))).toEqual([true, true, false])
    for (const k of ['ashura', 'white_days', 'sacred_rajab', 'dhul_hijjah_ten']) expect([0, 1, 2].some((d) => byCalendar(o(k, d))), k).toBe(false)
    expect(byCalendar(null)).toBe(false)
    expect(line('2027-02-07', eidsOf({ offset: 0, occasions: {}, at: 1, months: {} }, ['Asia/Riyadh']))).toEqual({ key: 'ramadan', days: 1, note: true })
    expect(line('2027-02-07')).toEqual({ key: 'ramadan', days: 1, note: false }) // (named: eids() above)
    // elsewhere the Kingdom's word of the month is not theirs
    const karachi = eidsOf({ offset: 0, occasions: {}, at: 1, months: { '1448-09': 0 } }, ['Asia/Karachi'])
    expect(line('2027-02-07', karachi)).toEqual({ key: 'ramadan', days: 1, note: true })
  })
  it('the home’s hero writes it, and the date card’s line does not say it twice', () => {
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).toContain('{byCalendar(occ, eids) && (')
    expect(read('web/src/v2/home/DayCard.tsx')).toContain("data-near={unsaid || byCalendar(occ, eids) ? '' : undefined}")
    expect(read('web/src/v2/home/mihrab/mihrab.css')).toMatch(/:root\[data-home-look='mihrab'\] \.dc-occ-note\[data-near\] \{\s*display: none;/)
    // the rest of the days it stands under the belt, clear of it (its -6 px of the date card's put the belt over its letters)
    expect(read('web/src/v2/home/mihrab/mihrab.css')).toMatch(/:root\[data-home-look='mihrab'\] \.dc-occ-note \{\s*margin-top: 24px;/)
  })
  it('the date card takes its date again when the day turns', () => {
    const s = read('web/src/v2/home/DayCard.tsx')
    expect(s).toContain('return useMemo(() => clock, [clock.toDateString()])')
    // and «آية اليوم» with it
    expect(s.match(/const now = useToday\(\)/g)).toHaveLength(2)
    expect(s).not.toMatch(/const \[now\] = useState/)
  })
})

describe('the welcome page (WelcomeOccasion.tsx)', () => {
  const png = (f: string) => {
    const b = fs.readFileSync(path.join(ROOT, 'web/src/v2/occasions-art/art', f))
    expect(b.toString('ascii', 12, 16)).toBe('VP8X')
    return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
  }
  it('two ornaments under the cloud’s gold rim, level, clear of the medallion and the roses', async () => {
    const W = await import('../../web/src/v2/occasions-art/WelcomeOccasion')
    const { ART, SWAY_DEG } = await import('../../web/src/v2/occasions-art/model')
    // the ring of «مسلم»: its centre (660.5, 1145.4) of the painting and its gold's outer radius, 225; the roses beside it come in to 49 of 440
    const ring = { x: 660.5 / 3, y: 1145.4 / 3, r: 225 / 3 }
    for (const set of ['ramadan', 'eidFitr', 'eidAdha'] as const) {
      const { inner, outer } = W.welcomePairs(set)
      expect(outer).toBeNull()
      const p = inner!
      expect(p.x[0] + p.x[1]).toBe(440)
      expect(Math.abs(p.top[0] - p.top[1]), set).toBeLessThan(1)
      for (const i of [0, 1] as const) {
        // its ring's top just under the rim: it hangs from it, and none of it is hidden
        expect(p.top[i] - W.rimAt(p.x[i])).toBe(-1)
        const h = p.bottom - p.top[i]
        const half = (ART[p.art].w * h) / ART[p.art].h / 2 + Math.sin((SWAY_DEG * Math.PI) / 180) * h
        const away = Math.abs(p.x[i] - ring.x) - half
        expect(away, set).toBeGreaterThan(ring.r + 8)
        if (set === 'ramadan') continue
        expect(i ? 440 - (p.x[i] + half) : p.x[i] - half, set).toBeGreaterThan(44)
        // a star's middle (its widest row: 363.5 of its picture's 485, 360.5 of the 481) by the medallion's, and still it covers neither of
        // the painting's own two beside it (their rays to x 57, from 379)
        const still = (ART[p.art].w * h) / ART[p.art].h / 2
        expect(Math.abs(p.top[i] + 0.7495 * h - ring.y), set).toBeLessThan(1)
        expect(i ? 379 - (p.x[i] + still) : p.x[i] - still - 57, set).toBeGreaterThan(0)
      }
    }
  })
  it('where the painting is drawn a little off its own shape (2% at the most), the layer goes with it and the rings stay on the cloud', async () => {
    const W = await import('../../web/src/v2/occasions-art/WelcomeOccasion')
    // 412 × 892 with a bar of three buttons: 412 × 881.5, 1.1% under its shape. The cloud is laid by the painting's height and keeps its own
    // size, so its rim at x is where it was from the cloud's middle; the ring's top, drawn at k, comes to it
    for (const k of [0.98, 1, 1.02])
      for (const set of ['ramadan', 'eidFitr'] as const) {
        const p = W.welcomePairs(set, k).inner!
        const middle = (0.26524 * 2857) / 3
        for (const i of [0, 1] as const) expect((p.top[i] + 1) * k - (middle * k + (W.rimAt(p.x[i]) - middle)), `${set} ${k}`).toBeCloseTo(0, 1)
      }
    const s = read('web/src/v2/occasions-art/WelcomeOccasion.tsx')
    expect(s).toContain('transform: `scale(${u}, ${u * k})`')
    expect(read('web/src/v2/welcome/Welcome.tsx')).toContain('<WelcomeOccasion art={occasion} scene={scene} u={u} height={box.height} />')
  })
  it('the stars here are the home’s own in outline, their colours alone moved; the right lantern the left one turned', async () => {
    const { ART } = await import('../../web/src/v2/occasions-art/model')
    expect(png('wl-fitr.webp')).toEqual([ART.fitr1.w, ART.fitr1.h])
    expect(png('wl-adha.webp')).toEqual([ART.adha1.w, ART.adha1.h])
    expect(read('web/src/v2/occasions-art/WelcomeOccasion.tsx')).toContain('src={HERE}')
    const css = read('web/src/v2/occasions-art/occ-art.css')
    expect(css).toMatch(/\.wl-occ \.oa-hang\[data-side='right'\] img \{\n  transform: scaleX\(-1\);/)
    // the home's right lantern as it was approved
    expect(css).not.toMatch(/(^|\n)\.oa-hang\[data-side='right'\]/)
  })
  it('each light lies over the painting’s own drawing, at its scale', async () => {
    const { LIGHTS } = await import('../../web/src/v2/occasions-art/WelcomeOccasion')
    expect(png('wl-moon.webp')).toEqual([LIGHTS.moon.size, LIGHTS.moon.size])
    expect(png('wl-sun.webp')).toEqual([LIGHTS.sun.size, LIGHTS.sun.size])
    // the crescent (316–450 by 434–582 of the painting) and the sun (823–1043 by 401–617) inside them, 60 and more from every side
    for (const [l, x0, y0, x1, y1] of [[LIGHTS.moon, 316, 434, 450, 582], [LIGHTS.sun, 823, 401, 1043, 617]] as const)
      for (const room of [x0 - l.x, y0 - l.y, l.x + l.size - x1, l.y + l.size - y1]) expect(room).toBeGreaterThanOrEqual(60)
  })
  it('seen once the page is drawn, not in the launch screen; decoration alone; at rest with reduced motion', () => {
    const css = read('web/src/v2/occasions-art/occ-art.css')
    expect(css).toMatch(/\.wl-occ \{[^}]*opacity: 0;/)
    expect(css).toMatch(/\.wl-drawn \.wl-occ \{\s*opacity: 1;/)
    expect(css).toMatch(/\.wl:not\(\.wl-drawn\) \.wl-occ \* \{\s*animation-play-state: paused;/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.wl-occ \{\s*transition: none;\s*\}\s*\.oa-lit \{\s*animation: none;/)
    expect(read('web/src/v2/occasions-art/WelcomeOccasion.tsx')).toContain('data-testid="welcome-occasion" aria-hidden="true"')
    // under the cloud and the pill: drawn before them
    const w = read('web/src/v2/welcome/Welcome.tsx')
    expect(w.indexOf('<WelcomeOccasion ')).toBeGreaterThan(w.indexOf('className="wl-paint"'))
    expect(w.indexOf('<WelcomeOccasion ')).toBeLessThan(w.indexOf('className="wl-lang"'))
    expect(w.indexOf('<WelcomeOccasion ')).toBeLessThan(w.indexOf('<AyahCloud '))
  })
})

describe('a translation’s footnote marks', () => {
  it('go with the space before them, and nothing else of the text', () => {
    expect(withoutMarks('اللہ تعالیٰ بے نیاز ہے.[1]')).toBe('اللہ تعالیٰ بے نیاز ہے.')
    expect(withoutMarks('لوگوں کے مالک کی[1] (اور).')).toBe('لوگوں کے مالک کی (اور).')
    expect(withoutMarks('چاہے[1] ،')).toBe('چاہے،')
    expect(withoutMarks('Say [12], «He is Allah».')).toBe('Say, «He is Allah».')
    expect(withoutMarks('no mark [here], 1448')).toBe('no mark [here], 1448')
  })
  it('the suras of the adhkar are written without them', () => {
    expect(read('web/src/v2/daily/adhkar/QuranBox.tsx')).toContain('{withoutMarks(r.meaning)}')
  })
})
