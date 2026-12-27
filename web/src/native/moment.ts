// What a plan of the alerts may wait for from the network (the review of 27 Dec, iPhone): a moment in all. Until then the
// server's Hijri file and the adhan's files are the newest; after it the plan goes by what the phone holds, and an answer
// that comes later plans once more when it says something else. «لا شيء عند الإقلاع ينتظر الشبكة» (CLAUDE.md).
export const MOMENT_MS = 1500

/** One plan's patience: `read` if it comes before the moment is over, else `held()`; `again` is called when `read` comes
 *  later and is `news` beside what was taken. A read that never comes, or fails, changes nothing. */
export function inAMoment(again: () => void, ms = MOMENT_MS) {
  const over = new Promise<null>((r) => setTimeout(() => r(null), ms))
  return async <T,>(read: Promise<T>, held: () => T | Promise<T>, news: (late: T, had: T) => boolean): Promise<T> => {
    const got = await Promise.race([read.then((v) => ({ v })), over])
    if (got) return got.v
    const had = await held()
    void read.then((late) => news(late, had) && again()).catch(() => undefined)
    return had
  }
}
