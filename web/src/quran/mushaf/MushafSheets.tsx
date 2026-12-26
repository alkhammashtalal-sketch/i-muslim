import { useEffect, useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { useInkNight } from '../../v2/in-style'
import { useI18n } from '../../i18n'
import { fmt } from '../format'
import { openPlace } from '../read/open-place'
import { navigate, quranPath } from '../route'
import { MUSHAFS, setMushaf, useMushafKey, type MushafKey } from '../uthmani'
import { PAGES } from '../../v2/reading/meta'
import { EDITIONS, PAPERS, SIMPLE_KEY, SIMPLE_NIGHT, setEdition, setPaper, setQcfText, setTajweedMode, useMushafPrefs, type Edition, type Paper, type TajweedMode } from './editions'
import { MushafPage } from './MushafPage'
import { knownQfExtras, useQfExtras } from '../qf-extras'
import { useEditionOffered, useEditionReady } from './pages'
import { MUSHAF } from './strings'
import { PKG } from './package-strings'
import { ABOUT_HAFS, deletePrint, mb, packages, useBusyPackage, usePackage, type PkgError, type PkgView } from './packages'
import { toBase64 } from './blob-store'
import { deleteIndopak, indopak, INDOPAK, IP_BYTES, ipNumbersDrawn, useIndopakBusy, useIndopakPackage, useIpPages } from './indopak'
import { IP_STRINGS } from './indopak-strings'
import { IndopakPage } from './IndopakPage'
import { DISPLAY } from '../../v2/reading/display-strings'
import { countsApart, digitsIn } from '../../i18n/digits'

// The reader's sheets (add-on 0072-add129 §4–§6): «المصاحف» with each print as an optional package (Talal, 5 Nov
// 2026: its size before it downloads, an online preview first, progress and stop, resume, delete, and a print chosen
// only once it is on the device whole), «عن المصحف» (the Complex's own pages as images, add127 §2; the 1439 print's in
// its package), «التجويد» with its two colourings and key, and the paper colour. Their layout follows «وحي»'s order;
// the colours and type are «مسلم»'s («سماء» tokens).

/** A downloaded print's card shows page 50 (with its header); the online preview page 51 (no header, so nothing of
 *  the 1439 package is needed before it is downloaded: two page fonts and two pages' words, about 0.1 MB). */
const PREVIEW_PAGE = 50
const ONLINE_PREVIEW_PAGE = 51
const PREVIEW_H = 150
const online = () => typeof navigator === 'undefined' || navigator.onLine !== false

function Preview({ e, page }: { e: Edition; page: number }) {
  const [w, setW] = useState(320)
  const prefs = useMushafPrefs()
  // the first of the papers is the night's by night in «حبر» (MushafReader.tsx)
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const inkNight = import.meta.env.VITE_THEME_INK === 'on' ? useInkNight() : false
  return (
    <div className="ms-preview" aria-hidden="true" data-testid={`preview-${e.key}`} ref={(el) => {
        if (el && el.clientWidth && el.clientWidth !== w) setW(el.clientWidth)
      }} style={{ height: PREVIEW_H }}>
      <MushafPage
        e={e}
        page={page}
        width={w}
        height={Math.round(w * 1.55)}
        head={false}
        suraName={() => ''}
        juzName={() => ''}
        tajweed="off"
        paper={prefs.paper === 'night' || (import.meta.env.VITE_THEME_INK === 'on' && inkNight && prefs.paper === 'cream') ? 'night' : 'white'}
        onAyah={() => undefined}
        onPaper={() => undefined}
      />
    </div>
  )
}

const ERR: Record<PkgError, 'errIntegrity' | 'errNetwork' | 'errOffline' | 'errQuota' | 'errStorage' | 'errManifest' | 'errUnavailable'> = {
  integrity: 'errIntegrity',
  network: 'errNetwork',
  offline: 'errOffline',
  quota: 'errQuota',
  storage: 'errStorage',
  manifest: 'errManifest',
  unavailable: 'errUnavailable',
}

/** What a package row does: the three prints' (packages.ts), or the Indo-Pak mushaf's (indopak.ts). */
type RowOps = { id: string; name: string; start: () => void; cancel: () => void; remove: () => Promise<void> }

/** The package's state and its buttons: download (its size), progress and stop, resume, retry, delete. `off`: its pages
 *  cannot be had now (PrintCard), so what came can be deleted and the rest is not offered. */
function PackageRow({ e, v, ops, off = false }: { e?: Edition; v: PkgView; ops?: RowOps; off?: boolean }) {
  const { lang } = useI18n()
  const p = PKG[lang]
  const s = MUSHAF[lang]
  const busyKey = useBusyPackage()
  const ipBusy = useIndopakBusy()
  const busy = !!busyKey || ipBusy
  const o: RowOps = ops ?? { id: e!.key, name: e!.name(s), start: () => void packages().download(e!.key), cancel: () => packages().cancel(), remove: () => deletePrint(e!.key) }
  const [asking, setAsking] = useState(false)
  const size = v.totalBytes ? mb(v.totalBytes, lang) : null
  const got = mb(v.bytes, lang)
  const del = asking ? (
    <span className="ms-confirm" role="group">
      <span className="small">{fmt(p.deleteConfirm, { name: o.name })}</span>
      <span className="ms-acts">
        <button type="button" className="btn btn-quiet" onClick={() => void o.remove().then(() => setAsking(false))} data-testid={`delete-yes-${o.id}`}>
          {p.deleteIt}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setAsking(false)}>
          {p.keep}
        </button>
      </span>
    </span>
  ) : (
    <button type="button" className="btn btn-quiet" onClick={() => setAsking(true)} data-testid={`delete-${o.id}`}>
      {p.deleteIt}
    </button>
  )
  if (v.status === 'downloading')
    return (
      <div className="ms-offline" data-testid={`pkg-${o.id}`} data-status="downloading">
        <progress className="ms-progress" max={v.totalBytes ?? 1} value={v.bytes} aria-label={fmt(p.progressLabel, { name: o.name })} />
        <span className="small" role="status">
          {fmt(p.progress, { got, size: size ?? '' })}
        </span>
        <button type="button" className="btn btn-quiet" onClick={o.cancel} data-testid={`cancel-${o.id}`}>
          {p.cancel}
        </button>
      </div>
    )
  if (v.status === 'ready')
    return (
      <div className="ms-offline" data-testid={`pkg-${o.id}`} data-status="ready" data-words={v.words}>
        <span className="small">{v.words === 'synced' ? p.ready : v.words === 'syncing' ? p.syncing : v.words === 'failed' ? p.wordsFailed : p.readyOnline}</span>
        {del}
      </div>
    )
  const start = o.start
  return (
    <div className="ms-offline" data-testid={`pkg-${o.id}`} data-status={v.status} data-error={v.error ?? undefined}>
      {v.error && (
        <span className="small ms-err" role="alert">
          {p[ERR[v.error]]}
        </span>
      )}
      {v.status === 'partial' && !v.error && <span className="small">{fmt(p.partial, { got, size: size ?? '' })}</span>}
      {v.status === 'none' && !v.error ? (
        <button type="button" className="btn" onClick={start} disabled={!!busy || !size} data-testid={`download-${o.id}`}>
          {/* until the size is read (about 3 s on Android 10): the word alone, not «نزّل ()» (add148) */}
          {size ? fmt(p.download, { size }) : fmt(p.download, { size: '' }).replace(/\s*\(\s*\)/, '')}
        </button>
      ) : (
        <span className="ms-acts">
          {!off && (
            <button type="button" className="btn" onClick={start} disabled={!!busy} data-testid={`resume-${o.id}`}>
              {v.status === 'partial' && !v.error ? p.resume : p.retry}
            </button>
          )}
          {v.files > 0 && del}
        </span>
      )}
    </div>
  )
}

