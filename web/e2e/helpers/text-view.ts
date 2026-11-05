import type { Page } from '@playwright/test'

// The sura view of before (SuraView: «صفحة» in the Complex's text, its listen bar, its mode switch), which the new
// reader (add-on 0072-add129) keeps as «نص المصحف بلا صفحات» in «المصاحف». A spec that tests that view's own
// controls chooses it first, as a person would; the new reader's pages have their own spec (reader-build-0072).
export const textView = (page: Page) =>
  page.addInitScript(() => {
    const k = 'imuslim.reader.v1'
    let p: Record<string, unknown> = {}
    try {
      p = JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, unknown>
    } catch {
      // a fresh profile
    }
    if (!p.edition) localStorage.setItem(k, JSON.stringify({ ...p, edition: 'text' }))
  })
