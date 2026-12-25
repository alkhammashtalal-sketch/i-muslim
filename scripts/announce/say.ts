// What the app will say once an announcement is written (QUEUE 24 Dec 2026 23:42 item 8), in the app's own words and by its own
// functions: the server's file as the Worker sends it (worker/src/hijri-announced.ts, hijri-file.ts), read by a phone of that
// place (web/src/v2/daily/store.ts) at the evening of the announcement and on the days it speaks of. For each moment: the
// home's date and its line, the «غدًا» line of the fasting days, and whether the suhoor alarm rings before the coming dawn.
// One place a run, by the clock of its own zone, for scripts/announce.mjs:
//   TZ=Asia/Karachi vite-node scripts/announce/say.ts <<< '{"which":"fitr","evening":"2027-03-08","date":"2027-03-09","announced":{…}}'
// Nothing is sent: `fetch` answers with that file alone, from the copy of the repository (the file as it is deployed).
import fs from 'node:fs'
import path from 'node:path'
import { withAnnounced } from '../../worker/src/hijri-announced'
import { hijriFileAt } from '../../worker/src/hijri-file'
// @ts-expect-error a plain script, no types
import { knownZone, zoneText } from './rule.mjs'

type What = { which: 'ramadan' | 'fitr' | 'adha'; evening: string; date: string; announced: Record<string, string | { date: string; zones?: string[]; early?: true }> }
const PLACES: Record<string, { name: string; lat: number; lng: number; timeZone: string; country: string; source: string }> = {
  'Asia/Riyadh': { name: 'الرياض', lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', country: 'SA', source: 'city' },
  'Asia/Karachi': { name: 'كراتشي', lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', country: 'PK', source: 'city' },
}
const zone = process.env.TZ ?? ''
if (!knownZone(zone)) throw new Error(`say.ts: TZ is a place's time zone, not «${zone}»`)
// another country by its zone's name: what is said here is by the calendar and the announcement, where no spot on the map is asked for
const place = PLACES[zone] ?? { name: zoneText(zone), lat: 0, lng: 0, timeZone: zone, country: '', source: 'city' }
const { which, evening, date, announced } = JSON.parse(fs.readFileSync(0, 'utf8')) as What
const FILE = withAnnounced(fs.readFileSync(path.resolve(import.meta.dirname, '../../web/public/config/hijri.json'), 'utf8'), JSON.stringify(announced))

// the phone: its clock at the moment asked, its place chosen, and the server's file in place of the network
let now = 0
const Real = Date
class At extends Real {
  constructor(...a: unknown[]) {
    super(...((a.length ? a : [now]) as [number]))
  }
  static now() {
    return now
  }
}
globalThis.Date = At as DateConstructor
const kept = new Map([['muslim.place.v1', JSON.stringify(place)]])
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k) },
  window: new EventTarget(),
  fetch: async () => new Response(hijriFileAt(FILE, now), { headers: { 'content-type': 'application/json' } }),
})
const [store, hijri, eidStore, home, fasting, line, suhoor, strings] = await Promise.all([
  import('../../web/src/v2/daily/store'),
  import('../../web/src/daily/hijri'),
  import('../../web/src/occasions/eid-store'),
  import('../../web/src/v2/home/occasions'),
  import('../../web/src/v2/daily/fasting-model'),
  import('../../web/src/v2/daily/fasting-line'),
  import('../../web/src/native/suhoor'),
  import('../../web/src/v2/home/strings'),
])

const plus = (day: string, k: number) => new Real(Real.parse(`${day}T12:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10)
const local = (day: string, hour: number) => new Real(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8)), hour)
const ymd = (day: string) => ({ y: Number(day.slice(0, 4)), m: Number(day.slice(5, 7)), d: Number(day.slice(8)) })
const weekday = new Intl.DateTimeFormat('ar-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' })

/** What this phone says at an hour of its own day, the file read then. */
async function at(day: string, hour: number, name: string): Promise<string> {
  now = local(day, hour).getTime()
  store.forgetGlobalOffset()
  await store.loadServerHijri()
  const server = store.lastServerHijri()
  const offset = hijri.totalOffset(store.loadHijriOffset(), server.offset)
  const eids = eidStore.knownEids(server)
  const t = new Date()
  const card = home.cardHijri('ar', t, offset, eids)
  const s = strings.HOME.ar
  const says = [hijri.hijriText(t, 'ar', offset)]
  if (!card.unsaid && card.occasion && card.occasion.days < 30) says.push(`${s.occ.names[card.occasion.occasion.key]} ${home.occasionWhen(card.occasion.days, s.occ, 'ar')}`)
  if (card.unsaid) says.push('بلا اسم للعيد، وتحت التاريخ أن العبرة بالإعلان')
  const next = plus(day, 1)
  const tomorrow = line.tomorrowLine(fasting.fastDayYmd(ymd(next), offset, eids, ymd(day)), local(next, 12).getDay(), 'ar')
  if (tomorrow) says.push(tomorrow.text)
  const rings = suhoor.suhoorReason(ymd(next), offset, { on: true, monThu: false, white: false }, server.occasions, eids) === 'ramadan'
  says.push(rings ? 'ومنبّه السحور يرنّ قبل فجر الغد' : 'ولا منبّه سحور لفجر الغد')
  return `  ${weekday.format(t)}، ${name}: ${says.join(' · ')}`
}

const out = [place.name]
out.push(await at(evening, 21, 'ليلة الإعلان'))
// the days the announcement speaks of: the one between, where there is one, and the day itself; for the Adha the first of its
// month and Arafah
const days = which === 'adha' ? [plus(date, -9), plus(date, -1)] : [plus(date, -1)].filter((d) => d > evening)
for (const d of days) out.push(await at(d, 12, 'ظهرًا'), ...(d === plus(date, -1) ? [await at(d, 21, 'ليلًا')] : []))
out.push(await at(date, 12, 'ظهرًا'))
console.log(out.join('\n'))
process.exit(0)
