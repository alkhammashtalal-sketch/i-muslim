// One adhkar page (add-on 0072-add160 §ب10): «أذكار المواقف» is the adhkar page's tab «المواقف», at
// /today/adhkar?part=mawaqif. Its old addresses (/mawaqif, and /mawaqif/auto in a browser) are replaced by this one, the
// other query parameters kept (?lang=…). Pure: worker/test/adhkar-merge-1.3.test.ts.

/** The tab's value in ?part=. */
export const MAWAQIF_TAB = 'mawaqif'

/** The tab's address with the query of the old one (its ?part= and ?step= dropped). */
export function mawaqifTabPath(search: string): string {
  const q = new URLSearchParams(search)
  q.delete('step')
  q.set('part', MAWAQIF_TAB)
  return `/today/adhkar?${q}`
}
