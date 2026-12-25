// «حفظ فيديو» (add-on 0072-add169 §٢): the video made on the device, with no server and no service, loaded only when the
// button is pressed (../CardsSheet.tsx imports this file then: nothing of it before the first screen).
//   - The frames: ./timeline.ts (each card about 3 s, the fan's turn between them, plain cuts with «تقليل الحركة», clips
//     of 60 s at most) and ./paint.ts (the fan itself, its cards drawn by draw.ts cardDrawer as the files are).
//   - In the iOS app: the plugin CardsVideo (web/ios/App/App/CardsVideoPlugin.swift), AVAssetWriter, H.264 in MP4.
//   - In the Android app: the plugin CardsVideo (web/android/.../video/CardsVideoPlugin.java), MediaCodec and MediaMuxer,
//     H.264 in MP4.
//     Both are given each distinct picture once, as a JPEG, with the frames it lasts (a card at rest one picture for
//     its 2.4 s); they write the frames at 30 a second and answer with the file in the app's cache folder.
//   - In a browser: MediaRecorder from the canvas's stream (HTMLCanvasElement.captureStream), in the first type the
//     browser records (MediaRecorder.isTypeSupported: MP4 with H.264 first, then WebM), in real time.
//   - No sound: the stream has the canvas's picture track alone; no audio track is ever made (CLAUDE.md §11).
// Web docs: https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/MediaRecorder ,
// https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static ,
// https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/captureStream ,
// https://developer.mozilla.org/en-US/docs/Web/API/CanvasCaptureMediaStreamTrack/requestFrame
import { registerPlugin } from '@capacitor/core'
import { isNative, platform } from '../../../native/platform'
import { SIZES } from '../model'
import { cardDrawer, type DrawOpts } from '../draw'
import { paintFrame, videoCard, type FanFrame, type FanLook } from './paint'
import { nextFrame, placesOf, shotsOf, timeline, VIDEO, type Clip } from './timeline'

type CardsVideoPlugin = {
  start(o: { width: number; height: number; fps: number; name: string; fresh: boolean }): Promise<{ id: string }>
  frame(o: { id: string; data: string; count: number }): Promise<{ frames: number }>
  finish(o: { id: string }): Promise<{ uri: string; frames: number }>
  cancel(o: { id: string }): Promise<void>
  save(o: { paths: string[] }): Promise<{ saved: number }>
}
const CardsVideo = registerPlugin<CardsVideoPlugin>('CardsVideo')

export type VideoFile = { name: string; type: string; ms: number; blob?: Blob; uri?: string }
export type VideoJob = {
  o: DrawOpts
  still: boolean
  side: 1 | -1
  fan: FanLook
  /** the fan's card in css px at this shape */
  css: { w: number; h: number }
  /** the files' name before «-01.mp4» */
  base: string
  signal?: AbortSignal
  progress?: (fraction: number) => void
}

const abortError = () => new DOMException('The video was cancelled', 'AbortError')
const later = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** The types a browser is asked for, in order: MP4 with H.264 (what Instagram and Photos take), then WebM. */
export const WEB_TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'] as const
export function webType(): string | null {
  const MR = (globalThis as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder
  if (!MR?.isTypeSupported) return null
  return WEB_TYPES.find((t) => MR.isTypeSupported(t)) ?? null
}
/** Whether this device can make the video: a native app (its plugin), or a browser that records a canvas. */
export function canMakeVideo(): boolean {
  if (isNative()) return platform() === 'ios' || platform() === 'android'
  return !!webType() && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype
}

type Pic = HTMLCanvasElement | ImageBitmap
const letGo = (c: Pic) => ('close' in c ? c.close() : (c.width = c.height = 0))
/** A drawn card as a still picture (createImageBitmap), its canvas let go: Android's web view (Chrome 113) drew a card's
 *  canvas into the frame in the task that had drawn it with the frames before it showing through and no ground; a
 *  picture taken first, and awaited, is drawn whole. Where there is no createImageBitmap, the canvas itself. */
async function still(c: HTMLCanvasElement): Promise<Pic> {
  if (typeof createImageBitmap !== 'function') return c
  try {
    const b = await createImageBitmap(c)
    c.width = c.height = 0
    return b
  } catch {
    return c
  }
}

/** The cards in view, drawn at the video's size and kept while the fan is near them: the few it shows at once. */
function cardCache(draw: (i: number) => HTMLCanvasElement) {
  const kept = new Map<number, Pic>()
  return {
    async at(place: number, n: number) {
      for (const [i, c] of kept)
        if (Math.abs(i - place) > 3.5) {
          letGo(c)
          kept.delete(i)
        }
      for (let i = Math.max(0, Math.floor(place - 3)); i <= Math.min(n - 1, Math.ceil(place + 3)); i++) if (!kept.has(i)) kept.set(i, await still(draw(i)))
    },
    get: (i: number) => kept.get(i) ?? null,
    clear() {
      for (const c of kept.values()) letGo(c)
      kept.clear()
    },
  }
}

const base64Of = (b: Blob) =>
  new Promise<string>((ok, bad) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ''))
    r.onerror = () => bad(r.error)
    r.readAsDataURL(b)
  })
