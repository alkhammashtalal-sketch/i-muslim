// A component or a hook kept alive in a unit, where there is no document: React's own hooks answered here with their state kept
// between drawings, so what the server's renderer cannot show is seen (a memo that goes stale, an answer that comes after the
// language has changed, a wait). `draw` runs the function again until nothing it set is left; `end` takes its effects off.
type Cell = { v?: unknown; d?: readonly unknown[]; off?: void | (() => void); set?: (n: unknown) => void }
const same = (a?: readonly unknown[], b?: readonly unknown[]) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]))

export function alive(react: object) {
  const R = (react as Record<string, { H: unknown }>).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE
  const cells: Cell[] = []
  const contexts = new Map<unknown, unknown>()
  let at = 0
  let dirty = false
  let due: (() => void)[] = []
  const next = () => (cells[at++] ??= {})
  const memo = (f: () => unknown, d?: readonly unknown[]) => {
    const c = next()
    if (!same(c.d, d)) Object.assign(c, { v: f(), d })
    return c.v
  }
  const effect = (f: () => void | (() => void), d?: readonly unknown[]) => {
    const c = next()
    if (same(c.d, d)) return
    c.d = d
    due.push(() => {
      c.off?.()
      c.off = f()
    })
  }
  const hooks = {
    useContext: (c: { _currentValue: unknown }) => (contexts.has(c) ? contexts.get(c) : c._currentValue),
    useState: (init: unknown) => {
      const c = next()
      if (!c.set) {
        c.v = typeof init === 'function' ? (init as () => unknown)() : init
        c.set = (n) => {
          const v = typeof n === 'function' ? (n as (v: unknown) => unknown)(c.v) : n
          if (!Object.is(v, c.v)) dirty = true
          c.v = v
        }
      }
      return [c.v, c.set]
    },
    useRef: (v: unknown) => (next().v ??= { current: v }),
    useId: () => (next().v ??= `:id${at}:`),
    useMemo: memo,
    useCallback: (f: unknown, d?: readonly unknown[]) => memo(() => f, d),
    useEffect: effect,
    useLayoutEffect: effect,
    useSyncExternalStore: (subscribe: (f: () => void) => () => void, get: () => unknown) => {
      effect(() => subscribe(() => void (dirty = true)), [subscribe])
      return get()
    },
  }
  return {
    give: (context: unknown, value: unknown) => void contexts.set(context, value),
    draw<T>(use: () => T): T {
      for (let n = 0; n < 50; n++) {
        dirty = false
        at = 0
        const was = R.H
        R.H = hooks
        let out: T
        try {
          out = use()
        } finally {
          R.H = was
        }
        const run = due
        due = []
        for (const f of run) f()
        if (!dirty) return out
      }
      throw new Error('it never comes to rest')
    },
    end: () => cells.forEach((c) => c.off?.()),
  }
}