function PrintCard({ e, chosen, onAbout, onTajweed, onChoose }: { e: Edition; chosen: boolean; onAbout: () => void; onTajweed: () => void; onChoose: () => void }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const p = PKG[lang]
  const v = usePackage(e.key)
  const ready = useEditionReady(e)
  const [asked, setAsked] = useState(false)
  const downloaded = v.status === 'ready'
  // Our server says the prints' pages are off (its switch QF_PAGES, docs/REMOTE-SWITCHES.md): the package's fonts would
  // come, 48 to 98 MB of them, and no page could be drawn with them. Nothing is offered then, and the line a downloaded
  // print already shows says why. No answer yet, or no connection: as always.
  const pagesOn = useQfExtras().pages || !knownQfExtras()
  const preview = asked && pagesOn
  const line = countsApart(`${s.riwayaHafs}${v.totalBytes ? ` · ${fmt(p.size, { size: mb(v.totalBytes, lang) })}` : ''}`, lang)
  return (
    <div className="ms-print" aria-current={chosen} data-testid={`print-${e.key}`}>
      {/* The name holds the two lines shown (WCAG 2.5.3 «Label in Name»). */}
      <button type="button" className="ms-pick" onClick={onChoose} disabled={!downloaded || ready === false} aria-pressed={chosen} aria-label={fmt(s.choose, { name: `${e.name(s)} ${line}` })}>
        <span className="ms-pick-in">
        <span className="ms-t">{e.name(s)}</span>{' '}
        <span className="ms-s">{line}</span>
        <span className="ms-radio" aria-hidden="true">
          <i />
        </span>
        </span>
      </button>
      {downloaded ? (
        ready ? <Preview e={e} page={PREVIEW_PAGE} /> : ready === false ? <p className="small">{s.noPages}</p> : null
      ) : preview ? (
        online() ? (
          <>
            <Preview e={e} page={ONLINE_PREVIEW_PAGE} />
            <p className="small ms-note">{p.previewNote}</p>
          </>
        ) : (
          <p className="small">{p.previewOffline}</p>
        )
      ) : null}
      {!downloaded && !pagesOn && (
        <p className="small" data-testid={`pages-off-${e.key}`}>
          {s.noPages}
        </p>
      )}
      {e.header === 'name' && (downloaded || preview) && <p className="small ms-note">{s.headerNote}</p>}
      {(downloaded || pagesOn) && (
        <div className="ms-acts">
          {!downloaded && (
            <button type="button" className="btn btn-quiet" aria-expanded={preview} onClick={() => setAsked((x) => !x)} data-testid={`preview-btn-${e.key}`}>
              {preview ? p.previewHide : p.preview}
            </button>
          )}
          {e.about && downloaded && (
            <button type="button" className="btn btn-quiet" onClick={onAbout}>
              {s.aboutMushaf}
            </button>
          )}
          {e.tajweed && downloaded && (
            <button type="button" className="btn btn-quiet" onClick={onTajweed}>
              {s.tajweed}
            </button>
          )}
        </div>
      )}
      {/* (a download begun before keeps its row: what came can be deleted there, and the rest is not offered) */}
      {(pagesOn || v.status !== 'none') && <PackageRow e={e} v={v} off={!pagesOn} />}
    </div>
  )
}

