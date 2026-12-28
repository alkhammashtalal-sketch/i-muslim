// The phone's question for the location. On the iPhone the app's own plugin asks it (web/ios/App/App/PlaceAskPlugin.swift):
// @capacitor/geolocation asks there from the background queue, whose turn may be minutes away (28 December 2026). On Android the
// plugin asks as before, for the approximate one alone (AndroidManifest.xml).
import { registerPlugin } from '@capacitor/core'
import { platform } from './platform'

const PlaceAsk = registerPlugin<{ ask(): Promise<{ state: 'granted' | 'denied' | 'prompt' }> }>('PlaceAsk')

/** Asks, unless the phone has its answer already, and gives the answer in the plugins' own words. */
export async function askPlace(): Promise<string> {
  if (platform() === 'ios') return (await PlaceAsk.ask()).state
  const { Geolocation } = await import('@capacitor/geolocation')
  const st = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] })
  return st.coarseLocation ?? st.location
}
