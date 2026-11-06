import type { Lang } from '../../../shared/api'
import type { Speech } from '../trust/speakable'
import { stop as stopRecitation, stopReadingRecitation } from '../quran/recitation'

// Reads the parts built by trust/speakable.ts with the device's own voices (speechSynthesis): no server, nothing
// leaves the device. A part whose language has no voice on this device is skipped; ayah and quotation parts are
// fixed lines in place of the text. With `onAyah` (voice conversation, command 19) an ayah may be heard instead in a
// human recitation; the fixed line stays the fallback.

const PREFERRED: Record<Lang, string[]> = {
  ar: ['ar-SA', 'ar'],
  en: ['en-US', 'en-GB', 'en'],
  ur: ['ur-PK', 'ur'],
  id: ['id-ID', 'id'],
  ms: ['ms-MY', 'ms'],
  tr: ['tr-TR', 'tr'],
  fr: ['fr-FR', 'fr'],
  es: ['es-ES', 'es'],
  bn: ['bn-BD', 'bn-IN', 'bn'],
  hi: ['hi-IN', 'hi'],
  // wave 1 (shared/langs.ts)
  fa: ['fa-IR', 'fa'],
  ru: ['ru-RU', 'ru'],
  zh: ['zh-CN', 'zh-Hans', 'zh'],
  sw: ['sw-KE', 'sw-TZ', 'sw'],
  ha: ['ha-NG', 'ha'],
  de: ['de-DE', 'de'],
  ps: ['ps-AF', 'ps'],
  uz: ['uz-Cyrl-UZ', 'uz-UZ', 'uz'],
  bs: ['bs-BA', 'bs'],
  so: ['so-SO', 'so'],
  // wave 2
  am: ['am-ET', 'am'],
  yo: ['yo-NG', 'yo'],
  tl: ['fil-PH', 'tl-PH', 'fil', 'tl'],
  ta: ['ta-IN', 'ta-LK', 'ta'],
  ml: ['ml-IN', 'ml'],
  ku: ['ckb-IQ', 'ckb'],
  th: ['th-TH', 'th'],
  vi: ['vi-VN', 'vi'],
  ja: ['ja-JP', 'ja'],
  pt: ['pt-BR', 'pt-PT', 'pt'],
  it: ['it-IT', 'it'],
  az: ['az-AZ', 'az'],
}

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

/** iOS only lets a page speak after it has spoken inside a tap: call this from the tap that starts a conversation. */
export function primeSpeech() {
  if (!speechSupported()) return
  try {
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    speechSynthesis.speak(u)
  } catch {
    // nothing to unlock
  }
}

/** The device voices; some browsers fill the list a moment after load. */
export function loadVoices(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  if (!speechSupported()) return Promise.resolve([])
  const now = speechSynthesis.getVoices()
  if (now.length) return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = () => {
      speechSynthesis.removeEventListener('voiceschanged', done)
      window.clearTimeout(timer)
      resolve(speechSynthesis.getVoices())
    }
    const timer = window.setTimeout(done, timeoutMs)
    speechSynthesis.addEventListener('voiceschanged', done)
  })
}

const tag = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase()

/** Enhanced or premium device voices read more clearly (iOS: Settings → Accessibility → Spoken Content → Voices);
 *  for Arabic, Majed. */
export const voiceQuality = (v: SpeechSynthesisVoice) =>
  (/enhanced|premium|محسّن|محسن|\(enhanced\)/i.test(v.name) ? 2 : 0) + (/majed/i.test(v.name) ? 1 : 0)

/** A voice for the language: a preferred regional voice, then any voice of that language; enhanced voices first,
 *  then on-device ones. */
export function pickVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  const ordered = [...voices].sort((a, b) => voiceQuality(b) - voiceQuality(a) || Number(b.localService) - Number(a.localService))
  for (const want of PREFERRED[lang].map((x) => x.toLowerCase())) {
    const hit = ordered.find((v) => (want.includes('-') ? tag(v) === want : tag(v) === want || tag(v).startsWith(`${want}-`)))
    if (hit) return hit
  }
  return null
}

