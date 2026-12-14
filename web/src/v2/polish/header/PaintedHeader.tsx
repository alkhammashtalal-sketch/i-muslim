// The painted header of the premium screens (relay/w1/topics/header-safe-area.md, Talal 13 Dec 21:14; B9 and, by the
// same component, B10, B11 and every premium screen after them): art/banner2.webp, its sky clear above, the crescent at
// the left and the sun at the right in the title's row, the roses in the two lower corners only, no lantern.
//   - Nothing painted under the clock, the island or the back button: the header is as tall as header-geometry.ts
//     bigHeight says for this screen's width and status area (the phone's safe-area-inset-top, read from the header's
//     own padding), so the painting's crescent, sun and roses all fall below the status area, the bar and 8 pt.
//   - Scrolling, it shrinks to the small header (118 under the status area), tied to the scroll and not a timer
//     (motion-premium.md §2): the big painting fades and is cut from below, never moved up into the status area; the
//     small one is the painting's middle, sky only, with moon.png and sun.png beside the title, 14 pt from it and never
//     within 64 pt of the edges. With «تقليل الحركة» the header stays big.
//   - «ضوء الوقت» over it (CLAUDE.md §8, add-on 0072-add283): SkyLight's head layer of the time.
// web/e2e/painted-header.spec.ts measures it on five screens against the fixed map; worker/test/painted-header.test.ts
// checks the map's arithmetic.
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { IconChevronBack } from '../../../components/Icons'
import { TimeLayer } from '../../daily/names/time-layers-lazy'
import type { Light } from '../../home/wcard/wcard-model'
import { reduced } from '../../motion/tokens'
import { BAR, bigHeight, SMALL, titleCentre } from './header-geometry'
import moon from './art/moon.png'
import sun from './art/sun.png'
import './painted-header.css'

type Props = {
  title: string
  titleLang?: string
  /** Beside the back button, at the bar's other end (a count, a tag). */
  pill?: ReactNode
  /** Above the title, in the title's row (a situation's medallion, B10): drawn big and shrinking with the header. */
  icon?: ReactNode
  /** In place of the back button, at the bar's start (B19 «اسأل»: the language's pill, no back). */
  lead?: ReactNode
  onBack?: () => void
  backLabel?: string
  light: Light
  rtl: boolean
}

export function PaintedHeader({ title, titleLang, pill, icon, lead, onBack, backLabel, light, rtl }: Props) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const scroller = (el.closest('.dt-screen') as HTMLElement | null) ?? el.parentElement
    let hd = 0
    let raf = 0
    let last = -1
    const shrink = () => {
      raf = 0
      const k = !scroller || hd <= 0 || reduced() ? 0 : Math.round(Math.min(1, Math.max(0, scroller.scrollTop / hd)) * 100) / 100
      if (k !== last) el.style.setProperty('--ph-k', String((last = k)))
    }
    const measure = () => {
      const w = el.clientWidth
      const safe = parseFloat(getComputedStyle(el).paddingTop) || 0
      const hb = bigHeight(w, safe)
      hd = Math.max(0, hb - (safe + SMALL))
      el.style.setProperty('--ph-safe', `${safe}px`)
      el.style.setProperty('--ph-hb', `${hb}px`)
      el.style.setProperty('--ph-hd', `${hd}px`)
      el.style.setProperty('--ph-ty', `${titleCentre(w, hb)}px`)
      el.style.setProperty('--ph-ts', `${safe + BAR + (SMALL - BAR) / 2}px`)
      el.dataset.hb = String(hb)
      el.dataset.safe = String(safe)
      last = -1
      shrink()
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(shrink)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('orientationchange', measure)
    scroller?.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      ro.disconnect()
      window.removeEventListener('orientationchange', measure)
      scroller?.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])
  return (
    <header ref={ref} className="ph" data-light={light} data-testid="painted-header" style={{ '--ph-k': 0 } as CSSProperties}>
      <div className="ph-big" aria-hidden="true" data-testid="ph-big" />
      <div className="ph-sky" aria-hidden="true" data-testid="ph-sky" />
      <TimeLayer part="head" light={light} rtl={rtl} />
      <div className="ph-bar">
        {lead ?? (
          <button type="button" className="ph-back" onClick={onBack} aria-label={backLabel} data-testid="ph-back">
            <IconChevronBack />
          </button>
        )}
        {pill}
      </div>
      <div className={icon ? 'ph-row has-icon' : 'ph-row'}>
        {icon && <span className="ph-medal">{icon}</span>}
        <img className="ph-ic ph-moon" src={moon} alt="" aria-hidden="true" data-testid="ph-moon" />
        <h1 className="ph-title" lang={titleLang} dir={titleLang === 'ar' ? 'rtl' : undefined}>
          {title}
        </h1>
        <img className="ph-ic" src={sun} alt="" aria-hidden="true" data-testid="ph-sun" />
      </div>
    </header>
  )
}
