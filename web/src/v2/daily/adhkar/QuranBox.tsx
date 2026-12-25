// A dhikr that is reading the Quran (0049-add1 ب, ج): its box from the app's own Mushaf data, in the adhkar lists and
// in «أذكار المواقف». Each ayah works as in the reader (add-on 0072-add76 §4, with 0072-add66's two levels): a tap opens
// the reader's own ayah sheet (the ayah, its recitation and tafsir), a word there its word sheet; a long press on a word
// opens the word sheet at once. The reader's components themselves (AyahSheet, AyahNumber, useLongPress), no copy.
import { lazy, Suspense, useCallback, useEffect, useState, type MouseEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Quote, SuraResponse } from '../../../../../shared/api'
import { useI18n } from '../../../i18n'
import { AyahEnd } from '../../../quran/AyahEnd'
import { AyahNumber } from '../../../quran/AyahNumber'
import type { WordStart } from '../../../quran/AyahSheet'
import { getSura } from '../../../quran/api'
import { withoutMarks } from '../../../quran/footnote-marks'
import { arabicDigits, fmt, numFmt } from '../../../quran/format'
import { useLongPress, wordAtPoint } from '../../../quran/longpress'
import { useSuras } from '../../reading/useSuraNames'
import { openToday } from '../Screen'
import type { QuranRange } from './adhkar-model'
import { contentDir } from '../../lang/served'
import { fetchTranslit } from '../../../quran/mushaf/translit'
import { MORE } from '../../../quran/mushaf/strings'
import { namedTranslator, quranEncUrl } from '../../../quran/meaning-credit'
import { useSayFiles } from '../mawaqif/say-load'
import { SCRIPT_OF } from '../mawaqif/say-model'
import { useTools } from '../ToolParts'
import '../tools.css'

/** The reader's own ayah sheet, its file read as a finger comes down on an ayah: the adhkar open without the Mushaf's reader
 *  and the cards' drawing code, which the sheet brings (8-solid.md). */
const readSheet = () => import('../../../quran/AyahSheet')
const AyahSheet = lazy(() => readSheet().then((m) => ({ default: m.AyahSheet })))

/** A dhikr that is reading the Quran (0049-add1 ب): the ayat from the app's own Mushaf data as the reader shows them (the
 *  basmala before a whole sura, each ayah with its marker), the sura's name opening it in the reader; a long sura is a
 *  button to the reader instead. */
