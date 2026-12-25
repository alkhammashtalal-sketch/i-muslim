import { useEffect, useSyncExternalStore } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Network } from '@capacitor/network'
import config from '../config/recitation.json'
import { isAndroid, isNative } from '../native/platform'
import { deviceStorage } from '../storage/device'
import { api } from '../api/base'
import { unitText } from '../i18n/units'

// Downloaded recitations (reply 0056 أ): the very files of mp3quran.net that the player streams (whose terms say «جميع
// الحقوق متاحة للجميع و يحق لأي زائر أو مطور استخدام اي مادة أو رابط من الموقع»), kept on the device so a sura plays
// with no connection. Nothing is downloaded unless the user presses «تنزيل».
// - The iOS app: @capacitor/filesystem downloads each file to Library/Application Support/recitations/<read>/<sura>.mp3
//   (Filesystem.downloadFile, its native download with progress; the plugin marks it deprecated in favour of
//   @capacitor/file-transfer, whose iOS package must be fetched anew, and it works as it is), and deletes it; a folder
//   the small RecitationStore plugin excludes from the
//   iCloud backup (NSURLIsExcludedFromBackupKey; RecitationStorePlugin.swift): it can be downloaded again, and the
//   system does not purge it as it does Caches.
// - The browser: the Cache Storage of this site, with the timing file beside it.
// Which suras are here, and their bytes, is kept in localStorage; a file found missing at play time is streamed again.

