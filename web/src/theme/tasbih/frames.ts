// The tasbih's own framed words and icons in «حبر», centred by their ink with the kit's (kit/frames.ts): the numbers and the
// ticks in the steps' circles. The count in the ring's middle is centred by its drawn letters, at the next frame of every
// tap (polish/tasbih/ring-ink.ts watchRing), as on the ornate page.
import type { InkAxes } from '../../v2/ink-centre'

export const TASBIH_FRAMES: Record<string, InkAxes> = {
  // (its number centres itself: kit/num.tsx)
  '.sb-step.is-done .sb-sc': 'both',
}
