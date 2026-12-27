import { useEffect, useSyncExternalStore } from 'react'
import config from '../config/recitation.json'
import more from '../config/recitation-more.json'
import RECITER_NAMES from '../config/reciter-names.json'
import meta from '../v2/reading/quran-meta.json'
import { cachedTiming, isDownloaded, isQfRead, localUrl, prepareLocal, qfGone, qfTimingUrl, rememberQfReciter, rememberedQfReciters } from './downloads'
import { deviceStorage } from '../storage/device'
import { api } from '../api/base'
import { ayatOf } from '../native/app-copy'
import { getQfExtras } from './qf-extras'

// Human recitation (command 17): a reciter's recording from mp3quran.net, played from their servers, with the ayah
// timings fetched once into web/public/recitation/ (scripts/ingest/recitation-timing.mjs). Nothing is requested from
// mp3quran before the user presses «استمع»: no autoplay, no preload. This is a person's recorded voice; the rule that
// no machine voice ever reads an ayah stays as it is. Since command 19 (Talal, 6 October) voice conversation, which
// the user chose, may play an ayah of its reply here (reciteRange); typing never does.

type Timing = { sura: number; read: number; audio: string; ayat: [number, number, number][]; words?: Record<string, [number, number, number][]>; whole?: true }
export type Range = { sura: number; from: number; to: number }
/** `whole`: a whole sura played with no ayah timing (add-on 0072-add160 §ب3): `aya` is 0 then, and no ayah is lit. */
export type RecitationState =
  | { status: 'idle' }
  | (Range & { status: 'loading' | 'playing' | 'paused'; aya: number; whole?: true })
  | (Range & { status: 'error' })

/** Rule 14 (no person's name in the app) has one exception, the reciter (Talal, 6 October 09:58: «يفضل يكتب اسم
 *  القاريء»): the attribution names whoever is heard. */
export const SHOW_RECITER_NAME = true
export const recitationSite = config.site

// Several reciters (command 20), each with checked timings for all 114 suras; the choice stays on this device.
// `qf`: a reciter from Quran Foundation (add-on 0072-add71 §1), listed only while our server has them on
// (GET /api/qf/reciters, worker/src/qf-extras.ts), his audio and timings through our server, credited to QF;
// `offline`: whether he can be downloaded (through QF's Content Sync only).
// `whole` (add-on 0072-add160 §ب3, web/src/config/recitation-more.json): the suras mp3quran has in his voice with no
// timing that passed the checks, offered as a whole sura only, from its start, with no ayah lit and labelled so; a reciter
// with no timed sura at all has `suras: []`. `riwaya` and `style`: mp3quran's labels for a reciter added there.
// `like`: another recording of the same reciter (mp3quran's reciter id), whose photo this one shows too.
export type Reciter = { read: number; name: { ar: string; en: string | null }; server: string; suras: number[]; whole?: number[]; riwaya?: string; style?: string; like?: number; qf?: number; offline?: boolean }
/** The reciters of web/src/config/recitation.json as they were (the first the default), then those added in 1.3. */
export const RECITERS = [...(config.reciters as Reciter[]), ...(more.reciters as Reciter[])]
/** A reciter added in 1.3 (recitation-more.json): heard by streaming only, nothing of his downloaded yet. */
export const isAddedReciter = (r: Reciter) => (more.reciters as Reciter[]).some((x) => x.read === r.read)
const KEY = 'imuslim.reciter.v1'
let savedQf = 0 // a Quran Foundation reciter chosen before: chosen again once the list says he is there
// A Quran Foundation reciter with suras on this device is offered from the start, offline too, so his downloads play
// and can be deleted (the Opus review of add-on 0072-add71 #1): his name and id as kept with his Content Sync copy.
const remembered: Reciter[] = rememberedQfReciters().map((w) => ({ read: w.read, qf: w.qf, name: w.name, server: '', suras: w.suras, offline: true }))
let reciter: Reciter = (() => {
  try {
    const saved = Number(deviceStorage.getItem(KEY))
    if (isQfRead(saved)) savedQf = saved
    return RECITERS.find((r) => r.read === saved) ?? remembered.find((r) => r.read === saved) ?? RECITERS[0]
  } catch {
    return RECITERS[0]
  }
})()
const reciterListeners = new Set<() => void>()

