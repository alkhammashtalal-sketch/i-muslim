// The language picker (reply 0033 §أ1; boards LangPicker, LangSearch, LangNotFound, LangPickerN): a full screen that
// replaces the old language grid on the welcome page and in the settings. The list is the languages the app serves
// content in (data/served-langs.json), each with its badges as computed from the data (reply 0033-add2 §2: they say
// what is missing, «كامل» when nothing is, and a line under the list explains each badge shown); «لغة جهازك» and «آخر ما اخترت»
// above it; a search on the device; and, for a language not served, a request that carries only its normalised name.
// The board's last note («أزرار التطبيق بالعربية والإنجليزية مراجَعة، وبقية اللغات مترجمة آليًا…») is not true of the
// languages that have no interface; a true version of it stands in its place: the two reviewed interface languages, the others
// machine-translated (CLAUDE.md §4: marked as such), English where there is no translation yet, and the ayat and hadiths
// never machine-translated.
import { DraftMtNote } from '../../anylang/DraftMtNote'
import { loadNkoFont } from '../../styles/load-nko'
import { lazy, useEffect, useMemo, useRef, useState } from 'react'
import { numberLocale, useI18n } from '../../i18n'
import { Screen } from '../daily/Screen'
import { InStyle } from '../in-style'
import { LANG_INK } from '../ink-frames-rules8'
import { useInk } from '../use-ink'
import { IcCheck, IcClear, IcGlobe, IcHand, IcInfo, IcLock, IcSearch } from './icons'
import { highlightOrWhole, searchLangs, type Hit } from './search'
import { deviceLang, isServed, loadWorldNames, MEANINGS_ONLY, servedRows, shownBadges, worldNamesGen, worldRows, type Badge, type LangRow } from './served'
import { isWorldLang, type WorldTier } from '../../../../shared/world-langs'
import { alreadyRequested, previousChoice, requestLang, requestTextOf, type RequestResult } from './store'
import { countText, fill, LANG_PICKER, NAMES_TYPED, type LangStrings } from './strings'
import './lang.css'

// The same page in «حبر» (theme/lang/LangInk.tsx; rest-ink.md «اللغة»), in a build with VITE_THEME_INK=on only: this screen's
// own content, handed to its drawing there; in any other build it is null (v2/in-style.tsx). Opened from the welcome it is a
// locked first screen and keeps its look (`locked`).
const LangInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/lang/LangInk')) : null

type Part = { text: string; mark: boolean }
const Marked = ({ parts }: { parts: Part[] }) => (
  <>
    {parts.map((p, i) =>
      p.mark ? (
        <mark key={i} className="lp-mark">
          {p.text}
        </mark>
      ) : (
        p.text
      ),
    )}
  </>
)

// Each badge's text and its line under the list (reply 0033-add2 §2).
const BADGE_TEXT: Record<Badge, (s: LangStrings) => [badge: string, legend: string]> = {
  full: (s) => [s.badgeFull, s.legendFull],
  'no-tafsir': (s) => [s.badgeNoTafsir, s.legendNoTafsir],
  'some-hadith-ar': (s) => [s.badgeSomeHadithAr, s.legendSomeHadithAr],
  'hadith-ar': (s) => [s.badgeHadithAr, s.legendHadithAr],
}

function BadgeTag({ badge, s }: { badge: Badge; s: LangStrings }) {
  return <span className={`lp-badge ${badge === 'full' ? 'is-full' : 'is-partial'}`}>{BADGE_TEXT[badge](s)[0]}</span>
}

/** A row's badges: «كامل» alone, or what is missing (two may stand together, one under the other). */
function BadgeTags({ badges, s }: { badges: readonly Badge[]; s: LangStrings }) {
  if (!badges.length) return null
  if (badges.length === 1) return <BadgeTag badge={badges[0]} s={s} />
  return (
    <span className="lp-badges">
      {badges.map((b) => (
        <BadgeTag key={b} badge={b} s={s} />
      ))}
    </span>
  )
}

// Each tier's text (add-on 0072-add181 §2, §6): a row of the any-language layer shows its tier as it is.
const TIER_TEXT: Record<WorldTier, (s: LangStrings) => [tag: string, legend: string]> = {
  reviewed: (s) => [s.tierReviewed, s.legendReviewed],
  A: (s) => [s.tierA, s.legendA],
  B: (s) => [s.tierB, s.legendB],
  C: (s) => [s.tierC, s.legendC],
}
const TIERS: WorldTier[] = ['reviewed', 'A', 'B', 'C']

