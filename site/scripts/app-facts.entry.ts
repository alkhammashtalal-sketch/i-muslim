// The site's numbers and the app's own words for what the site shows of it (add-on 0072-add277 §1.6, proposal م11),
// read from the app's code, never typed by hand. Bundled and run by site/scripts/site-build.mjs (esbuild, Node); it
// imports the app's modules as they are, and the later languages' packs are registered from web/src/i18n/packs/.
import { INTERFACE_LANGS } from '../../shared/langs'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'
import { ADHAN_TEXT, tathwibLabel } from '../../web/src/native/adhan-strings'
import { MUEZZINS } from '../../web/src/native/adhan-prefs'
import { MUEZZIN_INFO, muezzinName } from '../../web/src/native/muezzins'
import { CARDS, styleName } from '../../web/src/v2/cards/strings'
import { STYLES } from '../../web/src/v2/cards/model'
import { QUDSI } from '../../web/src/v2/home/qudsi/strings-qudsi'
import { SKY_TEXT } from '../../web/src/v2/home/sky/strings'
import { builderText } from '../../web/src/v2/home/builder/strings'
import library from '../../data/library.json'

type Sound = { id: string; approved: boolean; files: Record<string, { path: string; sha256: string; bytes: number; seconds: number }>; credit: { license: string } }

export function facts(packs: Record<string, Pack>, manifest: { sounds: Sound[] }) {
  for (const [code, pack] of Object.entries(packs)) registerPack(code, pack)
  const built = [...INTERFACE_LANGS] as string[]
  const sound = (id: string) => manifest.sounds.find((s) => s.id === id && s.approved)
  // A muezzin is on the site when the app carries both of his short clips, approved: the adhan's opening and Fajr's
  // «الصلاة خير من النوم» (add-on 0072-add275); Egypt's recording is not approved and has no Fajr clip.
  const muezzins = MUEZZINS.filter((z) => {
    const tail = z === 'doha' ? '' : `--${z}`
    return sound(`adhan-short${tail}`) && sound(`adhan-fajr-short${tail}`)
  }).map((z) => {
    const tail = z === 'doha' ? '' : `--${z}`
    const files = (id: string) => {
      const s = sound(id)!
      // Every file of the clip the app carries, each a format a browser may play: m4a or ogg first, then caf (Safari).
      const all = Object.values(s.files).map((f) => f.path)
      return { seconds: s.files.ios?.seconds ?? s.files.android?.seconds, paths: [...new Set(all)].sort((a, b) => (a.endsWith('.caf') ? 1 : 0) - (b.endsWith('.caf') ? 1 : 0)), license: s.credit.license }
    }
    return { key: z, mosque: MUEZZIN_INFO[z]?.mosque ?? null, opening: files(`adhan-short${tail}`), fajr: files(`adhan-fajr-short${tail}`) }
  })
  const words: Record<string, unknown> = {}
  for (const l of built) {
    const a = ADHAN_TEXT[l] ?? ADHAN_TEXT.en
    words[l] = {
      listen: a.preview,
      stop: a.stopPreview,
      opening: a.modes.short,
      fajr: tathwibLabel(l),
      mosques: a.mosques,
      permission: a.sourcesPermission,
      names: Object.fromEntries(muezzins.map((m) => [m.key, m.key === 'doha' ? a.places.doha : muezzinName(m.key, l)])),
      qudsi: QUDSI[l]?.title ?? QUDSI.en.title,
      look: SKY_TEXT[l]?.section ?? SKY_TEXT.en.section,
      builder: builderText(l).title,
      d: Object.fromEntries(STYLES.map((s) => [s, styleName(CARDS[l] ?? CARDS.en, s, l)])),
    }
  }
  return {
    langs: built,
    books: (library as { books: unknown[] }).books.length,
    designs: [...STYLES],
    muezzins,
    words,
  }
}
