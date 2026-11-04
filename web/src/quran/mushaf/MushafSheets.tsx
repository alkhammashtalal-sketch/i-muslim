import { useEffect, useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../format'
import { navigate, quranPath } from '../route'
import { MUSHAFS, setMushaf, useMushafKey, type MushafKey } from '../uthmani'
import { PAGES } from '../../v2/reading/meta'
import { EDITIONS, PAPERS, SIMPLE_KEY, SIMPLE_NIGHT, setEdition, setPaper, setTajweedMode, useMushafPrefs, type Edition, type Paper, type TajweedMode } from './editions'
import { MushafPage } from './MushafPage'
import { useEditionReady } from './pages'
import { MORE, MUSHAF } from './strings'
import { countKept, deleteEdition, downloadEdition, mb, stopDownload, useEditionBytes, useOffline } from './offline'

// The reader's sheets (add-on 0072-add129 §4–§6): «المصاحف» with a real preview of each print, «عن المصحف» (the
// Complex's own pages as images, add127 §2), «التجويد» with its two colourings and key, and the paper colour. Their
// layout follows «وحي»'s order; the colours and type are «مسلم»'s («سماء» tokens).

const PREVIEW_PAGE = 50
const PREVIEW_H = 150

function Preview({ e }: { e: Edition }) {
  const [w, setW] = useState(320)
  const prefs = useMushafPrefs()
  return (
    <div className="ms-preview" aria-hidden="true" ref={(el) => {
        if (el && el.clientWidth && el.clientWidth !== w) setW(el.clientWidth)
      }} style={{ height: PREVIEW_H }}>
      <MushafPage
        e={e}
        page={PREVIEW_PAGE}
        width={w}
        height={Math.round(w * 1.55)}
        head={false}
        suraName={() => ''}
        juzName={() => ''}
        tajweed="off"
        paper={prefs.paper === 'night' ? 'night' : 'white'}
        onAyah={() => undefined}
        onPaper={() => undefined}
      />
    </div>
  )
}

function OfflineRow({ e }: { e: Edition }) {
  const { lang } = useI18n()
  const m = MORE[lang]
  const s = MUSHAF[lang]
  const bytes = useEditionBytes(e.key)
  const off = useOffline()
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    void countKept(e)
  }, [e])
  const have = off.have[e.key] ?? 0
  const job = off.job?.edition === e.key ? off.job : null
  const num = numFmt(lang)
  if (bytes === null) return null
  return (
    <div className="ms-offline">
      {job ? (
        <>
          <span className="small" role="status">
            {fmt(m.downloading, { n: num(job.done) })}
          </span>
          <button type="button" className="btn btn-quiet" onClick={stopDownload}>
            {s.pause}
          </button>
        </>
      ) : have >= 604 ? (
        <>
          <span className="small">{m.onDevice}</span>
          {asking ? (
            <span className="ms-confirm">
              <span className="small">{fmt(m.deleteConfirm, { name: e.name(s) })}</span>
              <button type="button" className="btn btn-quiet" onClick={() => void deleteEdition(e).then(() => setAsking(false))}>
                {m.deleteIt}
              </button>
            </span>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={() => setAsking(true)}>
              {m.deleteIt}
            </button>
          )}
        </>
      ) : (
        <button type="button" className="btn btn-quiet" onClick={() => void downloadEdition(e)} disabled={!!off.job} data-testid={`download-${e.key}`}>
          {m.offline} · {fmt(m.download, { size: mb(bytes, lang) })}
        </button>
      )}
    </div>
  )
}

function PrintCard({ e, chosen, onAbout, onTajweed, onChoose }: { e: Edition; chosen: boolean; onAbout: () => void; onTajweed: () => void; onChoose: () => void }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const ready = useEditionReady(e)
  return (
    <div className="ms-print" aria-current={chosen} data-testid={`print-${e.key}`}>
      <button type="button" className="ms-pick" onClick={onChoose} disabled={ready === false} aria-pressed={chosen} aria-label={fmt(s.choose, { name: e.name(s) })}>
        <span className="ms-t">{e.name(s)}</span>
        <span className="ms-s">{s.riwayaHafs}</span>
        <span className="ms-radio" aria-hidden="true">
          <i />
        </span>
      </button>
      {ready ? <Preview e={e} /> : ready === false ? <p className="small">{s.noPages}</p> : null}
      {e.header === 'name' && ready && <p className="small ms-note">{s.headerNote}</p>}
      <div className="ms-acts">
        {e.about && (
          <button type="button" className="btn btn-quiet" onClick={onAbout}>
            {s.aboutMushaf}
          </button>
        )}
        {e.tajweed && (
          <button type="button" className="btn btn-quiet" onClick={onTajweed}>
            {s.tajweed}
          </button>
        )}
      </div>
      {ready && <OfflineRow e={e} />}
    </div>
  )
}

