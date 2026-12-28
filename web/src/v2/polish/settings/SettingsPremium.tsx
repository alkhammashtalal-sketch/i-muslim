// «الإعدادات» in the premium design, with its search (relay/w1/topics/settings-premium.md B21 and its addendum 15 Dec
// 02:40, approved by Talal 01:55 «موافق» on version 2, the visual cards; the board design-audit/settings/
// settings-board-v2.jpg, final-v2-settings.png and final-search.png). Read only in a build with VITE_POLISH_SETTINGS=on
// (App.tsx), in place of components/Sheets.tsx SettingsSheet, with the very same props; off, nothing of it is built.
//
// Nothing is removed (the topic's «لا يتغيّر ولا يُحذف»): every element of SettingsSheet is here, each with its own
// texts, its own component and its own isNative() rule:
//   - the search (new), then «عام» with the language first (Talal, 1 November 12:31) and a world language's settings;
//   - the three visual cards: «مظهر يومك» (the chosen design drawn live, with ✓, its name and «الافتراضي»; «صمّم صفحتك»
//     with the entry card's two tilted pages, opening the builder; «كل التصاميم» opening the whole page as it was:
//     LookSettings untouched, in its own sheet), «أيقونة التطبيق» (AppIconSettings' own grid, the iPhone only) and «حجم
//     الخط» (welcomeSub at the chosen size over the three steps, the middle «حسب إعداد الجوال» wider);
//   - then the groups: «التنبيهات» (AlertSettings' alerts and FajrAlarmSettings), «التذكيرات» (AlertSettings' reminders),
//     «مصادر الإجابة» (the two pins with PinSheet, the simple explanation, «المسلم الجديد»'s entry), «التلاوة» (the reciter
//     with ReciterAvatar's photo, the downloads), «بياناتك» (BackupSettings, EraseSettings, «وعدنا»), «عن مسلم» (sources
//     and thanks, privacy ↗, contact ↗, about, the web's install, «مسح المحادثة» in the warning colour), the demo and the
//     version line.
// The look (board v2): the lapis painted header (PaintedHeader, nothing under the clock or the island) with the back
// button that closes; one paper box a group, thin gold rules between rows, each row's icon in a lapis square of 34 with
// a gold line; by night the lapis sky and its stars, the boxes lit paper (CLAUDE.md §8 «ضوء الوقت»).
// The search (settings-search.ts): local only. Its results are the same rows, the group's name over each and the match in
// gold, and a tap does what the row itself does: the row's own function for the page's rows (the same `act`), and for
// the rows drawn by the device's components (alerts, reminders, the icon, the data, a world language) a tap on that very
// control, kept in the page behind the results; a row with no single control (a choice of several) is shown in its place.
// Motion (motion-premium.md on the tokens, CLAUDE.md §11's 200 ms): the page comes in from the side the language reads
// from; a press sinks to 0.97; with «تقليل الحركة» a fade or nothing.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import type { SettingsSheet } from '../../../components/Sheets'
import { Sheet } from '../../../components/Sheet'
import { langMeta, useI18n, type Strings } from '../../../i18n'
import type { Lang } from '../../../../../shared/api'
import { WorldSettings } from '../../../anylang/WorldSettings'
import { worldLang } from '../../../../../shared/world-langs'
import { isNative } from '../../../native/platform'
import { OVER, useClockOver } from '../../../native/status-bar'
import { AlertSettings } from '../../../native/AlertSettings'
import { AppIconSettings } from '../../../native/AppIconSettings'
import { FajrAlarmSettings } from '../../../native/FajrAlarmSettings'
import { ALERT_TEXT } from '../../../native/alert-strings'
import { APP_ICON_TEXT } from '../../../native/app-icon-strings'
import { BackupSettings } from '../../../storage/BackupSettings'
import { EraseSettings } from '../../../storage/EraseSettings'
import { BACKUP_TEXT } from '../../../storage/backup-strings'
import { OurPromise } from '../../../trust/OurPromise'
import { PROMISE } from '../../../trust/promise-strings'
import { AdhkarHapticsRow } from '../../daily/adhkar/focus/settings-entry'
import type { FontSize } from '../../../settings'
import { fmt, numFmt } from '../../../quran/format'
import { numberLocale } from '../../../i18n/digits'
import { RECITERS, reciterLabel, useReciter, type Reciter } from '../../../quran/recitation'
import { RECITATION } from '../../../quran/recitation-strings'
import { DOWNLOADS } from '../../../quran/download-strings'
import { downloadedBytes, formatBytes, useDownloads } from '../../../quran/downloads'
import { IconChevronEnd, IconPin } from '../../answer/icons'
import { useSources, type PinType } from '../../answer/pins'
import { PinSheet } from '../../answer/SourceSheets'
import { ANSWER } from '../../answer/strings'
import { nativeName } from '../../lang/served'
import { ReciterAvatar } from '../../reading/ReciterAvatar'
import { SOURCES_UI } from '../../sources/strings'
import { sitePage } from '../../site/links'
import { SITE_LINKS } from '../../site/strings'
import { NM_ENTRY } from '../../../starter/new-muslim/entry'
import { NM_PATH } from '../../../starter/new-muslim/route'
import { openToday } from '../../daily/Screen'
import { plural } from '../../daily/format'
import { useDaySky } from '../../daily/day-clock'
import { TimeLayer } from '../../daily/names/time-layers-lazy'
import { lightOf } from '../../home/wcard/wcard-model'
import { LookSettings } from '../../home/sky/LookSettings'
import { HOME_LOOKS, homeLookOf, isNewLook, lookHistoryOf, qiblaOf, variantSkins, type HomeLook } from '../../home/sky/look'
import { SKY_TEXT, lookName } from '../../home/sky/strings'
import { builderText } from '../../home/builder/strings'
import { DEFAULTS, defOf, designOf } from '../../home/builder/model'
import { Thumb, ThumbFactory } from '../../home/builder/Thumbs'
import { lookOf } from '../../home/sections/registry'
import { feel } from '../../daily/adhkar/focus/haptics'
import { reduced } from '../../motion/tokens'
import type { InkAxes } from '../../ink-centre'
import { PaintedHeader } from '../header/PaintedHeader'
import { stopUp } from '../../../components/Sheet'
import { useInk } from '../../in-style'
import { Ico, type SpIcon } from './icons'
import { pieces, searchRows, type Hit, type Ranges, type SearchRow } from './settings-search'
import type { InkSearch } from '../../../theme/ink-search'
import type * as SettingsSkin from '../../../theme/settings/skin'
import { SETTINGS_PREMIUM_TEXT } from './strings-settings-premium'
import '../../motion/motion.css'
import './settings-premium.css'

type Props = ComponentProps<typeof SettingsSheet>

/** A row of the page: what the search reads (SearchRow), its icon and end, and what a tap does. */
export type SpRow = SearchRow & {
  icon: SpIcon
  end: 'chev' | 'ext' | 'switch' | 'none'
  on?: boolean
  danger?: boolean
  /** an outside link: the row is that link */
  href?: string
  act?: () => void
  /** the value drawn (the reciter's photo with his name); `value` is its text */
  valueNode?: ReactNode
  testid?: string
  disabled?: boolean
  /** shown by the search only (a design's name), never as a row of the page */
  searchOnly?: boolean
  /** a row that unfolds its content under it (`controls`, the panel's id): open or not, and the open alone, which its
   *  result calls before showing the row with what it opened (the search closed) */
  expanded?: boolean
  controls?: string
  open?: () => void
  /** the value's language, drawn in its own <bdi lang> (the language row's name of the language, as SettingsSheet) */
  valueLang?: string
  /** the tap opens a sheet (aria-haspopup, as SettingsSheet's pin rows) */
  popup?: 'dialog'
}

