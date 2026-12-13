// Which welcome is drawn (relay/w1/topics/welcome-premium.md, «التصميم القديم لا يُحذف»): the premium one (the garden,
// the palms, the pomegranate and the river, with the gilded cloud of the ayah drawn live) by default on this branch; the
// one before it (welcome-B5, the ayah ring painted round the shamsa, add257) kept whole and chosen at build time by
// VITE_WELCOME_DESIGN=b5. Nothing of B5 is removed: its painting, its places and its reference under the ring.
// B8 (relay/w1/topics/welcome-flower-arch.md; Talal 13 December 16:34–17:03): «القوس من الورد», the arch of flowers, chosen
// by VITE_WELCOME_DESIGN=flower until it is reviewed; then DEFAULT_DESIGN below is the one line that makes it the default.
export type WelcomeDesign = 'premium' | 'b5' | 'flower'

/** The design drawn when VITE_WELCOME_DESIGN names none: the one-line switch (B8 becomes the default only after review). */
export const DEFAULT_DESIGN: WelcomeDesign = 'premium'
const ASKED = import.meta.env.VITE_WELCOME_DESIGN
export const WELCOME_DESIGN: WelcomeDesign = import.meta.env.VITE_WELCOME_DESIGN === 'b5' ? 'b5' : ASKED === 'flower' || ASKED === 'premium' ? ASKED : DEFAULT_DESIGN

/** Each design's painting (1320 × 2857, lossless, its own pixels), the centre of its cream disc (a share of the painting)
 *  and the size of «مسلم» on it (of 440). */
export const DESIGNS = {
  // add257: welcome-B5, the disc measured from its pixels (chords of the cream disc, 0049 أ).
  b5: { src: '/art/welcome-B5.webp', disc: { x: 0.4992, y: 0.3592 }, name: 50 },
  // The premium painting (welcome-garden/build/painting-premium.png, lossless): the disc's edge against the flower ring
  // fitted as a circle (least squares over 360 rays): centre (660.5, 1145.4), radius 157.4 painting px. The medallion is
  // 0.86 of B5's, and «مسلم» with it (50 × 0.86).
  premium: { src: '/art/welcome-premium.webp', disc: { x: 660.5 / 1320, y: 1145.4 / 2857 }, name: 43 },
  // B8: the Gemini painting «القوس من الورد» (flower-arch/painting-flower-arch-chain.png, 1376 × 2978, Lanczos to 1320 × 2857,
  // lossless) with its chain above the lantern's hook taken out (design/welcome-flower/make-art.py), drawn on the phones
  // with a Dynamic Island, a notch or a punch hole in the middle, the chain then hung from it in code (./flower.ts); and the
  // rosette painting as it is (painting-flower-arch-rosette.png, the same) everywhere else. Their medallion is the
  // premium one's to 0.2 px (matched over its gold ring: −0.03, +0.20), so «مسلم» keeps its centre and size.
  flower: { src: '/art/welcome-flower.webp', disc: { x: 660.5 / 1320, y: 1145.4 / 2857 }, name: 43 },
} as const satisfies Record<WelcomeDesign, { src: string; disc: { x: number; y: number }; name: number }>

/** The ayah in the cloud for the screen reader: off. CLAUDE.md §11 («ممنوع أي تلاوة آلية لنص القرآن أبدًا») governs, as for
 *  the ring before it (add257 §2.4, decision 379): VoiceOver hears «مسلم» and the reference, never the ayah's words. The
 *  cloud is live text all the same (it follows the phone's text size, and is never cut). Turned on only by Talal. */
export const AYAH_FOR_SCREEN_READER = false