type Reciter = { read: number; server: string }
const RECITERS = config.reciters as Reciter[]
// Quran Foundation's reciters (add-on 0072-add71 §1): ids from QF_READ_BASE up, never mp3quran's. Their files are kept
// only through QF's Content Sync (GET /api/qf/sync/:qf on our server), with the file list and the timings of what is
// downloaded, and synced again at least every 7 days when online (resyncQf below); never from the regular API answers,
// and nothing of theirs is in the build.
export const QF_READ_BASE = 100_000
export const isQfRead = (read: number) => read >= QF_READ_BASE
const qfId = (read: number) => read - QF_READ_BASE
const SYNC_KEY = 'imuslim.qf.sync.v1'
/** Re-synced before the week of their terms is out. */
export const RESYNC_MS = 6 * 86_400_000
type QfFile = { id: number; url: string; bytes: number }
type QfWho = { read: number; qf: number; name: { ar: string; en: string | null }; suras: number[] }
type SyncState = Record<string, { at: number; files: Record<string, QfFile>; who?: QfWho }> // read → when, sura → file, whose
let sync: SyncState = (() => {
  try {
    const v = JSON.parse(deviceStorage.getItem(SYNC_KEY) ?? '{}') as SyncState
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
})()
function saveSync(next: SyncState) {
  sync = next
  try {
    deviceStorage.setItem(SYNC_KEY, JSON.stringify(sync))
  } catch {
    // no storage
  }
}
const qfFile = (read: number, sura: number): QfFile | undefined => sync[String(read)]?.files[String(sura)]
/** The chosen Quran Foundation reciter's name and id, kept with his copy so his downloads show with no connection. */
export function rememberQfReciter(who: QfWho) {
  const was = sync[String(who.read)]
  saveSync({ ...sync, [String(who.read)]: { at: was?.at ?? 0, files: was?.files ?? {}, who } })
}
/** The Quran Foundation reciters with suras on this device, as remembered. */
export const rememberedQfReciters = (): QfWho[] =>
  downloadedReciters()
    .filter(isQfRead)
    .map((r) => sync[String(r)]?.who)
    .filter((w): w is QfWho => !!w)
export const qfTimingUrl = (read: number, sura: number) => api(`/api/qf/recitation/${qfId(read)}/${sura}`)
/** Read → the bytes of its 114 suras. */
type Sizes = Record<string, number[]>
let SIZES: Sizes = {}
let sizesRead: Promise<void> | null = null
/** The sizes of mp3quran's files (39 KB gzip; docs/PERFORMANCE.md): a file of the app read when a screen shows a size
 *  or a download starts, never before the first screen, which shows none. Until then a sura not on the device has 0. */
export const readSizes = (): Promise<void> =>
  (sizesRead ??= import('../config/recitation-sizes.json').then(
    (m) => {
      SIZES = m.default as Sizes
      emit()
    },
    () => {
      sizesRead = null // the web's first visit with no connection: asked for again by the next screen
    },
  ))
/** Whether a read's sizes are known now: the table's, or Quran Foundation's own list. */
export const sizesHere = (read: number) => isQfRead(read) || SIZES[String(read)] !== undefined
/** For a screen that shows sizes: reads them, and again when the connection is back if they did not come (the web's first
 *  visit); `useDownloads` draws the screen again once they are here. */
export function useSizes() {
  useEffect(() => {
    const read = () => void readSizes()
    read()
    window.addEventListener('online', read)
    return () => window.removeEventListener('online', read)
  }, [])
}
const KEY = 'imuslim.downloads.v1'
const QUEUE_KEY = 'imuslim.downloads.queue.v1'
const CACHE = 'imuslim-recitations-v1'
export const DIR = 'Application Support/recitations'

const pad = (sura: number) => String(sura).padStart(3, '0')
const isSura = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 114
const server = (read: number) => RECITERS.find((r) => r.read === read)?.server ?? ''
export const remoteUrl = (read: number, sura: number) => (isQfRead(read) ? (qfFile(read, sura)?.url ?? '') : `${server(read)}${pad(sura)}.mp3`)
const timingUrl = (read: number, sura: number) => (isQfRead(read) ? qfTimingUrl(read, sura) : `/recitation/${read}/${sura}.json`)
const timingPath = (read: number, sura: number) => `${DIR}/${read}/${pad(sura)}.json`
const filePath = (read: number, sura: number) => `${DIR}/${read}/${pad(sura)}.mp3`

/** The size of a sura's recording, in bytes, as mp3quran's server gave it (scripts/ingest/recitation-sizes.mjs); before
 *  the table is read, a downloaded sura's own bytes. */
export const suraBytes = (read: number, sura: number) =>
  isQfRead(read) ? (qfFile(read, sura)?.bytes ?? 0) : (SIZES[String(read)]?.[sura - 1] ?? index[String(read)]?.[String(sura)] ?? 0)
/** A whole Mushaf in one reciter's voice. */
export const reciterBytes = (read: number) =>
  isQfRead(read) ? Object.values(sync[String(read)]?.files ?? {}).reduce((a, f) => a + f.bytes, 0) : (SIZES[String(read)] ?? []).reduce((a, b) => a + b, 0)

// ---- What is on the device ----------------------------------------------------------------------------------------
type Index = Record<string, Record<string, number>> // read → sura → bytes
let index: Index = (() => {
  try {
    const v = JSON.parse(deviceStorage.getItem(KEY) ?? '{}') as Index
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
})()
const listeners = new Set<() => void>()
const emit = () => {
  for (const f of listeners) f()
}
function saveIndex(next: Index) {
  index = next
  try {
    deviceStorage.setItem(KEY, JSON.stringify(index))
  } catch {
    // no storage: the list lasts for this visit
  }
  emit()
}
export const isDownloaded = (read: number, sura: number) => !!index[String(read)]?.[String(sura)]
export const downloadedSuras = (read: number) => Object.keys(index[String(read)] ?? {}).map(Number).sort((a, b) => a - b)
export const downloadedBytes = (read?: number) =>
  Object.entries(index)
    .filter(([r]) => read === undefined || r === String(read))
    .reduce((a, [, s]) => a + Object.values(s).reduce((x, y) => x + y, 0), 0)
export const downloadedReciters = () => Object.keys(index).filter((r) => Object.keys(index[r]).length).map(Number)

function mark(read: number, sura: number, bytes: number | null) {
  const r = String(read)
  const next: Index = { ...index, [r]: { ...(index[r] ?? {}) } }
  if (bytes) next[r][String(sura)] = bytes
  else delete next[r][String(sura)]
  if (!Object.keys(next[r]).length) delete next[r]
  saveIndex(next)
}

// ---- The progress of what is downloading ----------------------------------------------------------------------------
export type Job = { read: number; sura: number; bytes: number; total: number }
/** A whole Mushaf being downloaded: the suras left, and whether the user paused it. Kept, so a paused or interrupted one
 *  can be resumed later. `all`: the suras of a range «from sura … to sura …» (add-on 0072-add60 §6); none for a whole
 *  Mushaf. */
export type Queue = { read: number; left: number[]; paused: boolean; all?: number[] }
let job: Job | null = null
let queue: Queue | null = (() => {
  try {
    const q = JSON.parse(deviceStorage.getItem(QUEUE_KEY) ?? 'null') as Queue | null
    // After a relaunch a queue that was running shows as paused: nothing downloads without a press.
    if (!q || !Number.isInteger(q.read) || !Array.isArray(q.left)) return null
    const left = q.left.filter(isSura)
    if (!left.length) return null
    const all = Array.isArray(q.all) && q.all.every(isSura) ? q.all : undefined
    return { read: q.read, left, paused: true, ...(all ? { all } : {}) }
  } catch {
    return null
  }
})()
let failed: { read: number; sura: number } | null = null
function setQueue(q: Queue | null) {
  queue = q
  try {
    if (q) deviceStorage.setItem(QUEUE_KEY, JSON.stringify(q))
    else deviceStorage.removeItem(QUEUE_KEY)
  } catch {
    // no storage
  }
  emit()
}

export type DownloadsState = { index: Index; job: Job | null; queue: Queue | null; failed: { read: number; sura: number } | null; sizes: Sizes }
let snapshot: DownloadsState = { index, job, queue, failed, sizes: SIZES }
function snap(): DownloadsState {
  if (snapshot.index !== index || snapshot.job !== job || snapshot.queue !== queue || snapshot.failed !== failed || snapshot.sizes !== SIZES)
    snapshot = { index, job, queue, failed, sizes: SIZES }
  return snapshot
}
export function useDownloads(): DownloadsState {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    snap,
    snap,
  )
}

// ---- The two stores --------------------------------------------------------------------------------------------------
type RecitationStore = { prepare(o: { path: string }): Promise<{ excluded: boolean }> }
const Store = registerPlugin<RecitationStore>('RecitationStore')

async function nativeUri(path: string) {
  return (await Filesystem.getUri({ directory: Directory.Library, path })).uri
}
let prepared: Promise<void> | null = null
/** The folder, once: made, and excluded from the backup (the flag on a folder covers what is put in it). Android has no
 *  RecitationStore (iOS code): its backup rules leave the folder out instead (android/app/src/main/res/xml, reply 0066). */
function prepareDir(): Promise<void> {
  prepared ??= (async () => {
    await Filesystem.mkdir({ directory: Directory.Library, path: DIR, recursive: true }).catch(() => undefined)
    if (!isAndroid()) await Store.prepare({ path: await nativeUri(DIR) })
  })().catch((e) => {
    prepared = null
    throw e
  })
  return prepared
}

async function downloadNative(read: number, sura: number, onBytes: (b: number, t: number) => void): Promise<number> {
  await prepareDir()
  await Filesystem.mkdir({ directory: Directory.Library, path: `${DIR}/${read}`, recursive: true }).catch(() => undefined)
  const part = `${filePath(read, sura)}.part`
  const url = remoteUrl(read, sura)
  // One download at a time, so every progress event is this one's (its URL may be the redirect's).
  const handle = await Filesystem.addListener('progress', (p) => onBytes(p.bytes, p.contentLength || suraBytes(read, sura)))
  try {
    await Filesystem.downloadFile({ url, directory: Directory.Library, path: part, progress: true, recursive: true })
  } finally {
    await handle.remove()
  }
  await Filesystem.rename({ directory: Directory.Library, from: part, to: filePath(read, sura), toDirectory: Directory.Library })
  const st = await Filesystem.stat({ directory: Directory.Library, path: filePath(read, sura) })
  return st.size || suraBytes(read, sura)
}

async function downloadWeb(read: number, sura: number, onBytes: (b: number, t: number) => void): Promise<number> {
  const url = remoteUrl(read, sura)
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`download ${res.status}`)
  const total = Number(res.headers.get('content-length')) || suraBytes(read, sura)
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.byteLength
    onBytes(got, total)
  }
  const blob = new Blob(chunks as BlobPart[], { type: 'audio/mpeg' })
  const cache = await caches.open(CACHE)
  await cache.put(url, new Response(blob, { headers: { 'content-type': 'audio/mpeg', 'content-length': String(blob.size) } }))
  // The timing file beside it, so the ayah is followed with no connection (the app has it in its bundle already).
  if (!isQfRead(read)) {
    const t = await fetch(timingUrl(read, sura)).catch(() => null)
    if (t?.ok) await cache.put(timingUrl(read, sura), t)
  }
  return blob.size
}