/** The frames centred by their ink (ink-nudge.ts; CLAUDE.md §8, Talal 3 Dec 09:43). */
export const SP_FRAMES: Record<string, InkAxes> = {
  '.sp-ic': 'both',
  '.sp-seg button': 'both',
  '.sp-pill': 'both',
  '.sp-link': 'both',
  '.sp-ck': 'both',
  '.sp-sug': 'both',
  '.sp-clear': 'both',
  '.ph-back': 'both',
}

/** What the night's stars keep clear of entire. */
const WHOLE = '.sp-box, .sp-card, .sp-search, .sp-v2, .v2-set-section'

/** The icon of a row drawn by a device component, by its control's or its label's id (the rest take their group's). */
// «احفظ أسئلتي الأخيرة» and «أعد السؤال تلقائيًا» (B19 «اسأل»), as SettingsSheet loads them: in a build with
// VITE_POLISH_ASK=on only, lazily; off, dead code and no chunk.
const AskSettings = import.meta.env.VITE_POLISH_ASK === 'on' ? lazy(() => import('../ask/AskSettings')) : null
// «منبّه السحور» and «ضبط التاريخ الهجري» (Ramadan 1.4.0), as SettingsSheet loads them.
const SuhoorSettings = lazy(() => import('../../../native/SuhoorSettings'))
const HijriSettings = lazy(() => import('../../daily/HijriAdjust'))
// «نمط التصميم» and «المظهر» («حبر», relay/w1/topics/settings-premium.md, addendum 15 Dec 07:05): in «عام» after the
// language, before the three cards, in a build with VITE_THEME_INK=on only, lazily (theme/StyleSettings.tsx, the same
// block as the old sheet's); off, dead code and no chunk. The search's words for its two rows come with it
// (theme/ink-search.ts), read as the choice changes.
const StyleSettings = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../../theme/StyleSettings')) : null
type InkSearchMod = { inkSearch: (lang: Lang) => InkSearch; onStylePrefs: (f: () => void) => () => void }
function useInkSearchOn(lang: Lang) {
  const [mod, setMod] = useState<InkSearchMod | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let off = () => undefined as void
    let live = true
    void (import.meta.env.VITE_THEME_INK === 'on' ? import('../../../theme/ink-search') : Promise.resolve(null)).then(
      (m) => {
        if (!m || !live) return
        setMod(m)
        off = m.onStylePrefs(() => setTick((n) => n + 1))
      },
      () => undefined,
    )
    return () => {
      live = false
      off()
    }
  }, [])
  return useMemo(() => (mod ? mod.inkSearch(lang) : null), [mod, lang, tick])
}
const useInkSearch: (lang: Lang) => InkSearch | null = import.meta.env.VITE_THEME_INK === 'on' ? useInkSearchOn : () => null

// The page's dress in «حبر» (theme/settings/skin.tsx, the board settings.png), in a build with VITE_THEME_INK=on only: read
// while the style is «حبر» (undefined till it comes), null in «مزخرف», and where it could not be read. The page keeps its
// elements as the style is changed in it, so nothing opened, written or searched is lost.
type Skin = typeof SettingsSkin
function useSkinOn(): Skin | null | undefined {
  const inked = useInk()
  const [skin, setSkin] = useState<Skin | null>()
  useEffect(() => {
    if (!inked || skin) return
    let live = true
    void (import.meta.env.VITE_THEME_INK === 'on' ? import('../../../theme/settings/skin') : Promise.reject(new Error())).then(
      (m) => live && setSkin(m),
      () => live && setSkin(null),
    )
    return () => {
      live = false
    }
  }, [inked, skin])
  return inked ? skin : null
}
const useSkin: () => Skin | null | undefined = import.meta.env.VITE_THEME_INK === 'on' ? useSkinOn : () => null

const SCAN_ICONS: Record<string, SpIcon> = {
  'ak-set-keep': 'save',
  'ak-set-retry': 'restore',
  'alert-sound': 'bell',
  'adhan-section': 'bell',
  'adhan-always': 'bell',
  'alert-ts': 'bolt',
  'alert-pre': 'bell',
  'alarm-fajr': 'alarm',
  'alarm-sound': 'alarm',
  'suhoor-on': 'alarm',
  'set-hijri-row': 'calendar',
  'alert-morning': 'sun',
  'alert-evening': 'moon',
  'alert-friday': 'kahf',
  'alert-fastBid': 'fast',
  'alert-fastMonThu': 'fast',
  'alert-nameDay': 'name',
  'alert-wird': 'book',
  'alert-occasions': 'calendar',
  'alert-story': 'leaf',
  'sync-icloud': 'cloud',
  'backup-save': 'save',
  'backup-restore': 'restore',
  'erase-open': 'trash',
  'anylang-support': 'lang',
  'anylang-report': 'mail',
}

