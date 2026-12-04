// «ضوء الوقت» on the paper of «هو الله» (add-on 0072-add283, Talal 4 Dec 11:06; CLAUDE.md §8). Pure, tested in
// worker/test/names283-time-light.test.ts; read only by the page's lazy layers (TimeLayers.tsx), not the first screen.
// - By day the approved board «هو الله بضوء الوقت» (relay/w1/0072-review-queue/watch282/premium.py `plight`), its places
//   given on the board with the east on the left (build2.py) and mirrored here by SkyLight's east rule (the east at the
//   reading's start); `k` the page's width over the board's 328. Dhuhr has no layer on the board: the paper plain.
// - By night the page is the sky (the board's `npage(night=True)`): the lapis, SkyLight's night over it, the widget's
//   stars, and the text in the paper's colour (time-light.css).
import { pc, px, radial, type Layer, type Light } from './time-light'

/** The board's study page (premium.py npage) is 328 px wide. */
export const PAGE_BOARD = 328

/** The warm light over the paper by day (premium.py plight), for a page `k` times the board's width. The board's places
 *  are written with the east on the left; `at(x)` puts them on the reading's east. The night has none: it is the sky. */
export function paperLightLayers(light: Light, k: number, rtl: boolean): Layer[] {
  // the board's x (east on the left) on this page: mirrored in a right-to-left reading
  const at = (x: number) => (rtl ? 1 - x : x)
  switch (light) {
    case 'fajr':
      return [{ background: 'linear-gradient(0deg, rgba(150, 170, 222, 0.36) 0%, rgba(150, 170, 222, 0) 62%)', blend: 'multiply' }]
    case 'morning':
      return [
        { background: radial(260 * k, at(0.12), 0.16, ['rgba(255, 240, 205, 0.8)', 'rgba(255, 240, 205, 0)']), blend: 'screen' },
        { background: radial(300 * k, at(1), 1, ['rgba(196, 176, 140, 0.25)', 'rgba(196, 176, 140, 0)']), blend: 'multiply' },
      ]
    case 'asr':
      return [{ background: radial(300 * k, at(0.94), 0.88, ['rgba(236, 160, 80, 0.42)', 'rgba(236, 160, 80, 0)']), blend: 'multiply' }]
    case 'maghrib':
      return [{ background: `radial-gradient(circle ${px(340 * k)} at ${pc(at(1))} 100%, rgba(214, 98, 74, 0.42) 0%, rgba(150, 80, 140, 0.18) 55%, rgba(150, 80, 140, 0) 100%)`, blend: 'multiply' }]
    default:
      return []
  }
}

/** The seeds of the night pages' stars (premium.py: «الشاهد» 6, «ادعُ الله به» 12). */
export const PAGE_STAR_SEED = 6
