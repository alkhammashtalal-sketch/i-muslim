// The host of a lesson page inside the app: the review page's own renderer (each lesson's lesson.js, ported from
// relay/w1/<lesson>/src/lesson.js) draws into one element that React leaves alone, as it drew into its page. The app
// gives it the content language, the frame words of the eight machine-translated interfaces (chrome.ts), its routes
// (an in-app link opens the app's screen), the hadith and ayah texts by id from our server (texts.js), and al-Fatiha's
// transliteration when our server sends it. In every other interface language the lesson's own words come translated
// (tr.ts, add-on 0072-add157 §7): the lesson is drawn once they are loaded.
// Imported by the lesson pages only: it is in their lazy chunks.
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../../../shared/api'
import { api } from '../api/base'
import { openToday } from '../v2/daily/Screen'
import { CHROME, contentLang, type Chrome } from './chrome'
import { loadLessonTr, type LessonTr } from './tr'
import { loadReaderLang } from './reader-lang-load'
import type { LessonLangData } from './reader-lang'
import { useI18n } from '../i18n'
import { quranEncUrl } from '../quran/meaning-credit'
import { langEntry } from '../../../shared/langs'
import { isPaidWorldLang } from '../../../shared/world-langs'
import { hasRoute } from './registry'
import { ListenAyah, ListenText } from '../listen/Listen'
import { MushafAyah } from '../quran/mushaf-ayah/MushafAyah'
import type { SpeakGuard, SpeakRole } from '../listen/guard'
import { LESSONS } from './registry'
import { CardsSheet } from '../v2/cards/LazyCardsSheet'
import { MakeCardsButton } from '../v2/cards/MakeCardsButton'
import { lessonDeck, lessonStepDeck } from '../v2/cards/lesson-deck'
import type { Deck } from '../v2/cards/model'
import { cardsStrings } from '../v2/cards/strings'
import { AnyRich } from '../anylang/AnyRich'
import { LessonLookContext, type LessonInkScene } from '../v2/polish/lessons/look'

export type MountOptions = {
  data: unknown
  /** 'ar' or 'en': the language of the lesson's content, as on its review page */
  lang: 'ar' | 'en'
  /** the interface's own frame words when it is neither Arabic nor English */
  chrome?: Chrome
  /** the lesson's own words in the interface's language when it is neither Arabic nor English (tr.ts) */
  tr?: LessonTr
  navigate: (href: string) => void
  hasRoute: (href: string) => boolean
  scrollTop: () => void
  /** GET /api/hadith/:id?lang= (worker/src/hadith.ts): { ar, tr? }, or null */
  fetchHadith: (id: string, lang: string) => Promise<unknown>
  /** GET /api/passage/quran:S:A (worker/src/passage.ts), or null */
  fetchAyah: (id: string) => Promise<unknown>
  /** GET /api/passage/quran:S:A?ml= (worker/src/reader.ts): the passage with its meaning in the language, or null */
  fetchMeaning?: (id: string, lang: string) => Promise<unknown>
  /** the lesson's ayat and hadiths in the reader's language where our data has them (add-on 0072-add160 §أ6,
   *  reader-lang.js): the language's file, its tag and direction, and the Mushaf reader's own words in the language */
  readerLang?: ReaderLangOpts
  /** The app's listen button (add-on 0072-add14) in an element the lesson places under the text: the app draws it there.
   *  Absent on the review page. */
  listen?: (spec: ListenSpec) => HTMLElement
  /** An ayah drawn as its page of the Madinah mushaf (add-on 0072-add167), into an element the app gives; the lesson
   *  keeps its own text beside it for the screen reader, the texts' check and the cards. */
  mushaf?: (spec: MushafSpec) => HTMLElement
  /** A scholar's words in the reader's world language on request (decision 143 of 1.3; ../anylang/AnyRich.tsx), in an
   *  element the lesson places under his Arabic: given only while a world language is the interface. */
  rich?: (spec: RichSpec) => HTMLElement
  /** «اصنع كروت» (add-on 0072-add30 §1): an element at the foot of each step's card where the app draws its two buttons
   *  (this step, and the whole lesson). Absent on the review page. */
  cards?: (spec: CardsSpec) => HTMLElement
  /** the prayer lesson's definitions of each prayer (prayer/prayers.js; add-on 0072-add13) */
  prayers?: unknown
  /** today's time of each prayer as the prayer-times screen gives it, by its name ('fajr'…), or null without a place */
  times?: Record<string, string> | null
  /** the lesson's last step reached (add-on 0072-add26 §5: a moment the app may ask for a rating) */
  onFinished?: () => void
  /** The premium design (relay/w1/topics/lessons-premium.md B14), given only in a build with VITE_POLISH_LESSONS=on: by
   *  night (the time's light, the widget's SkyLight state) the figure's night light (item 7); with it the lesson asks the
   *  figure's quality and the stage's scene (items 1-3). Absent in a build without the flag: the lesson as it is. */
  premium?: { night: boolean; painted?: { Outline: unknown } | null; ink?: LessonInkScene | null }
}
/** What a listen slot plays: an ayah by its id (the reciter's recording; outside Arabic its meaning beside it), or a
 *  text of the lesson in the device's voice by the rules of listen/guard.ts. */
