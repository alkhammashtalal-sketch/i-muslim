import { QF_RECITATION_CREDIT } from './qf-strings'
import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { fmt, numFmt } from './format'
import {
  SHOW_RECITER_NAME,
  hasSuraRecitation,
  pause,
  play,
  playableOffline,
  prime,
  recitationSite,
  reciterLabel,
  resume,
  stop,
  useOnline,
  useRecitation,
  useReciter,
  wholeOnly,
  type RecitationState,
} from './recitation'
import { RECITATION } from './recitation-strings'
import { useDownloads } from './downloads'
import { SuraDownload } from '../v2/reading/Downloads'
import { navigate, quranPath } from './route'
import { NowPlaying, ReciterPicker } from '../v2/reading/NowPlaying'
import { PLAYER } from '../v2/reading/player-strings'
import { WORD } from './word-strings'

const IconPlay = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
  </svg>
)
const IconPause = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z" fill="currentColor" />
  </svg>
)
const IconStop = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="5" y="5" width="14" height="14" rx="1.5" fill="currentColor" />
  </svg>
)

type R = { sura: number; from: number; to: number }

/** This player's share of the shared state: idle unless the recitation on is exactly its range. */
function useMine({ sura, from, to }: R) {
  const s: RecitationState = useRecitation()
  const online = useOnline()
  useDownloads() // a sura downloaded or deleted changes what plays offline
  const status = s.status === 'idle' || s.sura !== sura || s.from !== from || s.to !== to ? 'idle' : s.status
  const on = status === 'loading' || status === 'playing' || status === 'paused'
  // A downloaded sura plays with no connection (reply 0056 أ): only the others are «غير متصل».
  return { s, status, on, online, offline: !online && !on && !playableOffline(sura) }
}

const noteId = ({ sura, from, to }: R) => `listen-note-${sura}-${from}-${to}`

/** The buttons. The first keeps its place (and the keyboard focus) as it turns from listen to pause to resume; stop
 *  appears beside it while a recitation is on. */
function Buttons({ r, label, name }: { r: R; label: string; name?: string }) {
  const { lang } = useI18n()
  const t = RECITATION[lang]
  const { status, on, online, offline } = useMine(r)

  // Our own timing file only (same origin): a press can then start the audio at once.
  const here = playableOffline(r.sura)
  useEffect(() => {
    if (online || here) prime(r.sura).catch(() => undefined)
  }, [online, here, r.sura])

  const playingish = status === 'playing' || status === 'loading'
  const main = () => {
    if (playingish) pause()
    else if (status === 'paused') resume()
    else play(r.sura, r.from, r.to)
  }
  return (
    <div className="listen-buttons">
      <button
        type="button"
        className="btn listen-main"
        onClick={main}
        disabled={offline}
        aria-describedby={offline || status === 'error' ? noteId(r) : undefined}
        aria-busy={status === 'loading'}
        aria-label={name && !on ? name : undefined}
      >
        {playingish ? <IconPause /> : <IconPlay />}
        {playingish ? t.pause : status === 'paused' ? t.resume : label}
      </button>
      {on && (
        <button type="button" className="btn listen-stop" onClick={stop}>
          <IconStop />
          {t.stop}
        </button>
      )}
    </div>
  )
}

/** «التلاوة بصوت {القارئ} · موقع إم بي ثري قرآن», linked: wherever a recitation can be heard. */
export function RecitationCredit({ className = 'text-link' }: { className?: string }) {
  const { lang } = useI18n()
  const t = RECITATION[lang]
  const r = useReciter()
  // A Quran Foundation reciter (add-on 0072-add71 §1): his name, then «Quran Foundation» as its own link.
  if (r.qf)
    return (
      <span className="small" data-testid="qf-recitation-credit">
        {fmt(QF_RECITATION_CREDIT[lang], { name: reciterLabel(r, lang) })}{' '}
        <a className={className} href="https://quran.foundation" target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">
          Quran Foundation
        </a>
      </span>
    )
  return (
    <a className={className} href={recitationSite} target="_blank" rel="noopener noreferrer">
      {SHOW_RECITER_NAME ? fmt(t.creditNamed, { name: reciterLabel(r, lang) }) : t.credit}
    </a>
  )
}

