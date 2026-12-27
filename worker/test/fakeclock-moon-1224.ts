// The fake clock's part of the calls to fast that follow the moon's announcement (fakeclock-72h-140.test.ts, M1–M5; the
// review of 24 Dec, relay/w1/0072-review-queue/review-hijri-year-1224.md): what each scenario must say, written here by
// hand, its checks, and the Android side's FastingMoon.java modelled over the real rules (SuhoorRules.java through javac).
// The «لا يُصام» lines are read apart from the calls: which of them come is the rule of the announcement's own (the
// coordinator, 24 Dec 19:10), so a line that is missing is no failure here, and one that is not in `notices` is.
type O = Record<string, any>
type Check = { name: string; pass: boolean; detail: string }

const EID_FITR = 'تقويم الصيام / غدًا عيد الفطر: لا يُصام'
const TASHREEQ = 'تقويم الصيام / غدًا من أيام التشريق: لا يُصام'
/** `calls`: every fasting word but «لا يُصام», exactly; `notices`: the «لا يُصام» lines that may come; `suhoor`: its days,
 *  exactly; `not`: the days no call may name, by the announcement in force. */
export const MOON: Record<string, { calls: string[]; notices: string[]; suhoor: string[]; not: string[] }> = {
  // the evening of 8 Mar is before the announcement (21:00). A number is no announcement of an Eid (occasions/eid-rule.ts; the
  // coordinator, 24 Dec 23:35): the day after the first of Shawwal may be the Eid, so the six are called to from the third,
  // the evening of 11 Mar, past this run
  M1: { calls: [], notices: [`2027-03-08 ${EID_FITR}`, `2027-03-09 ${EID_FITR}`], suhoor: ['2027-03-08', '2027-03-09'], not: ['2027-03-09', '2027-03-10'] },
  M2: { calls: ['2027-05-20 صيام الأيام البيض / غدًا الرابع عشر من الشهر الهجري: يُستحب صيامه'], notices: [`2027-05-19 ${TASHREEQ}`], suhoor: [], not: ['2027-05-18', '2027-05-19', '2027-05-20'] },
  M3: { calls: [], notices: ['2027-05-14 تقويم الصيام / غدًا عيد الأضحى: لا يُصام', `2027-05-16 ${TASHREEQ}`], suhoor: [], not: ['2027-05-15', '2027-05-16', '2027-05-17', '2027-05-18'] },
  // …and a day the person intended there is left in silence too
  M4: { calls: [], notices: [], suhoor: ['2027-03-08', '2027-03-09'], not: ['2027-03-09', '2027-03-10'] },
  // the month's other calls still come; Arafah's waits for a read that never comes
  M5: {
    calls: ['2027-05-06 عشر ذي الحجة / غدًا من عشر ذي الحجة: يُستحب صيامه', '2027-05-06 عشر ذي الحجة / غدًا أول عشر ذي الحجة بحسب التقويم', '2027-05-09 صيام الاثنين / غدًا الاثنين: يُستحب صيامه', '2027-05-12 صيام الخميس / غدًا الخميس: يُستحب صيامه'],
    notices: [],
    suhoor: ['2027-05-06', '2027-05-10', '2027-05-13'],
    not: ['2027-05-15'],
  },
}

export function moonChecks(id: string, deliveries: readonly O[], words: ReadonlyMap<string, string>, ymdOf: (t: number) => string): Check[] {
  const m = MOON[id.split('-')[0]]
  const said = deliveries
    .filter((d) => ['fastSeason', 'fastBid', 'fastMonThu', 'occasion'].includes(d.kind) && d.shown)
    .map((d) => ({ on: ymdOf(d.at), text: String(d.text ?? words.get(`${d.id}@${d.due}`) ?? '').split('\n').slice(0, 2).join(' / ') }))
  const line = (x: { on: string; text: string }) => `${x.on} ${x.text}`
  const no = (x: { text: string }) => /لا يُصام/.test(x.text)
  const calls = said.filter((x) => !no(x))
  const next = (e: string) => new Date(Date.parse(`${e}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
  const wrong = calls.filter((x) => m.not.includes(next(x.on)))
  const extra = said.filter((x) => no(x) && !m.notices.includes(line(x)))
  const days = [...new Set(deliveries.filter((d) => d.kind === 'suhoor').map((d) => String(d.day ?? ymdOf(d.at))))].sort()
  const same = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
  return [
    { name: `no call to fast on the eve of ${m.not.join(', ')} (Eid, Tashreeq or Ramadan by the announcement)`, pass: !wrong.length, detail: wrong.map(line).join(' | ') || 'none' },
    { name: 'every call to fast that arrived is the one written here', pass: same(calls.map(line), m.calls), detail: calls.map(line).join(' | ') || 'none' },
    { name: 'no «لا يُصام» but of a day not fasted by the announcement', pass: !extra.length, detail: said.filter(no).map(line).join(' | ') || 'none' },
    { name: `the suhoor on these days and no other: ${m.suhoor.join(', ') || 'none'}`, pass: same(days, m.suhoor), detail: days.join(', ') || 'none' },
  ]
}

/** What FastingMoon needs of the Android model. */
type Droid = { java: { send(l: string): Promise<string> }; now(): number; ln: Map<number, any>; notif: string; exact: boolean; suhoorGlobal: number | null; suhoorGlobalAt: number; moonSaved: O | null; moonRefresh: number | null }
/** FastingMoon.settle. */
export async function moonSettle(p: Droid) {
  const items: O[] = p.moonSaved?.items ?? []
  for (const step of [-1, 1])
    for (const i of items) {
      const text = `${i.notification.title}\n${i.notification.body}`
      const had = p.ln.get(i.id)
      const pending = !!had && had.at === i.at && had.text === text
      const line = `M ${i.id} ${Math.round(i.at)} ${i.globals.join(';')} ${Math.round(i.needs ?? 0)} ${pending ? 1 : 0} ${p.suhoorGlobal ?? 'N'} ${Math.round(p.suhoorGlobalAt)} ${p.now()}`
      if (Number(await p.java.send(line)) !== step) continue
      if (step < 0) p.ln.delete(i.id)
      else if (p.notif === 'granted') p.ln.set(i.id, { id: i.id, at: i.at, exact: !!i.notification.isExactNotification && p.exact, armed: true, kind: i.kind, sound: String(i.notification.channelId ?? 'default-channel'), addedAt: p.now(), text })
    }
  const r = Number(await p.java.send(`Q ${p.now()} ${items.map((i) => Math.round(i.at)).join(' ')}`.trim()))
  p.moonRefresh = r > 0 ? r : null
}
/** FastingMoon.keep. */
export async function moonKeep(p: Droid, o: O) {
  p.moonSaved = o.items?.length ? JSON.parse(JSON.stringify(o)) : null
  const at = typeof o.globalAt === 'number' ? Math.trunc(o.globalAt) : -1
  if (p.moonSaved && typeof o.global === 'number' && (await p.java.send(`F ${at} ${p.suhoorGlobalAt} ${p.now()}`)) === 'true') {
    p.suhoorGlobal = o.global
    if (at >= 0) p.suhoorGlobalAt = at
  }
  await moonSettle(p)
}
