// «المخطوطة» (the default): the welcome painting's lapis, a gold double frame, the app's ornament in the corners, the
// text centred (../draw.ts). Its kit (add-on 0072-add163 §٤, the approved mockup M1): Amiri for every Arabic line, the
// number and the app's name too (they were the interface's face), Noto Serif for the other scripts.
import { FACES, type Kit } from './kit'

export const manuscript: Kit = { style: 'manuscript', title: FACES.amiriB, body: FACES.amiri, bold: FACES.amiriB, meta: FACES.amiriB, latin: FACES.serif, latinTitle: FACES.serifB }
