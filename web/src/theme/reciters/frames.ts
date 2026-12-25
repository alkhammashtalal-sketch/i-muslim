// «القرّاء» and «التنزيلات»: their own framed words, numbers and icons in «حبر», centred by their ink with the kit's
// (kit/frames.ts): a row's play button and its tick, the download card's buttons (v2/reading/Downloads.tsx), a sura's number, the number and its word
// in the ring of what is on the device.
import type { InkAxes } from '../../v2/ink-centre'

export const RECITERS_FRAMES: Record<string, InkAxes> = {
  '.rci-play': 'both',
  '.rci-on': 'both',
  '.rci .dl-card button': 'both',
}
export const DOWNLOADS_FRAMES: Record<string, InkAxes> = {
  '.dli-ring': 'y',
  '.dli-n': 'both',
  '.dli-hold': 'both',
  '.dli-none': 'both',
}