// Quran Foundation's reciters after mp3quran's, only while the server lists them; none with the flag off.
let qfReciters: Reciter[] = remembered
let muallim: Reciter | null = null
let all: Reciter[] = [...RECITERS, ...remembered]
let qfLoad: Promise<void> | null = null
/** Asks our server for the Quran Foundation reciters once (lazily: the lists, the picker, a saved QF reciter). */
export function loadQfReciters(): Promise<void> {
  qfLoad ??= getQfExtras()
    .then(async (ex) => {
      if (!ex.reciters) return
      const r = await fetch(api('/api/qf/reciters'))
      const j = (r.ok ? await r.json() : null) as { reciters?: (Reciter & { qf: number })[]; muallim?: (Reciter & { qf: number }) | null } | null
      const good = (x: (Reciter & { qf: number }) | null | undefined): x is Reciter & { qf: number } => !!x && isQfRead(x.read) && Number.isInteger(x.qf) && Array.isArray(x.suras) && typeof x.name?.ar === 'string'
      const toReciter = (x: Reciter & { qf: number }): Reciter => ({ read: x.read, qf: x.qf, name: { ar: x.name.ar, en: x.name.en ?? null }, server: '', suras: x.suras, offline: ex.sync })
      // «المعلّم»'s reciter (al-Husary's Muallim): only when the server lists him, that is once his 114 suras passed
      // the timing checks (worker/src/config/qf-extras.json `passed`); he joins the list so the player can take him.
      muallim = good(j?.muallim) ? toReciter(j.muallim) : null
      qfReciters = [...(j?.reciters ?? []).filter(good).map(toReciter), ...(muallim ? [muallim] : [])]
      // Those with suras on the device and no longer listed stay (their files play until the next sync removes them).
      qfReciters = [...qfReciters, ...remembered.filter((x) => !qfReciters.some((y) => y.read === x.read))]
      all = [...RECITERS, ...qfReciters]
      if (savedQf) {
        const back = qfReciters.find((x) => x.read === savedQf)
        if (back && reciter.read !== back.read) reciter = back
      }
      for (const f of reciterListeners) f()
    })
    .catch(() => {
      qfLoad = null
    })
  return qfLoad
}
if (savedQf) void loadQfReciters()
// A reciter whose copy the re-sync removed (no longer offered) leaves the lists at once (round 2 #1).
qfGone.add((read) => {
  qfReciters = qfReciters.filter((x) => x.read !== read)
  all = [...RECITERS, ...qfReciters]
  if (reciter.read === read) {
    if (state.status !== 'idle') stop()
    reciter = RECITERS[0]
  }
  for (const f of reciterListeners) f()
})
/** «المعلّم»'s reciter, al-Husary's Muallim, once our server lists him (his timings passed); else null, and
 *  «المعلّم» opens the ayah repetition. */
export const muallimReciter = () => muallim
export function useMuallim(ask = true): Reciter | null {
  useAllReciters(ask)
  return muallim
}
/** Every reciter offered: mp3quran's, then Quran Foundation's once listed. */
export const allReciters = () => all
export function useAllReciters(ask = true): Reciter[] {
  useEffect(() => {
    if (ask) void loadQfReciters()
  }, [ask])
  return useSyncExternalStore(
    (f) => {
      reciterListeners.add(f)
      return () => void reciterListeners.delete(f)
    },
    () => all,
    () => all,
  )
}
export const getReciter = () => reciter
/** The reciter's name as mp3quran gives it: Arabic in Arabic, English elsewhere. */
/** The reciter's name in the interface's language as mp3quran.net writes it there (web/src/config/reciter-names.json,
 *  add-on 0072-add157 §7.1), else its English name; Arabic in Arabic. A server's reciter not in the list keeps English.
 *  One reciter alone has a title before his name there («شيخ أبو بكر الشاطري»): in Arabic it is written as the others' are (the
 *  council of 25 December 2026, item 19). */
export const reciterLabel = (r: Reciter, lang: string) =>
  lang === 'ar' ? r.name.ar.replace(/^شيخ /, '') : ((RECITER_NAMES.names as Record<string, Record<string, string>>)[lang]?.[String(r.read)] ?? r.name.en ?? r.name.ar)
