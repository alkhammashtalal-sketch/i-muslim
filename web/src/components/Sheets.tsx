import { lazy, Suspense, useEffect, useId, useState, type ReactNode } from 'react'
import { WorldSettings } from '../anylang/WorldSettings'
import { worldLang } from '../../../shared/world-langs'
import type { PassageResponse, Quote, ReportReason } from '../../../shared/api'
import { getPassage, sendReport, type DemoKind } from '../api/client'
import { useI18n } from '../i18n'
import { isOffline, OFFLINE_LINE } from '../offline-line/strings'
import { useInstall } from '../install'
import { isNative } from '../native/platform'
import { AlertSettings } from '../native/AlertSettings'
import { AppIconSettings } from '../native/AppIconSettings'
import { LookSettings } from '../v2/home/sky/LookSettings'
import type { LookDef } from '../v2/home/sections/registry'
import { homeLookOf, lookHistoryOf, qiblaOf } from '../v2/home/sky/look'
import { BackupSettings } from '../storage/BackupSettings'
import { EraseSettings } from '../storage/EraseSettings'
import { OurPromise } from '../trust/OurPromise'
import { FajrAlarmSettings } from '../native/FajrAlarmSettings'
import { AdhkarHapticsRow } from '../v2/daily/adhkar/focus/settings-entry'
import type { FontSize, Settings } from '../settings'
import { Actions } from './Actions'
import { IconCheck, IconPlusSquare, IconShareIos } from './Icons'
import { displayRef, fmt, numFmt } from '../quran/format'
import { ShurutNote } from '../trust/ShurutNote'
import { isShurutPassage } from '../trust/shurut'
import { MushafFrame } from './Ornaments'
import { Sheet } from './Sheet'
import { useInk } from '../v2/use-ink'
import { RECITERS, reciterLabel, useReciter } from '../quran/recitation'
import { RECITATION } from '../quran/recitation-strings'
import { MeaningBlock } from '../quran/Meaning'
import { IconChevronEnd, IconPin } from '../v2/answer/icons'
import { useSources, type PinType } from '../v2/answer/pins'
import { PinSheet } from '../v2/answer/SourceSheets'
import { ANSWER } from '../v2/answer/strings'
import { nativeName } from '../v2/lang/served'
import { ReciterAvatar } from '../v2/reading/ReciterAvatar'
import { DOWNLOADS } from '../quran/download-strings'
import { downloadedBytes, formatBytes, useDownloads } from '../quran/downloads'
import { SOURCES_UI } from '../v2/sources/strings'
import { sitePage } from '../v2/site/links'
import { SITE_LINKS } from '../v2/site/strings'
import { NM_ENTRY } from '../starter/new-muslim/entry'
import { NM_PATH } from '../starter/new-muslim/route'
import { openToday } from '../v2/daily/Screen'

