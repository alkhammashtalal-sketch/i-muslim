// «استمع لنموذج: الفاتحة» (relay/w1/topics/reciters-premium.md B22 item 2), read only in a build with
// VITE_POLISH_RECITERS=on: a reciter's own human recitation of al-Fatiha, never a machine voice (CLAUDE.md §11). From the
// file downloaded on this device when there is one, else from his server, the same address «استمع» plays today
// (recitation.ts audioUrl: mp3quran's file, source و; a Quran Foundation reciter's from his timing file). Its own audio
// element, so the chosen reciter, the player and its state stay as they are; one sample at a time; it stops when the
// page is left (the screens call stopSample), when another sample starts, and when a recitation starts.
import { useSyncExternalStore } from 'react'
import { isDownloaded, localUrl, prepareLocal, qfTimingUrl } from '../../../quran/downloads'
import { getRecitation, stop as stopRecitation, type Reciter } from '../../../quran/recitation'

export const FATIHA = 1
export type SampleState = { read: number; status: 'loading' | 'playing' | 'failed' } | null

let state: SampleState = null
const listeners = new Set<() => void>()
const set = (s: SampleState) => {
  state = s
  for (const f of listeners) f()
}
export const getSample = () => state
export function useSample(): SampleState {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => state,
    () => state,
  )
}

/** He has al-Fatiha: in his list, as a whole sura, or downloaded. */
export const canSample = (r: Reciter) => r.suras.includes(FATIHA) || !!r.whole?.includes(FATIHA) || isDownloaded(r.read, FATIHA)
/** It plays with no connection: his al-Fatiha is on the device. */
export const sampleHere = (r: Reciter) => isDownloaded(r.read, FATIHA)
/** The address now, without waiting (iOS plays only inside the press): the downloaded file made ready before
 *  (prepareSample), else his server's. Null when the downloaded file is not ready yet (it is read first, never his
 *  server: with no connection the server fails) and for a Quran Foundation reciter, whose address is in his timing
 *  file. */
export const sampleUrlNow = (r: Reciter): string | null => localUrl(r.read, FATIHA) ?? (isDownloaded(r.read, FATIHA) || r.qf ? null : `${r.server}001.mp3`)
/** The downloaded file's local address made ready before a press (downloads.ts prepareLocal). */
export const prepareSample = (r: Reciter) => (isDownloaded(r.read, FATIHA) ? prepareLocal(r.read, FATIHA).catch(() => null) : Promise.resolve(null))

/** The address after waiting: the downloaded file first (read from the device, awaited), then his server's; a file
 *  gone from the device leaves the list (prepareLocal) and his server plays it, as «استمع» does. */
export async function sampleUrl(r: Reciter): Promise<string> {
  const now = sampleUrlNow(r)
  if (now) return now
  const local = await prepareSample(r)
  if (local) return local
  if (!r.qf) return `${r.server}001.mp3`
  const t = (await (await fetch(qfTimingUrl(r.read, FATIHA))).json()) as { audio?: string }
  if (!t.audio) throw new Error('no audio')
  return t.audio
}

let audio: HTMLAudioElement | null = null
let generation = 0
function element(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio()
    audio.preload = 'none'
    audio.addEventListener('ended', () => set(null))
    audio.addEventListener('error', () => {
      if (state && state.status !== 'failed' && audio?.getAttribute('src')) set({ read: state.read, status: 'failed' })
    })
    // a recitation pressed anywhere (recitation.ts start) ends the sample
    window.addEventListener('recitation-start', () => {
      if (!starting) stopSample()
    })
  }
  return audio
}
let starting = false

/** Plays his al-Fatiha from the press; a second press on the same one stops it. */
export function toggleSample(r: Reciter) {
  if (state && state.read === r.read && state.status !== 'failed') return stopSample()
  playSample(r)
}

export function playSample(r: Reciter) {
  stopSample()
  if (!canSample(r)) return
  const gen = ++generation
  const a = element()
  // the player stops first: never two voices at once; and a press ends any reading aloud, as a recitation's does
  if (getRecitation().status !== 'idle') stopRecitation()
  starting = true
  window.dispatchEvent(new Event('recitation-start'))
  starting = false
  set({ read: r.read, status: 'loading' })
  const go = (url: string) => {
    if (gen !== generation) return
    a.src = url
    a.play().then(
      () => gen === generation && set({ read: r.read, status: 'playing' }),
      () => gen === generation && set({ read: r.read, status: 'failed' }),
    )
  }
  const now = sampleUrlNow(r)
  if (now) go(now)
  else
    sampleUrl(r).then(go, () => {
      if (gen === generation) set({ read: r.read, status: 'failed' })
    })
}

export function stopSample() {
  generation++
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
  }
  if (state) set(null)
}
