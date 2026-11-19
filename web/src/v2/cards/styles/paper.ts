// «الورق»: the paper and its grain, the label and the number over a gold rule, the text from its side (../draw.ts). Its
// kit (mockup M2): Noto Naskh Arabic for the text and the short lines (calmer, a lower line), Noto Serif for the other
// scripts; the title and the large saying in Amiri bold, a scribe's naskh (add-on 0072-add182 §6).
import { FACES, type Kit } from './kit'

export const paper: Kit = { style: 'paper', title: FACES.amiriB, body: FACES.naskh, bold: FACES.amiriB, meta: FACES.naskhB, latin: FACES.serif, latinTitle: FACES.serifB }