// ---- Quran Foundation's Content Sync -------------------------------------------------------------------------------
type SyncAnswer = { files: ({ sura: number } & QfFile)[]; timings: Record<string, { ayat: [number, number, number][]; words?: unknown }> }
/** The resource's current copy from our server (QF's snapshot): the file list kept, and the timings of `suras`.
 *  'gone' when the resource is no longer public or our server says the extras or the sync are off (404). */
async function fetchSync(read: number, suras: number[]): Promise<SyncAnswer | 'gone' | 'failed'> {
  const r = await fetch(api(`/api/qf/sync/${qfId(read)}?suras=${suras.join(',')}`)).catch(() => null)
  if (!r) return 'failed'
  if (r.status === 404) return 'gone'
  if (!r.ok) return 'failed'
  const j = (await r.json().catch(() => null)) as SyncAnswer | null
  if (!j || !Array.isArray(j.files) || !j.timings) return 'failed'
  const files: Record<string, QfFile> = {}
  for (const f of j.files) if (isSura(f.sura) && typeof f.url === 'string') files[String(f.sura)] = { id: f.id, url: f.url, bytes: f.bytes || 0 }
  saveSync({ ...sync, [String(read)]: { at: Date.now(), files, who: sync[String(read)]?.who } })
  return j
}
/** A sura's timing kept beside its file, so the ayah is followed with no connection (never bundled: QF Content). */
async function keepTiming(read: number, sura: number, timing: SyncAnswer['timings'][string]) {
  const body = JSON.stringify({ sura, read, audio: qfFile(read, sura)?.url ?? '', ayat: timing.ayat, words: timing.words ?? {} })
  if (isNative()) await Filesystem.writeFile({ directory: Directory.Library, path: timingPath(read, sura), data: body, encoding: 'utf8' as never, recursive: true })
  else await (await caches.open(CACHE)).put(timingUrl(read, sura), new Response(body, { headers: { 'content-type': 'application/json' } }))
}

