// Adhkar (reply 0032 D-5; boards Adhkar and AdhkarN): HadeethEnc's eight adhkar categories, sahih and hasan only,
// each hadith under its HadeethEnc title, whole and verbatim, with the words to say highlighted where they are clear
// (data/adhkar-highlights.json; reply 0031-add16 §2: all of a dhikr's segments or none, and none in a hadith with more
// than one «…» pair until the coordinator's review, decided by the Worker), and a counter only where the hadith states
// the number (data/adhkar-counts.json). Counts stay on the device and start again each day. No audio.
// One adhkar page (add-on 0072-add160 §ب10): «أذكار المواقف»'s grid is the tab «المواقف» here (?part=mawaqif), after
// the two lists; its situations still open whole at /mawaqif/<situation>, and the old /mawaqif comes here.
import { Fragment, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../../../i18n'
import { getAdhkar, type ToolHadith } from '../api'
import { Failed, HadithBlock, HadithTitle, Highlighted, Loading, SourceLine, ToolHead, TrSourceLine, useTools } from '../ToolParts'
import { trSource, withMethod2, type TrSource } from '../tr-source'
import { useMethod2 } from '../../method2/m2-load'
import { mawaqifTrOf, useMawaqifTr } from '../mawaqif/mawaqif-langs'
import { getHadith, hadeethEncUrl } from '../hadith-client'
import { isOffline, OFFLINE_LINE } from '../../../offline-line/strings'
import { Words } from '../mawaqif/Words'
import { MawaqifTiles } from '../mawaqif/MawaqifTiles'
import { MAWAQIF } from '../mawaqif/strings-mawaqif'
import { MAWAQIF_TAB } from '../mawaqif/mawaqif-tab'
import { ADHKAR_SECTIONS, isSection, sectionItems, sectionsShown, situation, type AdhkarSection } from '../mawaqif/mawaqif-model'
import { fill } from '../strings-tools'
import { buzz } from '../../../native/haptics'
import { QuranBox } from './QuranBox'
import { DhikrSay } from '../mawaqif/DhikrSay'
import { useSayFiles } from '../mawaqif/say-load'
import { listDeck, situationDeck } from '../mawaqif/share-dhikr'
import { ShareAsCard } from '../../cards/ShareAsCard'
import { shareable } from '../../cards/shareable'
import { ShareHadith } from '../ShareHadith'
import type { SayFiles } from '../mawaqif/say-model'
import { ADHKAR_SPLIT, boxText, CATS, chipsOf, countKey, isPart, loadCounts, MORNING_EVENING, partItems, partNow, saveCounts, widgetItems, type AdhkarChip, type AdhkarItem, type AdhkarPart } from './adhkar-model'
import { introOf } from './intro'
import { adab } from '../../hadith/adab'
import { versionText } from '../../update/version-text'
import { batch3Shown, DhikrVirtue, TimesPanel, timesOf, useNotes, VirtueBlock, type NotesFile, type TimeKey } from './Virtue'
import { InStyle } from '../../in-style'
import { watchInk } from '../../ink-centre'
import { ADHKAR_FOCUS } from './focus/flag'
import { adhkarHaptics } from './focus/haptics'
import { ArtDivider } from '../../ornament/ArtKit'

/** The page's framed texts centred by their ink (CLAUDE.md §8; add-on 0072-add279): the chips both ways, «متى تقال» and
 *  the sources' links up and down (their start kept). tools.css reads --ink-x/--ink-y in their padding. */
/** The page's framed texts centred by their ink; exported so B10's situation page (polish/mawaqif/SituationPremium.tsx)
 *  centres the same cards' «فضله» source links. */
export const INK = { '.tool-chip': 'both', '.adhkar-times summary': 'y', '.dhikr-virtue .src a': 'y', '.adhkar-times .src a': 'y' } as const

export { CATS }

/** The reading mode (relay/w1/topics/adhkar-focus.md G3): one dhikr on the screen, read in a build with
 *  VITE_ADHKAR_FOCUS=1 only; in any other build this is null and the page is as it was. The build's value is read here
 *  itself (not through focus/flag.ts), so a build without it has no import of the chunk and no chunk. */
const AdhkarFocus = import.meta.env.VITE_ADHKAR_FOCUS === '1' ? lazy(() => import('./focus/AdhkarFocus')) : null

/** The premium design (relay/w1/topics/mawaqif-premium.md B10), in a build with VITE_POLISH_EMPTY=on only: the home of
 *  the time cards, the switch «أذكار» / «أدعية» and the situations by group or the sections, in place of
 *  the rows of chips; a list opened from it in the same painted frame (polish/mawaqif/AdhkarPremium.tsx). In any other
 *  build both are null, the branches are dead code, and the page is as it was. */
const PremiumHome = import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../polish/mawaqif/AdhkarPremium').then((m) => ({ default: m.AdhkarHome }))) : null
const PremiumList = import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../polish/mawaqif/AdhkarPremium').then((m) => ({ default: m.ListFrame }))) : null
/** «حبر» (relay/w1/topics/design-system-ink.md; the boards adhkar.png and dhikr.png of all-pages-1224): the reading mode, the
 *  home and a list in the reader's other style, each beside its ornate chunk, in a build with VITE_THEME_INK=on only; in any
 *  other build they are null and the branches are dead code (v2/in-style.tsx). */
const FocusInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_ADHKAR_FOCUS === '1' ? lazy(() => import('../../../theme/adhkar/FocusInk')) : null
const HomeInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../../theme/adhkar/AdhkarInk').then((m) => ({ default: m.AdhkarHomeInk }))) : null
const ListInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../../theme/adhkar/AdhkarInk').then((m) => ({ default: m.ListInk }))) : null
/** The premium home's second choice in ?part=, «أدعية» (its first is the situations', MAWAQIF_TAB). */
const DUAS_TAB = 'duas'

/** B10: what the address names in the premium design: a list (a time, a section, a category, an old link's) or else the
 *  home, on the choice it names. */
function premiumCat(): Chip {
  const asked = new URLSearchParams(location.search).get('part')
  if (asked === DUAS_TAB) return DUAS_TAB
  if (asked && isSection(asked) && sectionsShown().includes(asked)) return asked
  if (asked && isPart(asked) && ADHKAR_SPLIT) return asked
  if (asked && (CATS as readonly string[]).includes(asked)) return asked as AdhkarChip
  return MAWAQIF_TAB
}

function Counter({ h, part }: { h: ToolHadith; part: AdhkarPart | null }) {
  const { s, num } = useTools()
  const total = h.count!.n
  // Two lists (0048-add1 §ب): each counts on its own, so the morning's count is not the evening's.
  const key = countKey(h.id, part)
  const [n, setN] = useState(() => loadCounts()[key] ?? 0)
  const tap = () => {
    const next = n >= total ? 0 : n + 1
    setN(next)
    saveCounts({ ...loadCounts(), [key]: next })
    if (next === total && (!ADHKAR_FOCUS || adhkarHaptics())) buzz(60)
  }
  return (
    <div className="tool-count">
      <button type="button" onClick={tap} aria-label={fill(s.countAria, { n: num(n), of: num(total) })} data-testid={`count-${h.id}`}>
        {n >= total ? s.done : `${num(n)}/${num(total)}`}
      </button>
      <span>
        {s.tapEach}
        <br />
        {s.resetsDaily}
      </span>
    </div>
  )
}

/** A dhikr of the two lists ready to say (0049 د): our line «تقول في الصباح:» with the hadith's count, then the words in
 *  a box, the list's segments of the hadith's own text in their order (3008's morning built from them by the
 *  replacements its text and explanation name, 0049-add1 أ), or the ayat when the dhikr is reading the Quran (0049-add1
 *  ب). The hadith follows whole. */
export function SayBox({ h, part, say }: { h: AdhkarItem; part: AdhkarPart; say: SayFiles | null }) {
  const { s, num } = useTools()
  if (!h.box.length && !h.quran) return null
  // add-on 0072-add279 §5: the line the widget shows too (intro.ts)
  const intro = introOf(h, part, s, num)
  return (
    <>
      <p className="dhikr-intro">{intro}</p>
      {h.quran ? (
        <QuranBox h={h} />
      ) : (
        <p className="dhikr-box" id={`adhkar-${h.id}`} lang="ar" dir="rtl" data-testid={`box-${h.id}`}>
          {adab(`(${boxText(h.box)})`)}
        </p>
      )}
      {/* Decision 15 of 1.3 and add-on 0072-add266: under the box, outside Arabic, how to say it and its meaning
          (Hisn al-Muslim, HadeethEnc, else the line that none is approved in the reader's language yet). */}
      {!h.quran && <DhikrSay files={say} k={`${part}:${h.id}`} />}
      {/* 0072-add79 §1: the narration whose wording the box takes, with its page. */}
      {h.wording && (
        <p className="dhikr-wording" data-testid={`wording-${h.id}`}>
          <a href={h.wording.url} target="_blank" rel="noopener noreferrer">
            {fill(s.wordingOf[h.wording.book], { n: num(h.wording.n) })}
          </a>
        </p>
      )}
    </>
  )
}

/** The adhkar categories' card is titled by HadeethEnc's translation of the hadith's title (ToolParts HadithTitle):
 *  where that title is the dhikr's own meaning (data/hadeethenc-dhikr), it is not said twice under the words. */
function titleIsMeaning(say: SayFiles | null, k: string, h: { translation?: { title: string | null } | null }) {
  const row = say?.hde?.rows[k]
  return !!row?.meaning && !say?.hisn?.rows[k] && h.translation?.title?.trim() === row.meaning.trim()
}

/** «الحديث كاملًا» (0049-add2): under the box, the source line that never folds (the grade, the attribution and the
 *  counter), then a button that opens the hadith in the card itself, under it; every card folded at each opening of the
 *  list, a link to the hadith opening its card. Closing keeps the card's head in view. */
function DhikrCard({
  id,
  labelled,
  label,
  head,
  grade,
  tier,
  attribution,
  composed,
  tr,
  counter,
  virtue,
  share,
  open: startOpen,
  children,
}: {
  id: string
  labelled: boolean
  label: string
  head: ReactNode
  grade: string | null
  tier: string
  attribution: string | null
  /** 3008's morning (0049-add1 أ): our own line, that the hadith has the evening's words, right under the source and never
   *  folded (the council of 24 Dec 2026, second list, item 1): who reads the box and the grade reads it too. */
  composed?: ReactNode
  /** The language row's grade and takhrij beside the Arabic (add-on 0072-add160). */
  tr: TrSource | null
  counter?: ReactNode
  /** add-on 0072-add279 §4: «فضله», under the counter, never folded. */
  virtue?: ReactNode
  /** «شارك كبطاقة» (all-pages-1224 §3), at the card's end; none where the grade is not shared (cards/shareable.ts). */
  share?: ReactNode
  open: boolean
  children: ReactNode
}) {
  const { s } = useTools()
  const [open, setOpen] = useState(startOpen)
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    if (startOpen) card.current?.scrollIntoView({ block: 'start' })
  }, [startOpen])
  const toggle = () => {
    if (open && card.current && card.current.getBoundingClientRect().top < 0) card.current.scrollIntoView({ block: 'start' })
    setOpen(!open)
  }
  const foldId = `fold-${id}`
  return (
    <section ref={card} className="tool-card" data-hadith={id} {...(labelled ? { 'aria-labelledby': `adhkar-${id}` } : { 'aria-label': label })}>
      {head}
      <div className="dhikr-src">
        {grade && (
          <span className={`tool-badge${tier === '3' ? ' hasan' : ''}`} lang="ar" dir="rtl">
            {grade}
          </span>
        )}
        {attribution && (
          <span className="tool-muted" lang="ar" dir="rtl">
            {attribution}
          </span>
        )}
      </div>
      {composed}
      <TrSourceLine tr={tr} tier={tier} />
      {counter}
      {virtue}
      <button type="button" className="dhikr-more" aria-expanded={open} aria-controls={foldId} onClick={toggle} data-testid={`more-${id}`}>
        <span>{s.fullHadith}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div id={foldId} className="dhikr-fold" hidden={!open} data-testid={`fold-${id}`}>
        {open && children}
      </div>
      {share}
    </section>
  )
}