function TierTag({ tier, s }: { tier: WorldTier; s: LangStrings }) {
  return (
    <span className={`lp-badge lp-tier is-tier-${tier}`} data-tier={tier}>
      {TIER_TEXT[tier](s)[0]}
    </span>
  )
}

function LangButton({ row, sub, selected, onPick, s, name, subParts }: { row: LangRow; sub?: string; selected: boolean; onPick: (code: string) => void; s: LangStrings; name?: Part[]; subParts?: Part[] }) {
  // Only a row of «لغات أخرى» carries its tier: the first list (the 32 and the other content languages) shows none, as
  // the welcome page's lock has it (CLAUDE.md §8; the coordinator's decision, 19 Nov 2026), and the legend names them.
  const tier = row.tier
  return (
    <button type="button" className="lp-row" aria-pressed={selected} onClick={() => onPick(row.code)}>
      <span className="lp-text">
        <span className="lp-name" lang={row.namesAs ?? row.code} dir="auto">
          {name ? <Marked parts={name} /> : row.native}
        </span>
        {(sub || subParts) && <span className="lp-sub">{subParts ? <Marked parts={subParts} /> : sub}</span>}
        <DraftMtNote code={row.code} as="span" className="lp-draft" />
      </span>
      <BadgeTags badges={row.badges} s={s} />
      {tier && <TierTag tier={tier} s={s} />}
      <span className="lp-check" aria-hidden="true">
        {selected && <IcCheck />}
      </span>
    </button>
  )
}

