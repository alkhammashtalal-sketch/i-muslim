// The golden Kaaba's three states in the centre of the band (add-on 0072-add255 §2.6, board QiblaKaaba), from the
// qibla gem's own compass (../sky/qibla-gem.ts createGem: the Qibla page's heading source, its smoothing on the circle
// and its «aligned» threshold of ±3°). Pure (worker/test/home-mihrab-0072-add255.test.ts).
//   active: location allowed, a heading, its accuracy good: the gold arrow orbits the Kaaba at the qibla's bearing minus
//           the phone's heading; under it «القبلة ٢٤٤°» (the real bearing);
//   facing: aligned: the arrow on top and a soft gold glow in the disc; under it «أنت مستقبل القبلة»;
//   off:    no permission (no place, or location off), no heading, or the compass needs calibrating (or is disturbed):
//           the Kaaba still, no arrow, no motion; under it «اضغط لترى اتجاه القبلة».
// A tap opens the Qibla page in every state (it asks for the permission or the calibration).
import type { GemState } from '../sky/qibla-gem'

export type KaabaState = 'active' | 'facing' | 'off'

export function kaabaStateOf(gem: GemState, hasPlace: boolean): KaabaState {
  if (!hasPlace) return 'off'
  if (gem.sensor !== 'on' || gem.turn == null || gem.heading == null) return 'off'
  // calibrate: iOS says the heading is invalid; metal: the error is large (the accuracy is not good); location: the
  // permission is off. A phone held tilted («flat») still points: it stays active.
  if (gem.note === 'calibrate' || gem.note === 'metal' || gem.note === 'location') return 'off'
  return gem.aligned ? 'facing' : 'active'
}

/** The arrow's angle (degrees, clockwise from the top): the gem's turn (bearing − heading); 0 when facing. */
export const arrowAngle = (state: KaabaState, gem: GemState) => (state === 'facing' ? 0 : state === 'active' ? (gem.turn ?? 0) : null)