/** A dhikr of the three lists as the list shows it: the words to say first and the hadith folded under them (0049 د,
 *  0049-add2). One component, so the reading mode's identity test (worker/test/adhkar-focus-140.test.ts) reads the
 *  list's own card. */
export function PartCard({ h, part, say, notes, m2, open }: { h: AdhkarItem; part: AdhkarPart; say: SayFiles | null; notes: NotesFile | null; m2: ReturnType<typeof useMethod2>; open: boolean }) {
  const { s, num, lang, t } = useTools()
  const { content } = useI18n()
  return (
    <DhikrCard
      id={h.id}
      // A Quran box is not the card's name: its words are hidden from VoiceOver and its markers are buttons
      // (add76 §4), so the card is named by its hadith's number, as a card with no box.
      labelled={!!h.box.length && !h.quran}
      label={fill(s.hadithNo, { n: num(Number(h.id)) })}
      open={open}
      head={<SayBox h={h} part={part} say={say} />}
      grade={h.grade}
      tier={h.tier}
      attribution={h.attribution}
      composed={
        h.composed && (
          <p className="dhikr-composed" data-testid={`composed-${h.id}`}>
            {s.composedLine}
          </p>
        )
      }
      tr={lang !== 'ar' ? withMethod2(h, trSource(h, h.translation), m2, content) : null}
      counter={h.count && <Counter key={`${part}:${h.id}`} h={h} part={part} />}
      virtue={<VirtueBlock h={h} part={part} notes={notes} />}
      share={
        shareable(h) &&
        (h.box.length > 0 || h.quran) && (
          <ShareAsCard testId={`dhikr-cards-${h.id}`} make={() => listDeck(h, part, { lang, content, say, beside: lang !== 'ar' ? withMethod2(h, trSource(h, h.translation), m2, content) : null, mark: t.badgeMT })} />
        )
      }
    >
      <FoldBody h={h} />
    </DhikrCard>
  )
}