/** Short pieces at sentence ends (then commas, then spaces): long utterances stop early on iOS and in Chrome. */
export function chunk(text: string, max = 160): string[] {
  const out: string[] = []
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?؟۔।\n]+[.!?؟۔।]*\s*/g) ?? []
  for (const s0 of sentences) {
    let s = s0.trim()
    while (s.length > max) {
      const head = s.slice(0, max)
      const cut = Math.max(head.lastIndexOf('،'), head.lastIndexOf(','), head.lastIndexOf('؛'), head.lastIndexOf(';'))
      const at = cut > max / 3 ? cut + 1 : head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : max
      out.push(s.slice(0, at).trim())
      s = s.slice(at).trim()
    }
    if (s) out.push(s)
  }
  return out.filter((x) => /[\p{L}\p{N}]/u.test(x))
}

export type Reading = { stop: () => void; done: Promise<'ended' | 'stopped'> }

/** What happened at an ayah's place: a recitation was played, the fixed line is to be said instead, or nothing (the
 *  limit of recited ayat was reached). `say` speaks a line with the device voice first. */
export type AyahOutcome = 'played' | 'fallback' | 'skip'
export type OnAyah = (part: Extract<Speech, { kind: 'ayah' }>, say: (text: string) => Promise<void>) => Promise<AyahOutcome>

/**
 * Speaks the parts in order, one short utterance at a time. Returns null when not one part has a voice on this
 * device (the caller says so on screen).
 */
export function speak(
  parts: Speech[],
  voices: SpeechSynthesisVoice[],
  opts: { onAyah?: OnAyah } = {},
): Reading | null {
  type Step = { text: string; voice: SpeechSynthesisVoice } | { ayah: Extract<Speech, { kind: 'ayah' }>; voice: SpeechSynthesisVoice | null }
  const steps: Step[] = []
  for (const p of parts) {
    if (p.kind === 'ayah' && opts.onAyah) {
      steps.push({ ayah: p, voice: pickVoice(voices, p.lang) })
      continue
    }
    const voice = pickVoice(voices, p.lang)
    if (voice) for (const text of chunk(p.text)) steps.push({ text, voice })
  }
  if (!steps.some((s) => 'text' in s)) return null

  let stopped = false
  let current: SpeechSynthesisUtterance | null = null // held so Chrome does not collect it before `end`
  let finish: (r: 'ended' | 'stopped') => void = () => {}
  const done = new Promise<'ended' | 'stopped'>((r) => (finish = r))
  // One line said and awaited (the ayah steps' own lines); a stop resolves it at once.
  const utter = (text: string, voice: SpeechSynthesisVoice) =>
    new Promise<void>((resolve) => {
      if (stopped) return resolve()
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voice
      u.lang = voice.lang
      u.onend = () => resolve()
      u.onerror = () => resolve()
      current = u
      speechSynthesis.speak(current)
    })
  const next = async (i: number) => {
    if (stopped) return
    if (i >= steps.length) return finish('ended')
    const step = steps[i]
    if ('ayah' in step) {
      const v = step.voice
      const say = async (text: string) => {
        if (v) for (const c of chunk(text)) await utter(c, v)
      }
      const r = opts.onAyah ? await opts.onAyah(step.ayah, say).catch((): AyahOutcome => 'fallback') : 'fallback'
      if (stopped) return
      if (r === 'fallback') await say(step.ayah.text)
      return void next(i + 1)
    }
    const u = new SpeechSynthesisUtterance(step.text)
    u.voice = step.voice
    u.lang = step.voice.lang
    u.onend = () => void next(i + 1)
    u.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled' ? undefined : void next(i + 1))
    current = u
    speechSynthesis.speak(current)
  }
  speechSynthesis.cancel()
  // One voice at a time: a reply read aloud ends a human recitation, and a recitation pressed ends the reading.
  stopRecitation()
  const reading: Reading = {
    stop: () => {
      if (stopped) return
      stopped = true
      speechSynthesis.cancel()
      stopReadingRecitation()
      window.removeEventListener('recitation-start', reading.stop)
      window.removeEventListener('listen-start', reading.stop)
      finish('stopped')
    },
    done,
  }
  window.addEventListener('recitation-start', reading.stop)
  // A listen button pressed under a text (listen/engine.ts, add-on 0072-add14) ends the reading too: one sound at a time.
  window.addEventListener('listen-start', reading.stop)
  void done.then(() => {
    window.removeEventListener('recitation-start', reading.stop)
    window.removeEventListener('listen-start', reading.stop)
  })
  void next(0)
  return reading
}