export function SettingsPremium({ open, onClose, settings, update, onClear, onSources, onAbout, onInstall, onLanguage, onReciters, onDownloads, onDemo, onBuild, thumbPage }: Props) {
  const { t, lang } = useI18n()
  const S = SETTINGS_PREMIUM_TEXT[lang] ?? SETTINGS_PREMIUM_TEXT.ar
  const a = ANSWER[lang]
  const sky = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const b = builderText(lang)
  const rtl = langMeta(lang).dir === 'rtl'
  const light = lightOf(useDaySky().state)
  const reciter = useReciter()
  useDownloads() // the size of «التنزيلات» stays current
  const pins = useSources().pins
  const [pinFor, setPinFor] = useState<PinType | null>(null)
  const [lookOpen, setLookOpen] = useState(false)
  const [q, setQ] = useState('')
  const native = isNative()

  const dialog = useRef<HTMLDialogElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // the page opens once its dress is in; «حبر» chosen in the open page: the dress it has stays till the other has come
  const dress = useSkin()
  const shown = useRef(false)
  const skin = dress === undefined && shown.current ? null : dress
  // the phone's clock over the painted head, by day too, whatever page is under this one («حبر» speaks for its own,
  // theme/ink-runtime.ts); only while it is open: once opened it is kept (App.tsx OnceOpened), and closed it is over nothing
  useClockOver(open && skin === null ? 'night' : null, OVER.layer, light === 'night' ? 'night' : 'paper')
  const ready = skin !== undefined
  // in «حبر» what scrolls is the page's main, under its head; the place is kept as the style changes, the card just pressed
  // still under the finger
  const place = useRef(0)
  const held = useRef<{ card: Element; top: number } | null>(null)
  const scrolls = useCallback(() => (skin === null ? scroller.current : (scroller.current?.querySelector<HTMLElement>('.sp-main') ?? null)), [skin])
  const scrollsNow = useRef(scrolls)
  useLayoutEffect(() => {
    scrollsNow.current = scrolls
    if (!open) place.current = 0
    const el = scrolls()
    if (!open || !el) return
    el.scrollTop = place.current
    if (held.current?.card.isConnected) el.scrollTop += held.current.card.getBoundingClientRect().top - held.current.top
    held.current = null
    return skin?.follow(el)
  }, [open, scrolls, skin])
  const list = useRef<HTMLDivElement>(null)
  const openRef = useRef(open)
  // the dialog, as Sheet.tsx opens and closes its own: the page takes the focus, Esc closes it, a nested sheet's close
  // event is its own
  useEffect(() => {
    openRef.current = open
    const d = dialog.current
    if (!d) return
    if (open && ready && !d.open) {
      d.showModal()
      d.focus({ preventScroll: true })
    }
    if (!open && d.open) d.close()
    shown.current = d.open
    if (!open) {
      setQ('')
      setLookOpen(false)
      setSoundOpen(false)
    }
  }, [open, ready])

  // every framed word and icon centred by its ink, read lazily once the page is drawn (PremiumPage.tsx's way)
  useEffect(() => {
    const el = scroller.current
    if (!open || !el) return
    let alive = true
    let stop: (() => void) | undefined
    const frames = skin ? skin.SETTINGS_FRAMES : SP_FRAMES
    void import('../../ink-nudge').then((m) => {
      if (alive) stop = m.watchNudge(el, frames)
    })
    return () => {
      alive = false
      stop?.()
      // the page stays as a style is chosen in it, and the other dress has other frames: one that is not among them would keep the padding
      // this one's words were moved by
      for (const sel of Object.keys(frames))
        for (const n of el.querySelectorAll<HTMLElement>(sel.replace('.sp-inked ', '')))
          for (const x of [n, ...n.children] as HTMLElement[]) {
            x.style.padding = ''
            x.style.translate = ''
          }
    }
  }, [open, skin])

  const look = homeLookOf(settings.look)
  const mineOn = !!settings.mineOn && !!settings.mine
  const fontLabel = (f: FontSize) => (f === 'md' ? a.setFontPhone : f === 'sm' ? t.fontSmall : t.fontLarge)

  /** The look's whole page, and a design in it brought into view and focused. */
  const openLook = useCallback((id?: HomeLook) => {
    setLookOpen(true)
    if (id)
      window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>(`[data-testid="home-look-${id}"]`)
        el?.scrollIntoView({ block: 'center', inline: 'center' })
        el?.focus({ preventScroll: true })
      }, 80)
  }, [])

  // ── the page's own rows, by group: drawn from these and searched in these, so a result's tap is the row's own ──
  const groups = useMemo(() => groupsOf(lang, t), [lang, t])
  // «صوت تنبيه الصلاة»: one row with the chosen sound's name, unfolding the sounds and the adhan's own settings under it
  // (AlertSettings part="sound", mounted folded, so the search reads its rows and its effects run as before)
  const [soundOpen, setSoundOpen] = useState(false)
  const [soundValue, setSoundValue] = useState<string>()
  // the adhan's note under the row only where the adhan is offered (AlertSettings: offered.includes('adhan')), and once:
  // the panel's own copy is not drawn (settings-premium.css, alert-adhan-note)
  const [adhanOffered, setAdhanOffered] = useState(false)
  const soundPanel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const p = soundPanel.current
    if (!open || !p) return
    const read = () => {
      setSoundValue(p.querySelector('.sound-rows [role=radio][aria-checked="true"]')?.textContent?.trim() || undefined)
      setAdhanOffered(!!p.querySelector('[data-testid="alert-sound-adhan"]'))
    }
    read()
    if (typeof MutationObserver !== 'function') return
    const mo = new MutationObserver(read)
    mo.observe(p, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked'] })
    return () => mo.disconnect()
  }, [open, native])
  const sound = useMemo(() => ({ value: soundValue, adhan: adhanOffered, open: soundOpen, toggle: () => setSoundOpen((o) => !o), show: () => setSoundOpen(true) }), [soundValue, adhanOffered, soundOpen])
  const ink = useInkSearch(lang)
  const rows = useMemo(
    () => buildRows({ lang, t, settings, pins, reciter, native, openLook, setPinFor, update, onLanguage, onBuild, onReciters, onDownloads, onSources, onAbout, onInstall, onClear, onDemo, onClose, sound, ink }),
    [lang, t, settings, pins, reciter, native, openLook, update, onLanguage, onBuild, onReciters, onDownloads, onSources, onAbout, onInstall, onClear, onDemo, onClose, sound, ink],
  )

  /** A row of the page brought into view, focused, and lit for a moment: a result with no single control, or (opened)
   *  one whose button opens its content in place (a panel, a check, «احذف نشاطي»'s confirmation), pressed behind the
   *  results: the search is closed, so the list shows again, and the row with what it opened is brought below the
   *  header, whole where it fits, from its top where it does not. */
  const reveal = useCallback((el: Element | null, opened?: boolean) => {
    setQ('')
    window.setTimeout(() => {
      if (!(el instanceof HTMLElement)) return
      const behavior: ScrollBehavior = reduced() ? 'auto' : 'smooth'
      const sc = scrollsNow.current()
      if (opened && sc) {
        const ctl = el.matches('[aria-controls]') ? el : el.querySelector('[aria-controls]')
        const box = ctl ? document.getElementById(ctl.getAttribute('aria-controls')!) : null
        const head = sc.querySelector('.ph')?.getBoundingClientRect().bottom ?? (sc === scroller.current ? 0 : sc.getBoundingClientRect().top)
        const r = el.getBoundingClientRect()
        const top = r.top
        const bottom = Math.max(r.bottom, box?.getBoundingClientRect().bottom ?? 0)
        const room = sc.getBoundingClientRect().bottom - head
        sc.scrollBy({ top: bottom - top <= room - 24 ? top - head - (room - (bottom - top)) / 2 : top - head - 12, behavior })
      } else el.scrollIntoView({ block: 'center', behavior })
      // the opened content keeps the focus its component gave it; else the row's control takes it
      if (!opened || !list.current?.contains(document.activeElement)) {
        const f = el.matches('button, a, select, input, [tabindex]') ? el : el.querySelector<HTMLElement>('[role=radio][aria-checked=true], button, select, input, a')
        f?.focus({ preventScroll: true })
      }
      // a brief light on the row shown, then gone: after its 1.4 s animation, or with less motion a still ring for 1.5 s
      // (each reveal its own: an earlier one's timer leaves a newer light alone)
      el.classList.remove('sp-flash')
      void el.offsetWidth
      el.classList.add('sp-flash')
      const mark = String(Date.now() + Math.random())
      el.dataset.spFlash = mark
      window.setTimeout(() => {
        if (el.dataset.spFlash !== mark) return
        el.classList.remove('sp-flash')
        delete el.dataset.spFlash
      }, 1500)
    }, 60)
  }, [])

  // ── the search ──
  const [tick, setTick] = useState(0)
  const [hits, setHits] = useState<Hit<SpRow>[]>([])
  useLayoutEffect(() => {
    if (!q.trim()) return setHits([])
    const root = list.current
    const found: SpRow[] = []
    // the rows in the page's order: the page's own by their key, the device components' read from their markup
    if (root)
      for (const el of root.querySelectorAll<HTMLElement>('[data-sp-key], [data-sp-scan]')) {
        const key = el.dataset.spKey
        if (key) {
          const row = rows[key]
          if (row) found.push(row)
          if (key === 'look') for (const k of ['build', 'look-mine', ...HOME_LOOKS.map((id) => `look-${id}`)]) if (rows[k]) found.push(rows[k])
        } else {
          // the rows of a folded panel: their result unfolds it, then does what the row does
          const fold = el.hasAttribute('data-sp-fold')
          for (const r of scanRows(el, root, reveal)) {
            // the panel's own title row repeats the row that unfolds it: found once, as that row
            if (fold && !r.sub && !r.value && found.some((f) => f.group === r.group && f.title === r.title)) continue
            found.push(fold ? { ...r, act: () => (setSoundOpen(true), window.setTimeout(() => r.act?.(), 0)) } : r)
          }
        }
      }
    setHits(searchRows(found, q))
  }, [q, rows, tick, reveal])
  // while searching, the device components' rows follow their state (a switch turned from a result)
  useEffect(() => {
    const root = list.current
    if (!q.trim() || !root || typeof MutationObserver !== 'function') return
    let raf = 0
    const mo = new MutationObserver(() => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), setTick((n) => n + 1)))
    })
    mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked', 'disabled'], characterData: true })
    return () => {
      mo.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [q])
  // The device components' rows named by their label's id (data-sp-ic), for their icon in the CSS: the rows come and go
  // with their state (a panel opened, the device's answer), so each change of the list tags them again. An attribute
  // selector, not :has(), which WebView 74 and Safari before 15.4 do not read.
  useEffect(() => {
    const root = list.current
    if (!open || !root) return
    const tag = () => {
      // a group opening with a row and the line under it: drawn as one row of the board (title, line, icon and switch
      // centred on both), settings-premium.css [data-sp-pair]
      for (const g of root.querySelectorAll<HTMLElement>('.sp-dev .v2-set-group')) {
        const [a, b] = [g.children[0], g.children[1]]
        const pair = !!a?.matches('.row:not(.row-seg-only)') && !!b?.matches('.v2-set-hint')
        if (pair !== g.hasAttribute('data-sp-pair')) g.toggleAttribute('data-sp-pair', pair)
        // a group with a line after it: the hairline goes under the line, settings-ink.css [data-sp-noted]
        const noted = !pair && !!g.lastElementChild?.matches('.row, .v2-set-row') && !!g.nextElementSibling?.matches('.v2-set-hint')
        if (noted !== g.hasAttribute('data-sp-noted')) g.toggleAttribute('data-sp-noted', noted)
      }
      for (const l of root.querySelectorAll<HTMLElement>('.sp-dev .row-label[id]')) {
        const row = l.closest<HTMLElement>('.row')
        // a label's id made by useId («:r1:-k») is not a name: its switch's testid is
        const id = /^[a-z]/i.test(l.id) ? l.id : row?.querySelector<HTMLElement>('[role=switch][data-testid]')?.dataset.testid
        if (row && id && row.dataset.spIc !== id) row.dataset.spIc = id
      }
    }
    const page = root.closest<HTMLElement>('.sp-main') ?? root // the results' rows with the list's
    const fit = () => {
      // What does not fit whole beside its neighbour in this language, width and text size goes under it, there alone:
      // a row's value under its title, the four app icons two and two ([data-sp-under]). All let go first, then all
      // measured, then set: one layout, nothing painted between.
      const sc = scrollsNow.current()
      const top = sc?.scrollTop ?? 0
      const all = [...page.querySelectorAll<HTMLElement>('.sp-row, .v2-appicons')]
      for (const e of all) e.removeAttribute('data-sp-under')
      for (const e of all.filter(spills)) e.setAttribute('data-sp-under', '')
      // the page was shorter while it was measured: at its foot the browser moved the reader up by as much
      if (sc && sc.scrollTop !== top) sc.scrollTop = top
    }
    tag()
    fit()
    let raf = 0
    const again = () => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), fit()))
    }
    const mo = typeof MutationObserver === 'function' ? new MutationObserver(() => (tag(), again())) : null
    mo?.observe(page, { subtree: true, childList: true, characterData: true })
    // the text size chosen here, a turned phone, the letters arriving: each changes the list's own box
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(again) : null
    ro?.observe(root)
    // a face that comes late widens a word without a change of the list's own box
    document.fonts?.addEventListener?.('loadingdone', again)
    return () => {
      document.fonts?.removeEventListener?.('loadingdone', again)
      mo?.disconnect()
      ro?.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [open])
  const searching = q.trim() !== ''
  /** The suggested words that find a row on this device, as tappable words. */
  const suggestions = useMemo(() => {
    if (!searching || hits.length) return []
    const root = list.current
    const all: SpRow[] = Object.values(rows)
    if (root) for (const el of root.querySelectorAll<HTMLElement>('[data-sp-scan]')) all.push(...scanRows(el, root, reveal))
    return S.suggest.filter((w) => searchRows(all, w).length > 0)
  }, [searching, hits.length, rows, S, reveal])

  const close = () => {
    setQ('')
    onClose()
  }

  const row = (key: string) => {
    const r = rows[key]
    return r ? rowEl(r) : null
  }

  const bigPic = (w: number, h: number) =>
    mineOn ? (
      <Thumb def={defOf(designOf(settings.mine!) ?? DEFAULTS.paper)} section="page" lang={lang} w={w} h={h} />
    ) : isNewLook(look) ? (
      <Thumb def={lookOf(look, variantSkins(look, settings.arch, settings.crest))} section="page" lang={lang} w={w} h={h} />
    ) : (
      <img src={`/sky/thumb-${look}.webp`} alt="" width={w} height={h} draggable={false} decoding="async" />
    )

  return (
    <dialog
      ref={dialog}
      // the ornate style's root (settings-premium.css, every rule under it): a sibling style takes its own root here
      className={skin === null ? 'sp-dialog sp-ornate' : 'sp-dialog sp-inked'}
      tabIndex={-1}
      aria-label={t.settings}
      data-testid="settings-premium"
      onClose={(e) => {
        if (e.target === dialog.current && openRef.current) close()
      }}
      onTouchStart={stopUp}
      onTouchMove={stopUp}
      onTouchEnd={stopUp}
      onPointerDown={stopUp}
      onPointerMove={stopUp}
      onPointerUp={stopUp}
    >
      {open && (
        <div
          ref={scroller}
          className="sp"
          data-light={light}
          style={{ '--sp-in': `${rtl ? -24 : 24}px` } as CSSProperties}
          onScrollCapture={(e) => {
            if (e.target === scrolls()) place.current = (e.target as HTMLElement).scrollTop
          }}
          onClickCapture={(e) => {
            const card = e.target instanceof Element ? e.target.closest('[data-style-choice]') : null
            held.current = card && { card, top: card.getBoundingClientRect().top }
          }}
          onClick={(e: SyntheticEvent) => {
            if (e.target instanceof Element && e.target.closest('.sp-row, .sp-press, .ph-back, .sp-seg button, .v2-appicon')) feel('tap')
          }}
        >
          {/* the drawings of the live previews, made outside the page, one at a time (Thumbs.tsx); the look's whole page
              draws its own while it is open */}
          {thumbPage && !lookOpen && createPortal(<ThumbFactory page={thumbPage} />, document.body)}
          {skin === null && <TimeLayer part="paper" light={light} rtl={rtl} sticky />}
          {skin === null ? <PaintedHeader title={t.settings} light={light} rtl={rtl} backLabel={t.close} onBack={close} /> : skin && <skin.Head title={t.settings} backLabel={t.close} onBack={close} />}
          <main className="sp-main">
            {skin === null && light === 'night' && <TimeLayer part="stars" whole={WHOLE} />}
            <div className="sp-search" role="search">
              <Ico name="search" size={18} className="sp-search-ic" />
              <input
                type="search"
                className="sp-q"
                value={q}
                placeholder={S.search}
                aria-label={S.search}
                enterKeyHint="search"
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setQ(e.target.value)}
                data-testid="sp-search"
              />
              {searching && (
                <button type="button" className="sp-clear sp-press" aria-label={S.clear} onClick={() => setQ('')} data-testid="sp-search-clear">
                  <Ico name="close" size={15} />
                </button>
              )}
            </div>

            {searching && (
              <div className="sp-results" data-testid="sp-results">
                <p className="sp-count" role="status" data-testid="sp-count">
                  {hits.length ? plural(S.count, hits.length, lang) : S.none}
                </p>
                {hits.length > 0 && (
                  <div className="sp-box">
                    {hits.map((h) => rowEl(h.row, h))}
                  </div>
                )}
                {!hits.length && suggestions.length > 0 && (
                  <p className="sp-try" data-testid="sp-try">
                    <span>{S.tryWords}</span>
                    {suggestions.map((w) => (
                      <button key={w} type="button" className="sp-sug sp-press" onClick={() => setQ(w)}>
                        «{w}»
                      </button>
                    ))}
                  </p>
                )}
              </div>
            )}

            <div ref={list} className="sp-list" hidden={searching}>
              {/* «عام»: the language first (Talal, 1 November 12:31, add-on 0072-add62 §1) */}
              <Group id="general" title={groups.general}>
                <div className="sp-box">
                  {row('language')}
                  {settings.world && (
                    <div data-sp-scan>
                      <WorldSettings world={settings.world} content={settings.content} onSupport={(content) => update({ content })} />
                    </div>
                  )}
                </div>
                {/* «نمط التصميم» then «المظهر» (VITE_THEME_INK): the search finds them by these keys */}
                {import.meta.env.VITE_THEME_INK === 'on' && StyleSettings ? (
                  <div className="sp-ink" data-sp-key="style">
                    <div data-sp-key="appearance">
                      <Suspense fallback={null}>
                        <StyleSettings />
                      </Suspense>
                    </div>
                  </div>
                ) : null}
              </Group>

              {/* «مظهر يومك»: the chosen design, drawn live, and «صمّم صفحتك»; «كل التصاميم» opens its whole page */}
              <section className="sp-card sp-look" aria-labelledby="sp-look-t" data-sp-group={groups.look} data-sp-key="look" data-testid="sp-look-card">
                <div className="sp-look-h">
                  <div className="sp-look-hx">
                    <h3 id="sp-look-t" className="sp-look-t">
                      {sky.section}
                    </h3>
                    <p className="sp-look-s">{sky.hint}</p>
                  </div>
                  <button type="button" className="sp-link sp-press" onClick={() => openLook()} data-testid="sp-look-all">
                    {S.allLooks}
                  </button>
                </div>
                <div className="sp-look-row">
                  <button type="button" className="sp-look-th is-on sp-press" onClick={() => openLook(mineOn ? undefined : look)} data-testid="sp-look-current" aria-describedby="sp-look-t">
                    <span className="sp-look-pic" aria-hidden="true">
                      {bigPic(150, 210)}
                      <span className="sp-ck">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                          <path d="M5 12l5 5 9-10" />
                        </svg>
                      </span>
                    </span>
                    <span className="sp-look-name">{mineOn ? b.mine : lookName(lang, look)}</span>
                    {/* the default's name is «الافتراضي» itself (Talal 16 December): no line under it */}
                  </button>
                  {onBuild && (
                    <button type="button" className="sp-look-th is-build sp-press" onClick={onBuild} data-testid="sp-build">
                      <span className="sp-look-pic sp-build-pics" aria-hidden="true">
                        {/* the entry card's two tilted pages (LookSettings.tsx BuildEntry), drawn live, larger */}
                        <span className="sp-build-pic is-a">
                          <Thumb def={lookOf('mihrab')} section="page" lang={lang} w={76} h={112} />
                        </span>
                        <span className="sp-build-pic is-b">
                          <Thumb def={lookOf('sky1')} section="page" lang={lang} w={76} h={112} />
                        </span>
                      </span>
                      <span className="sp-look-name">{settings.draft ? b.resume : b.title}</span>
                      <span className="sp-look-sub">{S.buildSub}</span>
                    </button>
                  )}
                </div>
              </section>

              {/* «أيقونة التطبيق»: AppIconSettings' own grid with its pictures, the iPhone only (nothing elsewhere) */}
              {native && (
                <div className="sp-icons" data-sp-group={groups.icon} data-sp-scan>
                  <AppIconSettings lang={lang} />
                </div>
              )}

              {/* «حجم الخط»: welcomeSub at the chosen size, over the three steps (sizes are rem: the whole app follows) */}
              <section className="sp-card sp-font" aria-labelledby="sp-font-t" data-sp-group={groups.font} data-sp-key="font" data-testid="sp-font-card">
                <div className="sp-font-h">
                  <h3 id="sp-font-t" className="sp-card-t">
                    {a.setFont}
                  </h3>
                  <span className="sp-pill" aria-hidden="true">
                    {S.preview}
                  </span>
                </div>
                <p className="sp-font-prev" data-testid="sp-font-preview">
                  {t.welcomeSub}
                </p>
                <div className="sp-seg" role="radiogroup" aria-labelledby="sp-font-t">
                  {(['sm', 'md', 'lg'] as const).map((f) => (
                    <button key={f} type="button" role="radio" aria-checked={settings.fontSize === f} className={f === 'md' ? 'is-mid' : undefined} onClick={() => update({ fontSize: f })} data-testid={`sp-font-${f}`}>
                      {fontLabel(f)}
                    </button>
                  ))}
                </div>
              </section>

              {/* the rest of «عام», under the three cards: the approved order is the language, then the cards (Talal, 15 December
                  01:55, relay topics/settings-premium.md). The rows added since stood between the two, and a small phone's
                  first screen showed no card */}
              <section className="sp-group" data-sp-group={groups.general} data-testid="sp-group-more">
                <div className="sp-box">
                  {/* «الاهتزاز» of the adhkar: nothing unless VITE_ADHKAR_FOCUS=1 */}
                  <div data-sp-scan className="sp-sub">
                    <AdhkarHapticsRow lang={lang} />
                  </div>
                  {/* «ضبط التاريخ الهجري» (Ramadan 1.4.0, r140/spec.md §5): the calendar's own sheet from a row here */}
                  <div className="sp-dev" data-sp-scan>
                    <Suspense fallback={null}>
                      <HijriSettings lang={lang} />
                    </Suspense>
                  </div>
                </div>
              </section>

              {/* «التنبيهات» and «التذكيرات»: the app only (AlertSettings, FajrAlarmSettings), each row as it was */}
              {native && (
                <Group id="alerts" title={groups.alerts}>
                  <div className="sp-box sp-dev sp-alerts">
                    {row('sound')}
                    <div ref={soundPanel} id="sp-sound-panel" className="sp-fold" hidden={!soundOpen} data-sp-scan data-sp-fold data-testid="sp-sound-panel">
                      <AlertSettings lang={lang} part="sound" />
                    </div>
                    <div data-sp-scan>
                      <AlertSettings lang={lang} part="timing" />
                      <FajrAlarmSettings lang={lang} />
                      <Suspense fallback={null}>
                        <SuhoorSettings lang={lang} />
                      </Suspense>
                    </div>
                  </div>
                </Group>
              )}
              {native && (
                <Group id="reminders" title={groups.reminders}>
                  <div className="sp-box sp-dev" data-sp-scan>
                    <AlertSettings lang={lang} part="reminders" />
                  </div>
                </Group>
              )}

              <Group id="sources" title={groups.sources} hint={a.setSourcesHint}>
                <div className="sp-box">
                  {row('pin-tafsir')}
                  {row('pin-hadith')}
                  {row('simple')}
                  {row('nm')}
                  {/* B19 «اسأل»'s two rows in the same card: the questions kept on this device, and a question asked again
                      when the connection is back */}
                  {import.meta.env.VITE_POLISH_ASK === 'on' && AskSettings && (
                    <div className="sp-dev sp-ask" data-sp-scan>
                      <Suspense fallback={null}>
                        <AskSettings />
                      </Suspense>
                    </div>
                  )}
                </div>
              </Group>

              {RECITERS.length > 1 && (
                <Group id="recitation" title={groups.recitation}>
                  <div className="sp-box">
                    {rows.reciter && rowEl({ ...rows.reciter, valueNode: <ReciterAvatar reciter={reciter} small /> })}
                    {row('downloads')}
                  </div>
                </Group>
              )}

              {/* «بياناتك»: the backup and «احذف نشاطي» in the app only; «وعدنا» everywhere */}
              <Group id="data" title={groups.data} hint={native ? (BACKUP_TEXT[lang] ?? BACKUP_TEXT.ar).hint : undefined}>
                {native && (
                  <div className="sp-box sp-dev" data-sp-scan>
                    <BackupSettings lang={lang} />
                    <EraseSettings lang={lang} />
                  </div>
                )}
                <div className="sp-promise" data-sp-key="promise">
                  <OurPromise lang={lang} place="settings" />
                </div>
              </Group>

              <Group id="about" title={groups.about}>
                <div className="sp-box">
                  {row('sources')}
                  {row('privacy')}
                  {row('contact')}
                  {row('about')}
                  {row('install')}
                  {row('clear')}
                </div>
              </Group>

              {onDemo && (
                <Group id="demo" title={groups.demo} hint={t.demoNote}>
                  <div className="sp-box">{(['answer', 'referral', 'abstain', 'rate', 'cap', 'server'] as const).map((k) => row(`demo-${k}`))}</div>
                </Group>
              )}

              <p className="sp-ver">{fmt(t.versionLine, { v: versionIn(lang, __APP_VERSION__) })}</p>
            </div>
          </main>
        </div>
      )}
      {/* outside the list, which hides while the results show: a pin's result opens it too */}
      {open && <PinSheet open={pinFor !== null} onClose={() => setPinFor(null)} type={pinFor ?? 'tafsir'} />}
      {/* «مظهر يومك»'s whole page as it was (the editor's entry, the ready designs, the mihrab's and the header's options,
          the qibla's mark, the weather's source): LookSettings itself, in its own sheet */}
      {open && (
        <Sheet open={lookOpen} onClose={() => setLookOpen(false)} title={sky.section}>
          <LookSettings
            lang={lang}
            value={look}
            history={lookHistoryOf(settings.lookHistory)}
            onChange={update}
            qibla={qiblaOf(settings.qibla)}
            onQibla={(qibla) => update({ qibla })}
            arch={settings.arch}
            crest={settings.crest}
            onVariant={(v) => update(v)}
            mine={settings.mine ?? null}
            mineOn={!!settings.mineOn}
            drafting={!!settings.draft}
            onBuild={onBuild}
            onMine={(mineOn) => update({ mineOn })}
            page={thumbPage}
            open={lookOpen}
          />
        </Sheet>
      )}
    </dialog>
  )

  /** A row: its icon, title, line, value and end; a result shows its group's name over it and the match in gold. Called
   *  as a function (not a component of its own), so a row keeps its element across the page's renders. */
  function rowEl(r: SpRow, hit?: Hit<SpRow>) {
    const title = <Marked text={r.title} ranges={hit?.title} />
    const body = (
      <>
        <span className={r.danger ? 'sp-ic is-danger' : 'sp-ic'} aria-hidden="true">
          <Ico name={r.icon} size={18} />
        </span>
        <span className="sp-tx">
          {hit && <span className="sp-path">{r.group}</span>}
          <span className="v2-set-label sp-t">{title}</span>
          {r.sub && (
            <span className="sp-sb">
              <Marked text={r.sub} ranges={hit?.sub} />
            </span>
          )}
          {hit?.word && (
            <span className="sp-sb">
              <Marked text={hit.word} ranges={[[0, hit.word.length]]} />
            </span>
          )}
        </span>
        {(r.value || r.valueNode) && (
          <span className="v2-set-value sp-v">
            {r.valueNode}
            {r.value &&
              (r.valueLang ? (
                <bdi lang={r.valueLang}>
                  <Marked text={r.value} ranges={hit?.value} />
                </bdi>
              ) : (
                <span>
                  <Marked text={r.value} ranges={hit?.value} />
                </span>
              ))}
            {(r.key === 'pin-tafsir' || r.key === 'pin-hadith') && pins[r.key === 'pin-tafsir' ? 'tafsir' : 'hadith'] !== 'best' && pins[r.key === 'pin-tafsir' ? 'tafsir' : 'hadith'] !== 'all' && (
              <span className="v2-pinmark">
                <IconPin />
              </span>
            )}
          </span>
        )}
        {r.end === 'chev' && (
          <span className="v2-set-end sp-e">
            <IconChevronEnd />
          </span>
        )}
        {r.end === 'ext' && (
          <span className="v2-set-end sp-e sp-ext" aria-hidden="true">
            <Ico name="ext" size={15} />
          </span>
        )}
      </>
    )
    const cls = `sp-row${r.danger ? ' is-danger' : ''}`
    const testid = hit ? (r.testid ? `sp-hit-${r.testid}` : `sp-hit-${r.key}`) : r.testid
    const own = hit ? undefined : r.key
    // a result of the page's own rows calls its row's own `act`; the search-only rows (the cards' names) do the same
    // a row that unfolds in place, from its result: opened (not toggled), and shown with what it opened, the search closed
    const inList = () => list.current?.querySelector(`[data-sp-key="${r.key}"]`) ?? null
    const tap = hit && r.open ? () => (r.open!(), reveal(inList(), true)) : hit && r.searchOnly && !r.act ? () => reveal(inList()) : r.act
    if (r.href)
      return (
        <a key={r.key} className={cls} href={r.href} target="_blank" rel="noopener noreferrer" data-sp-key={own} data-testid={testid}>
          {body}
          <span className="sr-only"> ({SITE_LINKS[lang].opensOutside})</span>
        </a>
      )
    if (r.end === 'switch')
      return (
        <div key={r.key} className={`${cls} is-switch`} data-sp-key={own} data-testid={testid}>
          {body}
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch sp-switch" aria-checked={!!r.on} aria-label={r.title} disabled={r.disabled} onClick={tap} data-testid={testid ? `${testid}-switch` : undefined} />
          </span>
        </div>
      )
    return (
      <button key={r.key} type="button" className={cls} onClick={tap} disabled={r.disabled} aria-expanded={hit ? undefined : r.expanded} aria-controls={hit ? undefined : r.controls} aria-haspopup={r.popup} data-sp-key={own} data-testid={testid}>
        {body}
      </button>
    )
  }
}

