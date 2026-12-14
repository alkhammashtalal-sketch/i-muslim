// «اليوم» / «أمس» / the weekday within the week / the date, in the interface's language (B19's recent and saved answers).
import { numberLocale } from '../../../i18n'

export function whenOf(at: number, now: number, lang: string, s: { today: string; yesterday: string }): string {
  const day = (t: number) => {
    const d = new Date(t)
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
  }
  const gap = day(now) - day(at)
  if (gap <= 0) return s.today
  if (gap === 1) return s.yesterday
  try {
    return new Intl.DateTimeFormat(numberLocale(lang), gap < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' }).format(new Date(at))
  } catch {
    return new Date(at).toLocaleDateString()
  }
}