/** The Indo-Pak mushaf's preview: its page 3 (no header), from the package or, online, from the app's server. */
function IpPreview({ online: fromServer }: { online: boolean }) {
  const [w, setW] = useState(320)
  const prefs = useMushafPrefs()
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const inkNight = import.meta.env.VITE_THEME_INK === 'on' ? useInkNight() : false
  const pg = useIpPages(true, fromServer)
  return (
    <div className="ms-preview" aria-hidden="true" data-testid="preview-indopak" data-state={pg === undefined ? 'loading' : pg ? 'ready' : 'none'} ref={(el) => {
        if (el && el.clientWidth && el.clientWidth !== w) setW(el.clientWidth)
      }} style={{ height: PREVIEW_H }}>
      {pg && (
        <IndopakPage page={IP_PREVIEW_PAGE} lines={pg.data.pages[IP_PREVIEW_PAGE - 1]} index={pg.index} width={w} height={Math.round(w * 1.55)} head={false} suraName={() => ''} juzName={() => ''} paper={prefs.paper === 'night' || (import.meta.env.VITE_THEME_INK === 'on' && inkNight && prefs.paper === 'cream') ? 'night' : 'white'} onAyah={() => undefined} onPaper={() => undefined} />
      )}
    </div>
  )
}
const IP_PREVIEW_PAGE = 3

/** The Indo-Pak mushaf (add-on 0072-add147 §4): the Complex's «حفص نستعليق» on QUL's 15-line pages, an optional
 *  package like the prints, with Talal's line under its name (add122 §1). */
