/** Where the middle of the phone's own line stands in the status area (34 of 62 on an iPhone 17 Pro Max, 10 of 20 on an SE). */
export const CLOCK_LINE = 0.55
/** The height of the phone's own bar over the page (the clock, the island), CSS px: the safe area's top as laid out. */
export function safeTop(): number {
  const p = document.createElement('div')
  p.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden'
  document.body.append(p)
  const h = p.getBoundingClientRect().height
  p.remove()
  return h
}
