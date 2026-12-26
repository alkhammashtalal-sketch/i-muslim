// «أذكار المواقف» (reply 0050 ج, د; board out/design-v2/mawaqif): the grid of situations with «افتحها تلقائيًا» above
// it, a situation opened whole (its stages, our line, the words to say in a large box, the source and grade, the whole
// hadith folded, «التالي» and a swipe between the stages and adhkar), and the page that explains the three ways to open
// it by itself. Reached at /mawaqif/<situation>?step=<stage> (the app's link imuslim://mawaqif/…) and /mawaqif/auto.
// The screen stays on while a situation is open. Nothing is shown before the table's review.
// One adhkar page (add-on 0072-add160 §ب10): the grid is the tab «المواقف» of the adhkar page (adhkar/Adhkar.tsx,
// /today/adhkar?part=mawaqif); the old address /mawaqif (the home card, the iPhone's control imuslim://mawaqif, old
// links) and /mawaqif/auto in a browser go there, the address replaced.
import { notMine } from '../../../paging/covered'
import { AnyRich } from '../../../anylang/AnyRich'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import { digitsIn, useI18n } from '../../../i18n'
import { isAndroid, isNative } from '../../../native/platform'
import { navigate } from '../../../quran/route'
import { getHadith, hadeethEncUrl, type HadithView } from '../hadith-client'
import { isOffline, OFFLINE_LINE } from '../../../offline-line/strings'
import { TrSourceLine } from '../ToolParts'
import { trSource, withMethod2 } from '../tr-source'
import { useMethod2 } from '../../method2/m2-load'
import { adab } from '../../hadith/adab'
import { Screen } from '../Screen'
import { mawaqifTabPath } from './mawaqif-tab'
import { fill } from '../format'
import { IcCarAuto, IcMic, IcNfc } from './icons'
import { DhikrSay } from './DhikrSay'
import { situationDeck } from './share-dhikr'
import { ShareAsCard } from '../../cards/ShareAsCard'
import { shareable } from '../../cards/shareable'
import { DhikrVirtue, TimesPanel, timesOf, useNotes, type TimeKey } from '../adhkar/Virtue'
import { InStyle } from '../../in-style'
import { watchInk } from '../../ink-centre'

/** The virtue's and the time's framed texts centred by their ink (CLAUDE.md §8; add-on 0072-add279 batch 2). */
const INK = { '.adhkar-times summary': 'y', '.dhikr-virtue .src a': 'y', '.adhkar-times .src a': 'y' } as const
import { useSayFiles } from './say-load'
import { firstStep, mawaqifRoute, situation, situations, stepsOf, type MawaqifItem, type MawaqifStep, type Situation } from './mawaqif-model'
import { mawaqifTrOf, useMawaqifTr } from './mawaqif-langs'
import { keepScreenOn } from './keep-awake'
import { MAWAQIF } from './strings-mawaqif'
import { Words } from './Words'
import { AutoAndroid, SituationActions } from '../../../native/android/Mawaqif'
import { ArtFrame, UNBOXED } from '../../ornament/ArtKit'
import './mawaqif.css'

/** The premium design (relay/w1/topics/mawaqif-premium.md B10), in a build with VITE_POLISH_EMPTY=on only: the page in
 *  B9's painted frame with the situation's icon in its header, and for the home and the mosque HadeethEnc's sections 303
 *  and 306 under «أذكار أخرى في الموضوع» (polish/mawaqif/SituationPremium.tsx). In any other build it is null, the
 *  branch is dead code, and the page is as it was. */
const SitPremium = import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../polish/mawaqif/SituationPremium').then((m) => ({ default: m.SituationFrame }))) : null

/** The same page in «حبر» (theme/adhkar/SituationInk.tsx; v2/in-style.tsx), beside it in a build with VITE_THEME_INK=on
 *  only (and with VITE_ADHKAR_FOCUS=1, whose words its foot reads); in any other build, null. */
const SitInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_EMPTY === 'on' && import.meta.env.VITE_ADHKAR_FOCUS === '1' ? lazy(() => import('../../../theme/adhkar/SituationInk')) : null

/** Where the reader is among a situation's adhkar, and the moves between them, for a frame that draws them itself. */
export type SitMoves = { at: number; n: number; prev: string; next: string; go: (i: number) => void }

/** The situation page's frame: the daily screens' (Screen), or the premium one. `steps`: the moves as the page draws them, under
 *  the dhikr; «حبر» draws its own at the screen's foot from `moves`. `after`: what follows them. */
