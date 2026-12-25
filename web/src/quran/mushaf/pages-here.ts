import { getMushafPrefs } from './editions'
import { indopak } from './indopak'
import { knownReady } from './pages'

/** Whether the edition the reader chose can be drawn page by page here, as far as is known now (a print's fonts and the server's pages;
 *  the Indo-Pak mushaf whole on the device): then a page's address leads to its page, else to the sura's text. */
export function pagesHere(): boolean {
  const ed = getMushafPrefs().edition
  return ed !== 'text' && (ed === 'indopak' ? indopak().view().status === 'ready' : knownReady(ed) === true)
}
