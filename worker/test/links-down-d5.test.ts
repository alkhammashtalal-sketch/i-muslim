import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs script
import { collectLinks, downOf, LINKS_DOWN, readSnapshot } from '../../scripts/links/check-links.mjs'
import { isDown, TEN_READINGS } from '../../web/src/quran/qiraat'

// Decision 5 (relay/w1/0072-review-queue/decisions-1.3.md): the Complex's «القراءات العشر» link has redirected to its
// new site's 404 since 8 November. The qira'at sheet hides it while it fails, never replacing it, and shows it again by
// itself when the link check (scripts/links/check-links.mjs --live --write → data/link-snapshot.json and
// web/src/config/links-down.json) finds it open.
const ROOT = path.resolve(import.meta.dirname, '../..')
type Snap = { checked?: string; links: Record<string, { status: number; ok: boolean; blocked?: boolean; final?: string }> }

describe('links-down.json follows the link snapshot', () => {
  it('is exactly what the snapshot gives (failed, not a bot wall)', () => {
    expect(JSON.parse(fs.readFileSync(LINKS_DOWN, 'utf8'))).toEqual(downOf(readSnapshot()))
  })
  it('is the checker\'s own output, not a link the app shows', () => {
    for (const l of collectLinks() as { from: string[] }[]) expect(l.from).not.toContain('web/src/config/links-down.json')
  })
})

describe('the ten-readings link in «عن هذه القراءة», both states', () => {
  const snap = readSnapshot() as Snap
  it('today (404 since 8 November): hidden', () => {
    expect(snap.links[TEN_READINGS].ok).toBe(false)
    expect(isDown(TEN_READINGS)).toBe(true)
  })
  it('when a check finds it open again: shown, with nothing else changed', () => {
    const open: Snap = { ...snap, links: { ...snap.links, [TEN_READINGS]: { status: 200, ok: true } } }
    const down = downOf(open).down as string[]
    expect(isDown(TEN_READINGS, down)).toBe(false)
    expect(down).toEqual((downOf(snap).down as string[]).filter((u) => u !== TEN_READINGS))
  })
  it('a bot wall (403 to every automated client) is not «down»', () => {
    const walled: Snap = { ...snap, links: { ...snap.links, [TEN_READINGS]: { status: 403, ok: false, blocked: true } } }
    expect(isDown(TEN_READINGS, downOf(walled).down)).toBe(false)
  })
  it('the sheet renders the link only when it is not down, and never another link in its place', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/quran/QiraatSheets.tsx'), 'utf8')
    expect(src).toMatch(/\{!isDown\(TEN_READINGS\) && \(\s*<p>\s*<a className="text-link" href=\{TEN_READINGS\}/)
    expect(src.match(/href=\{/g)).toHaveLength(1)
  })
})
