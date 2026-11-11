// «تذهيب»: the Cleveland Museum's frontispiece (../illuminated.ts). Its kit (add-on 0072-add163 §٤ الوضوح 1): Katibeh,
// r3's face, for the short lines as before; Amiri for the texts (the manuscript's naskh); Noto Serif for other scripts.
import { FACES, type Kit } from './kit'

export const tadhhib: Kit = { style: 'tadhhib', title: FACES.katibeh, body: FACES.amiri, bold: FACES.amiriB, meta: FACES.katibeh, latin: FACES.serif, latinTitle: FACES.serifB }
