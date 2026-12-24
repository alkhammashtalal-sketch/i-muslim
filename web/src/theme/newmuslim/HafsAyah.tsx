// An ayah of a step in the Madinah mushaf's own script and face: the King Fahd Complex's Hafs text in its font, which the app
// carries (quran/uthmani.ts), as the answer and «آية اليوم» draw theirs (quran/mushaf-ayah/MushafAyah.tsx, its face 2); it stood
// here in the face of the hadith (the council of 24 Dec 2026, second list, item 18). Not its page's own colour font, that
// component's face 1: its plain letters are drawn for light paper, and by night this page is dark; and with no end mark, as on
// the approved board (newmuslim/ink/ink-step-*.png), where the reference under the ayah has its number. Until the Complex's file
// comes, or where it is not here, our data's own text in the page's Arabic face, as it was. A screen reader reads our data's
// text, as before.
import { useEffect } from 'react'
import { complexText } from '../../quran/mushaf-ayah/glyphs'
import { useComplexAyah } from '../../quran/mushaf-ayah/MushafAyah'
import { addMushafFont, mushafFamily } from '../../quran/uthmani'

/** Our data writes a pause mark apart from its word («وَالْمُؤْمِنَاتِ ۗ»), so a line could begin with it: the two are kept on one line,
 *  no letter of the text changed. (The Complex's text has the mark in its word.) */
const withMarks = (text: string) => text.split(/(\S+ [\u06D6-\u06DC]+)(?=\s|$)/).map((x, i) => (i % 2 ? <span key={i} className="ni-one">{x}</span> : x))

export function HafsAyah({ sura, aya, text }: { sura: number; aya: number; text: string }) {
  const own = useComplexAyah(sura, aya)
  useEffect(() => {
    if (own) addMushafFont('hafs')
  }, [own])
  const id = `quran:${sura}:${aya}`
  if (!own)
    return (
      <p className="ma ma-text" data-face="text" data-ayah={id}>
        {withMarks(text)}
      </p>
    )
  return (
    <p className="ma ma-hafs" data-face="hafs" data-ayah={id} style={{ fontFamily: `'${mushafFamily('hafs')}'` }}>
      <span aria-hidden="true">{complexText(own)}</span>
      <span className="sr-only">{text}</span>
    </p>
  )
}
