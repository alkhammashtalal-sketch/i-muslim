import { useEffect, useState, type ReactNode } from 'react'
import type { Lang } from '../../../shared/api'
import { Sheet } from '../components/Sheet'
import { useI18n } from '../i18n'
import { digitsIn } from '../i18n/digits'
import { fmt, numFmt } from './format'
import { QIRAAT } from './qiraat-strings'
import { RECITATION } from './recitation-strings'
import { DISPLAY } from '../v2/reading/display-strings'
import { addMushafFont, mushafFamily, mushafInfo, useMushafKey, type MushafKey } from './uthmani'
import { AboutSheet } from './mushaf/MushafSheets'
import { AUDIO_ONLY, diffInfo, hasSura, HAS_PAGES, isDown, LEVELS, moshafsOf, TEN_READINGS, playRiwaya, readers, riwayaParts, stopRiwaya, useRiwayaPlay, useSuraChanges, type AudioOnlyRiwaya, type Level, type RiwayaMoshaf } from './qiraat'
import './qiraat.css'

// «القراءات» in the reader (add-on 0072-add160 §ب2): the riwayat of the King Fahd Complex by their reader, each one
// chosen with one press (Hafs stays the default: a reader who changes nothing sees only this sheet's button), and for
// each: «عن هذه القراءة», «الفروق عن حفص» and «استمع بها». Loaded with React.lazy when the button is first pressed.
// The Quran's words here are the Complex's, in each riwaya's own font, never read by the machine voice (CLAUDE.md §11):
// they are hidden from the screen reader, and each place is read by its riwaya and ayah numbers.

type View = { v: 'list' } | { v: 'about'; key: MushafKey } | { v: 'pages'; key: MushafKey } | { v: 'diff'; key: MushafKey } | { v: 'listen'; key: MushafKey } | { v: 'audio'; id: number }

const arName = (lang: string) => lang === 'ar' || lang === 'ur'

/** A riwaya's name: the Complex's Arabic, and its transliteration (names are never translated). */
function RiwayaName({ k, short }: { k: MushafKey; short?: boolean }) {
  const r = mushafInfo(k).riwaya
  const p = riwayaParts(k)
  return (
    <>
      <span className="ms-t" lang="ar" dir="rtl">
        {short ? p.narrator.ar : r.ar}
      </span>
      <span className="ms-s qr-latn" lang="en-Latn" dir="ltr">
        {short ? p.narrator.latn : r.latn}
      </span>
    </>
  )
}

const mb = (bytes: number, lang: string) => digitsIn((bytes / 1e6).toFixed(1), lang as never)

