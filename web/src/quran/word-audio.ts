import { useEffect, useRef, useState } from 'react'
import { api } from '../api/base'

// «استمع» for one word (add-on 0072-add72 §3): the word's own recording from Quran Foundation (its per-word
// `audio_url`), asked of our Worker with the keys of add-on 0071-add71, streamed and never bundled. A human recording;
// no machine voice ever reads the Quran. Until the Worker serves it the button is not there at all (hidden, not
// disabled), and the faint line of the ayah sheet promises no pronunciation (word-strings.ts `hintNoAudio`).
//
// The hook for the Worker side (agent qf-0072): set WORD_AUDIO to true when it ships, and serve
//   GET /api/qf/word-audio/<sura>/<aya>/<word>   (word: 1-based, the word's position in QF's and QUL's split, which is
//                                                the Complex's where the build found the two splits agree)
//   → 200 { "audio_url": "https://…" }  or 404 when the word has none.
// No word highlight with the mp3quran reciters (their files have no word timings), and no mark promising one.
export const WORD_AUDIO = false


/** The word's recording, ready to play from the press itself (iOS starts audio only inside the gesture): null while
 *  off, unknown or missing. `splitAgrees`: the Complex's word split is QF's for this ayah. */
export function useWordAudio(sura: number, aya: number, word: number, open: boolean, splitAgrees: boolean) {
  const [url, setUrl] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const on = WORD_AUDIO && open && splitAgrees
  useEffect(() => {
    setUrl(null)
    if (!on) return
    let alive = true
    fetch(api(`/api/qf/word-audio/${sura}/${aya}/${word + 1}`))
      .then((r) => (r.ok ? (r.json() as Promise<{ audio_url?: string }>) : null))
      .then((d) => alive && setUrl(d?.audio_url && /^https:\/\//.test(d.audio_url) ? d.audio_url : null))
      .catch(() => alive && setUrl(null))
    return () => {
      alive = false
    }
  }, [on, sura, aya, word])
  useEffect(() => () => audio.current?.pause(), [])
  const play = () => {
    if (!url) return
    audio.current?.pause()
    audio.current = new Audio(url)
    void audio.current.play().catch(() => undefined)
  }
  return { available: on && !!url, play }
}
