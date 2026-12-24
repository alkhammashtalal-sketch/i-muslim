// «استمع» under an ayah of «المسلم الجديد» in «حبر»: the chosen reciter's recorded voice from mp3quran by the Quran reader's
// own path (quran/recitation.ts), as the ornate page has it (starter/new-muslim/premium/NewMuslimPremium.tsx Listen): never a
// machine's voice, shown only where it can play now (nm-premium-model.ts listenShown), with «إيقاف» beside it while it is on,
// and the reciter's credit, or the line of its failure, under it.
import { useEffect, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { useDownloads } from '../../quran/downloads'
import { RecitationCredit } from '../../quran/Listen'
import { hasRecitation, pause, play, playableOffline, prime, resume, stop, useOnline, useRecitation, useReciter } from '../../quran/recitation'
import { RECITATION } from '../../quran/recitation-strings'
import { listenShown } from '../../starter/new-muslim/premium/nm-premium-model'
import { InkLink } from '../kit'

const Ic = ({ children }: { children: ReactNode }) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

export function Listen({ sura, aya }: { sura: number; aya: number }) {
  const { lang } = useI18n()
  const t = RECITATION[lang]
  const reciter = useReciter()
  const s = useRecitation()
  const online = useOnline()
  useDownloads()
  const here = playableOffline(sura)
  const timed = hasRecitation(sura)
  useEffect(() => {
    if ((online || here) && timed) prime(sura).catch(() => undefined)
  }, [online, here, timed, sura, reciter.read])
  const mine = s.status !== 'idle' && s.sura === sura && s.from === aya && s.to === aya
  const status = mine ? s.status : 'idle'
  const playing = status === 'playing' || status === 'loading'
  const on = playing || status === 'paused'
  if (!listenShown({ timed, online, onPhone: here, playing: on })) return null
  const press = () => {
    if (playing) pause()
    else if (status === 'paused') resume()
    else play(sura, aya, aya)
  }
  return (
    <>
      <InkLink icon={<Ic>{playing ? <path d="M9 6v12M15 6v12" /> : <path d="M5 10v4h3l4 3.5v-11L8 10zM15.5 9a4 4 0 0 1 0 6M18 7a7 7 0 0 1 0 10" />}</Ic>} onClick={press} busy={status === 'loading'} testId="nm-listen">
        {playing ? t.pause : status === 'paused' ? t.resume : t.listen}
      </InkLink>
      {on && (
        <InkLink icon={<Ic><rect x="7" y="7" width="10" height="10" rx="1.5" /></Ic>} onClick={stop} testId="nm-listen-stop">
          {t.stop}
        </InkLink>
      )}
    </>
  )
}

export function ListenNotes({ sura, aya }: { sura: number; aya: number }) {
  const { lang } = useI18n()
  const s = useRecitation()
  if (s.status === 'idle' || s.sura !== sura || s.from !== aya || s.to !== aya) return null
  return (
    <p className="ni-note is-mid" role={s.status === 'error' ? 'status' : undefined}>
      {s.status === 'error' ? RECITATION[lang].failed : <RecitationCredit />}
    </p>
  )
}
