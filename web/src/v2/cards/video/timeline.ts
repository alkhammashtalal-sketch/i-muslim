// «حفظ فيديو» (add-on 0072-add169 §٢): the video's timeline, with no drawing in it (worker/test/cards-video-0072-add169.test.ts).
//   - A vertical clip 1080 × 1920 at 30 frames a second that moves the fan itself: card after card, each about 3 s, the
//     set's own closing card last (the cards are the fan's, model.ts layoutDeck: the cover first, the closing card last).
//   - Each card held, then the fan's own turn to the next one (FAN in ../CardsSheet.tsx) in its last 0.6 s; the last card
//     of a clip held its whole 3 s. With «تقليل الحركة»: plain cuts, each card held its 3 s.
//   - No sound: the clip has one track, the picture (CLAUDE.md §11).
//   - No limit to the cards (add-on 0072-add162 §2): a set longer than 60 s is made as several clips, cut between cards,
//     as even as the cards allow, none over 60 s: Instagram's story clip is 3 to 60 s (Meta's Instagram Platform
//     reference, IG User Media, "Story videos": "60 seconds maximum",
//     https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media ).

export const VIDEO = {
  w: 1080,
  h: 1920,
  fps: 30,
  /** each card's time in the clip, its turn to the next one included */
  card: 3000,
  /** the turn to the next card, in the card's last part */
  turn: 600,
  /** a clip's longest (Meta: a story's video is 60 seconds at most) */
  clip: 60_000,
} as const

/** A run of frames: one card at rest (`at` its place in the set), or the fan turning from one card to the next, frame by
 *  frame (`from` to `from + 1`, eased). */
export type Step = { kind: 'hold'; at: number; frames: number } | { kind: 'turn'; from: number; frames: number }
export type Clip = { first: number; last: number; frames: number; ms: number; steps: Step[] }

const framesOf = (ms: number) => Math.round((ms * VIDEO.fps) / 1000)

/** How many clips a set of `n` cards takes, and the cards of each: as even as the cards allow, none over 60 s. */
export function clipRanges(n: number, per = Math.floor(VIDEO.clip / VIDEO.card)): { first: number; last: number }[] {
  if (n <= 0) return []
  const k = Math.ceil(n / per)
  const base = Math.floor(n / k)
  const extra = n % k
  const out: { first: number; last: number }[] = []
  let at = 0
  for (let i = 0; i < k; i++) {
    const len = base + (i < extra ? 1 : 0)
    out.push({ first: at, last: at + len - 1 })
    at += len
  }
  return out
}

/** The clips of a set of `n` cards: each card's 3 s, the turn in its last 0.6 s (none after a clip's last card, and none
 *  at all when `still`). */
export function timeline(n: number, still = false): Clip[] {
  const each = framesOf(VIDEO.card)
  const turn = still ? 0 : framesOf(VIDEO.turn)
  return clipRanges(n).map(({ first, last }) => {
    const steps: Step[] = []
    for (let i = first; i <= last; i++) {
      const end = i === last
      steps.push({ kind: 'hold', at: i, frames: end ? each : each - turn })
      if (!end && turn) steps.push({ kind: 'turn', from: i, frames: turn })
    }
    const frames = steps.reduce((a, s) => a + s.frames, 0)
    return { first, last, frames, ms: (frames * 1000) / VIDEO.fps, steps }
  })
}

/** The fan's own easing for a turn (its CSS cubic-bezier(.2,.8,.2,1)), solved for x = t. */
export function ease(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const [x1, y1, x2, y2] = [0.2, 0.8, 0.2, 1]
  const bx = (u: number) => 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u
  const by = (u: number) => 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u
  let lo = 0
  let hi = 1
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2
    if (bx(mid) < t) lo = mid
    else hi = mid
  }
  return by((lo + hi) / 2)
}

/** The fan's place (a card's index, fractional while it turns) at each frame of a step: a hold the card itself, a turn
 *  eased from one card to the next (its last frame just short of the next card, which the next hold shows at rest). */
export function placeAt(step: Step, frame: number): number {
  if (step.kind === 'hold') return step.at
  return step.from + ease((frame + 1) / (step.frames + 1))
}

/** The fan's place at each frame of a clip, in order. */
export const placesOf = (clip: Clip): number[] => clip.steps.flatMap((s) => Array.from({ length: s.frames }, (_, f) => placeAt(s, f)))

/** The frame after `f` for a recorder in real time, `ms` into the clip (`places.length`: the clip's end): the next one, or
 *  on a machine that paints fewer than 30 a second the one due now, those whose time has passed left out, so that each card
 *  still has its 3 s and a clip its 60 s at most. Never past a card's first frame at rest: every card is shown, however
 *  slow the machine. */
export function nextFrame(places: number[], f: number, ms: number): number {
  const rest = places.findIndex((p, i) => i > f && Number.isInteger(p) && p !== places[i - 1])
  return Math.min(Math.max(f + 1, Math.floor((ms * VIDEO.fps) / 1000)), rest < 0 ? places.length : rest)
}

/** The distinct pictures of a clip, in order, each with how many frames it lasts: a hold is one picture for all its
 *  frames, a turn one picture a frame. What the native writers are given (CardsVideo plugins). */
export function shotsOf(clip: Clip): { place: number; frames: number }[] {
  const out: { place: number; frames: number }[] = []
  for (const s of clip.steps) {
    if (s.kind === 'hold') out.push({ place: s.at, frames: s.frames })
    else for (let f = 0; f < s.frames; f++) out.push({ place: placeAt(s, f), frames: 1 })
  }
  return out
}