type Base = { open: boolean; onClose: () => void }

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel = false,
}: {
  label: string
  value: T
  options: [T, string][]
  onChange: (v: T) => void
  /** The row above already shows the title (reply 0045 ج: «حجم الخط» once): the label is for screen readers only. */
  hideLabel?: boolean
}) {
  // An id from useId (add-on 0072-add34 §ب3): `seg-${label}` had a space («seg-حجم الخط»), and aria-labelledby reads a
  // space as two ids, so the group had no name for VoiceOver.
  const id = useId()
  return (
    <div className={hideLabel ? 'row row-seg-only' : 'row'}>
      <span className={hideLabel ? 'sr-only' : 'row-label'} id={id}>
        {label}
      </span>
      <div className="segmented" role="radiogroup" aria-labelledby={id}>
        {options.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

type SettingsProps = Base & {
  /** «صمّم صفحتك» (add-on 0072-add256): opens the builder */
  onBuild?: () => void
  /** «مظهر يومك»'s live previews (thumbs255, add256 §4): the home's page drawn with a look (App.tsx) */
  thumbPage?: (def: LookDef) => ReactNode
  settings: Settings
  update: (p: Partial<Settings>) => void
  onClear: () => void
  onSources: () => void
  onAbout: () => void
  onInstall: () => void
  onLanguage: () => void // the language picker screen (reply 0033 §أ1)
  onReciters: () => void // the reciters page, where the reciter is chosen (reply 0047 §1)
  onDownloads: () => void // «التنزيلات» (reply 0056 أ)
  onDemo?: (kind: DemoKind) => void // demo buttons, local development only
}

// «احفظ أسئلتي الأخيرة» and «أعد السؤال تلقائيًا» (B19 «اسأل», relay/w1/topics/ask-premium.md), in a build with
// VITE_POLISH_ASK=on only: off, the row below is dead code and its chunk is not in the build.
const AskSettings = import.meta.env.VITE_POLISH_ASK === 'on' ? lazy(() => import('../v2/polish/ask/AskSettings')) : null
// «منبّه السحور» and «ضبط التاريخ الهجري» (Ramadan 1.4.0): their own chunks, asked for when the settings open.
const SuhoorSettings = lazy(() => import('../native/SuhoorSettings'))
const HijriSettings = lazy(() => import('../v2/daily/HijriAdjust'))
// «نمط التصميم» and «المظهر» («حبر», QUEUE 15 Dec 03:45 §2; theme/StyleSettings.tsx), under the language, in a build with
// VITE_THEME_INK=on only: off, «مظهر يومك» below folds to the element it was and the chunk is not in the build.
const StyleSettings = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../theme/StyleSettings')) : null

export function SettingsSheet({ open, onClose, settings, update, onClear, onSources, onAbout, onInstall, onLanguage, onReciters, onDownloads, onDemo, onBuild, thumbPage }: SettingsProps) {
  const { t, lang } = useI18n()
  const reciter = useReciter()
  useDownloads() // the size of «التنزيلات» stays current
  const a = ANSWER[lang]
  const pins = useSources().pins
  const [pinFor, setPinFor] = useState<PinType | null>(null)
  // The settings' choices, sound rows and text buttons centred by their ink (CLAUDE.md §8; ink-nudge.ts): the sheet's body.
  const ink = useInk(true)
  const pinName = (type: PinType) => {
    const v = pins[type]
    if (v === 'muyassar') return t.tafsirMuyassar
    if (v === 'saadi') return t.tafsirSaadi
    if (v === 'all') return type === 'tafsir' ? a.pinAllTafsir : a.pinAllHadith
    return a.pinBest
  }
  const pinRow = (type: PinType, label: string) => (
    <button type="button" className="v2-set-row" aria-haspopup="dialog" onClick={() => setPinFor(type)}>
      <span className="v2-set-label">{label}</span>
      <span className="v2-set-value">
        {pinName(type)}
        {pins[type] !== 'best' && pins[type] !== 'all' && (
          <span className="v2-pinmark">
            <IconPin />
          </span>
        )}
      </span>
      <span className="v2-set-end">
        <IconChevronEnd />
      </span>
    </button>
  )
  const demos: [DemoKind, string][] = [
    ['answer', t.demoAnswer],
    ['referral', t.demoReferral],
    ['abstain', t.demoAbstain],
    ['rate', t.demoRate],
    ['cap', t.demoCap],
    ['server', t.demoServer],
  ]
  return (
    <Sheet open={open} onClose={onClose} title={t.settings}>
      {/* The language (reply 0033 §أ1): one row that opens the picker screen, with the content language's own name. First
          in the list, where it is seen (Talal, 1 November 12:31, add-on 0072-add62 §1). */}
      <section className="v2-set-section" aria-label={t.language} ref={ink}>
        <div className="v2-set-group">
          <button type="button" className="v2-set-row" onClick={onLanguage} data-testid="settings-language">
            <span className="v2-set-label">{t.language}</span>
            <span className="v2-set-value">
              {settings.world ? <bdi lang={worldLang(settings.world)?.tag ?? settings.world}>{worldLang(settings.world)?.native ?? settings.world}</bdi> : <bdi lang={settings.content}>{nativeName(settings.content)}</bdi>}
            </span>
            <span className="v2-set-end">
              <IconChevronEnd />
            </span>
          </button>
        </div>
        {/* A world language (add-on 0072-add179 §1): its support language, the line on the ayah and the hadith, and
            «ترجمة آلية — بلّغنا عن خطأ». Nothing of it in the 32. */}
        {settings.world && <WorldSettings world={settings.world} content={settings.content} onSupport={(content) => update({ content })} />}
      </section>
      {/* «مظهر يومك» (add223): the six looks, «الشكل السابق» and the toast's «تراجع» (the history kept in the settings). */}
      {import.meta.env.VITE_THEME_INK === 'on' && StyleSettings ? (
        <>
          <Suspense fallback={null}>
            <StyleSettings />
          </Suspense>
          <LookSettings lang={lang} value={homeLookOf(settings.look)} history={lookHistoryOf(settings.lookHistory)} onChange={update} qibla={qiblaOf(settings.qibla)} onQibla={(qibla) => update({ qibla })} arch={settings.arch} crest={settings.crest} onVariant={(v) => update(v)} mine={settings.mine ?? null} mineOn={!!settings.mineOn} drafting={!!settings.draft} onBuild={onBuild} onMine={(mineOn) => update({ mineOn })} page={thumbPage} open={open} />
        </>
      ) : (
        <LookSettings lang={lang} value={homeLookOf(settings.look)} history={lookHistoryOf(settings.lookHistory)} onChange={update} qibla={qiblaOf(settings.qibla)} onQibla={(qibla) => update({ qibla })} arch={settings.arch} crest={settings.crest} onVariant={(v) => update(v)} mine={settings.mine ?? null} mineOn={!!settings.mineOn} drafting={!!settings.draft} onBuild={onBuild} onMine={(mineOn) => update({ mineOn })} page={thumbPage} open={open} />
      )}
      {/* V2 (c13, SettingsAfter): where the explanation comes from first, one choice per type, kept on the device. */}
      <section className="v2-set-section" aria-labelledby="set-sources">
        <h3 id="set-sources">{a.setSources}</h3>
        <p className="v2-set-hint">{a.setSourcesHint}</p>
        <div className="v2-set-group">
          {pinRow('tafsir', a.setTafsir)}
          {pinRow('hadith', a.setHadith)}
        </div>
      </section>
      <PinSheet open={pinFor !== null} onClose={() => setPinFor(null)} type={pinFor ?? 'tafsir'} />
      {/* «التنبيهات» (add-on 0072-add18): the prayer alert's sound and the adhkar reminders, in the app only. */}
      {isNative() && <AlertSettings lang={lang} />}
      {isNative() && <FajrAlarmSettings lang={lang} />}
      {/* «منبّه السحور» and «ضبط التاريخ الهجري» (Ramadan 1.4.0, r140/spec.md §2, §5): read when the settings open. */}
      <Suspense fallback={null}>
        {open && isNative() && <SuhoorSettings lang={lang} />}
        {open && <HijriSettings lang={lang} />}
      </Suspense>

      {/* «أيقونة التطبيق» (add-on 0072-add31 §2): the Home Screen icon, on the iPhone only (it renders nothing elsewhere). */}
      {isNative() && <AppIconSettings lang={lang} />}

      {/* «بياناتك» (add-on 0072-add25 §5): a backup file of what the app keeps on this device, and restoring one. */}
      {isNative() && <BackupSettings lang={lang} />}

      {/* «احذف نشاطي» (add-on 0072-add174 §1, idea #12): erases what the app keeps on this device, after a confirmation. */}
      {isNative() && <EraseSettings lang={lang} />}

      {/* «القراءة»: the middle step is the phone's own Text Size on the iPhone, 100%–200% (src/text-size.ts, reply 0047
          §3); «صغير» and «كبير» are fixed steps. Sizes are rem throughout (c21). */}
      <section className="v2-set-section" aria-labelledby="set-reading">
        <h3 id="set-reading">{a.setReading}</h3>
        <div className="v2-set-group">
          <div className="v2-set-row" role="presentation">
            <span className="v2-set-label">{a.setFont}</span>
            <span className="v2-set-value">{settings.fontSize === 'md' ? a.setFontPhone : settings.fontSize === 'sm' ? t.fontSmall : t.fontLarge}</span>
          </div>
          <Segmented<FontSize>
            hideLabel
            label={t.fontSize}
            value={settings.fontSize}
            options={[
              ['sm', t.fontSmall],
              ['md', a.setFontPhone],
              ['lg', t.fontLarge],
            ]}
            onChange={(fontSize) => update({ fontSize })}
          />
        </div>
      </section>

      {/* «الاهتزاز» of the adhkar (relay/w1/topics/adhkar-focus.md G4.4): nothing unless VITE_ADHKAR_FOCUS=1. */}
      {import.meta.env.VITE_POLISH_ASK === 'on' && AskSettings ? (
        <>
          <AdhkarHapticsRow lang={lang} />
          <Suspense fallback={null}>
            <AskSettings />
          </Suspense>
        </>
      ) : (
        <AdhkarHapticsRow lang={lang} />
      )}

      <div className="section">
        <div className="row">
          <span className="row-label" id="simple-label">
            {t.simpleMode}
          </span>
          <span className="switch-wrap">
            <button
              type="button"
              role="switch"
              className="switch"
              aria-checked={settings.simple}
              aria-labelledby="simple-label"
              onClick={() => update({ simple: !settings.simple })}
            />
          </span>
        </div>
        <p className="small">{t.simpleModeHint}</p>
        {/* «المسلم الجديد» (add-on 0072-add160 §ج2) for the reader who chose this: never shown to one who did not. */}
        {settings.simple && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              onClose()
              openToday(NM_PATH)
            }}
            data-testid="nm-entry-settings"
          >
            {fmt(NM_ENTRY[lang].entry, { n: numFmt(lang)(30) })}
          </button>
        )}
      </div>

      {/* «التلاوة»: the reciter heard in the Mushaf, the answer card and voice conversation (command 20). One row with
          his photo and an arrow, as on board SettingsAfter, that opens «القرّاء» to choose (reply 0047 §1). */}
      {RECITERS.length > 1 && (
        <section className="v2-set-section" aria-labelledby="set-recitation">
          <h3 id="set-recitation">{a.setRecitation}</h3>
          <div className="v2-set-group">
            <button type="button" className="v2-set-row" onClick={onReciters} data-testid="set-reciter">
              <span className="v2-set-label">{RECITATION[lang].reciter}</span>
              <span className="v2-set-value v2-set-reciter">
                <ReciterAvatar reciter={reciter} small />
                <span>{reciterLabel(reciter, lang)}</span>
              </span>
              <span className="v2-set-end">
                <IconChevronEnd />
              </span>
            </button>
            {/* «التنزيلات» (reply 0056 أ): what is kept on the device, its size, and deleting it. */}
            <button type="button" className="v2-set-row" onClick={onDownloads} data-testid="set-downloads">
              <span className="v2-set-label">{DOWNLOADS[lang].title}</span>
              <span className="v2-set-value">{formatBytes(downloadedBytes(), lang)}</span>
              <span className="v2-set-end">
                <IconChevronEnd />
              </span>
            </button>
          </div>
        </section>
      )}

      {/* «وعدنا» (add-on 0072-add174 §1, idea #1): each line literally true (trust/promise-strings.ts). */}
      <OurPromise lang={lang} place="settings" />

      <Actions>
        {/* «المصادر والشكر» (reply 0033 §أ3): its own page, at /sources. */}
        <button type="button" className="btn" onClick={onSources}>
          {SOURCES_UI[lang].title}
        </button>
        {/* «سياسة الخصوصية» (reply 0033 §ج; Apple 5.1.1): the site's page in the interface language, in the browser. */}
        <a className="btn" href={sitePage('privacy', lang)} target="_blank" rel="noopener noreferrer">
          {SITE_LINKS[lang].privacy}
          <span className="sr-only"> ({SITE_LINKS[lang].opensOutside})</span>
        </a>
        {/* «تواصل معنا» (reply 0038 §2): the site's support page (its form and the support address), in the browser. */}
        <a className="btn" href={sitePage('support', lang)} target="_blank" rel="noopener noreferrer">
          {SITE_LINKS[lang].contact}
          <span className="sr-only"> ({SITE_LINKS[lang].opensOutside})</span>
        </a>
        <button type="button" className="btn" onClick={onAbout}>
          {t.about}
        </button>
        {/* No «install» in the iOS/Android app: it is already installed (reply 0033 §ب1). */}
        {!isNative() && (
          <button type="button" className="btn" onClick={onInstall}>
            {t.install}
          </button>
        )}
        <button type="button" className="btn" onClick={onClear}>
          {t.clearChat}
        </button>
      </Actions>

      {onDemo && (
        <div className="section">
          <p className="section-label">{t.demoTitle}</p>
          <p className="small">{t.demoNote}</p>
          <div className="actions">
            {demos.map(([k, label]) => (
              <button key={k} type="button" className="btn" onClick={() => onDemo(k)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="small" style={{ textAlign: 'center' }}>
        {fmt(t.versionLine, { v: __APP_VERSION__ })}
      </p>
    </Sheet>
  )
}

export function FullTextSheet({ open, onClose, quote }: Base & { quote: Quote | null }) {
  const { t, lang } = useI18n()
  const [loaded, setLoaded] = useState<{ key: string; p: PassageResponse | null } | null>(null)
  const [copied, setCopied] = useState(false)
  const key = quote ? `${quote.id}|${lang}` : ''

  useEffect(() => {
    if (!open || !quote) return
    let alive = true
    getPassage(quote.id, lang).then((p) => {
      if (alive) setLoaded({ key: `${quote.id}|${lang}`, p })
    })
    return () => {
      alive = false
    }
  }, [open, quote, lang])

  const p = loaded?.key === key ? loaded.p : null
  const shown = p ?? quote
  const copy = async () => {
    if (!shown) return
    try {
      await navigator.clipboard.writeText(`${shown.text}\n${displayRef(shown.ref, lang)}\n${shown.url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // clipboard blocked
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={t.fullTextTitle}>
      {shown && (
        <>
          {p?.before?.map((c) => (
            <p key={c.id} className="ctx" lang="ar" dir="rtl">
              {c.text}
            </p>
          ))}
          <div className="section">
            <p className="section-label">{t.arabicText}</p>
            <MushafFrame>
              <p className="sacred" lang="ar" dir="rtl">
                {shown.text}
              </p>
            </MushafFrame>
            <span className="ref" lang="ar">{displayRef(shown.ref, lang)}</span>
            {isShurutPassage(shown.id) && <ShurutNote />}
          </div>
          {p?.after?.map((c) => (
            <p key={c.id} className="ctx" lang="ar" dir="rtl">
              {c.text}
            </p>
          ))}
          {lang !== 'ar' && quote?.meaning && <MeaningBlock meaning={quote.meaning} textEn={shown.text_en} />}
          {lang !== 'ar' && !quote?.meaning && shown.text_en && (
            <div className="section">
              <p className="section-label">{shown.kind === 'ayah' ? t.meaningAyah : t.meaningHadith}</p>
              <p className="translation" lang="en" dir="ltr">
                {shown.text_en}
              </p>
            </div>
          )}
          {p?.tafsir?.map((x) => (
            <div key={x.name} className="section">
              <p className="section-label">{x.name}</p>
              {(x.paragraphs?.length ? x.paragraphs : [x.text]).map((para, i) => (
                <p key={i} className="translation" lang="ar" dir="rtl">
                  {para}
                </p>
              ))}
              <a className="text-link" href={x.url} target="_blank" rel="noopener noreferrer">
                {displayRef(x.ref, lang)} ↗
              </a>
            </div>
          ))}
          <div className="actions">
            <a className="btn" href={shown.url} target="_blank" rel="noopener noreferrer">
              {t.openSource}
            </a>
            <button type="button" className="btn" onClick={copy} aria-live="polite">
              {copied ? t.copied : t.copy}
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}

export function ReportSheet({ open, onClose, quotes }: Base & { quotes: Quote[] }) {
  const { t } = useI18n()
  return (
    <Sheet open={open} onClose={onClose} title={t.reportTitle}>
      <ReportForm quotes={quotes} />
    </Sheet>
  )
}

// Mounted fresh each time the sheet opens, so its state starts clean.
function ReportForm({ quotes }: { quotes: Quote[] }) {
  const { t, lang } = useI18n()
  const [passage, setPassage] = useState<string>(quotes[0]?.id ?? '')
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const reasons: [ReportReason, string][] = [
    ['text_mismatch', t.reasonMismatch],
    ['wrong_ref', t.reasonRef],
    ['bad_translation', t.reasonTranslation],
    ['other', t.reasonOther],
  ]

  const submit = async () => {
    if (!reason || !passage) return
    setBusy(true)
    setFailed(false)
    try {
      await sendReport({ passageId: passage, reason })
      setSent(true)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  if (sent)
    return (
      <p className="card-body-strong" role="status">
        {t.reportSent}
      </p>
    )

  return (
    <>
      {quotes.length > 1 && (
        <fieldset className="radio-list" style={{ border: 0, padding: 0, margin: 0 }}>
          {quotes.map((q) => (
            <label key={q.id} className="radio">
              <input type="radio" name="passage" checked={passage === q.id} onChange={() => setPassage(q.id)} />
              {displayRef(q.ref, lang)}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset className="radio-list" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="section-label" style={{ marginBottom: 8 }}>
          {t.reportIntro}
        </legend>
        {reasons.map(([k, label]) => (
          <label key={k} className="radio">
            <input type="radio" name="reason" checked={reason === k} onChange={() => setReason(k)} />
            {label}
          </label>
        ))}
      </fieldset>
      <p className="small">{t.reportPrivacy}</p>
      {failed && (
        <p className="card-body-strong" role={isOffline() ? 'status' : 'alert'}>
          {isOffline() ? OFFLINE_LINE[lang].connect : t.errConnection}
        </p>
      )}
      <button type="button" className="btn btn-primary" disabled={!reason || busy} onClick={submit}>
        {t.reportSend}
      </button>
    </>
  )
}

export function InstallSheet({ open, onClose }: Base) {
  const { t } = useI18n()
  const inst = useInstall()
  return (
    <Sheet open={open} onClose={onClose} title={t.installTitle}>
      {inst.installed ? (
        <p className="card-body-strong">{t.installed}</p>
      ) : inst.ios ? (
        <ol className="steps">
          <li>
            <span className="step-icon">
              <IconShareIos />
            </span>
            <span>{t.iosStep1}</span>
          </li>
          <li>
            <span className="step-icon">
              <IconPlusSquare />
            </span>
            <span>{t.iosStep2}</span>
          </li>
          <li>
            <span className="step-icon">
              <IconCheck />
            </span>
            <span>{t.iosStep3}</span>
          </li>
        </ol>
      ) : inst.canPrompt ? (
        <button type="button" className="btn btn-primary" onClick={inst.prompt}>
          {t.androidButton}
        </button>
      ) : (
        <p className="card-body">{t.installFallback}</p>
      )}
    </Sheet>
  )
}