/** Every downloaded Quran Foundation reciter synced again when its copy is older than RESYNC_MS (their terms: «a next
 *  sync at least every 7 days when connectivity to QF permits and apply all available changes»). A sura whose file is
 *  gone or changed is removed (it streams again, or is downloaded again by a press); its timing is replaced. With no
 *  connection the copy stays («the Application may continue using its previously synced Content Sync copy»). Asks
 *  nothing when no such reciter is downloaded. */
// One Quran Foundation sync at a time: a re-sync on «online» never runs beside a download's own sync (round 2 #2).
let qfChain: Promise<unknown> = Promise.resolve()
function oneAtATime<T>(f: () => Promise<T>): Promise<T> {
  const run = qfChain.then(f, f)
  qfChain = run.catch(() => undefined)
  return run
}
/** Listeners told when a reciter's copy is removed as no longer offered (recitation.ts drops him from the lists). */
export const qfGone = new Set<(read: number) => void>()

export function resyncQf(now = Date.now()): Promise<void> {
  return oneAtATime(() => resyncQfNow(now))
}
async function resyncQfNow(now: number): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return
  for (const read of downloadedReciters().filter(isQfRead)) {
    const was = sync[String(read)]
    if (was && now - was.at < RESYNC_MS) continue
    const suras = downloadedSuras(read)
    const ans = await fetchSync(read, suras)
    if (ans === 'failed') continue
    if (ans === 'gone') {
      await deleteReciter(read)
      const { [String(read)]: _gone, ...rest } = sync
      saveSync(rest)
      for (const f of qfGone) f(read)
      continue
    }
    await applySync(read, was, ans, suras)
  }
}

