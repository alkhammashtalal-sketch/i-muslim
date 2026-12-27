// The person's own day («2027-02-10»), kept true on a page left open: read every half minute and whenever the app or the
// page comes back, so a goal marked the next morning is marked on that morning and not on the day the page was opened
// (the independent review of 27 December 2026). The value is a string: nothing is drawn again until the day changes.
import { useEffect, useState } from 'react'
import { localDay } from '../wird/model'

export function useToday(): string {
  const [day, setDay] = useState(() => localDay())
  useEffect(() => {
    const tick = () => setDay(localDay())
    const id = setInterval(tick, 30_000)
    const onVisible = () => document.visibilityState === 'visible' && tick()
    tick()
    document.addEventListener('visibilitychange', onVisible)
    document.addEventListener('resume', tick)
    window.addEventListener('pageshow', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('resume', tick)
      window.removeEventListener('pageshow', tick)
    }
  }, [])
  return day
}
