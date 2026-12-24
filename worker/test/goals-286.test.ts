// «أهدافي»: the way in, the duration in weeks, and the goal's details in its alerts (add-on 0072-add286 §5, Talal on
// build 40: «أهدافي … ما تغير فيها شيء … بالساعة بالوقت وبالتسمية وتفاصيل أي هدف عندي»). add280 was in build 40; the
// bell beside a goal was not seen. Here:
//   - the duration: a number of days or of weeks (kept as days, so a build before it reads the same end), and its end;
//   - the note: the body of the goal's alerts, through notify.ts's one queue (the 64 shared with the prayers, prayers
//     first) and on Android's receiver, and after the name on an AlarmKit alarm (its alert has a title only);
//   - the way in: «أضف تذكيرًا» at the head of «أهدافي» and under each goal, in the 32 languages.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())
afterAll(() => vi.unstubAllGlobals())

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { LANG_REGISTRY } = await import('../../shared/langs')
const G = await import('../../web/src/daily/goal-reminders')
const { NOTE_MAX } = await import('../../web/src/daily/goals')
const { IOS_PENDING_LIMIT, planAlerts } = await import('../../web/src/native/bells')
const { isBell, PRAYER_FLOOR_DAYS } = await import('../../web/src/native/goal-budget')
const { reschedule, toGoalNotification } = await import('../../web/src/native/notify')
const { GOAL_REMINDER_TEXT } = await import('../../web/src/v2/daily/goal-reminder-strings')
type Goal = import('../../web/src/daily/goals').Goal
type GoalReminder = import('../../web/src/daily/goal-reminders').GoalReminder
type NotifyApi = import('../../web/src/native/notify').NotifyApi

const DAY = 86_400_000
const NOW = new Date('2026-12-01T03:00:00Z') // 06:00 in Riyadh
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const ALL = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const rem = (p: Partial<GoalReminder> = {}): GoalReminder => ({ ...G.newReminder('2026-12-01', 0, '10:00'), ...p })
const goal = (id: string, r?: GoalReminder, extra: Partial<Goal> = {}): Goal => ({ id, title: `goal ${id}`, createdAt: '2026-12-01', doneDays: [], ...(r ? { reminder: r } : {}), ...extra })
const plan = (goals: Goal[], days = 30) => G.planGoalAlerts({ occasions: {}, goals, now: NOW, timeZone: 'Asia/Riyadh', days, label: 'أهدافي' })

describe('the duration in weeks', () => {
  it('two weeks ring 14 days, today counted, and not the 15th', () => {
    const r = rem({ span: { kind: 'days', n: 14, weeks: true } })
    const days = plan([goal('a', r)]).map((a) => a.day)
    expect(days[0]).toBe('2026-12-01')
    expect(days.at(-1)).toBe('2026-12-14')
    expect(days).toHaveLength(14)
    expect(G.ended(r, G.ymdOf('2026-12-15'))).toBe(true)
    expect(G.ended(r, G.ymdOf('2026-12-14'))).toBe(false)
  })
  it('weeks with «كل يومين» and chosen days keep their rule inside the weeks', () => {
    expect(plan([goal('a', rem({ repeat: 'alternate', span: { kind: 'days', n: 21, weeks: true } }))]).map((a) => a.day)).toHaveLength(11)
    // Fridays (5) of three weeks from Tuesday 1 December: 4, 11, 18
    expect(plan([goal('a', rem({ repeat: 'weekdays', weekdays: [5], span: { kind: 'days', n: 21, weeks: true } }))]).map((a) => a.day)).toEqual(['2026-12-04', '2026-12-11', '2026-12-18'])
  })
  it('kept as days: a build before it reads the same end; the mark is kept only on a whole number of weeks', () => {
    const kept = G.readReminder(rem({ span: { kind: 'days', n: 28, weeks: true } }))!
    expect(kept.span).toEqual({ kind: 'days', n: 28, weeks: true })
    expect(G.readReminder({ ...rem(), span: { kind: 'days', n: 30, weeks: true } })!.span).toEqual({ kind: 'days', n: 30 })
    expect(G.readReminder({ ...rem(), span: { kind: 'days', n: 28, weeks: 'yes' } })!.span).toEqual({ kind: 'days', n: 28 })
    // the old reader's rule (n days from the start) gives the same days with or without the mark
    const without = { ...kept, span: { kind: 'days' as const, n: 28 } }
    for (let k = 0; k < 40; k++) {
      const d = G.ymdOf(new Date(Date.UTC(2026, 11, 1 + k)).toISOString().slice(0, 10))
      expect(G.ringsOn(kept, d)).toBe(G.ringsOn(without, d))
    }
    expect(G.MAX_SPAN_WEEKS * 7).toBeLessThanOrEqual(G.MAX_SPAN_DAYS)
  })
  it('the last day, for the line under the goal: a range’s end, a count’s last day, none without an end', () => {
    expect(G.lastDay(rem({ span: { kind: 'days', n: 14, weeks: true } }))).toBe('2026-12-14')
    expect(G.lastDay(rem({ span: { kind: 'days', n: 1 } }))).toBe('2026-12-01')
    expect(G.lastDay(rem({ span: { kind: 'range', from: '2026-12-05', to: '2027-01-02' } }))).toBe('2027-01-02')
    expect(G.lastDay(rem())).toBeUndefined()
  })
})