/** The new copy applied to the suras on the device: a file gone or changed is removed (it streams, or downloads again
 *  by a press), a timing replaced. */
async function applySync(read: number, was: SyncState[string] | undefined, ans: SyncAnswer, suras: number[]) {
  for (const s of suras) {
    const f = qfFile(read, s)
    const old = was?.files[String(s)]
    const t = ans.timings[String(s)]
    if (!f || !t || (old && (old.id !== f.id || old.url !== f.url))) await deleteSura(read, s, old?.url)
    else await keepTiming(read, s, t).catch(() => undefined)
  }
}

/** One sura, now. Resolves when it is on the device. */
export async function downloadSura(read: number, sura: number): Promise<void> {
  if (isDownloaded(read, sura)) return
  if (job) throw new Error('busy')
  void readSizes() // the bar's whole where the server gives no length
  failed = null
  job = { read, sura, bytes: 0, total: suraBytes(read, sura) }
  emit()
  try {
    // A Quran Foundation sura: through Content Sync only, its file and timing from the resource's current copy.
    let qfTiming: SyncAnswer['timings'][string] | undefined
    if (isQfRead(read)) {
      // The reciter's whole copy synced now: the suras already here are compared and re-timed too, so a download
      // never moves the clock of a copy it did not check (the Opus review of add-on 0072-add71 #2).
      const ans = await oneAtATime(async () => {
        const was = sync[String(read)]
        const here = downloadedSuras(read)
        const a = await fetchSync(read, [...here, sura])
        if (typeof a === 'object') await applySync(read, was, a, here)
        return a
      })
      qfTiming = typeof ans === 'object' ? ans.timings[String(sura)] : undefined
      if (!qfTiming || !qfFile(read, sura)) throw new Error('sync')
      job = { read, sura, bytes: 0, total: suraBytes(read, sura) }
      emit()
    }
    const bytes = await (isNative() ? downloadNative : downloadWeb)(read, sura, (b, t) => {
      job = { read, sura, bytes: b, total: t || suraBytes(read, sura) }
      emit()
    })
    if (qfTiming) await keepTiming(read, sura, qfTiming)
    job = null
    mark(read, sura, bytes)
    void prepareLocal(read, sura)
  } catch (e) {
    job = null
    failed = { read, sura }
    emit()
    throw e
  }
}

/** A whole Mushaf in a reciter's voice, sura by sura; pause stops after the sura on its way, resume goes on. */
export function downloadAll(read: number) {
  const left = Array.from({ length: 114 }, (_, i) => i + 1).filter((s) => !isDownloaded(read, s))
  if (!left.length) return setQueue(null)
  setQueue({ read, left, paused: false })
  void runQueue()
}