/** The attribution near the player, and the offline or failure line. */
function Notes({ r, credit, className = '' }: { r: R; credit: 'always' | 'active'; className?: string }) {
  const { lang } = useI18n()
  const t = RECITATION[lang]
  const { status, on, offline } = useMine(r)
  if (!offline && status !== 'error' && credit === 'active' && !on) return null
  return (
    <div className={`listen-notes ${className}`.trim()}>
      {(offline || status === 'error') && (
        <p className="small listen-note" id={noteId(r)} role="status">
          {offline ? t.offline : t.failed}
        </p>
      )}
      {(credit === 'always' || on) && (
        <p className="listen-credit">
          <RecitationCredit />
        </p>
      )}
    </div>
  )
}

/** «استمع» at the head of a sura page: from its first ayah to its last; «خيارات التلاوة» opens «تُتلى الآن» (reply 0047
 *  §4, board RepeatAfter), «تغيير القارئ» the reciters without leaving the sura, and «الآية ٥ من ٨» while it recites.
 *  When a whole sura ends and goes on to the next («بعد السورة»), the page follows it. */
export function ListenBar({ sura, ayat, name, onOpenAyah }: { sura: number; ayat: { aya: number; text: string }[]; name: string; onOpenAyah: (aya: number) => void }) {
  const { lang } = useI18n()
  const s = useRecitation()
  const t = RECITATION[lang]
  const p = PLAYER[lang]
  const [sheet, setSheet] = useState<'player' | 'reciter' | null>(null)
  useEffect(() => {
    const go = (e: Event) => navigate(quranPath((e as CustomEvent<{ sura: number }>).detail.sura))
    window.addEventListener('recitation-next-sura', go)
    return () => window.removeEventListener('recitation-next-sura', go)
  }, [])
  useReciter() // the bar follows a reciter chosen from its own picker
  if (!hasSuraRecitation(sura) || !ayat.length) return null
  // A sura this voice has as a whole only (add-on 0072-add160 §ب3): «استمع» plays it from its start, labelled, with no
  // ayah followed; the ayah options («خيارات التلاوة», «الآية ٥ من ٨») are not offered for it.
  const whole = wholeOnly(sura)
  const r = { sura, from: 1, to: ayat.length }
  const on = (s.status === 'playing' || s.status === 'paused') && s.sura === sura && !s.whole
  const num = numFmt(lang)
  return (
    <div className="listen listen-bar">
      {/* For screen readers only (add-on 0072-add150 §3): the Quran's words are not read by the machine voice
          (CLAUDE.md §11), so the way to hear them, the human recitation, is named first; nothing changes on the screen. */}
      <p className="sr-only" data-testid="listen-hint">
        {fmt(WORD[lang].listenHint, { listen: t.listen })}
      </p>
      <Buttons r={r} label={t.listen} />
      {!whole && (
        <button type="button" className="btn listen-player" onClick={() => setSheet('player')} aria-haspopup="dialog">
          {p.open}
        </button>
      )}
      <button type="button" className="text-link listen-reciter" onClick={() => setSheet('reciter')} aria-haspopup="dialog">
        {p.changeReciter}
      </button>
      {on && (
        <p className="small listen-now" aria-hidden="true">
          {fmt(p.ayahOf, { n: num(s.aya - s.from + 1), m: num(s.to - s.from + 1) })}
        </p>
      )}
      {whole && (
        <p className="small listen-now" data-testid="listen-whole">
          {t.wholeOnly}
        </p>
      )}
      <SuraDownload sura={sura} />
      <Notes r={r} credit="always" />
      <NowPlaying open={sheet === 'player'} onClose={() => setSheet(null)} sura={sura} suraName={name} ayat={ayat} onOpenAyah={onOpenAyah} />
      <ReciterPicker open={sheet === 'reciter'} onClose={() => setSheet(null)} />
    </div>
  )
}