export type ListenSpec =
  | { kind: 'ayah'; id: string; meaning?: { text: string; lang: string; ayah?: string } | null }
  | { kind: 'speak'; text: string; lang: string; role: SpeakRole; guard?: SpeakGuard }
export type CardsSpec = { kind: 'step'; step: number; count: number }
/** A scholar's excerpt or a view, by its id (../anylang/rich-ids.ts). */
export type RichSpec = { id: string }
/** An ayah by its place, and the lesson's own text of it (source أ) for a device without the Complex's file. */
export type MushafSpec = { sura: number; aya: number; id: string; text: string }
export type ReaderLangOpts = {
  data: LessonLangData
  tag: string
  dir: 'rtl' | 'ltr'
  labels: { meaningMine: string; quranEncEdition: string; meaningFootnotes: string; meaningArchive: string }
  creditUrl: (key: string) => string
}
export type MountedLesson = {
  destroy: () => void
  /** Every step's card as the lesson builds it, its texts come, away from the page («الدرس كله», add-on 0072-add30 §1). */
  lessonCards?: () => Promise<HTMLElement[]>
  /** al-Fatiha's transliteration as Quran Foundation gives it through our server, by ayah id ('quran:1:1') */
  setTranslit?: (lines: Record<string, string>) => void
  /** the prayers' definitions once our server has answered (add-on 0072-add13 §2) */
  setPrayers?: (set: unknown) => void
}
export type Mount = (root: HTMLElement, opts: MountOptions) => MountedLesson

/** Open an app route from inside a lesson: the lesson's own ?step= (and the prayer lesson's ?prayer= and ?practice=)
 *  stay behind. */
function goApp(href: string) {
  const p = new URLSearchParams(location.search)
  for (const k of ['step', 'prayer', 'practice']) p.delete(k)
  const q = p.toString()
  history.replaceState(history.state, '', location.pathname + (q ? `?${q}` : ''))
  openToday(href)
}

