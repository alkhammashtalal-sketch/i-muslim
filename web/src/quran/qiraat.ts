import { useEffect, useState, useSyncExternalStore } from 'react'
import recitations from '../config/qiraat-recitations.json'
import linksDown from '../config/links-down.json'
import { loadMushaf, MUSHAFS, mushafInfo, type MushafData, type MushafKey } from './uthmani'
import { onRecitation, stop as stopHafs, getRecitation } from './recitation'
import { uthmaniFetch } from './uthmani-fetch'

// The qira'at in the reader (add-on 0072-add160 §ب2): the riwayat the King Fahd Complex publishes as text and font
// (web/public/uthmani, scripts/ingest/qurancomplex-uthmani.mjs), grouped by their reader as the Complex's page «القراءات
// العشر» lists them; «عن هذه القراءة» from the Complex's own pages; the words where a riwaya differs from Hafs, computed
// from the two Complex files (scripts/ingest/word-diff.mjs), never written by hand; and mp3quran's human recitations of
// each riwaya (source و), played from their servers on the reader's press. Nothing here is loaded before it is asked
// for: the comparison files and the other riwayat's texts are fetched when opened (the service worker keeps them).

/** A riwaya's narrator and its reader, read from the Complex's own name of it («رواية ورش عن نافع المدني»). */
export function riwayaParts(key: MushafKey) {
  const r = mushafInfo(key).riwaya
  const [narrator, reader] = r.ar.replace(/^رواية /, '').split(' عن ')
  const [narratorLatn, readerLatn] = r.latn.split(' ‘an ')
  return { narrator: { ar: narrator, latn: narratorLatn }, reader: { ar: reader, latn: readerLatn } }
}

/** The readers, in the order of the Complex's page (Hafs's reader first), each with his riwayat in that order. */
export function readers(): { reader: { ar: string; latn: string }; riwayat: MushafKey[] }[] {
  const out: { reader: { ar: string; latn: string }; riwayat: MushafKey[] }[] = []
  for (const m of MUSHAFS) {
    const { reader } = riwayaParts(m.key)
    const g = out.find((x) => x.reader.ar === reader.ar)
    if (g) g.riwayat.push(m.key)
    else out.push({ reader, riwayat: [m.key] })
  }
  return out
}

/** The Complex's page of its riwayat's fonts and files, «القراءات العشر» (the one the sources page shows). Since 8
 *  November it redirects to the Complex's new site, which answers 404 (data/link-snapshot.json `held`); not replaced
 *  (CLAUDE.md §2), asked of Talal. The printed mushafs' PDFs are named under their pages (AboutSheet), not linked. */
export const TEN_READINGS = 'https://fonts.qurancomplex.gov.sa/ten-readings'
/** Whether a link failed its last check (web/src/config/links-down.json, written by scripts/links/check-links.mjs
 *  --live --write from data/link-snapshot.json). Decision 5 (decisions-1.3): the sheet hides «القراءات العشر» while it
 *  fails, never replacing it, and shows it again by itself when a check finds it open. */
export const isDown = (url: string, down: readonly string[] = linksDown.down) => down.includes(url)
/** The riwayat whose «هذا المصحف الكريم» pages are shown (scripts/qf/mushaf-assets.mjs ABOUT; Hafs's in the 1439 package). */
export const HAS_PAGES = new Set<MushafKey>(['hafs', 'warsh', 'qalun', 'douri', 'susi', 'shubah'])

// ---- the comparison with Hafs ------------------------------------------------------------------------------------
export type Level = 'letters' | 'exact'
export const LEVELS: Level[] = ['letters', 'exact']
type DiffInfo = { bytes: number; v: string }
export const diffInfo = (key: MushafKey, level: Level): DiffInfo | undefined =>
  (mushafInfo(key) as { diff?: Record<Level, DiffInfo> }).diff?.[level]

type DiffFile = { key: string; level: Level; suras: number[][] }
const diffs = new Map<string, Promise<DiffFile>>()
function loadDiff(key: MushafKey, level: Level): Promise<DiffFile> {
  const id = `${key}-${level}`
  let p = diffs.get(id)
  if (!p) {
    const info = diffInfo(key, level)
    p = uthmaniFetch(`/uthmani/diff/${id}.json?v=${info?.v ?? ''}`).then(async (r) => {
      // only JSON: a missing file is answered with the app's page (the Worker's single-page fallback)
      if (!r.ok || !/json/.test(r.headers.get('content-type') ?? '')) throw new Error(`diff ${id}: not here`)
      return (await r.json()) as DiffFile
    })
    p.catch(() => diffs.delete(id))
    diffs.set(id, p)
  }
  return p
}

/** One difference: the words on each side (the riwaya's in its font, Hafs's in Hafs's), and the ayah each side's
 *  first word is in, by each riwaya's own count (an insertion or deletion: the ayah of the word beside it). */
export type Change = { riwaya: { words: string[]; aya: number }; hafs: { words: string[]; aya: number } }

/** A sura's words, each with its ayah. */
const flat = (d: MushafData, sura: number) => (d.suras[sura - 1]?.ayat ?? []).flatMap((a) => a.words.map((w) => ({ w, aya: a.aya })))
const ayahAt = (ws: { aya: number }[], i: number) => ws[Math.min(i, ws.length - 1)]?.aya ?? 1

