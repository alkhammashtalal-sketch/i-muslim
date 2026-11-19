// The designs' kits, one file each (add-on 0072-add163 §٤): the order is the picker's. A design is added by adding its
// file here and its name in ../strings.ts; nothing else counts them.
import type { Style } from '../model'
import type { Kit } from './kit'
import { manuscript } from './manuscript'
import { paper } from './paper'
import { geometry } from './geometry'
import { tadhhib } from './tadhhib'
import { goldleaf } from './goldleaf'
import { tashjir } from './tashjir'
import { mamluk } from './mamluk'
import { zellige } from './zellige'
import { iznik } from './iznik'
import { kufic } from './kufic'
import { roshan } from './roshan'
import { ruqaa } from './ruqaa'
import { night } from './night'
import { mihrab } from './mihrab'
import { marble } from './marble'
import { desert } from './desert'
import { simple } from './simple'
import { dawn } from './dawn'
import { oasis } from './oasis'
import { nastaliq } from './nastaliq'
import { andalus } from './andalus'
import { madinah } from './madinah'

export const KITS: Record<Style, Kit> = { manuscript, paper, geometry, tadhhib, goldleaf, tashjir, mamluk, zellige, iznik, kufic, roshan, ruqaa, night, mihrab, marble, desert, simple, dawn, oasis, nastaliq, andalus, madinah }
export const kitOf = (s: Style): Kit => KITS[s] ?? manuscript
