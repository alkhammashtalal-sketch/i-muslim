// What the app calls and Safari 15.0–15.3 lacks (the iPhone app's target is iOS 15.0): Array/String .at came in 15.4 with
// findLast and findLastIndex. Android's build takes its own from core-js (vite.config.ts); the iPhone's has none. Run
// before anything else of the app (main-native.tsx); each does nothing where the engine has its own.
const add = (proto: object, name: string, value: unknown) => {
  if (!(name in proto)) Object.defineProperty(proto, name, { value, writable: true, configurable: true })
}
function at(this: ArrayLike<unknown>, n: number) {
  const i = Math.trunc(n) || 0
  return this[i < 0 ? this.length + i : i]
}
function findLastIndex(this: ArrayLike<unknown>, f: (v: unknown, i: number, a: unknown) => unknown, self?: unknown) {
  for (let i = this.length - 1; i >= 0; i--) if (f.call(self, this[i], i, this)) return i
  return -1
}
function findLast(this: ArrayLike<unknown>, f: (v: unknown, i: number, a: unknown) => unknown, self?: unknown) {
  const i = findLastIndex.call(this, f, self)
  return i < 0 ? undefined : this[i]
}
export function oldEngine(array: object = Array.prototype, string: object = String.prototype) {
  add(array, 'at', at)
  add(string, 'at', at)
  add(array, 'findLastIndex', findLastIndex)
  add(array, 'findLast', findLast)
}
oldEngine()