/** The hadith in the fold: its text with the highlights, the translation, the encyclopedia's line and number. */
export function FoldBody({ h }: { h: ToolHadith }) {
  const { lang, s, num, t } = useTools()
  const tr = lang !== 'ar' ? h.translation : undefined
  return (
    <>
      <div className="tool-text">
        <p lang="ar" dir="rtl">
          <Highlighted text={h.text} phrases={h.highlights ?? []} />
        </p>
      </div>
      {tr && (
        <p className="tool-tr" lang={tr.lang} dir={tr.lang === 'ur' ? 'rtl' : 'ltr'}>
          <span className="lbl">{s.translationLabel}</span>
          {tr.text}
        </p>
      )}
      <SourceLine name={s.hadithSource} detail={fill(s.hadithNo, { n: num(Number(h.id)) })} href={hadeethEncUrl(h.id, lang)} book="hadeethenc">
        <p className="small">{h.version ? `${s.hadithSource} · ${fill(t.versionLine, { v: versionText(h.version, lang) })}` : s.hadithSource}</p>
      </SourceLine>
    </>
  )
}

/** A hadith of one of HadeethEnc's categories as the page lists it: its title, the hadith whole with the highlighted
 *  words' reading, its counter, and «فضله». One component, so the premium design's situation page (B10 item 5,
 *  polish/mawaqif/SituationPremium.tsx) shows the sections «المنزل» and «المسجد» in the very card drawn here. */