function IndopakCard({ chosen, onChoose }: { chosen: boolean; onChoose: () => void }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const p = PKG[lang]
  const ip = IP_STRINGS[lang]
  const v = useIndopakPackage()
  const [preview, setPreview] = useState(false)
  const downloaded = v.status === 'ready'
  const ops = { id: INDOPAK, name: ip.name, start: () => void indopak().download(), cancel: () => indopak().cancel(), remove: () => deleteIndopak() }
  const line = countsApart(`${ip.line} · ${fmt(p.size, { size: mb(IP_BYTES, lang) })}`, lang)
  return (
    <div className="ms-print" aria-current={chosen} data-testid="print-indopak">
      <button type="button" className="ms-pick" onClick={onChoose} disabled={!downloaded} aria-pressed={chosen} aria-label={fmt(s.choose, { name: `${ip.name} ${line}` })}>
        <span className="ms-pick-in">
        <span className="ms-t">{ip.name}</span>{' '}
        <span className="ms-s" data-testid="indopak-line">
          {line}
        </span>
        <span className="ms-radio" aria-hidden="true">
          <i />
        </span>
        </span>
      </button>
      {downloaded ? (
        <IpPreview online={false} />
      ) : preview ? (
        online() ? (
          <>
            <IpPreview online />
            <p className="small ms-note">{p.previewNote}</p>
          </>
        ) : (
          <p className="small">{p.previewOffline}</p>
        )
      ) : null}
      <p className="small ms-note">{ip.layout}</p>
      {!downloaded && (
        <div className="ms-acts">
          <button type="button" className="btn btn-quiet" aria-expanded={preview} onClick={() => setPreview((x) => !x)} data-testid="preview-btn-indopak">
            {preview ? p.previewHide : p.preview}
          </button>
        </div>
      )}
      <PackageRow v={v} ops={ops} />
    </div>
  )
}

/** A print this device can draw (the 1439 print only with colour fonts: colour-fonts.ts); else nothing at all. */
function OfferedPrint(props: Parameters<typeof PrintCard>[0]) {
  return useEditionOffered(props.e) ? <PrintCard {...props} /> : null
}