function SitFrame({ sit, moves, steps, after, children }: { sit: Situation; moves: SitMoves; steps: ReactNode; after: ReactNode; children: ReactNode }) {
  const { lang } = useI18n()
  if (import.meta.env.VITE_POLISH_EMPTY === 'on' && SitPremium) {
    const ornate = (
      <Suspense fallback={<div className="dt-screen" />}>
        <SitPremium sit={sit}>
          {children}
          {steps}
          {after}
        </SitPremium>
      </Suspense>
    )
    return SitInk ? (
      <InStyle
        ink={
          <SitInk sit={sit} moves={moves}>
            {children}
            {after}
          </SitInk>
        }
        ornate={ornate}
      />
    ) : (
      ornate
    )
  }
  return (
    <Screen title={sit.name[lang]}>
      {children}
      {steps}
      {after}
    </Screen>
  )
}

const grade = (g: string) => (/حسن/.test(g) && !/صحيح/.test(g) ? ' hasan' : '')

/** The whole hadith, folded under the box, loaded when opened; its translation in the content language when the source has it. */
function FullHadith({ item }: { item: MawaqifItem }) {
  const { lang, content } = useI18n()
  const s = MAWAQIF[lang]
  const [open, setOpen] = useState(false)
  const [h, setH] = useState<HadithView | null | 'failed'>(null)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!open) return
    let alive = true
    setH(null)
    void getHadith(item.hadith, content).then((v) => alive && setH(v ?? 'failed'))
    return () => {
      alive = false
    }
  }, [open, item.hadith, content, tries])
  return (
    <details className="mq-full" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)} data-testid="mq-full">
      <summary>{s.full}</summary>
      {h === 'failed' && isOffline() ? (
        <p className="tool-note" data-testid="offline-line">
          {OFFLINE_LINE[lang].connect}
        </p>
      ) : h === 'failed' ? (
        <p className="tool-note">
          {s.failed}{' '}
          <button type="button" className="text-link" onClick={() => setTries((n) => n + 1)}>
            {s.retry}
          </button>
        </p>
      ) : !h ? (
        <p className="tool-note" role="status">
          {s.loading}
        </p>
      ) : (
        <>
          <p className="mq-full-text" lang="ar" dir="rtl">
            {adab(h.text)}
          </p>
          {lang !== 'ar' && h.translation && (
            <p className="mq-full-tr" lang={h.translation.lang} dir={h.translation.lang === 'ur' ? 'rtl' : 'ltr'}>
              {h.translation.text}
            </p>
          )}
          <a className="mq-src-link" href={hadeethEncUrl(item.hadith, lang)} target="_blank" rel="noopener">
            {fill(s.hadithNo, { n: digitsIn(item.hadith, lang) })}
          </a>
        </>
      )}
    </details>
  )
}

/** One dhikr of a situation as its page shows it: our line, its words, how to say them and what they mean outside Arabic,
 *  the takhrij and the grade with HadeethEnc's own in the reader's language, its virtue, and the whole hadith folded.
 *  The situation's page and the Ramadan page's «عند الإفطار» draw this one (Ramadan 1.4.0, r140/spec.md §3: the same
 *  component and its data); there the words have no box of their own, the section being the one frame (CLAUDE.md §8).
 *  `page`: the situation's own page, with the art kit's frame round the words said and «شارك كبطاقة» under the text. */
export function DhikrBody({ sit, cur, last, notes, boxId = 'mq-box', boxClass = 'mq-box', page = false }: { sit: Situation; cur: MawaqifStep; last: boolean; notes: ReturnType<typeof useNotes>; boxId?: string; boxClass?: string; page?: boolean }) {
  const { lang, content, t } = useI18n()
  // HadeethEnc's grade and takhrij in the reader's language beside the Arabic (add-on 0072-add160)
  const trFile = useMawaqifTr(content)
  // and the reviewed method 2 line where HadeethEnc has none (add-on 0072-add163 §ب)
  const m2 = useMethod2(lang !== 'ar' ? content : 'ar')
  // add-on 0072-add264: how to say each dhikr and its meaning, outside Arabic
  const say = useSayFiles()
  const { item } = cur
  const words = <Words item={item} id={boxId} open="«" close="»" boxClass={boxClass} boxStyle={import.meta.env.VITE_ART_KIT === 'on' && page ? UNBOXED : undefined} textClass="mq-words" />
  return (
    <>
      <p className="mq-intro">{item.intro[lang]}</p>
      {import.meta.env.VITE_ART_KIT === 'on' && page && item.kind === 'say' ? (
        <ArtFrame>{words}</ArtFrame>
      ) : (
        words
      )}
      {/* Decision 15 of 1.3 and add-on 0072-add264: how to say the words in the reader's letters, and their meaning
          from Hisn al-Muslim in the reader's language (else its English), where an approved source has them. */}
      {item.kind === 'say' && <DhikrSay files={say} k={`mq:${sit.id}-${cur.index}`} />}
      {item.note && (
        <p className="mq-note" lang="ar" dir="rtl" data-testid="mq-note">
          {item.note}
        </p>
      )}
      {/* the note in a world language on request (decision 143 of 1.3), the Arabic above it as it is */}
      {item.note && <AnyRich route="adhkar" id={`mq:${sit.id}-${cur.index}:note`} />}
      <div className="mq-src">
        {item.attribution && (
          <span lang="ar" dir="rtl">
            {item.attribution}
          </span>
        )}
        <span className={`tool-badge${grade(item.grade)}`} lang="ar" dir="rtl">
          {item.grade}
        </span>
      </div>
      <TrSourceLine tr={withMethod2(item, trSource(item, mawaqifTrOf(trFile, item.hadith)), m2, content)} tier={grade(item.grade) ? '3' : '1'} />
      {/* review-2: a hadith said in consecutive steps (65725) shows its virtue once, under its last */}
      {last && <DhikrVirtue id={item.hadith} at={sit.id} count={item.count ?? null} when={sit.id} notes={notes} />}
      <FullHadith key={item.hadith + cur.index} item={item} />
      {/* «شارك كبطاقة» (all-pages-1224 §3), under the text and apart from «التالي» */}
      {page && shareable({ id: item.hadith, grade: item.grade, attribution: item.attribution }) && <ShareAsCard key={`cards-${cur.index}`} testId="mq-cards" make={() => situationDeck(sit, cur, { lang, content, say, beside: withMethod2(item, trSource(item, mawaqifTrOf(trFile, item.hadith)), m2, content), mark: t.badgeMT })} />}
    </>
  )
}

