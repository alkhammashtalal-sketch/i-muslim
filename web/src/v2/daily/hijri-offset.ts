// The Hijri offset the calendar and the home's date card apply, the user's (settings) and the global one: the same
// date on the share images as on the card and the widgets (add-on 0072-add23 §4.6; the widgets' file takes it in
// native/widget-data.ts since 28a49ed). Shared by the share sheets; open to the cards.
import { useEffect, useState } from 'react'
import { totalOffset } from '../../daily/hijri'
import { lastGlobalOffset, loadGlobalOffset, loadHijriOffset } from './store'

export function useHijriOffset(): number {
  // read again when it is set in the settings, which open over the home: the date under them moves at once
  const [user, setUser] = useState(loadHijriOffset)
  // the last good read kept on the device first (occasions-148 review), never 0 while the server's answer is on its way
  const [global, setGlobal] = useState(lastGlobalOffset)
  useEffect(() => {
    let alive = true
    const again = () => {
      setUser(loadHijriOffset())
      loadGlobalOffset().then((n) => alive && setGlobal(n))
    }
    again()
    window.addEventListener('muslim:hijri', again)
    return () => {
      alive = false
      window.removeEventListener('muslim:hijri', again)
    }
  }, [])
  return totalOffset(user, global)
}