/** The suras from one to another, in order, whichever way they were chosen (add-on 0072-add60 §6). */
export function rangeSuras(from: number, to: number): number[] {
  const a = Math.max(1, Math.min(114, Math.min(from, to)))
  const b = Math.max(1, Math.min(114, Math.max(from, to)))
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}
/** What a range still needs on this device: its suras not downloaded yet, and their bytes, before anything starts. */
export function rangeLeft(read: number, from: number, to: number): { suras: number[]; bytes: number } {
  const suras = rangeSuras(from, to).filter((s) => !isDownloaded(read, s))
  return { suras, bytes: suras.reduce((a, s) => a + suraBytes(read, s), 0) }
}
/** «From sura … to sura …» in the chosen reciter's voice, as a whole Mushaf is: sura by sura, with pause and resume. */
export function downloadRange(read: number, from: number, to: number) {
  const all = rangeSuras(from, to)
  const left = all.filter((s) => !isDownloaded(read, s))
  if (!left.length) return setQueue(null)
  setQueue({ read, left, paused: false, all })
  void runQueue()
}
export function pauseAll() {
  if (queue) setQueue({ ...queue, paused: true })
}
export function resumeAll() {
  if (!queue) return
  setQueue({ ...queue, paused: false })
  void runQueue()
}
export function cancelAll() {
  setQueue(null)
}
let running = false
// B22 (relay/w1/topics/reciters-premium.md item 7), read only in a build with VITE_POLISH_RECITERS=on: the gate the
// premium module sets, asked before each sura of a queue; what is downloading, read outside React; and the module
// started with this one, so a queue left waiting for Wi-Fi goes on by itself once the phone is on Wi-Fi, even after the
// app was closed. Off, none of these is reached: Rollup drops them and the build is byte for byte the one before.
let wifiHold: (() => Promise<boolean>) | null = null
/** The premium module's gate (wifi-only.ts): true when the queue was paused to wait for Wi-Fi. */
export function setWifiHold(f: (() => Promise<boolean>) | null) {
  wifiHold = f
}
/** The downloads' state now, outside React (wifi-only.ts). */
export const downloadsNow = (): DownloadsState => snap()
if (import.meta.env.VITE_POLISH_RECITERS === 'on') void import('../v2/polish/reciters/wifi-only').then((m) => m.startWifiOnly()).catch(() => undefined)
async function runQueue() {
  if (running) return
  running = true
  try {
    while (queue && !queue.paused && queue.left.length) {
      // «التنزيل على الواي فاي فقط» (B22, VITE_POLISH_RECITERS=on only): on mobile data with the switch on, the queue
      // pauses here, before its next sura, and waits for Wi-Fi (v2/polish/reciters/wifi-only.ts). Off: dead code.
      if (import.meta.env.VITE_POLISH_RECITERS === 'on' && wifiHold && (await wifiHold())) break
      const { read, left } = queue
      const sura = left[0]
      try {
        await downloadSura(read, sura)
      } catch {
        // A failure (the connection went): the queue pauses where it was, to be resumed.
        if (queue) setQueue({ ...queue, paused: true })
        break
      }
      // The sura just downloaded leaves the queue (by its number: the queue may have changed meanwhile).
      if (queue && queue.read === read) {
        const rest = queue.left.filter((s) => s !== sura)
        setQueue(rest.length ? { ...queue, left: rest } : null)
      }
    }
  } finally {
    running = false
  }
}

/** `url`: the file's address when it was downloaded, if it may have changed since (a QF re-sync). */
export async function deleteSura(read: number, sura: number, url?: string) {
  revoke(read, sura)
  if (isNative()) {
    await Filesystem.deleteFile({ directory: Directory.Library, path: filePath(read, sura) }).catch(() => undefined)
    if (isQfRead(read)) await Filesystem.deleteFile({ directory: Directory.Library, path: timingPath(read, sura) }).catch(() => undefined)
  } else {
    const cache = await caches.open(CACHE)
    await cache.delete(url ?? remoteUrl(read, sura))
    if (isQfRead(read)) await cache.delete(timingUrl(read, sura))
  }
  mark(read, sura, null)
}
export async function deleteReciter(read: number) {
  if (queue?.read === read) setQueue(null)
  for (const s of downloadedSuras(read)) await deleteSura(read, s)
  if (isNative()) await Filesystem.rmdir({ directory: Directory.Library, path: `${DIR}/${read}`, recursive: true }).catch(() => undefined)
}

