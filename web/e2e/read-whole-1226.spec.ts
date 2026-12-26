// The texts whose words are held together on their line (v2/hadith/adab.tsx, quran/waqf.tsx) say role="text", so that VoiceOver on the
// iPhone takes each at one stop (review-ink-1226.md, 8). Chrome, which TalkBack reads by, must lose no letter by it: what its own tree
// of the page gives a reader is the text on the screen, letter for letter.
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

/** The words a screen reader is given under an element, by Chrome's own tree. */
async function heard(page: Page, sel: string) {
  const cdp = await page.context().newCDPSession(page)
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel })
  const { nodes } = await cdp.send('Accessibility.queryAXTree', { nodeId })
  const by = new Map(nodes.map((n) => [n.nodeId, n]))
  // (the lines a text is laid in stand under it with its words again)
  const texts = nodes.filter((n) => !n.ignored && n.role?.value === 'StaticText')
  const inner = texts.filter((n) => {
    for (let p = by.get(n.parentId ?? ''); p; p = by.get(p.parentId ?? '')) if (p.role?.value === 'StaticText') return false
    return true
  })
  return inner.map((n) => String(n.name?.value ?? '')).join('')
}
const flat = (s: string) => s.replace(/\s+/g, ' ').trim()

for (const [path, sel] of [
  ['/hadith/4709', '.hd-text'],
  ['/hadith/65000', '.hd-text'],
  // (an ayah stands in a step, not on the list of the steps)
  ['/today/newmuslim/wudu', '.nm-ayah'],
] as const)
  test(`${path}: a screen reader hears the whole text, letter for letter`, async ({ page }) => {
    await workerRoutes(page, undefined, { samples: true })
    await page.goto(`${path}?lang=ar`)
    const el = page.locator(sel).first()
    await el.waitFor()
    const text = flat((await el.textContent()) ?? '')
    expect(text.length).toBeGreaterThan(20)
    const said = flat(await heard(page, sel))
    console.log(path, 'pieces', await el.locator('span').count(), 'roles', await el.evaluate((e) => [e, ...e.querySelectorAll('*')].filter((x) => x.getAttribute('role') === 'text').length))
    expect(said).toBe(text)
  })