describe('the goal’s details in its alerts', () => {
  const note = 'سورة الكهف قبل صلاة الجمعة'
  it('the note is the body, the alert’s name stays the title; without one, «أهدافي» as before', () => {
    const [a] = plan([goal('a', rem({ message: 'الكهف' }), { note })], 1)
    expect(a).toMatchObject({ title: 'الكهف', body: note, note })
    const [b] = plan([goal('b', rem())], 1)
    expect(b.body).toBe('أهدافي')
    expect(b).not.toHaveProperty('note')
    // spaces alone are no note
    expect(plan([goal('c', rem(), { note: '  \n ' })], 1)[0].body).toBe('أهدافي')
  })
  it('trimmed, and at most NOTE_MAX', () => {
    const [a] = plan([goal('a', rem(), { note: `  ${'ب'.repeat(NOTE_MAX + 50)}  ` })], 1)
    expect(a.body).toHaveLength(NOTE_MAX)
    expect(G.noteOf(goal('x', undefined, { note: ' x ' }))).toBe('x')
    expect(G.noteOf({ ...goal('y'), note: 7 as unknown as string })).toBe('')
  })
  it('the notification carries it, on the iPhone and on Android, whatever the kind and sound', () => {
    const [a] = plan([goal('a', rem({ style: 'alarm' }), { note })], 1)
    for (const os of ['ios', 'android'] as const) for (const held of [false, true]) expect(toGoalNotification(a, true, os, held).body).toBe(note)
    expect(toGoalNotification({ ...a, sound: 'silent' }, true, 'ios').body).toBe(note)
  })
  it('through notify.ts’s one queue: the note reaches the system, within 64, every prayer of the week kept', async () => {
    const pending: { id: number; body: string; extra: Record<string, unknown> }[] = []
    const api = {
      checkPermissions: async () => ({ display: 'granted' }),
      requestPermissions: async () => ({ display: 'granted' }),
      getPending: async () => ({ notifications: pending.map((p) => ({ id: p.id, title: '', body: '' })) }),
      cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
        const ids = new Set(notifications.map((n) => n.id))
        for (let i = pending.length - 1; i >= 0; i--) if (ids.has(pending[i].id)) pending.splice(i, 1)
      },
      schedule: async ({ notifications }: { notifications: { id: number; body: string; extra: Record<string, unknown> }[] }) => {
        for (const n of notifications) pending.push({ id: n.id, body: n.body, extra: n.extra })
        if (pending.length > IOS_PENDING_LIMIT) throw new Error(`${pending.length} pending`)
        return { notifications: notifications.map((n) => ({ id: n.id })) }
      },
      checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
    } as unknown as NotifyApi
    const goals = [goal('a', rem({ times: ['10:00', '11:00'], message: 'الكهف' }), { note }), goal('b', rem({ slot: 1, span: { kind: 'days', n: 14, weeks: true } }))]
    const alerts = G.planGoalAlerts({ occasions: {}, goals, now: NOW, timeZone: 'Asia/Riyadh', days: 14, label: 'أهدافي' })
    const ctx = { place: { ...RIYADH, name: 'Riyadh' } as never, method: 'UmmAlQura' as const, asr: 'shafi' as const, lang: 'ar', platform: 'ios' as const, adhkarTexts: { title: 'مسلم', morning: 'م', evening: 'م', morningUrl: '/a', eveningUrl: '/b' } }
    await reschedule(api, { bells: ALL, ward: true }, ctx, NOW, undefined, { alerts })
    expect(pending.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
    const mine = pending.filter((p) => p.extra?.goal === 'a')
    expect(mine.length).toBeGreaterThan(0)
    for (const p of mine) expect(p.body).toBe(note)
    for (const p of pending.filter((p) => p.extra?.goal === 'b')) expect(p.body).toBe('أهدافي')
    const ids = new Set(pending.map((p) => p.id))
    const week = planAlerts({ place: RIYADH, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, adhkarTexts: ctx.adhkarTexts, bells: ALL, ward: true })
    for (const b of week.filter((a) => isBell(a.kind) && a.at <= NOW.getTime() + PRAYER_FLOOR_DAYS * DAY)) expect(ids.has(b.id)).toBe(true)
  })
  it('the alarm: its title is the name and the note (AlarmKit shows a title only); Android shows the note whole', () => {
    const src = read('web/src/native/goal-device.ts')
    expect(src).toContain("export const alarmItem = (a: GoalAlert): Item => ({ ...item(a), title: a.note ? `${a.title} — ${a.note}`.slice(0, ALARM_TITLE_MAX) : a.title })")
    expect(src).toContain('GoalReminders.setAlarms({ items: wanted.map(alarmItem) })')
    // the kept notifications of the days ahead (the background refresh) carry the body as it is
    expect(src).toContain('await GoalReminders.store({ items: all.map(item) })')
    expect(read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/goals/GoalReceiver.java')).toContain('.setStyle(new NotificationCompat.BigTextStyle().bigText(in.getStringExtra("body")))')
  })
})

describe('the way in', () => {
  const goals = read('web/src/v2/daily/Goals.tsx')
  const sheet = read('web/src/v2/daily/GoalReminderSheet.tsx')
  it('«أضف تذكيرًا» at the head of «أهدافي», under every goal, and «احفظ وأضف تذكيرًا» beside «أضف»', () => {
    expect(goals).toContain("<GoalRemindNew onOpen={() => setAdding('remind')} />")
    expect(goals).toContain('<GoalRemind goal={g} onOpen={() => remind(g.id, true)} />')
    expect(goals).toContain('data-testid="goal-save-remind"')
    expect(sheet).toContain('data-testid="goal-remind-new"')
    expect(sheet).toContain('data-testid="goal-remind"')
    expect(sheet).toContain('data-testid="goal-reminder-note"')
    expect(sheet).toContain("data-testid={`goal-unit-${w ? 'weeks' : 'days'}`}")
    // nothing of it on the web or before the first screen: the sheet's module and its words come lazily
    expect(goals).not.toMatch(/^import (?!type ).*from '\.\/(GoalReminderSheet|goal-reminder-strings)'/m)
    expect(goals).toContain("import('./goal-reminder-strings')")
  })
  it('from home: «أهدافي» as a card of «يومك» after «شاركهم الأجر», in the app only, loaded lazily with its words', () => {
    const model = read('web/src/v2/home/yourday/model.ts')
    expect(model.indexOf("'goals',")).toBeGreaterThan(model.indexOf("'shareAjr',"))
    expect(model).toContain("goals: { on: true, size: 'compact' },")
    expect(read('web/src/v2/home/yourday/names.ts')).toMatch(/case 'goals':\n\s+return platform\(\) !== 'web'/)
    const yd = read('web/src/v2/home/yourday/YourDay.tsx')
    expect(yd).toContain("const GoalsCard = lazy(() => import('./GoalsCard'))")
    expect(yd).not.toMatch(/^import .*GoalsCard/m)
    const card = read('web/src/v2/home/yourday/GoalsCard.tsx')
    expect(card).toContain('href="/today/goals"')
    expect(card).toContain('GOAL_REMINDER_TEXT[lang].homeLine')
  })
  it('the new words in the 32 languages, none empty, the placeholders kept', () => {
    const keys = ['addReminder', 'newReminder', 'remindWhat', 'remindWhatHint', 'saveAndRemind', 'pageHint', 'spanUntil', 'spanCount', 'unitDays', 'unitWeeks', 'weeksCount', 'until', 'note', 'noteHint', 'homeLine'] as const
    const langs = LANG_REGISTRY.map((l) => l.code as string)
    expect(langs).toHaveLength(32)
    for (const code of langs) {
      const t = GOAL_REMINDER_TEXT[code as keyof typeof GOAL_REMINDER_TEXT]
      for (const k of keys) expect(t?.[k]?.trim(), `${code}.${k}`).toBeTruthy()
      expect(t.until, code).toContain('{d}')
    }
    for (const code of langs.filter((c) => !['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'].includes(c))) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${code}.json`))['web/src/v2/daily/goal-reminder-strings.ts#GOAL_REMINDER_TEXT']
      for (const k of keys) expect(pack[k], `${code}.${k} in its pack`).toBeTruthy()
    }
  })
})