export const hasRecitation = (sura: number) => reciter.suras.includes(sura)
/** The chosen reciter has this sura only as a whole, with no checked ayah timing (add-on 0072-add160 §ب3). */
export const wholeOnly = (sura: number) => !reciter.suras.includes(sura) && !!reciter.whole?.includes(sura)
/** The whole sura can be heard in the chosen reciter's voice: timed, or as a whole only. */
export const hasSuraRecitation = (sura: number) => hasRecitation(sura) || wholeOnly(sura)
// A downloaded sura plays from the device (reply 0056 أ; downloads.ts), else from mp3quran's server.
// A Quran Foundation reciter's file is the audio_url his timing came with (through our server).
const audioUrl = (sura: number, t?: Timing) => localUrl(reciter.read, sura) ?? (reciter.qf ? (t?.audio ?? '') : `${reciter.server}${String(sura).padStart(3, '0')}.mp3`)
/** The chosen reciter's sura is on this device: it plays with no connection. */
export const playableOffline = (sura: number) => isDownloaded(reciter.read, sura)

// The player's options (reply 0047 §4, board RepeatAfter): the speed and what follows a whole sura stay on this
// device; the sleep timer lasts for this visit only. A whole sura that ends goes on to the next one unless «توقف».
export const RATES = [0.75, 1, 1.25, 1.5] as const
export type Rate = (typeof RATES)[number]
export const SLEEP_MINUTES = [0, 15, 30, 60] as const // 0: no timer
export type SleepMinutes = (typeof SLEEP_MINUTES)[number]
export type AfterSura = 'next' | 'stop'
export type PlayerOptions = { rate: Rate; after: AfterSura; sleep: SleepMinutes; sleepUntil: number | null }
const OPTIONS_KEY = 'imuslim.recitation.options.v1'
let options: PlayerOptions = (() => {
  const o: PlayerOptions = { rate: 1, after: 'next', sleep: 0, sleepUntil: null }
  try {
    const saved = JSON.parse(deviceStorage.getItem(OPTIONS_KEY) ?? '{}') as Partial<PlayerOptions>
    if (RATES.includes(saved.rate as Rate)) o.rate = saved.rate as Rate
    if (saved.after === 'stop' || saved.after === 'next') o.after = saved.after
  } catch {
    // nothing saved, or no storage: the defaults
  }
  return o
})()
const optionListeners = new Set<() => void>()
function setOptions(next: Partial<PlayerOptions>) {
  options = { ...options, ...next }
  try {
    deviceStorage.setItem(OPTIONS_KEY, JSON.stringify({ rate: options.rate, after: options.after }))
  } catch {
    // private mode: the choice lasts for this visit
  }
  for (const f of optionListeners) f()
}
export function usePlayerOptions(): PlayerOptions {
  return useSyncExternalStore(
    (f) => {
      optionListeners.add(f)
      return () => void optionListeners.delete(f)
    },
    () => options,
    () => options,
  )
}
/** The ayat of a sura (1–114), from the reading metadata. */
export const suraAyatCount = (sura: number) => (meta.suraAyat as number[])[sura] ?? 0

let state: RecitationState = { status: 'idle' }
const listeners = new Set<() => void>()
const set = (s: RecitationState) => {
  state = s
  for (const f of listeners) f()
}
const loaded = new Map<string, Timing>() // by read:sura
const pending = new Map<string, Promise<Timing>>()
let audio: HTMLAudioElement | null = null
/** What plays: its start and its end in ms, as the timing file gives them. */
let range: { start: number; end: number; ayat: [number, number, number][]; words?: Timing['words'] } | null = null
let frame = 0

/** Our own small timing file (same origin, never mp3quran). Fetched when a listen button shows, so a press can start
 *  the audio at once: iOS plays only from inside the press itself. */
