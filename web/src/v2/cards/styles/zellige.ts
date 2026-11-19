// «زليج»: a Marinid stucco arch over the Alhambra's dado (../designs-r7.ts). Its kit: Bouazzi Maghribi, r7's face, for
// the short lines as before; Noto Naskh Arabic for the texts; Lora for other scripts.
import { FACES, type Kit } from './kit'

// The by-line and the source of a large saying in the wide naskh (add-on 0072-add188 §2).
export const zellige: Kit = { style: 'zellige', title: FACES.bouazzi, body: FACES.naskh, bold: FACES.naskhB, meta: FACES.bouazzi, latin: FACES.lora, latinTitle: FACES.loraB, extra: [FACES.wide, FACES.wideB] }
