// «النجمة المملوكية»: a Mamluk frontispiece drawn in code (../designs-r7.ts). Its kit: Reem Kufi, r7's face, for the
// short lines as before; Noto Naskh Arabic for the texts; Playfair Display for other scripts.
import { FACES, type Kit } from './kit'

export const mamluk: Kit = { style: 'mamluk', title: FACES.reem, body: FACES.naskh, bold: FACES.naskhB, meta: FACES.reem, latin: FACES.play, latinTitle: FACES.playB }