export function prime(sura: number): Promise<Timing> {
  const key = `${reciter.read}:${sura}`
  const have = loaded.get(key)
  if (have) return Promise.resolve(have)
  // A sura heard as a whole only: no timing file to fetch, and none is made up.
  if (wholeOnly(sura)) {
    const t: Timing = { sura, read: reciter.read, audio: '', ayat: [], whole: true }
    loaded.set(key, t)
    return Promise.resolve(t)
  }
  let p = pending.get(key)
  if (!p) {
    const read = reciter.read
    // A downloaded sura: its local URL made ready too, and its timing from the browser's cache when offline.
    const local = prepareLocal(read, sura).catch(() => null)
    p = fetch(isQfRead(read) ? qfTimingUrl(read, sura) : `/recitation/${read}/${sura}.json`)
      .catch(async (e) => (await cachedTiming(read, sura)) ?? Promise.reject(e))
      .then((r) => {
        if (!r.ok) throw new Error(`timing ${key}: ${r.status}`)
        return r.json() as Promise<Timing>
      })
      // the apps carry a timing shorter (native/app-copy.ts): counted out again
      .then((t) => ({ ...t, ayat: ayatOf(t.ayat) }))
      .then(async (t) => {
        await local
        loaded.set(key, t)
        return t
      })
      .finally(() => pending.delete(key))
    pending.set(key, p)
  }
  return p
}

// The ayah being recited: the last whose start has passed. rAF while visible; timeupdate keeps the end in the background.
function follow() {
  if (!audio || !range || state.status !== 'playing') return
  // The sleep timer, also here: the time updates go on in the background, where a timeout may wait.
  if (options.sleepUntil !== null && Date.now() >= options.sleepUntil) return sleepNow()
  // Never before the ayah it began from. The position can be under the start that was asked for: up to a quarter of a
  // second where the file was entered early (start() seeks again only past that), and by the rounding alone (1.005 s is
  // 1004.9999999999999 ms). Taken as it is, it lit the ayah before, and scrolled to it, until the start had passed.
  const now = Math.max(audio.currentTime * 1000, range.start)
  if (now >= range.end) return ended()
  if (state.whole) return // a whole sura with no timing: its end is the audio's own
  let aya = state.from
  for (const [a, s] of range.ayat) {
    if (s > now) break
    if (a >= state.from) aya = a
  }
  if (aya !== state.aya) set({ ...state, aya })
  // The word being recited, where the source times its words (Quran Foundation's segments, add-on 0072-add118 §2.3):
  // [word_index, start_ms, end_ms], word_index from 1. Kept apart from the state so nothing else re-renders per word.
  const segs = range.words?.[String(aya)]
  let w = 0
  if (segs) for (const [i, s0, e0] of segs) if (now >= s0 && now < e0) w = i
  setWord(state.sura, aya, w)
}

type WordNow = { sura: number; aya: number; word: number }
let wordNow: WordNow = { sura: 0, aya: 0, word: 0 }
const wordListeners = new Set<() => void>()
function setWord(sura: number, aya: number, word: number) {
  if (wordNow.sura === sura && wordNow.aya === aya && wordNow.word === word) return
  wordNow = { sura, aya, word }
  for (const f of wordListeners) f()
}
/** The word being recited now (1-based in its ayah), or word 0 when the source has no word timing. */
export function useRecitedWord(): WordNow {
  return useSyncExternalStore(
    (f) => {
      wordListeners.add(f)
      return () => void wordListeners.delete(f)
    },
    () => wordNow,
    () => wordNow,
  )
}
function loop() {
  follow()
  if (state.status === 'playing') frame = requestAnimationFrame(loop)
}

/** The one audio element, reused for every recitation: iOS lets a page play sound later only on an element that has
 *  played inside a press (unlockAudio). */
function element(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio()
    audio.preload = 'none'
    audio.defaultPlaybackRate = options.rate
    audio.playbackRate = options.rate
    audio.addEventListener('timeupdate', follow)
    audio.addEventListener('ended', () => {
      if (state.status !== 'idle') ended()
    })
    audio.addEventListener('error', () => {
      if (state.status === 'idle') return
      cancelAnimationFrame(frame)
      const { sura, from, to } = state
      set({ status: 'error', sura, from, to })
    })
  }
  return audio
}

/** Inside the press that opens a voice conversation: a fraction of a second of silence from our own site, so the
 *  same element may later play a recitation with no press of its own (iOS). Nothing is asked of mp3quran here. */
export function unlockAudio() {
  const a = element()
  if (state.status !== 'idle') return
  try {
    a.src = '/audio/unlock.mp3'
    void a.play().catch(() => undefined)
  } catch {
    // nothing to unlock
  }
}

// A recitation started by a reply being read aloud (command 19), as opposed to one the user pressed.
let byReading = false