const jpegOf = (c: HTMLCanvasElement) => new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('no frame'))), 'image/jpeg', 0.92))

/** The set's video, as clips of 60 s at most: their files, in order. */
export async function makeVideos(job: VideoJob): Promise<VideoFile[]> {
  const n = job.o.pages.length
  const clips = timeline(n, job.still)
  const size = SIZES[job.o.shape]
  const vc = videoCard(size.w, size.h)
  const f: FanFrame = { css: job.css, w: vc.w, h: vc.h, fan: job.fan, side: job.side }
  const canvas = document.createElement('canvas')
  canvas.width = VIDEO.w
  canvas.height = VIDEO.h
  const ctx = canvas.getContext('2d')!
  const cards = cardCache(await cardDrawer(job.o, vc.scale))
  const all = clips.reduce((a, c) => a + c.frames, 0)
  let done = 0
  const tell = (k: number) => job.progress?.(Math.min(1, (done + k) / all))
  const check = () => {
    if (job.signal?.aborted) throw abortError()
  }
  const paint = async (place: number, on: CanvasRenderingContext2D = ctx) => {
    await cards.at(place, n)
    paintFrame(on, n, place, f, cards.get)
  }
  const w = Math.max(2, String(clips.length).length)
  const nameOf = (k: number, ext: string) => (clips.length > 1 ? `${job.base}-${String(k + 1).padStart(w, '0')}.${ext}` : `${job.base}.${ext}`)
  const out: VideoFile[] = []
  try {
    for (const [k, clip] of clips.entries()) {
      check()
      if (isNative()) out.push(await nativeClip(clip, paint, nameOf(k, 'mp4'), k === 0, check, tell))
      else out.push(await webClip(clip, paint, (p) => cards.at(p, n), canvas, nameOf, k, check, tell))
      done += clip.frames
      tell(0)
    }
  } finally {
    cards.clear()
    canvas.width = canvas.height = 0
  }
  return out
}

/** A clip in the app: each distinct picture once to the plugin, with the frames it lasts. */
async function nativeClip(clip: Clip, paint: (p: number, on: CanvasRenderingContext2D) => Promise<void>, name: string, fresh: boolean, check: () => void, tell: (k: number) => void): Promise<VideoFile> {
  const { id } = await CardsVideo.start({ width: VIDEO.w, height: VIDEO.h, fps: VIDEO.fps, name, fresh })
  let k = 0
  try {
    for (const s of shotsOf(clip)) {
      check()
      // each picture on a canvas of its own, let go once read: Android's web view (Chrome 113 on the emulator) read a
      // canvas drawn again and again back without its ground and with the frames before it showing through
      const c = document.createElement('canvas')
      c.width = VIDEO.w
      c.height = VIDEO.h
      // drawn in memory (willReadFrequently), not on the graphics chip: the picture is read back at once
      await paint(s.place, (c.getContext('2d', { willReadFrequently: true }) ?? c.getContext('2d'))!)
      const jpeg = await jpegOf(c)
      c.width = c.height = 0
      await CardsVideo.frame({ id, data: await base64Of(jpeg), count: s.frames })
      k += s.frames
      tell(k)
    }
    const r = await CardsVideo.finish({ id })
    return { name, type: 'video/mp4', ms: (r.frames * 1000) / VIDEO.fps, uri: r.uri }
  } catch (e) {
    await CardsVideo.cancel({ id }).catch(() => undefined)
    throw e
  }
}