/** The language picker screen. `content` is the current content language; `onPick` sets it (and the interface). */
export function LangPicker({ content, onPick }: { content: string; onPick: (code: string) => void }) {
  const { lang } = useI18n()
  useEffect(() => loadNkoFont(), [])
  const s = LANG_PICKER[lang]
  const rows = useMemo(() => servedRows(lang), [lang])
  const main = useMemo(() => rows.filter((r) => !MEANINGS_ONLY.has(r.code)), [rows])
  const meaningsOnly = useMemo(() => rows.filter((r) => MEANINGS_ONLY.has(r.code)), [rows])
  // The world languages of the any-language layer the app serves no content in (add-on 0072-add179 §1), last; their
  // English and Arabic names arrive with the picker (served.ts loadWorldNames), their own names at once.
  const [namesGen, setNamesGen] = useState(worldNamesGen)
  useEffect(() => {
    let live = true
    void loadWorldNames().then(() => live && setNamesGen(worldNamesGen()))
    return () => {
      live = false
    }
  }, [])
  const world = useMemo(() => worldRows(lang), [lang, namesGen])
  // One line under the list for each badge the list shows (reply 0033-add2 §2).
  const legend = useMemo(() => shownBadges(rows), [rows])
  const byCode = useMemo(() => new Map([...rows, ...world].map((r) => [r.code, r])), [rows, world])
  const [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  // the rows' and the badges' words by their ink, from the search's parent: the page's own children sit there in both styles
  const ink = useInk(true, LANG_INK)
  const device = useMemo(() => deviceLang(), [])
  const prev = useMemo(() => previousChoice(), [])
  const last = prev && (isServed(prev) || isWorldLang(prev)) && prev !== device ? prev : null
  const hits = useMemo(() => (q.trim() ? searchLangs(q, lang) : null), [q, lang, namesGen])
  const num = useMemo(() => {
    const f = new Intl.NumberFormat(numberLocale(lang))
    return (n: number) => f.format(n)
  }, [lang])
  // Line 2 of a row: the name in the interface language, hidden when it is the same as line 1.
  const subOf = (r: LangRow) => (r.ui !== r.native ? r.ui : undefined)

  const top = [device ? { code: device, sub: s.deviceLang } : null, last ? { code: last, sub: s.lastChosen } : null].filter(
    (x): x is { code: string; sub: string } => !!x && byCode.has(x.code),
  )

  const page = (
    <Screen title={s.title} still>
      <div ref={ink} role="search" className={`lp-search${q ? ' is-on' : ''}`}>
        <span className="lp-search-ic" aria-hidden="true">
          <IcSearch />
        </span>
        <input
          ref={input}
          type="search"
          className="lp-input"
          value={q}
          onChange={(e) => setQ(e.target.value.slice(0, 60))}
          placeholder={fill(s.searchPlaceholder, NAMES_TYPED)}
          aria-label={s.searchLabel}
          // The placeholder follows the page; what is typed follows its own script («Hmong» left to right).
          dir={q ? 'auto' : undefined}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {q && (
          <button
            type="button"
            className="lp-clear"
            aria-label={s.clear}
            onClick={() => {
              setQ('')
              input.current?.focus()
            }}
          >
            <IcClear />
          </button>
        )}
      </div>

      {hits === null ? (
        <>
          {top.length > 0 && (
            <section className="lp-card" aria-label={top.map((x) => x.sub).join(' · ')}>
              {top.map((x) => (
                <LangButton key={x.sub} row={byCode.get(x.code)!} sub={x.sub} selected={x.code === content} onPick={onPick} s={s} />
              ))}
            </section>
          )}
          <div className="lp-head">
            <h2 id="lp-all">{s.allLangs}</h2>
            <span className="lp-count">{countText(s, main.length, lang, num)}</span>
          </div>
          <section className="lp-card" aria-labelledby="lp-all">
            {main.map((r) => (
              <LangButton key={r.code} row={r} sub={subOf(r)} selected={r.code === content} onPick={onPick} s={s} />
            ))}
          </section>
          {/* The languages with the translation of the meanings alone (QuranEnc's other languages, add-on 0072-add60
              §7), in a group of their own under the first: the picker's first screen stays as the welcome page's lock
              has it (CLAUDE.md §8) until the coordinator approves a new one (an open decision: the first header's
              «كل اللغات» with the 31 counted). */}
          {meaningsOnly.length > 0 && (
            <>
              <div className="lp-head">
                <h2 id="lp-meanings">{s.meaningsOnly}</h2>
                <span className="lp-count">{countText(s, meaningsOnly.length, lang, num)}</span>
              </div>
              <section className="lp-card" aria-labelledby="lp-meanings" data-testid="lp-meanings-only">
                {meaningsOnly.map((r) => (
                  <LangButton key={r.code} row={r} sub={subOf(r)} selected={r.code === content} onPick={onPick} s={s} />
                ))}
              </section>
            </>
          )}
          {world.length > 0 && (
            <>
              <div className="lp-head">
                <h2 id="lp-world">{s.worldLangs}</h2>
                <span className="lp-count">{countText(s, world.length, lang, num)}</span>
              </div>
              <section className="lp-card" aria-labelledby="lp-world" data-testid="lp-world">
                {world.map((r) => (
                  <LangButton key={r.code} row={r} sub={subOf(r)} selected={r.code === content} onPick={onPick} s={s} />
                ))}
              </section>
            </>
          )}
          {/* The four tiers (add-on 0072-add181 §2): the 32 of the first list are «مراجَعة», each row below shows its own. */}
          <section className="lp-card lp-legend" aria-label={s.legendTiers} data-testid="lp-tiers">
            {TIERS.map((tier) => (
              <div key={tier} className="lp-legend-row">
                <TierTag tier={tier} s={s} />
                <span>{TIER_TEXT[tier](s)[1]}</span>
              </div>
            ))}
          </section>
          {legend.length > 0 && (
            <section className="lp-card lp-legend" aria-label={s.legendLabel}>
              {legend.map((b) => (
                <div key={b} className="lp-legend-row">
                  <BadgeTag badge={b} s={s} />
                  <span>{BADGE_TEXT[b](s)[1]}</span>
                </div>
              ))}
            </section>
          )}
          <div className="lp-note">
            <span aria-hidden="true">
              <IcInfo />
            </span>
            <p>{s.uiNote}</p>
          </div>
        </>
      ) : hits.length ? (
        <Results hits={hits} q={q} content={content} onPick={onPick} s={s} />
      ) : (
        // A new word is a new request: the panel starts afresh for each normalised name.
        <NotFound key={requestTextOf(q) ?? q} q={q} s={s} english={byCode.get('en')} content={content} onPick={onPick} />
      )}
    </Screen>
  )
  return LangInk ? <InStyle ink={<LangInk title={s.title}>{page.props.children}</LangInk>} ornate={page} locked /> : page
}

function Results({ hits, q, content, onPick, s }: { hits: Hit[]; q: string; content: string; onPick: (code: string) => void; s: LangStrings }) {
  const item = (h: Hit) => {
    const r = h.row
    // Line 2 in the search: the name in the interface language (when not line 1), the English name and the code,
    // as on the board («Arabic · ar»); the words that hold what was typed are highlighted.
    const sub = [r.ui !== r.native ? r.ui : null, r.en !== r.native && r.en !== r.ui ? r.en : null, r.code].filter(Boolean).join(' · ')
    const shownMatched = h.matched.some((f) => f === 'native' || f === 'ui' || f === 'en' || f === 'code')
    const name = highlightOrWhole(r.native, q, !shownMatched)
    const subParts = sub.split(' · ').flatMap((part, i) => [...(i ? [{ text: ' · ', mark: false }] : []), ...(part === r.code && h.matched.includes('code') ? [{ text: part, mark: true }] : highlightOrWhole(part, q, false))])
    return <LangButton key={r.code} row={r} selected={r.code === content} onPick={onPick} s={s} name={name} subParts={subParts} />
  }
  const [first, ...rest] = hits
  // Found only by a spelling slip: the typed name may be a language we do not serve («ألباني» is one slip from
  // «اسباني»), so it can still be requested under the results.
  const onlySlips = hits.every((h) => h.tier === 3)
  return (
    <>
      <p className="sr-only" role="status">
        {s.closest}: {first.row.native}
      </p>
      <h2 className="lp-h2">{s.closest}</h2>
      <section className="lp-card" aria-label={s.closest}>
        {item(first)}
      </section>
      {rest.length > 0 && (
        <>
          <h2 className="lp-h2">{s.moreResults}</h2>
          <section className="lp-card" aria-label={s.moreResults}>
            {rest.slice(0, 12).map(item)}
          </section>
        </>
      )}
      <div className="lp-note">
        <span aria-hidden="true">
          <IcSearch size={17} />
        </span>
        <p>{fill(s.searchHint, NAMES_TYPED)}</p>
      </div>
      {onlySlips && requestTextOf(q) && (
        <>
          <section className="lp-card lp-nf lp-nf-slip" aria-labelledby="lp-slip">
            <p id="lp-slip" className="lp-nf-title">
              {fill(s.notAmong, { q: q.trim() })}
            </p>
            <RequestAction key={requestTextOf(q)} q={q} s={s} />
          </section>
          <div className="lp-note">
            <span aria-hidden="true">
              <IcLock />
            </span>
            <p>{s.requestPrivacy}</p>
          </div>
        </>
      )}
    </>
  )
}

/** The request of a language not served: the button, then thanks; sent once per normalised name on this device. */
function RequestAction({ q, s }: { q: string; s: LangStrings }) {
  const text = requestTextOf(q)
  const [state, setState] = useState<RequestResult | 'idle' | 'busy'>(() => (text && alreadyRequested(text) ? 'already' : 'idle'))
  const send = async () => {
    setState('busy')
    setState(await requestLang(q))
  }
  const done = state === 'sent' || state === 'already'
  return (
    <div className="lp-nf-act">
      {!text ? (
        <p className="lp-nf-msg">{s.requestLetters}</p>
      ) : done ? (
        <p className="lp-nf-msg is-done" role="status">
          {s.requestSent}
        </p>
      ) : (
        <>
          <button type="button" className="lp-request" onClick={send} disabled={state === 'busy'}>
            <IcHand />
            {s.request}
          </button>
          {(state === 'limited' || state === 'failed') && (
            <p className="lp-nf-msg" role="alert">
              {state === 'limited' ? s.requestLimited : s.requestFailed}
            </p>
          )}
        </>
      )}
    </div>
  )
}

function NotFound({ q, s, english, content, onPick }: { q: string; s: LangStrings; english?: LangRow; content: string; onPick: (code: string) => void }) {
  return (
    <>
      <section className="lp-card lp-nf">
        <div className="lp-nf-top">
          <span className="lp-nf-icon" aria-hidden="true">
            <IcGlobe />
          </span>
          <p className="lp-nf-title" role="status">
            {fill(s.notFoundTitle, { q: q.trim() })}
          </p>
          <p className="lp-nf-body">{s.notFoundBody}</p>
        </div>
        <RequestAction q={q} s={s} />
      </section>
      <div className="lp-note">
        <span aria-hidden="true">
          <IcLock />
        </span>
        <p>{s.requestPrivacy}</p>
      </div>
      {english && (
        <>
          <h2 className="lp-h2">{s.untilThen}</h2>
          <section className="lp-card" aria-label={s.untilThen}>
            <LangButton row={english} sub={english.ui !== english.native ? english.ui : undefined} selected={content === 'en'} onPick={onPick} s={s} />
          </section>
        </>
      )}
    </>
  )
}
