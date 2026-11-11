// «كوفي»: a Kufic Qur'an page on parchment drawn in code (../designs-r7.ts). Its kit: Reem Kufi, r7's face, for the
// short lines as before; Kufam for the texts (a Kufic text face with no tangle); Montserrat for other scripts.
import { FACES, type Kit } from './kit'

export const kufic: Kit = { style: 'kufic', title: FACES.reem, body: FACES.kufam, bold: FACES.kufamB, meta: FACES.reem, latin: FACES.mont, latinTitle: FACES.montB }