function SituationPage({ sit, step, dhikr = null }: { sit: Situation; step: string | null; dhikr?: number | null }) {
  const { lang } = useI18n()
  const s = MAWAQIF[lang]
  // add-on 0072-add279 batch 2: the dhikr's virtue and the situation's time, in the reader's language where HadeethEnc has it
  const notes = useNotes()
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => (page.current ? watchInk(page.current, INK) : undefined), [])
  const steps = useMemo(() => stepsOf(sit), [sit])
  const first = firstStep(steps, step, dhikr)
  const [at, setAt] = useState(first)
  useEffect(() => setAt(first), [first])
  useEffect(() => keepScreenOn(), [])
  const cur = steps[at]
  const go = (i: number) => {
    const n = Math.min(steps.length - 1, Math.max(0, i))
    setAt(n)
    const st = steps[n].stage.id
    history.replaceState(history.state, '', `/mawaqif/${sit.id}${st ? `?step=${st}` : ''}`)
  }
  // A swipe between the stages and adhkar, as pages turn: the finger moving right is the next in Arabic, left in English.
  const touch = useRef<{ x: number; y: number } | null>(null)
  const rtl = document.documentElement.dir === 'rtl'
  // A touch in a sheet opened from this page (its events pass up through React to here, a portal too), or while any sheet
  // or dialog is open over it: never a step (Talal 2 December 18:55, add-on 0072-add273 §4).
  const onStart = (e: TouchEvent) => (touch.current = notMine(e.currentTarget as Element, e.target) ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY })
  const onEnd = (e: TouchEvent) => {
    const t = touch.current
    touch.current = null
    if (!t || notMine(e.currentTarget as Element, e.target)) return
    const dx = e.changedTouches[0].clientX - t.x
    const dy = e.changedTouches[0].clientY - t.y
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    go(at + ((rtl ? dx > 0 : dx < 0) ? 1 : -1))
  }
  if (!cur) return <Screen title={sit.name[lang]}>{<p className="tool-note">{s.empty}</p>}</Screen>
  const stages = sit.stages.filter((x) => x.id)
  const nextStep = steps[at + 1]
  const nextLabel = nextStep ? (nextStep.stage.id !== cur.stage.id && nextStep.stage.name ? fill(s.nextTo, { s: nextStep.stage.name[lang] }) : s.next) : null
  const { item } = cur
  const next = (
    <div className="mq-next">
      <span className="mq-dots" aria-label={fill(s.of, { n: String(at + 1), t: String(steps.length) })}>
        {steps.map((x) => (
          <i key={x.index} className={x.index === at ? 'on' : undefined} />
        ))}
      </span>
      {at > 0 && (
        <button type="button" className="mq-nx mq-prev" onClick={() => go(at - 1)}>
          {s.prev}
        </button>
      )}
      {nextLabel && (
        <button type="button" className="mq-nx" onClick={() => go(at + 1)} data-testid="mq-next">
          {nextLabel}
        </button>
      )}
    </div>
  )
  return (
    // B10: in the premium frame the page scrolls inside it (mawaqif-premium.css .mq-page-p)
    <div className={import.meta.env.VITE_POLISH_EMPTY === 'on' ? 'mq-page mq-page-p' : 'mq-page'} ref={page} onTouchStart={onStart} onTouchEnd={onEnd}>
      <SitFrame
        sit={sit}
        moves={{ at, n: steps.length, prev: s.prev, next: nextLabel ?? s.next, go }}
        steps={next}
        // Android: the dhikr on the home screen, and its link for an NFC tag (reply 0067).
        after={isAndroid() && <SituationActions sit={sit} step={cur.stage.id} />}
      >
        {stages.length > 1 && (
          <div role="group" aria-label={s.stages} className="mq-stages">
            {stages.map((st) => (
              <button
                key={st.id}
                type="button"
                className="mq-stage"
                aria-pressed={cur.stage.id === st.id}
                onClick={() => go(steps.findIndex((x) => x.stage.id === st.id))}
                data-testid={`stage-${st.id}`}
              >
                {st.name![lang]}
              </button>
            ))}
          </div>
        )}
        {timesOf(sit.id) && <TimesPanel part={sit.id as TimeKey} notes={notes} />}
        <section className="mq-card" {...(item.kind === 'quran' ? { 'aria-label': item.intro[lang] } : { 'aria-labelledby': 'mq-box' })} data-hadith={item.hadith} data-step={cur.index}>
          <DhikrBody sit={sit} cur={cur} last={steps[at + 1]?.item.hadith !== item.hadith} notes={notes} page />
        </section>
        <p className="mq-awake">{s.awake}</p>
      </SitFrame>
    </div>
  )
}