/** A clip in a browser: the canvas recorded in real time, a frame requested at each of the 30 a second, or at as many of
 *  them as the machine paints: the clip's length is the clock's, never the count of the frames painted (on a busy machine
 *  a clip came out 14 s longer than its cards, and one of twenty cards would have passed the 60 s a story takes). */
async function webClip(clip: Clip, paint: (p: number) => Promise<void>, ready: (p: number) => Promise<void>, canvas: HTMLCanvasElement, nameOf: (k: number, ext: string) => string, k: number, check: () => void, tell: (k: number) => void): Promise<VideoFile> {
  const type = webType()
  if (!type) throw new Error('no video type')
  type Track = MediaStreamTrack & { requestFrame?: () => void }
  let stream = canvas.captureStream(0)
  let track = stream.getVideoTracks()[0] as Track
  // a browser without requestFrame: the canvas captured at 30 a second as it changes
  if (typeof track.requestFrame !== 'function') {
    track.stop()
    stream = canvas.captureStream(VIDEO.fps)
    track = stream.getVideoTracks()[0] as Track
  }
  // the picture alone: a stream with no audio track (CLAUDE.md §11)
  for (const a of stream.getAudioTracks()) stream.removeTrack(a)
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const stopped = new Promise<void>((ok) => (rec.onstop = () => ok()))
  const places = placesOf(clip)
  await paint(places[0])
  rec.start(1000)
  const t0 = performance.now()
  const frameMs = 1000 / VIDEO.fps
  let f = 0
  let told = 0
  try {
    for (;;) {
      check()
      // a pause at every frame, late or not: the browser takes a canvas's picture at the end of the task that drew it, so
      // frames painted one after another without one were recorded as their last alone
      await later(Math.max(0, t0 + f * frameMs - performance.now()))
      // painted at every frame, the same picture too: a browser records a canvas only when it was drawn on (Chrome
      // drops requestFrame on an unchanged canvas, and a card at rest came out as one frame); and once more at the
      // end, so the last card has its whole 3 s
      const at = places[Math.min(f, places.length - 1)]
      await paint(at)
      track.requestFrame?.()
      if (f === places.length) break
      if (f - told >= 15) tell((told = f))
      // a card come to rest: the cards the next turn shows drawn now, in its 2.4 s, not in the turn's 0.6 s (drawing
      // them in the turn made the clip run late, and longer, on a busy machine)
      if (Number.isInteger(at) && (f === 0 || places[f - 1] !== at)) await ready(at + 1)
      f = nextFrame(places, f, performance.now() - t0)
    }
  } finally {
    if (rec.state !== 'inactive') rec.stop()
    await stopped
    for (const t of stream.getTracks()) t.stop()
  }
  const base = type.split(';')[0]
  return { name: nameOf(k, base === 'video/mp4' ? 'mp4' : 'webm'), type: base, ms: clip.ms, blob: new Blob(chunks, { type: base }) }
}

export type VideoSaved = 'saved' | 'downloaded' | 'denied' | 'none'

/** The clips to Photos (iOS, add-only; Android, the gallery through MediaStore), or downloaded in a browser. */
export async function saveVideos(files: VideoFile[]): Promise<VideoSaved> {
  if (isNative()) {
    try {
      await CardsVideo.save({ paths: files.map((x) => x.uri!) })
      return 'saved'
    } catch (e) {
      return String((e as Error)?.message ?? e).includes('denied') ? 'denied' : 'none'
    }
  }
  for (const x of files) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(x.blob!)
    a.download = x.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    await later(180)
  }
  return 'downloaded'
}

/** The clips as files to the system's share sheet (the app's @capacitor/share, or the Web Share API with files). */
export async function shareVideos(files: VideoFile[], title: string): Promise<'shared' | 'none'> {
  if (isNative()) {
    const { Share } = await import('@capacitor/share')
    try {
      await Share.share({ title, files: files.map((x) => x.uri!), dialogTitle: title })
    } catch {
      // closed by the person
    }
    return 'shared'
  }
  const list = files.map((x) => new File([x.blob!], x.name, { type: x.type }))
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (!nav.share || !nav.canShare?.({ files: list })) return 'none'
  try {
    await nav.share({ files: list, title })
  } catch {
    // dismissed
  }
  return 'shared'
}