/** The version in the reader's digits and decimal mark, as the board writes it («١٫٤٫٠»; «1.4.0» in English). */
export function versionIn(lang: Lang, v: string): string {
  const loc = numberLocale(lang)
  const n = new Intl.NumberFormat(loc, { useGrouping: false })
  const mark = new Intl.NumberFormat(loc).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
  return v
    .split('.')
    .map((x) => (/^\d+$/.test(x) ? n.format(Number(x)) : x))
    .join(mark)
}

/** The groups' names in the reader's language, each from its own table (only «عام», «التذكيرات» and «عن مسلم» are new). */
export function groupsOf(lang: Lang, t: Strings) {
  const S = SETTINGS_PREMIUM_TEXT[lang] ?? SETTINGS_PREMIUM_TEXT.ar
  const a = ANSWER[lang]
  return {
    general: S.general,
    look: (SKY_TEXT[lang] ?? SKY_TEXT.ar).section,
    icon: (APP_ICON_TEXT[lang] ?? APP_ICON_TEXT.ar).section,
    font: a.setFont,
    alerts: (ALERT_TEXT[lang] ?? ALERT_TEXT.ar).section,
    reminders: S.reminders,
    sources: a.setSources,
    recitation: a.setRecitation,
    data: (BACKUP_TEXT[lang] ?? BACKUP_TEXT.ar).section,
    about: fmt(S.aboutGroup, { app: t.appName }),
    demo: t.demoTitle,
  }
}

