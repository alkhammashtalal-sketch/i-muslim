// The build switches from their one file, web/release-flags.json (QUEUE 24 Dec 2026 15:55), given to Vite as the
// environment it reads (loadEnv, import.meta.env): called first in vite.config.ts, so every build, dev server and gate
// run is made with the same ones. RELEASE_FLAGS names the set, the one that ships (its «ships») when it is not given; a switch already in the
// environment wins (a trial), and is told apart by trialOf, which marks a native build that is not what ships.
import FLAGS from './release-flags.json' with { type: 'json' }
import { NATIVE_API_DEFAULT } from './native-build.ts'

export type FlagSet = 'store' | 'premium'
type Env = Record<string, string | undefined>
const SETS: Record<FlagSet, Record<string, string>> = { store: FLAGS.store, premium: FLAGS.premium }
/** The set that goes out: a build that names none is this one, and what differs from it is a trial. */
export const SHIPS = FLAGS.ships as FlagSet

/** Sets the named set's switches in `env`, those already there left as they are; «off» is not set at all. */
export function applyReleaseFlags(env: Env): FlagSet {
  const name = env.RELEASE_FLAGS || SHIPS
  if (name !== 'store' && name !== 'premium') throw new Error(`RELEASE_FLAGS: store or premium (web/release-flags.json), not «${name}»`)
  for (const [k, v] of Object.entries(SETS[name])) if (v !== 'off' && env[k] === undefined) env[k] = v
  return name
}

/** What this build has that the one that ships does not, «VITE_X=on VITE_SKY_TEST=1», or '' for that one itself. A native build
 *  gives the server it was made with too (`apiBase`): test answers or another server are a trial as much as a switch. */
export function trialOf(env: Env, apiBase?: string): string {
  const off = (v: string | undefined) => (!v || v === 'off' ? 'off' : v)
  const changed = Object.entries(SETS[SHIPS]).filter(([k, v]) => off(env[k]) !== v).map(([k]) => `${k}=${off(env[k])}`)
  const settings = [
    // vite keeps a NODE_ENV the shell brings: another than production is React's development copy and the DEV hooks
    ...(env.NODE_ENV && env.NODE_ENV !== 'production' ? [`NODE_ENV=${env.NODE_ENV}`] : []),
    ...(env.VITE_ASK_MODE ? [`VITE_ASK_MODE=${env.VITE_ASK_MODE}`] : []),
    ...(apiBase !== undefined && apiBase !== NATIVE_API_DEFAULT ? [`VITE_API_BASE=${apiBase}`] : []),
  ]
  return [...changed, ...FLAGS.test_only.filter((k) => env[k]).map((k) => `${k}=${env[k]}`), ...settings].join(' ')
}

/** Every native build says in its index.html which it is: «store», the one that ships to the stores, or what a trial has. web/scripts/ios-build.sh and
 *  android-build.sh ship «store» alone; a copy with no mark was built before it, or by something else, and is refused. */
export const FLAGS_META = 'muslim-flags'
export const flagsMark = (trial: string): string => `<meta name="${FLAGS_META}" content="${trial ? `trial: ${trial.replace(/[<>"&]/g, '')}` : 'store'}" />`