export default function QiraatSheets({ open, onClose, sura, suraName, onChoose }: { open: boolean; onClose: () => void; sura: number; suraName: string; onChoose: (key: MushafKey) => void }) {
  const { lang } = useI18n()
  const s = QIRAAT[lang]
  const chosen = useMushafKey()
  const [view, setView] = useState<View>({ v: 'list' })
  useEffect(() => {
    if (open) setView({ v: 'list' })
  }, [open])
  const back = () => setView({ v: 'list' })
  return (
    <>
      <Sheet open={open && view.v === 'list'} onClose={onClose} title={s.title}>
        <div className="ms-list qr-list" data-testid="qiraat-sheet">
          <p className="small ms-note">{s.intro}</p>
          {readers().map((g) => (
            <section key={g.reader.ar} className="qr-group">
              {/* the reader's name stays Arabic, with its transliteration beside it in the other languages */}
              <h3 className="ms-h">
                {fmt(s.readerOf, { name: arName(lang) ? g.reader.ar : g.reader.latn })}
                {!arName(lang) && (
                  <>
                    {' · '}
                    <span lang="ar" dir="rtl">
                      {g.reader.ar}
                    </span>
                  </>
                )}
              </h3>
              {g.riwayat.map((k) => (
                <div key={k} className="qr-riwaya">
                  <button type="button" className="ms-row" aria-pressed={chosen === k} onClick={() => onChoose(k)} data-testid={`qiraa-${k}`}>
                    <RiwayaName k={k} />
                    <span className="ms-s">{arName(lang) ? mushafInfo(k).edition.ar : fmt(DISPLAY[lang].mushafEdition, { v: digitsIn(mushafInfo(k).version, lang) })}</span>
                  </button>
                  <div className="qr-actions">
                    <button type="button" className="btn btn-quiet" onClick={() => setView({ v: 'about', key: k })} data-testid={`qiraa-about-${k}`}>
                      {s.about}
                    </button>
                    {k !== 'hafs' && (
                      <button type="button" className="btn btn-quiet" onClick={() => setView({ v: 'diff', key: k })} data-testid={`qiraa-diff-${k}`}>
                        {s.diff}
                      </button>
                    )}
                    {k !== 'hafs' && moshafsOf(k).length > 0 && (
                      <button type="button" className="btn btn-quiet" onClick={() => setView({ v: 'listen', key: k })} data-testid={`qiraa-listen-${k}`}>
                        {s.listen}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          ))}
          <p className="small ms-note">{s.tenNote}</p>
          {AUDIO_ONLY.length > 0 && (
            <section className="qr-group" data-testid="qiraat-audio-only">
              <h3 className="ms-h">{s.audioTitle}</h3>
              <p className="small ms-note">{s.audioIntro}</p>
              {AUDIO_ONLY.map((x) => (
                <div key={x.riwayaId} className="qr-riwaya" data-testid={`qiraa-audio-${x.riwayaId}`}>
                  <div className="ms-row qr-audio-row">
                    <AudioRiwayaName x={x} />
                    <span className="ms-s">{audioLabel(lang, chosen)}</span>
                  </div>
                  <div className="qr-actions">
                    <button type="button" className="btn btn-quiet" onClick={() => setView({ v: 'audio', id: x.riwayaId })} data-testid={`qiraa-audio-listen-${x.riwayaId}`}>
                      {s.listen}
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      </Sheet>
      {view.v === 'about' && <AboutQiraa k={view.key} onClose={back} onPages={() => setView({ v: 'pages', key: view.key })} />}
      {view.v === 'pages' && <AboutSheet open onClose={() => setView({ v: 'about', key: view.key })} about={view.key} title={mushafInfo(view.key).riwaya.ar} />}
      {view.v === 'diff' && <DiffSheet k={view.key} sura={sura} suraName={suraName} onClose={back} />}
      {view.v === 'listen' && <ListenSheet name={<RiwayaName k={view.key} />} list={moshafsOf(view.key)} sura={sura} suraName={suraName} onClose={back} />}
      {view.v === 'audio' &&
        ((x) =>
          x && (
            <ListenSheet
              name={<AudioRiwayaName x={x} />}
              label={audioLabel(lang, chosen)}
              list={x.moshafs}
              sura={sura}
              suraName={suraName}
              onClose={back}
            />
          ))(AUDIO_ONLY.find((a) => a.riwayaId === view.id))}
    </>
  )
}

/** An audio-only riwaya's name as mp3quran gives it: its Arabic, and outside Arabic and Urdu its English label beside
 *  it (no Latin line inside the Arabic interface, §8). */
function AudioRiwayaName({ x }: { x: AudioOnlyRiwaya }) {
  const { lang } = useI18n()
  return (
    <>
      <span className="ms-t" lang="ar" dir="rtl">
        {x.name.ar}
      </span>
      {x.name.en && !arName(lang) && (
        <span className="ms-s qr-latn" lang="en-Latn" dir="ltr">
          {x.name.en}
        </span>
      )}
    </>
  )
}

/** «تلاوة بهذه الرواية، والنص المعروض حفص»: the riwaya whose text the reader shows, Hafs unless the reader chose another. */
function audioLabel(lang: Lang, chosen: MushafKey) {
  const s = QIRAAT[lang]
  const name = chosen === 'hafs' ? s.hafs : arName(lang) ? riwayaParts(chosen).narrator.ar : riwayaParts(chosen).narrator.latn
  return fmt(s.audioLabel, { name })
}

/** «عن هذه القراءة»: the riwaya, its reader and his two narrators (the Complex's own names and pairs), its count and
 *  edition, the Complex's «هذا المصحف الكريم» pages (its isnad, as the Complex's images), its links and the licence. */
function AboutQiraa({ k, onClose, onPages }: { k: MushafKey; onClose: () => void; onPages: () => void }) {
  const { lang } = useI18n()
  const s = QIRAAT[lang]
  const m = mushafInfo(k)
  const p = riwayaParts(k)
  const pair = readers().find((g) => g.riwayat.includes(k))?.riwayat ?? [k]
  return (
    <Sheet open onClose={onClose} title={s.about}>
      <div className="qr-about" data-testid="qiraa-about">
        <p>
          <RiwayaName k={k} />
        </p>
        <p className="ms-h">
          {fmt(s.readerOf, { name: arName(lang) ? p.reader.ar : p.reader.latn })}
          {!arName(lang) && (
            <>
              {' · '}
              <span lang="ar" dir="rtl">
                {p.reader.ar}
              </span>
            </>
          )}
        </p>
        <dl className="qr-dl">
          <dt>{s.narrators}</dt>
          <dd>
            {pair.map((x, i) => (
              <span key={x}>
                {i > 0 && '، '}
                <span lang="ar" dir="rtl">
                  {riwayaParts(x).narrator.ar}
                </span>{' '}
                <span className="qr-latn" lang="en-Latn" dir="ltr">
                  ({riwayaParts(x).narrator.latn})
                </span>
              </span>
            ))}
          </dd>
        </dl>
        <p className="small">{fmt(s.ayatCount, { n: numFmt(lang)(m.total) })}</p>
        <p className="small">{arName(lang) ? m.edition.ar : fmt(DISPLAY[lang].mushafEdition, { v: digitsIn(m.version, lang) })}</p>
        {HAS_PAGES.has(k) ? (
          <button type="button" className="ms-row" onClick={onPages} data-testid="qiraa-pages">
            <span className="ms-t">{s.pages}</span>
          </button>
        ) : (
          <p className="small" data-testid="qiraa-pages-none">
            {s.pagesNone}
          </p>
        )}
        {/* hidden while the Complex's page fails its link check (decision 5), not replaced; back when it opens again */}
        {!isDown(TEN_READINGS) && (
          <p>
            <a className="text-link" href={TEN_READINGS} target="_blank" rel="noopener noreferrer" data-testid="qiraa-font-link">
              {s.fontLink}
            </a>
          </p>
        )}
        <p className="small qr-licence" data-testid="qiraa-licence">
          {s.licence}
        </p>
      </div>
    </Sheet>
  )
}

/** «الفروق عن حفص»: this sura's changed words, from the comparison file (computed from the Complex's two files). */
function DiffSheet({ k, sura, suraName, onClose }: { k: MushafKey; sura: number; suraName: string; onClose: () => void }) {
  const { lang } = useI18n()
  const s = QIRAAT[lang]
  const num = numFmt(lang)
  const [level, setLevel] = useState<Level>('letters')
  const [shown, setShown] = useState(100)
  const st = useSuraChanges(k, sura, level, true)
  useEffect(() => {
    addMushafFont(k)
    addMushafFont('hafs')
  }, [k])
  useEffect(() => setShown(100), [level])
  const p = riwayaParts(k)
  const name = arName(lang) ? p.narrator.ar : p.narrator.latn
  const hafsName = s.hafs
  const bytes = (diffInfo(k, level)?.bytes ?? 0) + mushafInfo('hafs').bytes + mushafInfo(k).bytes
  return (
    <Sheet open onClose={onClose} title={s.diff}>
      <div className="qr-diff" data-testid="qiraa-diff" data-level={level}>
        <p>
          <RiwayaName k={k} />
        </p>
        <p className="small">{fmt(s.diffIntro, { sura: suraName })}</p>
        <div className="segmented qr-levels" role="radiogroup" aria-label={s.diff}>
          {LEVELS.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={level === l} onClick={() => setLevel(l)} data-testid={`qiraa-level-${l}`}>
              {l === 'letters' ? s.levelLetters : s.levelExact}
            </button>
          ))}
        </div>
        <p className="small ms-note">{level === 'letters' ? s.levelLettersNote : s.levelExactNote}</p>
        {st.status === 'loading' ? (
          <p className="small" role="status">
            {s.loading} {fmt(s.sizeNote, { mb: mb(bytes, lang) })}
          </p>
        ) : st.status === 'failed' ? (
          <p className="small" role="alert">
            {s.failed}
          </p>
        ) : (
          <>
            <p className="small" data-testid="qiraa-diff-count">
              {fmt(s.diffCount, { n: num(st.changes.length) })}
            </p>
            {st.changes.length === 0 ? (
              <p className="small">{s.diffNone}</p>
            ) : (
              <ol className="qr-changes">
                {st.changes.slice(0, shown).map((c, i) => {
                  const left = fmt(s.ayahOf, { name, n: num(c.riwaya.aya) })
                  const right = fmt(s.ayahOf, { name: hafsName, n: num(c.hafs.aya) })
                  return (
                    <li key={i} className="qr-change" data-testid="qiraa-change">
                      <div className="qr-side">
                        <span className="qr-ref">{left}</span>
                        <span className="qr-words" lang="ar" dir="rtl" style={{ fontFamily: `'${mushafFamily(k)}'` }} aria-hidden="true" data-side="riwaya">
                          {c.riwaya.words.length ? c.riwaya.words.join(' ') : '—'}
                        </span>
                        {!c.riwaya.words.length && <span className="sr-only">{s.absent}</span>}
                      </div>
                      <div className="qr-side qr-hafs">
                        <span className="qr-ref">{right}</span>
                        <span className="qr-words" lang="ar" dir="rtl" style={{ fontFamily: `'${mushafFamily('hafs')}'` }} aria-hidden="true" data-side="hafs">
                          {c.hafs.words.length ? c.hafs.words.join(' ') : '—'}
                        </span>
                        {!c.hafs.words.length && <span className="sr-only">{s.absent}</span>}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
            {st.changes.length > shown && (
              <button type="button" className="btn btn-quiet" onClick={() => setShown((n) => n + 100)}>
                {s.more}
              </button>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}

/** «استمع بها»: mp3quran's moshafs of this riwaya (source و), each by its reciter and mp3quran's own label; this sura on
 *  press, from their server. */
function ListenSheet({ name, label, list, sura, suraName, onClose }: { name: ReactNode; label?: string; list: RiwayaMoshaf[]; sura: number; suraName: string; onClose: () => void }) {
  const { lang } = useI18n()
  const s = QIRAAT[lang]
  const r = RECITATION[lang]
  const play = useRiwayaPlay()
  return (
    <Sheet
      open
      onClose={() => {
        stopRiwaya()
        onClose()
      }}
      title={s.listen}
    >
      <div className="qr-listen" data-testid="qiraa-listen">
        <p>{name}</p>
        {label && (
          <p className="small" data-testid="qiraa-audio-label">
            {label}
          </p>
        )}
        <p className="small ms-note">{s.listenNote}</p>
        <ul className="qr-moshafs">
          {list.map((m) => {
            const here = play.status !== 'idle' && play.moshaf === m.moshaf.id && play.sura === sura
            const has = hasSura(m, sura)
            const reciter = lang === 'ar' ? m.reciter.ar : (m.reciter.en ?? m.reciter.ar)
            const label = lang === 'ar' || !m.moshaf.en ? m.moshaf.ar : m.moshaf.en
            return (
              <li key={m.moshaf.id} className="qr-moshaf">
                <span className="ms-t">
                  <bdi>{reciter}</bdi>
                </span>
                <span className="ms-s">
                  <bdi>{label}</bdi>
                </span>
                {has ? (
                  <button type="button" className="btn btn-quiet" aria-pressed={here && play.status === 'playing'} onClick={() => playRiwaya(m, sura)} data-testid="qiraa-play">
                    {here && play.status === 'playing' ? r.pause : here && play.status === 'paused' ? r.resume : fmt(s.playSura, { sura: suraName })}
                  </button>
                ) : (
                  <span className="small">{s.notInMoshaf}</span>
                )}
                {here && play.status === 'error' && (
                  <span className="small" role="alert">
                    {navigator.onLine === false ? r.offline : r.failed}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </Sheet>
  )
}