export type RowsInput = Pick<Props, 'settings' | 'update' | 'onLanguage' | 'onBuild' | 'onReciters' | 'onDownloads' | 'onSources' | 'onAbout' | 'onInstall' | 'onClear' | 'onDemo' | 'onClose'> & {
  lang: Lang
  t: Strings
  pins: Record<PinType, string>
  reciter: Reciter
  native: boolean
  openLook: (id?: HomeLook) => void
  setPinFor: (type: PinType) => void
  /** «صوت تنبيه الصلاة» (the app only): the chosen sound's name, and its panel (the sounds and the adhan's settings) */
  sound?: { value?: string; adhan?: boolean; open: boolean; toggle: () => void; show: () => void }
  /** «نمط التصميم» and «المظهر» (VITE_THEME_INK, theme/ink-search.ts): their words, or nothing without the flag */
  ink?: InkSearch | null
}

/** The page's own rows by key, each with its texts and its tap: the list draws them and the search finds them, so a
 *  result's tap is its row's very function. Pure (worker/test/settings-premium-140.test.ts). */
export function buildRows(x: RowsInput): Record<string, SpRow> {
  const { lang, t, settings, pins, reciter, native, openLook, setPinFor, update, onLanguage, onBuild, onReciters, onDownloads, onSources, onAbout, onInstall, onClear, onDemo, onClose } = x
  const S = SETTINGS_PREMIUM_TEXT[lang] ?? SETTINGS_PREMIUM_TEXT.ar
  const a = ANSWER[lang]
  const sky = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const b = builderText(lang)
  const groups = groupsOf(lang, t)
  const pinName = (type: PinType) => {
    const v = pins[type]
    if (v === 'muyassar') return t.tafsirMuyassar
    if (v === 'saadi') return t.tafsirSaadi
    if (v === 'all') return type === 'tafsir' ? a.pinAllTafsir : a.pinAllHadith
    return a.pinBest
  }
  const fontLabel = (f: FontSize) => (f === 'md' ? a.setFontPhone : f === 'sm' ? t.fontSmall : t.fontLarge)
    const lng = settings.world ? (worldLang(settings.world)?.native ?? settings.world) : nativeName(settings.content)
    const lngTag = settings.world ? (worldLang(settings.world)?.tag ?? settings.world) : settings.content
    const r: Record<string, SpRow> = {}
    const add = (key: string, row: Omit<SpRow, 'key'>) => (r[key] = { key, ...row })
    add('language', { group: groups.general, icon: 'globe', title: t.language, value: lng, valueLang: lngTag, end: 'chev', act: onLanguage, testid: 'settings-language' })
    // «نمط التصميم» and «المظهر» («حبر»): drawn by StyleSettings in «عام»; a result shows the block in its place
    if (import.meta.env.VITE_THEME_INK === 'on' && x.ink) {
      add('style', { group: groups.general, icon: 'look', title: x.ink.style.title, value: x.ink.style.value, words: x.ink.style.words, end: 'chev', searchOnly: true })
      add('appearance', { group: groups.general, icon: 'moon', title: x.ink.appearance.title, value: x.ink.appearance.value, words: x.ink.appearance.words, end: 'chev', searchOnly: true })
    }
    // «مظهر يومك»: the card and its names (each design's own, «تصميمي», «صمّم صفحتك»)
    add('look', { group: groups.look, icon: 'look', title: sky.section, sub: sky.hint, end: 'chev', act: () => openLook(), testid: 'sp-look-all', searchOnly: true })
    add('build', { group: groups.look, icon: 'look', title: b.title, sub: S.buildSub, end: 'chev', act: onBuild, searchOnly: true })
    if (settings.mine) add('look-mine', { group: groups.look, icon: 'look', title: b.mine, end: 'chev', act: () => openLook(), searchOnly: true })
    for (const id of HOME_LOOKS)
      add(`look-${id}`, { group: groups.look, icon: 'look', title: lookName(lang, id), end: 'chev', act: () => openLook(id), searchOnly: true })
    add('font', { group: groups.font, icon: 'text', title: a.setFont, value: fontLabel(settings.fontSize), words: [t.fontSmall, a.setFontPhone, t.fontLarge, t.fontSize], end: 'chev', searchOnly: true })
    if (native && x.sound) {
      const al = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
      add('sound', { group: groups.alerts, icon: 'bell', title: al.prayerSound, sub: x.sound.adhan ? al.adhanNote : undefined, value: x.sound.value, end: 'chev', act: x.sound.toggle, open: x.sound.show, expanded: x.sound.open, controls: 'sp-sound-panel', testid: 'sp-sound' })
    }
    add('pin-tafsir', { group: groups.sources, icon: 'tafsir', title: a.setTafsir, value: pinName('tafsir'), end: 'chev', act: () => setPinFor('tafsir'), popup: 'dialog' })
    add('pin-hadith', { group: groups.sources, icon: 'hadith', title: a.setHadith, value: pinName('hadith'), end: 'chev', act: () => setPinFor('hadith'), popup: 'dialog' })
    add('simple', { group: groups.sources, icon: 'leaf', title: t.simpleMode, sub: t.simpleModeHint, end: 'switch', on: settings.simple, act: () => update({ simple: !settings.simple }) })
    if (settings.simple)
      add('nm', {
        group: groups.sources,
        icon: 'leaf',
        title: fmt(NM_ENTRY[lang].entry, { n: numFmt(lang)(30) }),
        end: 'chev',
        testid: 'nm-entry-settings',
        act: () => {
          onClose()
          openToday(NM_PATH)
        },
      })
    if (RECITERS.length > 1) {
      add('reciter', { group: groups.recitation, icon: 'mic', title: RECITATION[lang].reciter, value: reciterLabel(reciter, lang), end: 'chev', act: onReciters, testid: 'set-reciter' })
      add('downloads', { group: groups.recitation, icon: 'dl', title: DOWNLOADS[lang].title, value: formatBytes(downloadedBytes(), lang), end: 'chev', act: onDownloads, testid: 'set-downloads' })
    }
    add('promise', { group: groups.data, icon: 'shield', title: (PROMISE[lang] ?? PROMISE.ar).title, end: 'chev', searchOnly: true })
    add('sources', { group: groups.about, icon: 'books', title: SOURCES_UI[lang].title, end: 'chev', act: onSources, testid: 'sp-sources' })
    add('privacy', { group: groups.about, icon: 'lock', title: SITE_LINKS[lang].privacy, end: 'ext', href: sitePage('privacy', lang), testid: 'sp-privacy' })
    add('contact', { group: groups.about, icon: 'mail', title: SITE_LINKS[lang].contact, end: 'ext', href: sitePage('support', lang), testid: 'sp-contact' })
    add('about', { group: groups.about, icon: 'info', title: t.about, end: 'chev', act: onAbout, testid: 'sp-about' })
    // No «install» in the iOS/Android app: it is already installed (reply 0033 §ب1).
    if (!native) add('install', { group: groups.about, icon: 'install', title: t.install, end: 'chev', act: onInstall, testid: 'sp-install' })
    add('clear', { group: groups.about, icon: 'trash', title: t.clearChat, end: 'none', danger: true, act: onClear, testid: 'sp-clear' })
    if (onDemo)
      for (const [k, label] of [
        ['answer', t.demoAnswer],
        ['referral', t.demoReferral],
        ['abstain', t.demoAbstain],
        ['rate', t.demoRate],
        ['cap', t.demoCap],
        ['server', t.demoServer],
      ] as const)
        add(`demo-${k}`, { group: groups.demo, icon: 'play', title: label, end: 'chev', act: () => onDemo(k), testid: `sp-demo-${k}` })
    return r
}