export function CatCard({ h, say, notes }: { h: ToolHadith; say: SayFiles | null; notes: NotesFile | null }) {
  const { content } = useI18n()
  const { s } = useTools()
  return (
    <section className="tool-card" data-hadith={h.id} aria-labelledby={`adhkar-${h.id}`}>
      <HadithTitle h={h} id={`adhkar-${h.id}`} />
      <HadithBlock h={h} trGrade>
        {/* add-on 0072-add266: the highlighted words' reading, and their meaning unless the card's title
            already is HadeethEnc's own translation of the same words */}
        {(h.highlights?.length ?? 0) > 0 && <DhikrSay files={say} k={h.id} meaning={!titleIsMeaning(say, h.id, h)} none={!(h.translation?.text && h.translation.lang === content)} />}
        {h.count && <Counter key={h.id} h={h} part={null} />}
      </HadithBlock>
      {/* add279 §4–§5 (batch 3): «فضله» under a category's hadith too, the same block as the lists' */}
      {batch3Shown() && <DhikrVirtue id={h.id} count={h.count?.n ?? null} when={null} notes={notes} />}
      <ShareHadith h={h} kicker={s.adhkarTitle} trGrade />
    </section>
  )
}

/** A dhikr of «أذكار المواقف» in the adhkar page's new sections (0050 ب): its hadith loaded when opened. */
function SectionFold({ hadith, highlights }: { hadith: string; highlights: string[] }) {
  const { content } = useI18n()
  const { s, lang } = useTools()
  const [h, setH] = useState<ToolHadith | null | 'failed'>(null)
  useEffect(() => {
    let alive = true
    void getHadith(hadith, content).then((v) =>
      alive && setH(v ? { id: hadith, title: null, text: v.text, grade: v.grade, attribution: v.attribution, tier: '1', version: null, highlights, ...(v.translation ? { translation: { lang: v.translation.lang, text: v.translation.text } as ToolHadith['translation'] } : {}) } : 'failed'),
    )
    return () => {
      alive = false
    }
  }, [hadith, content, highlights])
  if (h === 'failed') return <p className="tool-note">{isOffline() ? OFFLINE_LINE[lang].connect : s.failed}</p>
  return h ? <FoldBody h={h} /> : <Loading />
}