export function MasahifSheet({ open, onClose, onAbout, onTajweed, page }: { open: boolean; onClose: () => void; onAbout: (key: string) => void; onTajweed: () => void; page: number }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const prefs = useMushafPrefs()
  const riwaya = useMushafKey()
  const ar = lang === 'ar' || lang === 'ur'
  const toText = (key: MushafKey) => {
    setMushaf(key)
    setEdition('text')
    onClose()
    const [sura, aya] = PAGES[page - 1] ?? [1, 1]
    navigate(quranPath(sura, key === 'hafs' ? aya : undefined))
  }
  return (
    <Sheet open={open} onClose={onClose} title={s.masahif}>
      <div className="ms-list">
        {EDITIONS.map((e) => (
          <PrintCard key={e.key} e={e} chosen={prefs.edition === e.key} onAbout={() => onAbout(e.about ?? 'hafs')} onTajweed={onTajweed} onChoose={() => setEdition(e.key)} />
        ))}
        <button type="button" className="ms-row" aria-pressed={prefs.edition === 'text' && riwaya === 'hafs'} onClick={() => toText('hafs')}>
          <span className="ms-t">{s.textMode}</span>
          <span className="ms-s">{s.textModeNote}</span>
        </button>
        <h3 className="ms-h">{s.otherRiwayat}</h3>
        {MUSHAFS.filter((m) => m.key !== 'hafs').map((m) => (
          <div key={m.key} className="ms-row-wrap">
            <button type="button" className="ms-row" aria-pressed={prefs.edition === 'text' && riwaya === m.key} onClick={() => toText(m.key)} data-testid={`riwaya-${m.key}`}>
              <span className="ms-t">{ar ? m.riwaya.ar : m.riwaya.latn}</span>
              <span className="ms-s">{ar ? m.edition.ar : m.edition.latn}</span>
            </button>
            {['warsh', 'qalun', 'douri', 'shubah'].includes(m.key) && (
              <button type="button" className="btn btn-quiet" onClick={() => onAbout(m.key)}>
                {s.aboutMushaf}
              </button>
            )}
          </div>
        ))}
      </div>
    </Sheet>
  )
}

type AboutIndex = Record<string, { pdf: string; pages: { file: string; pdfPage: number }[] }>
let aboutIndex: Promise<AboutIndex | null> | null = null
const getAbout = () =>
  (aboutIndex ??= fetch('/mushaf/about/index.json').then(
    async (r) => (r.ok && /json/.test(r.headers.get('content-type') ?? '') ? ((await r.json()) as AboutIndex) : null),
    () => null,
  ))

/** «عن المصحف»: the Complex's «هذا المصحف الكريم» pages of the print, as images, unchanged (add127 §2). */
export function AboutSheet({ open, onClose, about = 'hafs', title }: { open: boolean; onClose: () => void; about?: string; title?: string }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const [idx, setIdx] = useState<AboutIndex | null | undefined>(undefined)
  useEffect(() => {
    if (open) void getAbout().then(setIdx)
  }, [open])
  const pages = idx?.[about]?.pages ?? []
  const name = title ?? (about === 'hafs' ? s.print1439 : (MUSHAFS.find((m) => m.key === about)?.riwaya[lang === 'ar' || lang === 'ur' ? 'ar' : 'latn'] ?? ''))
  return (
    <Sheet open={open} onClose={onClose} title={s.aboutMushaf}>
      <p className="ms-t">{name}</p>
      {idx === undefined ? null : pages.length ? (
        <>
          {pages.map((p, i) => (
            <figure key={p.file} className="ms-about">
              <img src={`/mushaf/about/${p.file}`} alt={i === 0 ? `${s.aboutMushaf}، ${name}` : ''} loading="lazy" />
            </figure>
          ))}
          <p className="small">
            {s.aboutSource} ({idx![about].pdf}، {pages.map((p) => p.pdfPage).join('–').replace(/–.*–/, '–')})
          </p>
        </>
      ) : (
        <p className="small">{s.aboutNone}</p>
      )}
    </Sheet>
  )
}

/** «التجويد» (add129 §5): no colouring, the font's own Dar al-Maarifa colours, or the simplified four; and the key. */
export function TajweedSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const prefs = useMushafPrefs()
  const opts: [TajweedMode, string, string][] = [
    ['off', s.tajweedOff, s.tajweedOffNote],
    ['marifa', s.marifa, s.marifaNote],
    ['simple', s.simple, s.simpleNote],
  ]
  const key = prefs.paper === 'night' ? SIMPLE_NIGHT : SIMPLE_KEY.map((k) => k.color)
  return (
    <Sheet open={open} onClose={onClose} title={s.tajweed}>
      <div className="ms-opts" role="radiogroup" aria-label={s.tajweed}>
        {opts.map(([v, t, n]) => (
          <button key={v} type="button" role="radio" aria-checked={prefs.tajweed === v} className="ms-opt" onClick={() => setTajweedMode(v)} data-testid={`tajweed-${v}`}>
            <span className="ms-radio" aria-hidden="true">
              <i />
            </span>
            <span>
              <span className="ms-t">{t}</span>
              <span className="ms-s">{n}</span>
            </span>
          </button>
        ))}
      </div>
      {prefs.tajweed === 'simple' && (
        <>
          <h3 className="ms-h">{s.colourKey}</h3>
          <ul className="ms-key">
            {SIMPLE_KEY.map((k, i) => (
              <li key={k.color}>
                <i style={{ background: key[i] }} aria-hidden="true" />
                {lang === 'ar' || lang === 'ur' ? k.ar : k.en}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="small">{s.keyNote}</p>
      <p className="small">{s.tajweedOnly1439}</p>
    </Sheet>
  )
}

/** The paper behind the page (add129: «ألوان خلفية متعددة»). */
export function PaperSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const prefs = useMushafPrefs()
  const name: Record<Paper, string> = { white: s.paperWhite, cream: s.paperCream, sepia: s.paperSepia, night: s.paperNight }
  return (
    <Sheet open={open} onClose={onClose} title={s.paper}>
      <div className="ms-papers" role="radiogroup" aria-label={s.paper}>
        {PAPERS.map((p) => (
          <button key={p} type="button" role="radio" aria-checked={prefs.paper === p} className={`ms-paper paper-${p}`} onClick={() => setPaper(p)} data-testid={`paper-${p}`}>
            <span className="ms-swatch" aria-hidden="true" />
            {name[p]}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