/** A group: its Amiri title in dark gold, the line under it, and its rows. */
function Group({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="sp-group" aria-labelledby={`sp-g-${id}`} data-sp-group={title} data-testid={`sp-group-${id}`}>
      <h3 id={`sp-g-${id}`} className="sp-gt">
        {title}
      </h3>
      {hint && <p className="sp-gh">{hint}</p>}
      {children}
    </section>
  )
}

/** The text with its matched parts in gold. */
function Marked({ text, ranges }: { text: string; ranges?: Ranges }) {
  if (!ranges?.length) return <>{text}</>
  return (
    <>
      {pieces(text, ranges).map((p, i) =>
        p.hit ? (
          <mark key={i} className="sp-mark">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}

/** One of its parts reaches past the element's own box (half a point is rounding). Not a link's words for a screen reader alone
 *  (.sr-only, 1 px wide and 1 px out of the row): by them every outside link was taken for one that does not fit.
 *  Its words also keep out of the room at its end, where «حبر» has the arrow. */
const spills = (e: HTMLElement) => {
  const box = e.getBoundingClientRect()
  const { paddingLeft, paddingRight } = getComputedStyle(e)
  // «حبر»'s arrow stands in the row's padding, 18 wide: the words may come to 8 from it before one of them is broken
  const room = (padding: string) => Math.min(parseFloat(padding), 26)
  return [...e.children].some((c) => {
    const r = c.getBoundingClientRect()
    const words = c.matches('.sp-tx, .sp-v')
    return r.width > 1 && (r.left < box.left + (words ? room(paddingLeft) : 0) - 0.5 || r.right > box.right - (words ? room(paddingRight) : 0) + 0.5)
  })
}

/** The rows a device component draws (the alerts, the reminders, the icon, the data, a world language), read from its
 *  markup in the page's order: the title from its label, the line under it, its value; a tap is a tap on its very control
 *  (its switch, its button), or, for a row of several choices, the row shown in its place. */
export function scanRows(box: HTMLElement, root: HTMLElement, reveal: (el: Element | null, opened?: boolean) => void): SpRow[] {
  const out: SpRow[] = []
  const group = box.closest<HTMLElement>('[data-sp-group]')?.dataset.spGroup ?? ''
  let n = 0
  for (const el of box.querySelectorAll<HTMLElement>('.row, .v2-set-row, .v2-appicon')) {
    if (el.classList.contains('row-seg-only') || el.parentElement?.closest('.v2-set-row')) continue
    // nothing folded away (a closed panel, a hidden input), but the page's own list while the results show
    // (a folded panel's rows are read: their result unfolds it)
    let hidden = el.closest('[hidden]')
    while (hidden && (hidden === root || hidden.hasAttribute('data-sp-fold'))) hidden = hidden.parentElement?.closest('[hidden]') ?? null
    if (hidden) continue
    const label = el.querySelector<HTMLElement>('.row-label, .v2-set-label, .v2-appicon-name') ?? (el.matches('button') ? el : null)
    const title = label?.textContent?.replace(/\s+/g, ' ').trim()
    if (!title) continue
    const control: HTMLElement | null = el.matches('button, a') ? el : el.querySelector<HTMLElement>('[role=switch]')
    const field = el.querySelector<HTMLSelectElement | HTMLInputElement>('select, input')
    const sw = control?.getAttribute('role') === 'switch'
    const describedBy = control?.getAttribute('aria-describedby')
    // its own line: the one its control names, else the hint right under it when that hint is the row's (each row's, not
    // only a group's first): under the group's first row (data-sp-pair), or under a row of one switch (the line it
    // turns, «الأذان يُسمع دائمًا»); never a group's closing line under the last of a series of choices (the prayers'
    // rows, then the silent switch's line: not «العشاء»'s), nor another control's own
    const next = el.nextElementSibling as HTMLElement | null
    const owner = next?.id ? [...box.querySelectorAll('[aria-describedby]')].find((x) => x.getAttribute('aria-describedby')!.split(/\s+/).includes(next.id)) : undefined
    const first = el.parentElement?.firstElementChild === el
    const oneSwitch = sw && !el.querySelector('.segmented, [role=radiogroup], select')
    const hintUnder = next?.matches('.v2-set-hint, p.small') && (first || oneSwitch) && (!owner || owner === control) ? next.textContent : ''
    const sub = (describedBy && document.getElementById(describedBy)?.textContent) || hintUnder || undefined
    const value = el.classList.contains('v2-appicon') ? (el.querySelector('.v2-appicon-default')?.textContent ?? undefined) : field instanceof HTMLSelectElement ? field.selectedOptions[0]?.textContent ?? undefined : undefined
    const id = control?.dataset.testid ?? label?.id ?? el.dataset.testid ?? ''
    const icon = SCAN_ICONS[id] ?? SCAN_ICONS[label?.id ?? ''] ?? (el.classList.contains('v2-appicon') ? 'appicon' : group ? groupIcon(box) : 'info')
    out.push({
      key: `scan-${group}-${n++}-${id}`,
      group,
      title,
      sub: sub?.replace(/\s+/g, ' ').trim() || undefined,
      value: value?.trim() || undefined,
      icon,
      end: sw ? 'switch' : 'chev',
      on: sw ? control!.getAttribute('aria-checked') === 'true' : undefined,
      disabled: control instanceof HTMLButtonElement ? control.disabled : undefined,
      testid: id ? `scan-${id}` : undefined,
      // a switch turns in its result; a button opens its content in the list, shown with it; a row of choices is shown
      act: sw ? () => control!.click() : control && !field ? () => (control.click(), reveal(el, true)) : () => reveal(el),
    })
  }
  return out
}

const groupIcon = (box: HTMLElement): SpIcon => {
  const g = box.closest<HTMLElement>('[data-testid^="sp-group-"]')?.dataset.testid ?? ''
  return g.endsWith('reminders') ? 'sun' : g.endsWith('alerts') ? 'bell' : g.endsWith('data') ? 'save' : g.endsWith('general') || g.endsWith('more') ? 'globe' : 'info'
}

export default SettingsPremium