/** `onChosen`: after a downloaded print is chosen (the text view opens its page). */
export function MasahifSheet({ open, onClose, onAbout, onTajweed, page, onChosen }: { open: boolean; onClose: () => void; onAbout: (key: string) => void; onTajweed: () => void; page: number; onChosen?: () => void }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const p = PKG[lang]
  const prefs = useMushafPrefs()
  const riwaya = useMushafKey()
  const ar = lang === 'ar' || lang === 'ur'
  const toText = (key: MushafKey) => {
    setMushaf(key)
    setEdition('text')
    onClose()
    const [sura, aya] = PAGES[page - 1] ?? [1, 1]
    if (key === 'hafs') openPlace(lang, sura, aya)
    else navigate(quranPath(sura))
  }
  const textHafs = prefs.edition === 'text' && riwaya === 'hafs'
  return (
    <Sheet open={open} onClose={onClose} title={s.masahif}>
      <div className="ms-list">
        <p className="small ms-note">{p.sizeNote}</p>
        {EDITIONS.map((e) => (
          <OfferedPrint key={e.key} e={e} chosen={prefs.edition === e.key} onAbout={() => onAbout(e.about ?? 'hafs')} onTajweed={onTajweed} onChoose={() => {
              setEdition(e.key)
              onChosen?.()
            }} />
        ))}
        {/* Only where its ayah numbers are drawn in order (indopak.ts ipNumbersDrawn: not on Android 10's WebView 74),
            as 1439 only with colour fonts. */}
        {ipNumbersDrawn() && (
          <IndopakCard chosen={prefs.edition === INDOPAK} onChoose={() => {
              setEdition(INDOPAK)
              onChosen?.()
            }} />
        )}
        <button type="button" className="ms-row" aria-pressed={textHafs} onClick={() => toText('hafs')} data-testid="text-mode">
          <span className="ms-t">{s.textMode}</span>
          <span className="ms-s">{s.textModeNote}</span>
        </button>
        {/* An additional choice for the text view (Talal, 5 Nov 2026): the same text, in the 1422 print's glyphs. */}
        <label className="switch-row ms-qcf">
          <input type="checkbox" checked={prefs.qcfText} onChange={(ev) => setQcfText(ev.target.checked)} data-testid="qcf-text" />
          <span>
            <span className="ms-t">{p.qcfText}</span>
            <span className="ms-s">{p.qcfTextNote}</span>
          </span>
        </label>
        <h3 className="ms-h">{s.otherRiwayat}</h3>
        {MUSHAFS.filter((m) => m.key !== 'hafs').map((m) => (
          <div key={m.key} className="ms-row-wrap">
            <button type="button" className="ms-row" aria-pressed={prefs.edition === 'text' && riwaya === m.key} onClick={() => toText(m.key)} data-testid={`riwaya-${m.key}`}>
              <span className="ms-t">{ar ? m.riwaya.ar : m.riwaya.latn}</span>
              {/* the edition in the reader's language (DISPLAY.mushafEdition, as «الخط والحجم» shows it), never the data's
                  English `latn`, which showed «the Complex's computer font, version …» in Bengali and the other six */}
              <span className="ms-s">{ar ? m.edition.ar : fmt(DISPLAY[lang].mushafEdition, { v: digitsIn(m.version, lang) })}</span>
            </button>
            {['warsh', 'qalun', 'douri', 'susi', 'shubah'].includes(m.key) && (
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

/** The 1439 print's «هذا المصحف الكريم» pages from its package: undefined while reading, [] when not here. */
function useHafsAbout(on: boolean): { src: string; pdfPage: number }[] | undefined {
  const [v, setV] = useState<{ src: string; pdfPage: number }[] | undefined>(undefined)
  useEffect(() => {
    if (!on) return
    let alive = true
    void Promise.all(ABOUT_HAFS.pages.map((x) => packages().extraBytes('v4', x.path).then((b) => (b ? { src: `data:image/jpeg;base64,${toBase64(b)}`, pdfPage: x.pdfPage } : null)))).then(
      (r) => alive && setV(r.every(Boolean) ? (r as { src: string; pdfPage: number }[]) : []),
    )
    return () => {
      alive = false
    }
  }, [on])
  return v
}

/** «عن المصحف»: the Complex's «هذا المصحف الكريم» pages of the print, as images, unchanged (add127 §2). */
export function AboutSheet({ open, onClose, about = 'hafs', title }: { open: boolean; onClose: () => void; about?: string; title?: string }) {
  const { lang } = useI18n()
  const s = MUSHAF[lang]
  const [idx, setIdx] = useState<AboutIndex | null | undefined>(undefined)
  useEffect(() => {
    if (open) void getAbout().then(setIdx)
  }, [open])
  // The 1439 print's pages travel in its package (Talal, 5 Nov 2026), read from this device as data: URLs.
  const hafs = useHafsAbout(open && about === 'hafs')
  const pages = about === 'hafs' ? (hafs ?? []).map((h) => ({ file: h.src, pdfPage: h.pdfPage })) : (idx?.[about]?.pages ?? [])
  const pdf = about === 'hafs' ? ABOUT_HAFS.pdf : idx?.[about]?.pdf
  const name = title ?? (about === 'hafs' ? s.print1439 : (MUSHAFS.find((m) => m.key === about)?.riwaya[lang === 'ar' || lang === 'ur' ? 'ar' : 'latn'] ?? ''))
  return (
    <Sheet open={open} onClose={onClose} title={s.aboutMushaf}>
      <p className="ms-t">{name}</p>
      {(about === 'hafs' ? hafs === undefined : idx === undefined) ? null : pages.length ? (
        <>
          {pages.map((p, i) => (
            <figure key={p.pdfPage} className="ms-about">
              <img src={about === 'hafs' ? p.file : `/mushaf/about/${p.file}`} alt={i === 0 ? `${s.aboutMushaf}، ${name}` : ''} loading="lazy" />
            </figure>
          ))}
          <p className="small">
            {s.aboutSource} ({pdf}، {pages.map((p) => p.pdfPage).join('–').replace(/–.*–/, '–')})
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
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const inkNight = import.meta.env.VITE_THEME_INK === 'on' ? useInkNight() : false
  const key = prefs.paper === 'night' || (import.meta.env.VITE_THEME_INK === 'on' && inkNight && prefs.paper === 'cream') ? SIMPLE_NIGHT : SIMPLE_KEY.map((k) => k.color)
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
