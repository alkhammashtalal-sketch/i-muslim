// The welcome page while an occasion is shown (boards welcome-ramadan, welcome-fitr, welcome-adha; islamic-art-1224.md «الترحيب»,
// approved 24 December 12:03): the page Talal chose, as it is, and one layer on it. In Ramadan two lanterns hang from the foot of the
// ayah's cloud, beside the «مسلم» medallion, and the painting's own crescent is lit; on an Eid announced two of its stars, and the
// painting's sun. Nothing of the page moves, and nothing of this is in the launch screen, which is the page as it is all year: it comes
// in softly once the page is drawn (welcome.css .wl-drawn), as the pill and «ابدأ» do. Decoration only: hidden from the screen reader.
//   - The lanterns are the home's own (Hangings.tsx): 8 points clear of every letter, one lit after the other, at rest within 20 s;
//     still with reduced motion.
//   - The crescent and the sun: the painting's own gold brightened, with its light round it (design/occasions-art/make-lit.py), over
//     the drawing itself to the pixel; under the cloud and the language's pill, whose words stand on their own ground.
//   - On the painting's lapis the home's own colours were not seen as there (the art critic, 25 December): the lanterns' light came out
//     grey, so here it is amber and near the lamp; the stars' copper and the Adha's deep blue are the same drawings with the cloud's gold
//     and a lapis raised (make-lit.py wl-fitr, wl-adha); and the right lantern is the left one turned, so the page is even.
// Read lazily, only with VITE_OCC_LANTERNS and only while an occasion is shown (Welcome.tsx).
import { useMemo, type RefObject } from 'react'
import { CLOUD, CLOUD_UNIT, RIM, cloudShape } from '../welcome/cloud'
import Hangings from './Hangings'
import { SETS, type OccasionArt, type Pairs } from './model'
import { usePicture } from '../ornament/picture'
import adha from './art/wl-adha.webp'
import fitr from './art/wl-fitr.webp'
import moon from './art/wl-moon.webp'
import sun from './art/wl-sun.webp'

/** The painting's box in the page's own units, 440 across (welcome.css --u). */
const H = (440 * 2857) / 1320
/** Where the two lights lie on the painting, in its pixels: over the crescent and the sun as they are drawn. */
export const LIGHTS = { moon: { x: 194, y: 318, size: 380 }, sun: { x: 703, y: 285, size: 460 } } as const
/** The two centres (of 440), each side of the medallion, and how far down an ornament comes: a lantern to the medallion's foot; a star,
 *  which is wider, nearer the middle and less, so that its own middle is the medallion's and it covers none of the painting's stars
 *  (the two at x 48–55 and 385–390 beside it). */
export const HANG_X = { ramadan: [88, 352], eidFitr: [97, 343], eidAdha: [97, 343] } as const
export const HANG_FOOT = { ramadan: 436, eidFitr: 415, eidAdha: 415 } as const
/** The stars as they are on the painting's lapis. */
const HERE = { fitr1: fitr, adha1: adha } as const

/** The lowest of the cloud's gold rim at `x` (of 440): an ornament's ring hangs from it, its top under the rim by one, as the cloud is
 *  drawn over this layer. `k`: how much taller the painting is drawn than its own shape (Welcome.tsx artBox: 2% at the most, either way):
 *  this layer goes with it, and the cloud keeps its shape. */
export function rimAt(x: number, k = 1): number {
  const c = cloudShape()
  const at = (x * 3 - CLOUD.x * 1320) / CLOUD_UNIT
  const low = Math.max(...c.circles.filter((k) => Math.abs(at - k.x) < k.r).map((k) => k.y + Math.sqrt(k.r ** 2 - (at - k.x) ** 2)))
  return (CLOUD.y * 2857 + ((low + RIM) * CLOUD_UNIT) / k) / 3
}
export function welcomePairs(set: OccasionArt['set'], k = 1): Pairs {
  const x = HANG_X[set]
  return { inner: { art: SETS[set].inner, x, top: [rimAt(x[0], k) - 1, rimAt(x[1], k) - 1], bottom: HANG_FOOT[set] }, outer: null }
}

function Light({ eid }: { eid: boolean }) {
  const pic = usePicture()
  const at = eid ? LIGHTS.sun : LIGHTS.moon
  if (pic.gone) return null
  return <img className={`oa-lit${pic.seen}`} src={eid ? sun : moon} alt="" width={at.size / 3} height={at.size / 3} style={{ left: at.x / 3, top: at.y / 3 }} decoding="async" draggable={false} data-light={eid ? 'sun' : 'moon'} {...pic.on} />
}

/** `scene`: the painting's box, `height` how tall it is drawn; `u`: one of 440 in px. */
export default function WelcomeOccasion({ art, scene, u, height }: { art: OccasionArt; scene: RefObject<HTMLElement | null>; u: number; height: number }) {
  const k = height / (H * u)
  const pairs = useMemo(() => welcomePairs(art.set, k), [art.set, k])
  return (
    // (another occasion while the page stands is another layer, unseen until its own pictures have come)
    <div key={art.set} className="wl-occ" data-set={art.set} data-testid="welcome-occasion" aria-hidden="true" style={{ width: 440, height: H, transform: `scale(${u}, ${u * k})` }}>
      <Light eid={art.set !== 'ramadan'} />
      <Hangings art={art} scene={scene} scale={u} edge={rimAt} pairs={pairs} src={HERE} day="" gold={false} night />
    </div>
  )
}