function Auto() {
  const { lang } = useI18n()
  const s = MAWAQIF[lang]
  const shortcuts = () => {
    void import('@capacitor/app-launcher').then(({ AppLauncher }) => AppLauncher.openUrl({ url: 'shortcuts://' })).catch(() => undefined)
  }
  const Way = ({ icon, title, body, steps, extra, id }: { icon: ReactNode; title: string; body: string; steps: string[]; extra?: ReactNode; id: string }) => (
    <section className="mq-way" aria-labelledby={`mq-way-${id}`} data-testid={`way-${id}`}>
      <span className="mq-way-ic">{icon}</span>
      <div>
        <h2 id={`mq-way-${id}`}>{title}</h2>
        <p>{body}</p>
        {extra}
        <ol>
          {steps.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ol>
      </div>
    </section>
  )
  return (
    <Screen title={s.autoTitle}>
      <p className="mq-lead">{s.autoLead}</p>
      {!isNative() && <p className="tool-note">{s.iosOnly}</p>}
      <Way
        id="voice"
        icon={<IcMic />}
        title={s.voiceTitle}
        body={s.voiceBody}
        steps={s.voiceSteps}
        extra={
          <ul className="mq-phrases">
            {s.phrases.map((p) => (
              <li key={p}>«{p}»</li>
            ))}
          </ul>
        }
      />
      <Way id="car" icon={<IcCarAuto />} title={s.carTitle} body={s.carBody} steps={s.carSteps} />
      <Way id="nfc" icon={<IcNfc />} title={s.nfcTitle} body={s.nfcBody} steps={s.nfcSteps} extra={<p className="mq-needs">{s.nfcNeeds}</p>} />
      {isNative() && (
        <button type="button" className="mq-open" onClick={shortcuts} data-testid="open-shortcuts">
          {s.openShortcuts}
        </button>
      )}
      <p className="tool-note">{s.ourPart}</p>
    </Screen>
  )
}

export function Mawaqif() {
  const r = mawaqifRoute(location.pathname, location.search)
  const sit = r?.page === 'situation' ? situation(r.id) : null
  // The grid's own address, and /mawaqif/auto in a browser (add-on 0072-add61 §2: the web has no «افتحها تلقائيًا»):
  // the adhkar page's tab «المواقف» (add-on 0072-add160 §ب10).
  const toTab = r?.page === 'grid' || (r?.page === 'auto' && !isNative())
  // Nothing before the review, and a situation not in the table: home (as an unknown daily screen).
  useEffect(() => {
    if (!situations().length || (r?.page === 'situation' && !sit)) navigate('/')
    else if (toTab) {
      // The tab in place of the old address, this entry's history state kept (so «back» still returns where it did).
      const state = history.state
      history.replaceState(state, '', mawaqifTabPath(location.search))
      navigate(location.pathname, { replace: true })
      history.replaceState(state, '', location.href)
    }
  })
  if (!situations().length || !r || toTab) return null
  if (r.page === 'auto') return isAndroid() ? <AutoAndroid /> : <Auto />
  if (r.page === 'situation') return sit ? <SituationPage key={sit.id} sit={sit} step={r.step} dhikr={r.item} /> : null
  return null
}