function SectionCards({ k }: { k: AdhkarSection }) {
  const { lang, t } = useTools()
  const { content } = useI18n()
  const trFile = useMawaqifTr(content)
  const m2 = useMethod2(content)
  const say = useSayFiles()
  // add-on 0072-add279 batch 2: the virtues' and the times' texts in the reader's language
  const notes = useNotes()
  const opened = new URLSearchParams(location.search).get('hadith')
  return (
    <>
      {sectionItems(k).map(({ situation: sit, step }, i, all) => {
        const it = step.item
        const id = `${sit.id}-${step.index}`
        const stageHead = (all[i - 1]?.situation.id !== sit.id || all[i - 1]?.step.stage.id !== step.stage.id) && (step.stage.name || ADHKAR_SECTIONS[k].length > 1)
        return (
          <Fragment key={id}>
            {/* add-on 0072-add279 batch 2: «متى تقال» where a situation with its time begins («النوم»، «الاستيقاظ») */}
            {all[i - 1]?.situation.id !== sit.id && timesOf(sit.id) && <TimesPanel part={sit.id as TimeKey} notes={notes} />}
            {stageHead && <h2 className="tool-subhead">{step.stage.name ? step.stage.name[lang] : sit.name[lang]}</h2>}
            <DhikrCard
              id={id}
              labelled={it.kind !== 'quran'}
              label={it.intro[lang]}
              open={opened === it.hadith}
              grade={it.grade}
              tier={/حسن/.test(it.grade) && !/صحيح/.test(it.grade) ? '3' : '1'}
              attribution={it.attribution}
              tr={withMethod2(it, trSource(it, mawaqifTrOf(trFile, it.hadith)), m2, content)}
              // review-2: a hadith said in consecutive steps (65725) shows its virtue once, under its last
              virtue={all[i + 1]?.situation.id === sit.id && all[i + 1]?.step.item.hadith === it.hadith ? undefined : <DhikrVirtue id={it.hadith} at={sit.id} count={it.count ?? null} when={sit.id} notes={notes} />}
              share={shareable({ id: it.hadith, grade: it.grade, attribution: it.attribution }) && <ShareAsCard testId={`dhikr-cards-${id}`} make={() => situationDeck(sit, step, { lang, content, say, beside: withMethod2(it, trSource(it, mawaqifTrOf(trFile, it.hadith)), m2, content), mark: t.badgeMT })} />}
              head={
                <>
                  <p className="dhikr-intro">{it.intro[lang]}</p>
                  <Words item={it} id={`adhkar-${id}`} open="(" close=")" boxClass="dhikr-words" textClass="dhikr-box" />
                  {/* add-on 0072-add264: how to say it and its meaning, outside Arabic */}
                  {it.kind === 'say' && <DhikrSay files={say} k={`mq:${id}`} />}
                  {it.note && (
                    <p className="mq-note" lang="ar" dir="rtl">
                      {it.note}
                    </p>
                  )}
                </>
              }
            >
              <SectionFold hadith={it.hadith} highlights={it.segments} />
            </DhikrCard>
          </Fragment>
        )
      })}
    </>
  )
}