// Each start and stop is a new generation: a play() still pending from an earlier one (a quick «التالية», or a reciter
// changed at once) is aborted by the pause in between, and its rejection must not fail the start that followed it.
let generation = 0

function start(t: Timing, r: Range, quiet = false, at = r.from) {
  const gen = ++generation
  // A whole sura with no timing (add-on 0072-add160 §ب3): from the start of the file to its end, no ayah followed.
  const whole = t.whole ? ({ whole: true } as const) : null
  if (whole) {
    if (r.from !== 1 || r.to !== suraAyatCount(r.sura)) return set({ ...r, status: 'error' })
    at = 0
    range = { start: 0, end: Infinity, ayat: [] }
  } else {
    const first = t.ayat[at - 1]
    const last = t.ayat[Math.min(r.to, t.ayat.length) - 1]
    if (!first || !last) return set({ ...r, status: 'error' })
    range = { start: first[1], end: last[2], ayat: t.ayat, words: t.words }
  }
  const a = element()
  const url = audioUrl(r.sura, t)
  // Same recording with its length known: seek. Otherwise a media fragment starts the download at the ayah, and the
  // seek is made again once the length is known (not every browser or server honours the fragment).
  const sec = range.start / 1000
  if (a.src.split('#')[0] === url && a.readyState >= 1) a.currentTime = sec
  else {
    a.src = `${url}#t=${sec}`
    a.addEventListener(
      'loadedmetadata',
      () => {
        if (Math.abs(a.currentTime - sec) > 0.25) a.currentTime = sec
      },
      { once: true },
    )
  }
  // A new source starts at the default rate: the chosen speed again.
  a.defaultPlaybackRate = options.rate
  a.playbackRate = options.rate
  // A press ends any reading aloud; a recitation the reading itself starts must not end that reading.
  if (!quiet) window.dispatchEvent(new Event('recitation-start'))
  set({ ...r, status: 'loading', aya: at, ...whole })
  a.play().then(
    () => {
      if (gen !== generation || state.status !== 'loading' || state.sura !== r.sura || state.from !== r.from) return
      set({ ...r, status: 'playing', aya: at, ...whole })
      frame = requestAnimationFrame(loop)
    },
    () => {
      if (gen === generation && state.status === 'loading') set({ ...r, status: 'error' })
    },
  )
}

/** Plays ayat `from`..`to` of a sura (starting at ayah `at` inside that range). Call it from the user's press only. */
export function play(sura: number, from: number, to: number, quiet = false, at = from) {
  stop()
  // Nothing in this voice for this sura (a sura the chosen reciter does not have), or only the whole sura: a part of it
  // cannot be played, and nothing is guessed.
  if (!hasRecitation(sura) && !(wholeOnly(sura) && from === 1 && to === suraAyatCount(sura))) return
  byReading = quiet
  const r = { sura, from, to }
  const t = loaded.get(`${reciter.read}:${sura}`)
  if (t) return start(t, r, quiet, at)
  set({ ...r, status: 'loading', aya: at })
  prime(sura).then(
    (x) => state.status === 'loading' && state.sura === sura && start(x, r, quiet, at),
    () => state.status === 'loading' && set({ ...r, status: 'error' }),
  )
}

export function pause() {
  // Still fetching the timing file: nothing has started, so pausing ends it.
  if (state.status === 'loading' && !range) return stop()
  if ((state.status !== 'playing' && state.status !== 'loading') || !audio) return
  audio.pause()
  cancelAnimationFrame(frame)
  set({ ...state, status: 'paused' })
}

export function resume() {
  if (state.status !== 'paused' || !audio) return
  const s = state
  const gen = generation
  window.dispatchEvent(new Event('recitation-start'))
  audio.play().then(
    () => {
      if (gen !== generation || state !== s) return
      set({ ...s, status: 'playing' })
      frame = requestAnimationFrame(loop)
    },
    () => {
      if (gen === generation && state === s) set({ status: 'error', sura: s.sura, from: s.from, to: s.to })
    },
  )
}

// Called once when the range playing reaches its end by itself (not on stop, pause or error): the memorising repeat
// (reply 0032 C-4) plays the range again from here. Cleared by any stop.
let onEnd: (() => void) | null = null

