// The sura's head over an ayah drawn as its page (add-on 0072-add167): the King Fahd Complex's own sura frame and,
// inside it, the sura's name in a names font, where this device has them; loaded after the card shows, never waited
// for. Talal's decision of 5 November 2026 keeps the 1439 header (the frame and QCF4_QBSML) in the 1439 package, not
// in the base app: the phones have them once that package is downloaded, and the web app is the server that serves
// them (mushaf/packages.ts). Where none is here the head is the app's own cartouche with the same fields, so the card
// is never broken (decision 35 of decisions-1.3).
//   frame: the 1439 package's checked copy; else, on the web, the same file from this origin, checked by its SHA-256
//          against the app's manifest (font-sha256/extras.json) like the package's.
//   name:  QCF4_QBSML from the 1439 package; else Quran Foundation's surah-names font where the reader has it (the
//          1422 or 1405 package, or online with «بخط صفحات طبعة ١٤٢٢هـ» chosen, as the page fonts: face.ts); else
//          none, and the name is the Complex's own sura title in its Hafs font.
import { isNative } from '../../native/platform'
import { fromHex, sameDigest, sha256 } from '../mushaf/font-verify'
import { toBase64 } from '../mushaf/blob-store'
import { extrasOf, FRAME_PATH, packages } from '../mushaf/packages'
import { frameUrl, loadNamesFont, loadQbsml, NAMES_FAMILY, QBSML_FAMILY } from '../mushaf/pages'
import { qcfTextOn } from '../qcf'

export type HeadName = { family: string; kind: 'qbsml' | 'names' }

const FRAME_SHA = extrasOf('v4').find((x) => x.path === FRAME_PATH)!.sha256

let served: Promise<string | null> | null = null
/** The frame as this origin serves it (the web app only), checked; a missing file (the app's own page, or 404) or a
 *  mismatch: null. */
function servedFrame(): Promise<string | null> {
  served ??= (async () => {
    if (isNative()) return null
    const r = await fetch(`/${FRAME_PATH}`).catch(() => null)
    if (!r?.ok || !/^image\/png/.test(r.headers.get('content-type') ?? '')) return null
    const b = await r.arrayBuffer()
    const want = fromHex(FRAME_SHA)
    return want && sameDigest(await sha256(b), want) ? `data:image/png;base64,${toBase64(b)}` : null
  })().catch(() => null)
  void served.then((u) => {
    if (!u) served = null
  })
  return served
}

let frameAsked: Promise<string | null> | null = null
/** The frame: the 1439 package's copy, else the web's own file; null where neither is here (asked again next time). */
export function headFrame(): Promise<string | null> {
  frameAsked ??= (async () => {
    const p = packages()
    await p.load().catch(() => undefined)
    return (p.view('v4').status === 'ready' ? await frameUrl() : null) ?? (await servedFrame())
  })().catch(() => null)
  void frameAsked.then((u) => {
    if (!u) frameAsked = null
  })
  return frameAsked
}

let nameAsked: Promise<HeadName | null> | null = null
/** The names font: QCF4_QBSML from the 1439 package, else QF's surah-names font where the reader has it. */
export function headName(): Promise<HeadName | null> {
  nameAsked ??= (async (): Promise<HeadName | null> => {
    const p = packages()
    await p.load().catch(() => undefined)
    if (p.view('v4').status === 'ready' && (await loadQbsml())) return { family: QBSML_FAMILY, kind: 'qbsml' }
    if ((p.view('v2').status === 'ready' || p.view('v1').status === 'ready' || qcfTextOn()) && (await loadNamesFont())) return { family: NAMES_FAMILY, kind: 'names' }
    return null
  })().catch(() => null)
  void nameAsked.then((n) => {
    if (!n) nameAsked = null
  })
  return nameAsked
}
