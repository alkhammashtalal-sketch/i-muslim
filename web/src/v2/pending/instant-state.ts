// «ترجمة فورية»: what each text's translation is doing now, shared by the button in the row (above the Arabic) and the
// result under the Arabic (InstantTranslate.tsx). In memory only; the finished lines are also kept by instant-cache.ts.
export type InstantState = { status: 'busy' | 'done' | 'failed'; lines: string[]; open: boolean }

const states = new Map<string, InstantState>()
const listeners = new Set<() => void>()
let version = 0

export const instantState = (key: string): InstantState | undefined => states.get(key)
export function setInstantState(key: string, s: InstantState | null) {
  if (s) states.set(key, s)
  else states.delete(key)
  version++
  for (const f of listeners) f()
}
/** For useSyncExternalStore: a number that changes with every state. */
export const instantVersion = () => version
export function onInstantState(f: () => void): () => void {
  listeners.add(f)
  return () => void listeners.delete(f)
}
/** For the tests. */
export function resetInstantStates() {
  states.clear()
  version++
}