function ended() {
  const h = onEnd
  const was = state
  stop()
  if (h) return h()
  // A whole sura the user started, recited to its end: the next sura from its first ayah, unless «توقف» (reply
  // 0047 §4). The page that shows the sura follows it («recitation-next-sura»).
  if (options.after !== 'next' || byReading || was.status === 'idle' || was.status === 'error') return
  if (was.from !== 1 || was.to !== suraAyatCount(was.sura) || was.sura >= 114) return
  const next = was.sura + 1
  play(next, 1, suraAyatCount(next))
  // A next sura this voice does not have: nothing plays, and the page stays where it is.
  if (getRecitation().status === 'idle') return
  window.dispatchEvent(new CustomEvent('recitation-next-sura', { detail: { sura: next } }))
}

/** Like play, and `then` runs when the range has been recited to its end (never when stopped). */
export function playThen(sura: number, from: number, to: number, then: () => void) {
  play(sura, from, to)
  onEnd = then
}

export function stop() {
  generation++
  onEnd = null
  cancelAnimationFrame(frame)
  audio?.pause()
  range = null
  setWord(0, 0, 0)
  if (state.status !== 'idle') set({ status: 'idle' })
}

export const getRecitation = () => state

/** The speed, at once on what is playing. */
export function setRate(rate: Rate) {
  if (!RATES.includes(rate)) return
  setOptions({ rate })
  if (audio) {
    audio.defaultPlaybackRate = rate
    audio.playbackRate = rate
  }
}

export const setAfterSura = (after: AfterSura) => setOptions({ after })

let sleepTimer = 0
/** Pauses the recitation when the timer ends, and clears it. */
function sleepNow() {
  window.clearTimeout(sleepTimer)
  setOptions({ sleep: 0, sleepUntil: null })
  if (state.status === 'playing' || state.status === 'loading') pause()
}
/** A sleep timer of `minutes` from now (0 clears it). */
export function setSleep(minutes: SleepMinutes) {
  window.clearTimeout(sleepTimer)
  if (!minutes) return setOptions({ sleep: 0, sleepUntil: null })
  setOptions({ sleep: minutes, sleepUntil: Date.now() + minutes * 60_000 })
  sleepTimer = window.setTimeout(sleepNow, minutes * 60_000)
}

/** The previous or the next ayah of the range on, from its start; a memorising repeat goes on. */
export function stepAyah(d: 1 | -1) {
  if (state.status === 'idle' || state.status === 'error' || state.whole) return
  const at = Math.min(state.to, Math.max(state.from, state.aya + d))
  if (at === state.aya && state.status !== 'paused') return
  const h = onEnd
  play(state.sura, state.from, state.to, false, at)
  onEnd = h
}

/** Every change of the recitation's state, outside React (the lock screen's controls, web/src/quran/media-session.ts). */
export function onRecitation(f: () => void): () => void {
  listeners.add(f)
  return () => void listeners.delete(f)
}

/** Choosing another reciter. A recitation the user started goes on from the same ayah in the new voice; one a
 *  reading started ends, and the reading goes on. */
export function setReciter(read: number) {
  const next = all.find((r) => r.read === read)
  if (!next || next.read === reciter.read) return
  const was = state
  reciter = next
  savedQf = isQfRead(read) ? read : 0
  if (next.qf) rememberQfReciter({ read: next.read, qf: next.qf, name: next.name, suras: next.suras })
  try {
    deviceStorage.setItem(KEY, String(read))
  } catch {
    // private mode: the choice lasts for this visit
  }
  for (const f of reciterListeners) f()
  if (was.status === 'idle' || was.status === 'error') return
  if (byReading) return stop()
  // The same range, from the ayah that was being recited (from the sura's start when either voice has it whole only);
  // play() stops when the new voice cannot recite that range.
  play(was.sura, was.from, was.to, false, was.whole || wholeOnly(was.sura) ? was.from : was.aya)
}

export function useReciter(): Reciter {
  return useSyncExternalStore(
    (f) => {
      reciterListeners.add(f)
      return () => void reciterListeners.delete(f)
    },
    () => reciter,
    () => reciter,
  )
}

