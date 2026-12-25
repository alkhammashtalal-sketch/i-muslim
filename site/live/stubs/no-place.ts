// The site keeps no place and no prayer settings of its visitor. The home's Hijri line (web/src/v2/home/occasions.ts `dawned`)
// asks for them only to know the Fajr of a saved place; with none the civil day begins the day, as in the app without a place. So
// the two modules that read the phone's storage (web/src/daily/location.ts, web/src/v2/daily/store.ts) are not bundled.
export const savedPlace = () => null
const none = (name: string) => () => {
  throw new Error(`site/live: ${name} is not available on the site`)
}
export const loadPrayerPrefs = none('loadPrayerPrefs')
export const prayerOptions = none('prayerOptions')
