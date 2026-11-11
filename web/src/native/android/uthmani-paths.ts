import index from '../../../public/uthmani/index.json' with { type: 'json' }

// The reader's mushafs the Android app does not carry (add-on 0072-add160 §ب12, docs/PERFORMANCE.md): the riwayat other
// than Hafs (their texts and the Complex's fonts) and the comparison files with Hafs, about 15 MB, leave the Android
// app's copy of public/ (vite.config.ts) and come from the server when the reader first opens one, then stay on the
// device (uthmani-remote.ts). Hafs (the reader's own text and font) and the index stay in the app. The iPhone app
// carries them all, as before.

/** Hafs's font file, which stays in the app. */
const HAFS_FONT = (index.mushafs as { key: string; font: string }[]).find((m) => m.key === 'hafs')?.font ?? ''

/** Whether a path under the build's folder (no leading slash, no query: «uthmani/warsh.json») is fetched on request by
 *  the Android app rather than carried in it. */
export function onDemandOnAndroid(rel: string): boolean {
  const m = rel.match(/^uthmani\/(.+)$/)
  if (!m) return false
  const p = m[1]
  if (p === 'index.json' || p === 'hafs.json') return false
  if (/^[a-z]+\.json$/.test(p)) return true
  if (p.startsWith('fonts/')) return p !== `fonts/${HAFS_FONT}` && !p.slice(6).includes('/')
  return /^diff\/[^/]+$/.test(p)
}
