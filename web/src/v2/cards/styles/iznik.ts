// «إزنيق»: an Ottoman tile cartouche drawn in code (../designs-r7.ts). Its kit: Scheherazade New, r7's face, for the
// short lines as before and for the texts; Playfair Display for other scripts.
import { FACES, type Kit } from './kit'

export const iznik: Kit = { style: 'iznik', title: FACES.sheh, body: FACES.wide, bold: FACES.wideB, meta: FACES.sheh, latin: FACES.play, latinTitle: FACES.playB }