type Chip = AdhkarChip | AdhkarSection | typeof MAWAQIF_TAB | typeof DUAS_TAB

export function Adhkar() {
  const { s, lang } = useTools()
  // HadeethEnc's translation in the content language (reply 0033 §أ1); none for a language it does not cover.
  const { content } = useI18n()
  // the reviewed method 2 line where HadeethEnc's row gives no grade or takhrij (add-on 0072-add163 §ب)
  const m2 = useMethod2(lang !== 'ar' ? content : 'ar')
  const say = useSayFiles()
  // add-on 0072-add279: the virtues' and the times' texts in the reader's language (HadeethEnc's rows)
  const notes = useNotes()
  const mainRef = useRef<HTMLElement>(null)
  // The reading mode first in the three lists, the page whole behind «القائمة» (?view=list, so «back» from it comes back
  // to the reading); a build without VITE_ADHKAR_FOCUS has the page alone, as before.
  const [view, setView] = useState<'focus' | 'list'>(() => (ADHKAR_FOCUS && new URLSearchParams(location.search).get('view') !== 'list' ? 'focus' : 'list'))
  useEffect(() => {
    if (!ADHKAR_FOCUS) return
    // the shared motion tokens and the buttons' press (G4), with the page's chunk
    if (import.meta.env.VITE_ADHKAR_FOCUS === '1') void import('../../motion/motion.css')
    const h = () => setView(new URLSearchParams(location.search).get('view') === 'list' ? 'list' : 'focus')
    window.addEventListener('popstate', h)
    return () => window.removeEventListener('popstate', h)
  }, [])
  const showList = () => {
    const q = new URLSearchParams(location.search)
    q.set('view', 'list')
    history.pushState(history.state, '', `${location.pathname}?${q.toString()}`)
    setView('list')
  }
  useEffect(() => (mainRef.current ? watchInk(mainRef.current, INK) : undefined), [view])
  // The two lists, when reviewed (0048-add1 §ب): the one the time asks for, or the one a link names (?part=).
  const [cat, setCatState] = useState<Chip>(() => {
    if (import.meta.env.VITE_POLISH_EMPTY === 'on') return premiumCat()
    const asked = new URLSearchParams(location.search).get('part')
    if (asked === MAWAQIF_TAB && sectionsShown().length) return MAWAQIF_TAB
    if (asked && isSection(asked) && sectionsShown().includes(asked)) return asked
    if (!ADHKAR_SPLIT) return MORNING_EVENING
    return asked && isPart(asked) ? asked : partNow()
  })
  // The tab «المواقف» in the address (add-on 0072-add160 §ب10), so «back» from a situation opened from it comes back to
  // it; leaving it, the address names the chip chosen where ?part= can name it, else none.
  const setCat = (c: Chip) => {
    if (import.meta.env.VITE_POLISH_EMPTY === 'on') {
      // B10: the home's switch in place; a list over the home, so «back» comes home to it
      const q = new URLSearchParams(location.search)
      q.set('part', c)
      q.delete('hadith')
      q.delete('i')
      const url = `${location.pathname}?${q.toString()}`
      if (c === MAWAQIF_TAB || c === DUAS_TAB) history.replaceState(history.state, '', url)
      else history.pushState(history.state, '', url)
      setCatState(c)
      return
    }
    setCatState(c)
    const q = new URLSearchParams(location.search)
    const was = q.get('part')
    if (c === MAWAQIF_TAB) q.set('part', MAWAQIF_TAB)
    else if (was === MAWAQIF_TAB) {
      if (isPart(c) || isSection(c)) q.set('part', c)
      else q.delete('part')
    } else return
    const qs = q.toString()
    history.replaceState(history.state, '', `${location.pathname}${qs ? `?${qs}` : ''}`)
  }
  // B10: «back» from a list returns to the premium home (the address read again)
  useEffect(() => {
    if (import.meta.env.VITE_POLISH_EMPTY !== 'on') return
    const h = () => setCatState(premiumCat())
    window.addEventListener('popstate', h)
    return () => window.removeEventListener('popstate', h)
  }, [])
  const part = isPart(cat) ? cat : null
  const section = isSection(cat) ? cat : null
  const [state, setState] = useState<{ items?: (ToolHadith | AdhkarItem)[]; error?: boolean }>({})
  // A list that arrives after another category was chosen is dropped, so a quick second tap never shows the first
  // category's adhkar under the second's chip.
  const load = useCallback(() => {
    let current = true
    setState({})
    if (isSection(cat) || cat === MAWAQIF_TAB || cat === DUAS_TAB) return
    getAdhkar(isPart(cat) ? MORNING_EVENING : cat, content).then(
      (r) => current && setState({ items: isPart(cat) ? partItems(r.items, cat) : r.items }),
      () => current && setState({ error: true }),
    )
    return () => {
      current = false
    }
  }, [cat, content])
  useEffect(load, [load])
  // The chips: the two lists, then «المواقف» (the situations' grid, add-on 0072-add160 §ب10) and «أذكار المواقف»'s
  // sections once its table is reviewed (0050 ب), then the rest.
  const chips = chipsOf()
  const sections = sectionsShown()
  const mq: Chip[] = sections.length ? [MAWAQIF_TAB, ...sections] : []
  // the three lists first (add-on 0072-add279 §2), then «المواقف»
  const allChips: Chip[] = ADHKAR_SPLIT ? [...chips.slice(0, 3), ...mq, ...chips.slice(3)] : [...chips, ...mq]
  const q = new URLSearchParams(location.search)
  // add-on 0072-add279 §5: the widget's page opens its dhikr (?i=<n>, its place among the widget's pages of the list)
  const iAt = q.get('i')
  const opened =
    q.get('hadith') ?? (part && iAt && /^\d{1,3}$/.test(iAt) && state.items ? (widgetItems(state.items as AdhkarItem[])[Number(iAt)]?.id ?? null) : null)
  const chipName = (c: Chip) =>
    c === MAWAQIF_TAB
      ? MAWAQIF[lang].grid
      : c === DUAS_TAB
        ? s.adhkarTitle
      : isSection(c)
        ? c === 'sleep'
          ? s.sleepWaking
          : (situation(ADHKAR_SECTIONS[c][0])?.name[lang] ?? c)
        : s.cat[c]

  if (AdhkarFocus && part && view === 'focus') {
    const ornate = (
      <Suspense fallback={<Loading />}>
        <AdhkarFocus key={part} part={part} items={state.items as AdhkarItem[] | undefined} error={!!state.error} onRetry={load} opened={opened} say={say} notes={notes} m2={m2} onList={showList} />
      </Suspense>
    )
    if (!FocusInk) return ornate
    // «حبر»'s chips over the dhikr: another list in place of this one, so «back» still comes home
    const swap = (c: AdhkarPart) => {
      const q = new URLSearchParams(location.search)
      q.set('part', c)
      q.delete('hadith')
      q.delete('i')
      history.replaceState(history.state, '', `${location.pathname}?${q.toString()}`)
      // with its dhikrs still to come: the list before it would be measured by this one's place, and that place written over
      setState({})
      setCatState(c)
    }
    // and «المواقف» over it: «back» from them comes back to the dhikr
    const toHome = () => {
      const q = new URLSearchParams(location.search)
      q.set('part', MAWAQIF_TAB)
      q.delete('hadith')
      q.delete('i')
      // (openToday's own mark: there is a page of the app to go back to, also where the reading was opened by a link)
      history.pushState({ ...(history.state ?? {}), muslimToday: true }, '', `${location.pathname}?${q.toString()}`)
      setCatState(MAWAQIF_TAB)
    }
    return (
      <InStyle
        ink={<FocusInk key={part} part={part} items={state.items as AdhkarItem[] | undefined} error={!!state.error} onRetry={load} opened={opened} say={say} notes={notes} m2={m2} onList={showList} onPart={swap} onHome={toHome} />}
        ornate={ornate}
      />
    )
  }

  // The page's lists under the chips (and, in the premium design, under its painted header in place of them).
  const body = (
    <>
      {part && <TimesPanel part={part} notes={notes} />}
      {cat === MAWAQIF_TAB ? (
        <MawaqifTiles />
      ) : section ? (
        <SectionCards key={section} k={section} />
      ) : state.error ? (
        <Failed onRetry={load} />
      ) : !state.items ? (
        <Loading />
      ) : state.items.length === 0 ? (
        <p className="tool-note">{s.empty}</p>
      ) : (
        state.items.map((h) => (
          <Fragment key={`${cat}:${h.id}`}>
            {part ? (
              <PartCard h={h as AdhkarItem} part={part} say={say} notes={notes} m2={m2} open={opened === h.id} />
            ) : (
              <CatCard h={h} say={say} notes={notes} />
            )}
          </Fragment>
        ))
      )}
      {cat !== MAWAQIF_TAB && <p className="tool-note">{s.adhkarNote}</p>}
    </>
  )

  if (PremiumHome && PremiumList) {
    if (cat === MAWAQIF_TAB || cat === DUAS_TAB) {
      const choice = cat === DUAS_TAB ? 'duas' : 'mawaqif'
      const ornate = (
        <Suspense fallback={<div className="dt-screen" />}>
          <PremiumHome choice={choice} onChoice={setCat} onOpen={setCat} />
        </Suspense>
      )
      return HomeInk ? <InStyle ink={<HomeInk choice={choice} onChoice={setCat} onOpen={setCat} />} ornate={ornate} /> : ornate
    }
    const ornate = (
      <Suspense fallback={<div className="dt-screen" />}>
        <PremiumList title={chipName(cat)} ink={INK}>
          {body}
        </PremiumList>
      </Suspense>
    )
    if (!ListInk) return ornate
    return (
      <InStyle
        ink={
          <ListInk title={chipName(cat)} ink={INK}>
            {body}
          </ListInk>
        }
        ornate={ornate}
      />
    )
  }

  return (
    <>
      <ToolHead title={s.adhkarTitle} />
      {import.meta.env.VITE_ART_KIT === 'on' && <ArtDivider />}
      <main id="main" className={ADHKAR_FOCUS ? 'tool scroll adhkar-motion' : 'tool scroll'} ref={mainRef}>
        <div role="group" aria-label={s.categories} className="tool-chips">
          {allChips.map((c) => (
            <button key={c} type="button" className="tool-chip" aria-pressed={cat === c} onClick={() => setCat(c)} data-testid={c === MAWAQIF_TAB ? 'chip-mawaqif' : `chip-${c}`}>
              {chipName(c)}
            </button>
          ))}
        </div>
        {body}
      </main>
    </>
  )
}