/** The changes of a sura from the file's spans [hafsFrom, hafsTo, riwayaFrom, riwayaTo, …]. */
export function changesOf(spans: number[], hafs: MushafData, riwaya: MushafData, sura: number): Change[] {
  const h = flat(hafs, sura)
  const r = flat(riwaya, sura)
  const out: Change[] = []
  for (let i = 0; i + 3 < spans.length; i += 4) {
    const [hf, ht, rf, rt] = spans.slice(i, i + 4)
    out.push({
      riwaya: { words: r.slice(rf, rt).map((x) => x.w), aya: ayahAt(r, rf) },
      hafs: { words: h.slice(hf, ht).map((x) => x.w), aya: ayahAt(h, hf) },
    })
  }
  return out
}

export type DiffState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; changes: Change[] }
/** The changes of a sura of a riwaya against Hafs at a level (three files: the two texts and the comparison). */
export function useSuraChanges(key: MushafKey, sura: number, level: Level, on: boolean): DiffState {
  const id = `${key}|${sura}|${level}`
  const [s, setS] = useState<{ id: string; v: DiffState }>({ id, v: { status: 'loading' } })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!on || key === 'hafs') return
    let alive = true
    setS({ id, v: { status: 'loading' } })
    Promise.all([loadMushaf('hafs'), loadMushaf(key), loadDiff(key, level)]).then(
      ([h, r, d]) => alive && setS({ id, v: { status: 'ready', changes: changesOf(d.suras[sura - 1] ?? [], h, r, sura) } }),
      () => alive && setS({ id, v: { status: 'failed' } }),
    )
    return () => {
      alive = false
    }
  }, [id, key, sura, level, on, attempt])
  // a retry when the device comes back online
  useEffect(() => {
    if (s.v.status !== 'failed') return
    const f = () => setAttempt((n) => n + 1)
    window.addEventListener('online', f)
    return () => window.removeEventListener('online', f)
  }, [s.v.status])
  return s.id === id ? s.v : { status: 'loading' }
}

// ---- recitation by riwaya (mp3quran) --------------------------------------------------------------------------------
export type RiwayaMoshaf = {
  reciter: { ar: string; en: string | null }
  moshaf: { id: number; ar: string; en: string | null }
  riwayaId: number
  server: string
  /** null: all 114 suras */
  suras: number[] | null
}
const RECITATIONS = recitations.riwayat as Record<string, RiwayaMoshaf[]>
export const moshafsOf = (key: MushafKey): RiwayaMoshaf[] => RECITATIONS[key] ?? []
/** The riwayat mp3quran recites and the Complex publishes no text for (decision 7, decisions-1.3): audio alone, by
 *  mp3quran's own riwaya id and its own name of it, labelled «تلاوة بهذه الرواية، والنص المعروض حفص»; no text claimed. */
export type AudioOnlyRiwaya = { riwayaId: number; name: { ar: string; en: string | null }; moshafs: RiwayaMoshaf[] }
export const AUDIO_ONLY = (recitations as { audioOnly?: AudioOnlyRiwaya[] }).audioOnly ?? []
export const hasSura = (m: RiwayaMoshaf, sura: number) => !m.suras || m.suras.includes(sura)
export const suraUrl = (m: RiwayaMoshaf, sura: number) => `${m.server}${String(sura).padStart(3, '0')}.mp3`

// One player for the riwayat's recitations: an <audio> made on the first press (nothing requested before), one moshaf
// and sura at a time; Hafs's player stops when this one starts, and this one when Hafs's starts.
export type RiwayaPlay = { status: 'idle' } | { status: 'loading' | 'playing' | 'paused' | 'error'; moshaf: number; sura: number }
let audio: HTMLAudioElement | null = null
let playing: RiwayaPlay = { status: 'idle' }
const subs = new Set<() => void>()
const set = (p: RiwayaPlay) => {
  playing = p
  for (const f of subs) f()
}
onRecitation(() => {
  const r = getRecitation()
  if ((r.status === 'playing' || r.status === 'loading') && audio && !audio.paused) audio.pause()
})
export function playRiwaya(m: RiwayaMoshaf, sura: number) {
  if (playing.status !== 'idle' && playing.moshaf === m.moshaf.id && playing.sura === sura && audio) {
    if (audio.paused) void audio.play().catch(() => set({ status: 'error', moshaf: m.moshaf.id, sura }))
    else audio.pause()
    return
  }
  stopHafs()
  audio ??= new Audio()
  const a = audio
  a.onplaying = () => set({ status: 'playing', moshaf: m.moshaf.id, sura })
  a.onpause = () => !a.ended && set({ status: 'paused', moshaf: m.moshaf.id, sura })
  a.onended = () => set({ status: 'idle' })
  a.onerror = () => set({ status: 'error', moshaf: m.moshaf.id, sura })
  a.preload = 'none'
  a.src = suraUrl(m, sura)
  set({ status: 'loading', moshaf: m.moshaf.id, sura })
  void a.play().catch(() => set({ status: 'error', moshaf: m.moshaf.id, sura }))
}
export function stopRiwaya() {
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  set({ status: 'idle' })
}
export function useRiwayaPlay(): RiwayaPlay {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => playing,
    () => playing,
  )
}
