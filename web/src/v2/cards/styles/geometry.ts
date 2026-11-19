// «الهندسة»: a colour by what the card holds, the eight-pointed star's lattice, one large star, the band (../draw.ts).
// Its kit (mockup M3): Kufam for the title and the number (geometric as the design), Noto Naskh Arabic for the text,
// Montserrat for the other scripts.
import { FACES, type Kit } from './kit'

// The cover's title in the khatam: KufiTitle (Reem Kufi 700), add-on 0072-add183 §1.
export const geometry: Kit = { style: 'geometry', title: FACES.kufamB, body: FACES.naskh, bold: FACES.naskhB, meta: FACES.kufamB, latin: FACES.mont, latinTitle: FACES.montB, extra: [FACES.reemB] }