/** Our server's answer as JSON, or null (not found, no answer, or not JSON). */
async function getJson(url: string): Promise<unknown> {
  try {
    const r = await fetch(url)
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}
// The lesson's hadith and ayah texts by id (texts.js): the routes the app's hadith page and Quran reader use.
const fetchHadith = (id: string, lang: string) => getJson(api(`/api/hadith/${id}?lang=${lang}`))
const fetchAyah = (id: string) => getJson(api(`/api/passage/${encodeURIComponent(id)}`)) // as web/src/api/client.ts asks
// the ayah's meaning in the reader's language, as the Mushaf reader asks it (add-on 0072-add160 §أ6)
const fetchMeaning = (id: string, lang: string) => getJson(api(`/api/passage/${encodeURIComponent(id)}?ml=${encodeURIComponent(lang)}`))

function scrollTop() {
  window.scrollTo?.(0, 0)
  document.querySelector('.dt-screen')?.scrollTo?.(0, 0)
}

/** GET /api/qf/translit/<sura> (worker/src/qf.ts): the ayat's lines, or null when the server does not answer with
 *  them. Not kept anywhere: Quran Foundation's terms keep their content a week at most (add-on 0071-add14 §4). */
async function fetchTranslit(sura: number): Promise<Record<string, string> | null> {
  try {
    const r = await fetch(api(`/api/qf/translit/${sura}`))
    if (!r.ok) return null
    const j = (await r.json()) as { sura?: unknown; ayat?: unknown }
    if (j?.sura !== sura || !Array.isArray(j.ayat)) return null
    const lines: Record<string, string> = {}
    for (const a of j.ayat as { aya?: unknown; text?: unknown }[])
      if (Number.isInteger(a?.aya) && typeof a.text === 'string' && a.text) lines[`quran:${sura}:${a.aya}`] = a.text
    return Object.keys(lines).length ? lines : null
  } catch {
    return null
  }
}

type Slot = { n: number; el: HTMLElement; spec: ListenSpec }
type CardSlot = { n: number; el: HTMLElement; spec: CardsSpec }
type MushafSlot = { n: number; el: HTMLElement; spec: MushafSpec }
type RichSlot = { n: number; el: HTMLElement; spec: RichSpec }

/** The two buttons at a step's foot: this step's cards, and the whole lesson's. */
function CardsButtons({ onStep, onWhole, lang }: { onStep: () => void; onWhole: () => void; lang: Lang }) {
  const s = cardsStrings(lang)
  return (
    <div className="cd-make-row">
      <MakeCardsButton onClick={onStep} testId="lesson-cards" />
      <button type="button" className="cd-make" onClick={onWhole} aria-haspopup="dialog" data-testid="lesson-cards-all">
        <span>{s.makeWhole}</span>
      </button>
    </div>
  )
}

/** Our server's JSON at a URL made by api(…), or null; for a lesson's own data (the prayers' definitions). */
export const getOurs = (url: string) => getJson(url)

/** The lessons' own end-of-ayah mark (the lesson pages' ayahMark: eight lobes around the number), so an ayah drawn by the
 *  app inside a lesson keeps the lesson's look (add-on 0072-add167). */
const lessonMark = (n: string) => (
  <span className="mark" aria-hidden="true">
    <svg viewBox="0 0 32 32">
      <g fill="none" stroke="var(--gold-dark)" strokeWidth="1.3">
        <rect x="7" y="7" width="18" height="18" rx="2" />
        <rect x="7" y="7" width="18" height="18" rx="2" transform="rotate(45 16 16)" />
      </g>
      <circle cx="16" cy="16" r="7.2" fill="var(--soft-box)" stroke="var(--gold)" strokeWidth="0.9" />
      <text x="16" y="20" textAnchor="middle">
        {n}
      </text>
    </svg>
  </span>
)

export function LessonHost({
  id,
  lang,
  data,
  mount,
  translitSura,
  more,
  onMounted,
}: {
  id: string
  lang: Lang
  data: unknown
  mount: Mount
  translitSura?: number
  /** the lesson's own options (stable: memoised by the page) */
  more?: Partial<MountOptions>
  /** after the mount: what the page then asks of our server for it (the prayers' definitions) */
  onMounted?: (lesson: MountedLesson, alive: () => boolean) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // The listen buttons the lesson asks for: drawn by the app into the lesson's own elements (portals keep the app's
  // language and its one sound at a time); a slot the lesson's next render removed goes, and what it played stops.
  const [slots, setSlots] = useState<Slot[]>([])
  const fresh = useRef<Slot[]>([])
  const count = useRef(0)
  const listen = useCallback((spec: ListenSpec) => {
    const el = document.createElement('div')
    el.className = 'lsn-listen'
    fresh.current.push({ n: ++count.current, el, spec })
    queueMicrotask(() => {
      const add = fresh.current.splice(0)
      setSlots((prev) => (add.length || prev.some((x) => !x.el.isConnected) ? [...prev, ...add].filter((x) => x.el.isConnected) : prev))
    })
    return el
  }, [])
  // The ayat as their pages of the Madinah mushaf (add-on 0072-add167), drawn by the app as the listen slots.
  const [mushafSlots, setMushafSlots] = useState<MushafSlot[]>([])
  const freshMushaf = useRef<MushafSlot[]>([])
  const mushaf = useCallback((spec: MushafSpec) => {
    const el = document.createElement('span')
    el.className = 'lsn-mushaf'
    freshMushaf.current.push({ n: ++count.current, el, spec })
    queueMicrotask(() => {
      const add = freshMushaf.current.splice(0)
      setMushafSlots((prev) => (add.length || prev.some((x) => !x.el.isConnected) ? [...prev, ...add].filter((x) => x.el.isConnected) : prev))
    })
    return el
  }, [])
  // «اصنع كروت» (add-on 0072-add30 §1): the buttons' elements, as the listen slots; the set read from the step's DOM.
  const [cardSlots, setCardSlots] = useState<CardSlot[]>([])
  const freshCards = useRef<CardSlot[]>([])
  const cards = useCallback((spec: CardsSpec) => {
    const el = document.createElement('div')
    el.className = 'lsn-cards'
    freshCards.current.push({ n: ++count.current, el, spec })
    queueMicrotask(() => {
      const add = freshCards.current.splice(0)
      setCardSlots((prev) => (add.length || prev.some((x) => !x.el.isConnected) ? [...prev, ...add].filter((x) => x.el.isConnected) : prev))
    })
    return el
  }, [])
  // A scholar's words in the world language (decision 143 of 1.3): their elements, as the listen slots.
  const { world } = useI18n()
  const [richSlots, setRichSlots] = useState<RichSlot[]>([])
  const freshRich = useRef<RichSlot[]>([])
  const richSlot = useCallback((spec: RichSpec) => {
    const el = document.createElement('div')
    el.className = 'lsn-rich'
    freshRich.current.push({ n: ++count.current, el, spec })
    queueMicrotask(() => {
      const add = freshRich.current.splice(0)
      setRichSlots((prev) => (add.length || prev.some((x) => !x.el.isConnected) ? [...prev, ...add].filter((x) => x.el.isConnected) : prev))
    })
    return el
  }, [])
  const rich = isPaidWorldLang(world) ? richSlot : undefined
  const mounted = useRef<MountedLesson | null>(null)
  // the premium frame's look (B14), read only in a build with VITE_POLISH_LESSONS=on (the flag written here, so off the
  // branch is gone and the lesson is mounted as it is); by value, so the lesson is drawn again only when night comes or goes
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const look = import.meta.env.VITE_POLISH_LESSONS === 'on' ? useContext(LessonLookContext) : null
  const night = look ? look.light === 'night' : null
  // the painted figure (add-on 00:40ب, awaiting Talal's approval), only in a build with VITE_LESSONS_PAINTED=on as well
  const painted = import.meta.env.VITE_LESSONS_PAINTED === 'on' ? (look?.painted ?? null) : null
  // the scene and the figure of «حبر», which that style's page alone gives (theme/lessons/LessonsInk.tsx)
  const ink = import.meta.env.VITE_THEME_INK === 'on' ? (look?.ink ?? null) : null
  const [deck, setDeck] = useState<Deck | Promise<Deck | null> | null>(null)
  const title = LESSONS[id]?.title[lang] ?? ''
  const openStep = (el: HTMLElement) => {
    const card = el.closest('article')
    if (card) setDeck(lessonStepDeck(card, lang, data, title, `muslim-cards-${id}`))
  }
  const openWhole = () => {
    const l = mounted.current
    if (!l?.lessonCards) return
    setDeck(l.lessonCards().then((cs) => (cs.length ? lessonDeck(cs, lang, data, title, cardsStrings(lang).wholeLesson, `muslim-cards-${id}-all`) : null)))
  }
  // the lesson's own words in the interface's language (tr.ts), and its ayat and hadiths in it (reader-lang-load.ts):
  // undefined while they load, null where there are none
  const [tr, setTr] = useState<{ lang: Lang; tr: LessonTr | null; rl: LessonLangData | null } | undefined>(undefined)
  useEffect(() => {
    let alive = true
    void Promise.all([loadLessonTr(lang), loadReaderLang(lang)]).then(([x, rl]) => {
      if (alive) setTr({ lang, tr: x, rl })
    })
    return () => {
      alive = false
    }
  }, [lang])
  const ready = tr?.lang === lang
  const own = tr && tr.lang === lang ? tr.tr : null
  const { t: ui } = useI18n()
  const rlData = tr && tr.lang === lang ? tr.rl : null
  // the Mushaf reader's own words in the language, by value (the memo below stays while they do)
  const { meaningMine, quranEncEdition, meaningFootnotes, meaningArchive } = ui
  const readerLang = useMemo<ReaderLangOpts | undefined>(() => {
    const e = langEntry(lang)
    if (!rlData || !e) return undefined
    return {
      data: rlData,
      tag: e.tag,
      dir: e.dir,
      labels: { meaningMine, quranEncEdition, meaningFootnotes, meaningArchive },
      creditUrl: (key: string) => quranEncUrl(key, lang),
    }
  }, [rlData, lang, meaningMine, quranEncEdition, meaningFootnotes, meaningArchive])
  useEffect(() => {
    const root = ref.current
    if (!root || !ready) return
    const content = contentLang(lang)
    const lesson = mount(root, {
      data,
      lang: content,
      chrome: content === 'en' && lang !== 'en' ? CHROME[lang] : undefined,
      tr: content === 'en' && own ? own : undefined,
      readerLang: content === 'en' ? readerLang : undefined,
      navigate: goApp,
      hasRoute,
      scrollTop,
      fetchHadith,
      fetchAyah,
      fetchMeaning,
      listen,
      mushaf,
      cards,
      rich,
      ...more,
      ...(import.meta.env.VITE_POLISH_LESSONS === 'on' && night !== null ? { premium: { night, ...(painted ? { painted } : {}) } } : {}),
      ...(import.meta.env.VITE_THEME_INK === 'on' && night !== null && ink ? { premium: { night, ink } } : {}),
    })
    mounted.current = lesson
    let alive = true
    if (translitSura && lesson.setTranslit)
      void fetchTranslit(translitSura).then((lines) => {
        if (alive && lines) lesson.setTranslit?.(lines)
      })
    onMounted?.(lesson, () => alive)
    return () => {
      alive = false
      lesson.destroy()
      mounted.current = null
      setSlots([])
      setCardSlots([])
      setMushafSlots([])
      setRichSlots([])
    }
  }, [lang, ready, own, readerLang, data, mount, translitSura, listen, mushaf, cards, rich, more, onMounted, night, painted, ink])
  // the page's stylesheet is scoped to #lsn-<id> (scripts/lessons/build.mjs): an id, so the app's classes do not reach in
  return (
    <div className="lsn-frame">
      <div ref={ref} id={`lsn-${id}`} className="lsn" data-lesson={id} />
      {slots.map((x) =>
        createPortal(x.spec.kind === 'ayah' ? <ListenAyah id={x.spec.id} meaning={x.spec.meaning} /> : <ListenText text={x.spec.text} lang={x.spec.lang} role={x.spec.role} guard={x.spec.guard} />, x.el, String(x.n)),
      )}
      {mushafSlots.map((x) =>
        createPortal(<MushafAyah sura={x.spec.sura} aya={x.spec.aya} id={x.spec.id} fallback={x.spec.text} srHidden as="span" className="lsn-ayah" mark={lessonMark} complexSource />, x.el, `m${x.n}`),
      )}
      {cardSlots.map((x) => createPortal(<CardsButtons lang={lang} onStep={() => openStep(x.el)} onWhole={openWhole} />, x.el, `c${x.n}`))}
      {richSlots.map((x) => createPortal(<AnyRich route="lessons" id={x.spec.id} />, x.el, `r${x.n}`))}
      <CardsSheet open={!!deck} onClose={() => setDeck(null)} deck={deck} />
    </div>
  )
}