export function QuranBox({ h }: { h: { id: string; quran?: QuranRange[]; quranLinks?: boolean } }) {
  const { t, lang } = useI18n()
  const [suras, setSuras] = useState<Record<number, SuraResponse | null>>({})
  // The ayah whose sheet is open (add76 §4), and the word a long press asked for.
  const [sheet, setSheet] = useState<{ s: number; aya: number; word: WordStart | null } | null>(null)
  const clearWord = useCallback(() => setSheet((x) => (x?.word ? { ...x, word: null } : x)), [])
  // The long press, as in the reading: the word under the finger, of the ayah's text (add66 §3).
  const long = useLongPress((el, x, y) => {
    const e = el as HTMLElement
    const s = Number(e.dataset.sura)
    const aya = Number(e.dataset.aya)
    const w = s && aya ? wordAtPoint(x, y, el) : null
    if (w === null) return false
    setSheet({ s, aya, word: { kind: 'reading', i: w } })
    return true
  })
  // By the ranges, not the object: «أذكار المواقف» passes a new one on each render.
  const ranges = JSON.stringify(h.quranLinks ? [] : (h.quran ?? []))
  useEffect(() => {
    let alive = true
    for (const r of JSON.parse(ranges) as QuranRange[]) void getSura(r.s, false).then((x) => alive && setSuras((m) => ({ ...m, [r.s]: x })))
    return () => {
      alive = false
    }
  }, [ranges])
  const open = (n: number, aya?: number) => (e: MouseEvent) => {
    e.preventDefault()
    openToday(`/quran/${n}${aya ? `/${aya}` : ''}`)
  }
  if (h.quranLinks)
    return (
      <div className="dhikr-box dhikr-suras" id={`adhkar-${h.id}`} data-testid={`box-${h.id}`}>
        {(h.quran ?? []).map((r) => (
          <a key={r.s} className="dhikr-sura-btn" href={`/quran/${r.s}`} onClick={open(r.s)} lang="ar" dir="rtl" data-testid={`sura-${r.s}`}>
            <SuraName n={r.s} />
          </a>
        ))}
      </div>
    )
  return (
    <>
    <div className="dhikr-box dhikr-quran" id={`adhkar-${h.id}`} lang="ar" dir="rtl" data-testid={`box-${h.id}`}>
      {(h.quran ?? []).map((r) => {
        const x = suras[r.s]
        const from = r.from ?? 1
        const ayat = x?.ayat.filter((a) => a.aya >= from && a.aya <= (r.to ?? Infinity)) ?? []
        return (
          <section key={r.s} className="dhikr-sura" data-sura={r.s}>
            <a className="dhikr-sura-name" href={`/quran/${r.s}${from > 1 ? `/${from}` : ''}`} onClick={open(r.s, from > 1 ? from : undefined)}>
              <SuraName n={r.s} />
            </a>
            {!x ? (
              <p className="tool-note" role="status" lang="ar">
                …
              </p>
            ) : (
              <>
                {from === 1 && x.basmala && <p className="dhikr-basmala">{x.basmala}</p>}
                <p className="dhikr-ayat" data-testid={`ayat-${r.s}`}>
                  {ayat.map((a) => (
                    <span
                      key={a.aya}
                      className={`ayah${sheet?.s === r.s && sheet.aya === a.aya ? ' is-selected' : ''}`}
                      data-sura={r.s}
                      data-aya={a.aya}
                      onClick={(e) => {
                        if (long.swallow(e)) return
                        setSheet({ s: r.s, aya: a.aya, word: null })
                      }}
                      onPointerDown={(e: PointerEvent<HTMLElement>) => {
                        void readSheet().catch(() => undefined)
                        long.onPointerDown(e)
                      }}
                      onPointerMove={long.onPointerMove}
                      onPointerUp={long.onPointerUp}
                      onPointerCancel={long.onPointerCancel}
                      onPointerLeave={long.onPointerLeave}
                      onContextMenu={long.onContextMenu}
                    >
                      {/* As in the reading: the marker is the ayah for VoiceOver, the words not read by a machine voice. */}
                      <AyahEnd text={a.text} hidden>
                        <AyahNumber aya={a.aya} sura={lang === 'ar' ? x.name : fmt(t.suraNum, { n: numFmt(lang)(r.s) })} />
                      </AyahEnd>{' '}
                    </span>
                  ))}
                </p>
              </>
            )}
          </section>
        )
      })}
      {/* The sheet in the page's body, as in the reader: none of the card's or the box's styles (its h2, its Amiri, its
          direction) reach it. */}
      {sheet &&
        suras[sheet.s] &&
        createPortal(
          // React passes the sheet's events up its own tree, portal or not: its swipes stop here, so they never reach a
          // page that turns on a swipe (the steps of «أذكار المواقف»).
          <div style={{ display: 'contents' }} onTouchStart={stop} onTouchEnd={stop}>
            <Suspense fallback={null}>
              <AyahSheet
                open
                sura={sheet.s}
                aya={sheet.aya}
                suraName={suras[sheet.s]!.name}
                suraAyat={suras[sheet.s]!.ayat.length}
                onClose={() => setSheet(null)}
                onNav={(aya) => setSheet({ s: sheet.s, aya, word: null })}
                onAsk={askDraft}
                onReport={report}
                wordStart={sheet.word}
                onWordStartUsed={clearWord}
              />
            </Suspense>
          </div>,
          document.body,
        )}
    </div>
    {/* add-on 0072-add266: outside Arabic, under the box, each ayah's reading and meaning */}
    <AyatSay id={h.id} ranges={JSON.parse(ranges) as QuranRange[]} />
    </>
  )
}

/** Under a recited box, outside Arabic (add-on 0072-add266 §2ب, §3): each ayah's reading, then its meaning. The reading:
 *  Quran Foundation's published transliteration (source ك, as the reader shows it under the ayah: Latin letters) for a
 *  Latin-script reader, else the rule's reading of the Mushaf's own vowelled text in the reader's script
 *  (data/dhikr-say-auto, «q:<s>:<a>»); none for the Arabic-script languages. The meaning: QuranEnc's in the reader's
 *  language (source ط) as the reader gives it, else Sahih International's English (CLAUDE.md §4), with their credit. */
