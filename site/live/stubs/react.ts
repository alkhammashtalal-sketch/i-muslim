// The live card imports corner-fit.ts for its pure parts (BOXES, fitsCorner, cornerTexts); its React hook is never
// called on the site, so React is not bundled. Any call is a mistake and says so.
const no = (name: string) => () => {
  throw new Error(`site/live: React's ${name} is not available on the site`)
}
export const useLayoutEffect = no('useLayoutEffect')
export const useEffect = no('useEffect')
export const useState = no('useState')
export const useSyncExternalStore = no('useSyncExternalStore')
export default {}
