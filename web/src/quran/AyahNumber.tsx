// The ayah's marker, a file of its own: the reader (SuraView.tsx) and the adhkar's ayat (v2/daily/adhkar/QuranBox.tsx) draw the
// same one, and the adhkar no longer read the whole reader for it.
import { Mkp } from '../components/Ornaments'
import { useI18n } from '../i18n'
import { ayahPopup } from './ayah-popup'
import { fmt, numFmt } from './format'
import { ayahDigits, useReaderDisplay } from './reader-display'
import { WORD } from './word-strings'

/** The ayah's marker, in the digits and at the size the reader chose (add-on 0072-add60 §5; reader-display.ts). With
 *  VoiceOver it is the ayah: «آية ٥ من سورة …، اضغط مرتين للتفسير» (add-on 0072-add66), and the ayah's words are not
 *  read by the machine voice (AyahEnd `hidden`). The adhkar's ayat use it too (add-on 0072-add76 §4, QuranBox). */
export function AyahNumber({ aya, sura }: { aya: number; sura?: string }) {
  const { t, lang } = useI18n()
  const d = useReaderDisplay()
  const label = sura ? fmt(WORD[lang].ayahLabel, { n: numFmt(lang)(aya), name: sura }) : fmt(t.ayahButton, { n: numFmt(lang)(aya) })
  return (
    <button type="button" className="ayah-num" aria-label={label} aria-haspopup={ayahPopup()}>
      <Mkp n={ayahDigits(aya, d.digits)} size={Math.round(28 * d.quran)} />
    </button>
  )
}