function AyatSay({ id, ranges }: { id: string; ranges: QuranRange[] }) {
  const { content } = useI18n()
  const { s, num, lang } = useTools()
  const say = useSayFiles()
  const script = SCRIPT_OF[content] ?? 'Latn'
  const [suras, setSuras] = useState<Record<number, SuraResponse | null>>({})
  const [tr, setTr] = useState<Record<number, Record<number, string> | null>>({})
  const key = JSON.stringify(ranges)
  useEffect(() => {
    if (content === 'ar') return
    let alive = true
    for (const r of JSON.parse(key) as QuranRange[]) {
      void getSura(r.s, true, content).then((x) => alive && setSuras((m) => ({ ...m, [r.s]: x })))
      if (script === 'Latn') void fetchTranslit(r.s).then((x) => alive && setTr((m) => ({ ...m, [r.s]: x })))
    }
    return () => {
      alive = false
    }
  }, [key, content, script])
  if (content === 'ar' || !ranges.length) return null
  const rows: { s: number; a: number; say: string | null; from: 'quran-foundation' | 'auto' | null; meaning: string | null; mlang: string }[] = []
  for (const r of ranges) {
    const x = suras[r.s]
    for (const a of x?.ayat.filter((y) => y.aya >= (r.from ?? 1) && y.aya <= (r.to ?? Infinity)) ?? []) {
      const qf = script === 'Latn' ? tr[r.s]?.[a.aya] : undefined
      const rule = script !== 'Arab' ? say?.auto?.rows[`q:${r.s}:${a.aya}`] : undefined
      rows.push({ s: r.s, a: a.aya, say: qf ?? rule ?? null, from: qf ? 'quran-foundation' : rule ? 'auto' : null, meaning: a.meaning ?? a.text_en ?? null, mlang: a.meaning ? (x?.meaning_lang ?? content) : 'en' })
    }
  }
  if (!rows.some((r) => r.say || r.meaning)) return null
  const meta = Object.values(suras).find((x) => x?.meaning_translator)
  return (
    <div className="dhikr-hisn dhikr-ayat-say" data-testid={`ayat-say-${id}`}>
      {rows.map((r) => (
        <div key={`${r.s}:${r.a}`} className="ayah-gloss" data-ayah={`${r.s}:${r.a}`}>
          {r.say && (
            <p className="say" lang={script === 'Latn' ? 'en-Latn' : content} dir="ltr" data-testid="dhikr-say" data-from={r.from ?? undefined}>
              {/* the sura and the ayah, as the box holds several suras (the Quls): «113:1» */}
              <bdi className="ayah-ref">{`${num(r.s)}:${num(r.a)}`}</bdi> {r.say}
            </p>
          )}
          {r.meaning && (
            <p className="txt" lang={r.mlang} dir={contentDir(r.mlang)} data-testid="dhikr-meaning">
              {withoutMarks(r.meaning)}
            </p>
          )}
        </div>
      ))}
      <p className="src">
        {meta?.meaning_translator ? (
          <a href={meta.meaning_key ? quranEncUrl(meta.meaning_key, lang) : 'https://quranenc.com/'} target="_blank" rel="noopener noreferrer" data-testid="hisn-credit">
            {namedTranslator({ lang: meta.meaning_lang ?? '', translator: meta.meaning_translator, source_key: meta.meaning_key }) ?? s.hisnLabel} · QuranEnc
          </a>
        ) : (
          <span lang="en" dir="ltr">Sahih International</span>
        )}
        {rows.some((r) => r.from === 'quran-foundation') && <span>{MORE[lang].translitSource}</span>}
      </p>
    </div>
  )
}

/** «اسأل عن هذه الآية» and «أبلغ عن خطأ» from the ayah sheet: the app's own question box and report sheet (App.tsx). */
const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
const askDraft = (text: string) => window.dispatchEvent(new CustomEvent('muslim:ask-draft', { detail: { text } }))
const report = (q: Quote) => window.dispatchEvent(new CustomEvent('muslim:report', { detail: { quote: q } }))

function SuraName({ n }: { n: number }) {
  const suras = useSuras()
  const name = suras?.find((x) => x.n === n)?.name
  return <>{name ? `سورة ${name}` : arabicDigits(n)}</>
}