/** Milliseconds from the start of ayah `from` to the end of ayah `to`, or null when the timings cannot say. */
export async function rangeMs(sura: number, from: number, to: number): Promise<number | null> {
  if (!hasRecitation(sura)) return null
  try {
    const t = await prime(sura)
    const a = t.ayat[from - 1]
    const b = t.ayat[to - 1]
    return a && b && b[2] > a[1] ? b[2] - a[1] : null
  } catch {
    return null
  }
}

/** A recitation for a reply read aloud (command 19): plays the range and settles when it has ended, when it was
 *  stopped, or as failed when it has not started within `startMs` (or cannot start: offline, no timings). */
export function reciteRange(sura: number, from: number, to: number, startMs = 4000): Promise<'ended' | 'stopped' | 'failed'> {
  if (!hasRecitation(sura) || (typeof navigator !== 'undefined' && !navigator.onLine && !playableOffline(sura))) return Promise.resolve('failed')
  return new Promise((resolve) => {
    let started = false
    let done = false
    const finish = (r: 'ended' | 'stopped' | 'failed') => {
      if (done) return
      done = true
      listeners.delete(watch)
      window.clearTimeout(timer)
      resolve(r)
    }
    const watch = () => {
      const s = state
      const mine = s.status !== 'idle' && s.sura === sura && s.from === from && s.to === to
      if (mine && s.status === 'playing') started = true
      else if (mine && s.status === 'error') {
        finish('failed') // first: stop() below notifies this watcher again
        stop()
      } else if (!mine) finish(started ? 'ended' : 'stopped')
    }
    const timer = window.setTimeout(() => {
      if (started) return
      finish('failed')
      stop()
    }, startMs)
    play(sura, from, to, true)
    listeners.add(watch)
    watch()
  })
}

/** Ends a recitation only when a reading aloud started it (the reader's stop), never one the user pressed. */
export function stopReadingRecitation() {
  if (byReading && state.status !== 'idle') stop()
}

export const parseAyahId = (id?: string) => {
  const m = id?.match(/^quran:(\d{1,3}):(\d{1,3})$/)
  return m ? { sura: Number(m[1]), aya: Number(m[2]) } : null
}

export function useAyahReciting(id?: string) {
  const s = useRecitation()
  const a = parseAyahId(id)
  return !!a && (s.status === 'playing' || s.status === 'paused') && s.sura === a.sura && s.aya === a.aya
}


export function useRecitation(): RecitationState {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => state,
    () => state,
  )
}

export function useOnline() {
  return useSyncExternalStore(
    (f) => {
      window.addEventListener('online', f)
      window.addEventListener('offline', f)
      return () => {
        window.removeEventListener('online', f)
        window.removeEventListener('offline', f)
      }
    },
    () => navigator.onLine,
    () => true,
  )
}

/** The ayah of a sura that is lit on its page and brought to its middle; 0 while none is: nothing of it recited, or its
 *  recording still on its way. Whoever must know that the page is about to move asks the same (read/useReader.ts). */
export const litAyah = (s: RecitationState, sura: number): number => ((s.status === 'playing' || s.status === 'paused') && s.sura === sura ? s.aya : 0)

/** Lights the ayah being recited on a sura page (a class on its span) and follows it with a calm scroll. */
export function useRecitationHighlight(sura: number, ready: boolean) {
  const s = useRecitation()
  const aya = ready ? litAyah(s, sura) : 0
  useEffect(() => {
    if (!aya) return
    const el = document.getElementById(`a-${aya}`)
    if (!el) return
    el.classList.add('is-reciting')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    return () => el.classList.remove('is-reciting')
  }, [aya])
  // Leaving the sura ends its recitation. Checked a moment after the page goes, when no page of that sura is shown:
  // React's StrictMode (development) runs this cleanup right after the first mount, and an immediate stop there
  // ended the next sura's recitation on the page that had just opened for it («التالية تلقائيًا»).
  useEffect(() => {
    suraPages.set(sura, (suraPages.get(sura) ?? 0) + 1)
    return () => {
      suraPages.set(sura, (suraPages.get(sura) ?? 1) - 1)
      window.setTimeout(() => {
        const now = getRecitation()
        if (!suraPages.get(sura) && now.status !== 'idle' && now.sura === sura) stop()
      }, 0)
    }
  }, [sura])
}
/** How many sura pages of each sura are on the screen (useRecitationHighlight). */
const suraPages = new Map<number, number>()