// ---- Playing what is here -------------------------------------------------------------------------------------------
const local = new Map<string, string>() // read:sura → a URL the audio element can play
function revoke(read: number, sura: number) {
  const k = `${read}:${sura}`
  const u = local.get(k)
  if (u?.startsWith('blob:')) URL.revokeObjectURL(u)
  local.delete(k)
}
/** The local URL of a downloaded sura, ready (prepareLocal made it), else null. */
export const localUrl = (read: number, sura: number) => (isDownloaded(read, sura) ? (local.get(`${read}:${sura}`) ?? null) : null)
/** Makes the local URL of a downloaded sura ready before a press (iOS plays only inside the press itself). A file found
 *  missing is dropped from the list, and the sura streams again. */
export async function prepareLocal(read: number, sura: number): Promise<string | null> {
  if (!isDownloaded(read, sura)) return null
  const k = `${read}:${sura}`
  const have = local.get(k)
  if (have) return have
  try {
    if (isNative()) {
      await Filesystem.stat({ directory: Directory.Library, path: filePath(read, sura) })
      const u = Capacitor.convertFileSrc(await nativeUri(filePath(read, sura)))
      local.set(k, u)
      return u
    }
    const hit = await (await caches.open(CACHE)).match(remoteUrl(read, sura))
    if (!hit) throw new Error('missing')
    const u = URL.createObjectURL(await hit.blob())
    local.set(k, u)
    return u
  } catch {
    mark(read, sura, null)
    return null
  }
}
/** The timing file of a downloaded sura from the browser's cache, when the network cannot give it. */
export async function cachedTiming(read: number, sura: number): Promise<Response | null> {
  // A Quran Foundation sura on the phone: its timing kept beside its file (keepTiming), when it is downloaded.
  if (isNative() && isQfRead(read) && isDownloaded(read, sura)) {
    const f = await Filesystem.readFile({ directory: Directory.Library, path: timingPath(read, sura), encoding: 'utf8' as never }).catch(() => null)
    return f && typeof f.data === 'string' ? new Response(f.data, { headers: { 'content-type': 'application/json' } }) : null
  }
  if (isNative() || typeof caches === 'undefined') return null
  return (await (await caches.open(CACHE)).match(timingUrl(read, sura))) ?? null
}

/** The kind of connection, to warn before a large download on mobile data. */
export async function connection(): Promise<'wifi' | 'cellular' | 'none' | 'unknown'> {
  if (isNative()) return (await Network.getStatus().catch(() => null))?.connectionType ?? 'unknown'
  const c = (navigator as { connection?: { type?: string } }).connection
  if (!navigator.onLine) return 'none'
  return c?.type === 'cellular' ? 'cellular' : c?.type === 'wifi' ? 'wifi' : 'unknown'
}

/** Bytes for people, in their language: «١٫٢ غ.ب», "120 MB". `lang` is the interface language or a number locale; Arabic
 *  always takes Eastern Arabic digits, as every other number of the interface (numberLocale in src/i18n): a plain 'ar' gave
 *  «تنزيل (90 م.ب)» beside «آياتها ٢٨٦» (add-on 0072-add151 §1.3). */
export function formatBytes(bytes: number, lang: string): string {
  const gb = bytes >= 1e9
  const v = gb ? bytes / 1e9 : bytes / 1e6
  try {
    return unitText(v, gb ? 'gigabyte' : 'megabyte', lang, 'short', { maximumFractionDigits: v < 10 ? 1 : 0 })
  } catch {
    return `${v.toFixed(v < 10 ? 1 : 0)} ${gb ? 'GB' : 'MB'}`
  }
}
