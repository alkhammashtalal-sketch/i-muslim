// «سماء» options: the looks. Three visual directions for Talal's choice (relay/w1/0072-talal-release-1.2-plan.md §2:
// three different directions at the professional level, one night image each, before the final look), each with its
// four times of the sky (improvement 3). Only colours and strengths here; the geometry is the same for all.
//   1 «رصد» (observatory): the natural night, near black, the Milky Way in its own colours, white-hot stars, a cool Moon,
//     silver clouds; the brass as photographed with a soft shadow.
//   2 «لازورد» (lapis miniature): the app's lapis and gold, the band as a gold mist, warm stars with fuller glows, the
//     constellations in fine gold, an ivory Moon, warm clouds; the brass with a stronger sheen.
//   3 «أفق» (atmosphere): deep indigo over a cold airglow, the band in contrast with its dark lanes, the faint stars
//     down to 6, a silver Moon with the ice ring, dark clouds with bright rims; the brass in rim light.
import type { SkyTime } from './astro'
import type { Look } from './draw'

export type Direction = 1 | 2 | 3
/** The look the app draws until Talal chooses one of the three (relay/w1/0072-review-queue/sky-0072/pro-directions/):
 *  «لازورد», the nearest to the approved r3 mockups. */
export const SKY_DIRECTION: Direction = 2 // Talal's choice, 4 November 14:50 (add-on 0072-add140)
export type SceneLook = {
  look: Look
  page: [number, string][]
  glow: string
  mwRes: number
  sun: { disc: number; glow: number; glowRgb: [number, number, number] }
  clouds: { alpha: number; far: number; near: number; tint?: [number, number, number, number] }
  rete: { alpha: number; shadow: number; sheen: number; contrast: number }
  ring: { stroke: string; thin: string; qibla: string; label: string; labelShadow: string }
  /** the header's brand and the status bar over the scene */
  ink: 'light' | 'dark'
  /** soft golden light between the clouds around the instrument, as faint rays (add-on 0072-add140 §2) */
  rays?: { alpha: number; rgb: [number, number, number] }
  /** the hour's sky photographed (Poly Haven, web/public/sky/sky-<name>.webp) behind the clouds, and its strength */
  photo?: { name: 'fajr' | 'day' | 'maghrib' | 'cloudy'; alpha: number; tint?: [number, number, number, number] }
  /** fine astronomical marks on the window by day (the plate's tropics and ecliptic, or the altitude circles) */
  marks?: string | null
  /** the band behind the direction marks, so each reads at 3:1 or more against every pixel of its box */
  band?: string
}

/** The weather's tone on a colour (Talal, 4 November: cloudy by lower saturation, not a grey wash; rain a little darker
 *  and softer). */
export function weatherTone(hex: string, w: 'clear' | 'partly' | 'cloudy' | 'rain' | undefined): string {
  if (!w || w === 'partly' || w === 'clear' || !/^#[0-9a-f]{6}$/i.test(hex)) return hex
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255
  const L = 0.3 * r + 0.59 * g + 0.11 * b
  const desat = w === 'cloudy' ? 0.42 : 0.55, dark = w === 'rain' ? 0.88 : 1
  const f = (c: number) => Math.round(Math.max(0, Math.min(255, (c + (L - c) * desat) * dark)))
  return '#' + [f(r), f(g), f(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

const night1: SceneLook = {
  look: {
    sky: ['#070c1e', '#020510'],
    mw: { gain: 1.25, floor: 18, tint: [1, 1, 1], sat: 1.0, alpha: 1 },
    star: { size: 0.95, glow: 0.45, sat: 1.0, alpha: 1, maglim: 6.0, warm: 0 },
    lines: null,
    below: 0.3,
    horizon: 'rgba(200,196,180,0.45)',
    moon: { halo: 0.7, haloRgb: [215, 220, 232], tint: [1.0, 1.0, 1.0], earthshine: 0.06, ring: 0, alpha: 1 },
  },
  page: [[0, '#020511'], [0.45, '#050a1b'], [1, '#080f25']],
  glow: 'rgba(160,170,200,0.07)',
  mwRes: 1.5,
  sun: { disc: 0, glow: 0, glowRgb: [0, 0, 0] },
  clouds: { alpha: 0.85, far: 0.7, near: 0.8, tint: [120, 124, 136, 0.35] },
  rete: { alpha: 1, shadow: 0.75, sheen: 0.3, contrast: 1.02 },
  ring: { stroke: 'rgba(200,176,120,0.85)', thin: 'rgba(200,176,120,0.5)', qibla: '#dcbf80', label: '#dcbf80', labelShadow: '#020511' },
  ink: 'light',
}
const night2: SceneLook = {
  look: {
    sky: ['#1d4296', '#112a6a'],
    mw: { gain: 0.8, floor: 26, tint: [1.25, 1.02, 0.62], sat: 0, alpha: 0.6 },
    star: { size: 1.15, glow: 1.15, sat: 0.35, alpha: 1, maglim: 4.6, warm: 22 },
    lines: 'rgba(236,200,120,0.42)',
    below: 0.42,
    horizon: 'rgba(240,206,130,0.8)',
    moon: { halo: 1.6, haloRgb: [246, 222, 160], tint: [1.08, 1.0, 0.82], earthshine: 0.07, ring: 0, alpha: 1 },
    reteTint: [255, 214, 130, 0.16],
  },
  page: [[0, '#16357f'], [0.55, '#122c6c'], [1, '#0f245a']],
  glow: 'rgba(232,190,100,0.28)',
  mwRes: 1,
  sun: { disc: 0, glow: 0, glowRgb: [0, 0, 0] },
  clouds: { alpha: 0.95, far: 0.95, near: 0.85, tint: [246, 226, 186, 0.42] },
  rete: { alpha: 1, shadow: 0.4, sheen: 1.2, contrast: 1.1 },
  ring: { stroke: 'rgba(236,200,120,1)', thin: 'rgba(236,200,120,0.8)', qibla: '#f0cf82', label: '#f0cf82', labelShadow: '#112a6a' },
  ink: 'light',
}
const night3: SceneLook = {
  look: {
    sky: ['#191a52', '#0a0c2e'],
    mw: { gain: 1.7, floor: 34, tint: [0.8, 0.95, 1.3], sat: 1.3, alpha: 1 },
    star: { size: 0.9, glow: 0.35, sat: 1.35, alpha: 1, maglim: 5.8, warm: -10 },
    lines: 'rgba(140,200,230,0.16)',
    below: 0.22,
    horizon: 'rgba(120,210,220,0.6)',
    moon: { halo: 1.1, haloRgb: [180, 205, 245], tint: [0.92, 0.97, 1.08], earthshine: 0.09, ring: 1.4, alpha: 1 },
    reteTint: [60, 90, 150, 0.14],
  },
  page: [[0, '#06061d'], [0.28, '#12114a'], [0.45, '#1c3268'], [0.54, '#1f5672'], [0.62, '#132a52'], [1, '#0b1636']],
  glow: 'rgba(90,190,210,0.16)',
  mwRes: 1.5,
  sun: { disc: 0, glow: 0, glowRgb: [0, 0, 0] },
  clouds: { alpha: 1, far: 1.1, near: 1.15, tint: [24, 30, 70, 0.5] },
  rete: { alpha: 1, shadow: 0.85, sheen: 0.7, contrast: 1.2 },
  ring: { stroke: 'rgba(170,210,225,0.85)', thin: 'rgba(170,210,225,0.45)', qibla: '#e6c27a', label: '#e6c27a', labelShadow: '#0a0c2e' },
  ink: 'light',
}

/** The other times from a direction's night: the same character, the light of the hour (directions 1 and 3, kept as
 *  the review drew them). */
function times(n: SceneLook): Record<SkyTime, SceneLook> {
  const fajr: SceneLook = {
    ...n,
    look: { ...n.look, sky: ['#2a3f7a', '#141f4c'], mw: { ...n.look.mw, alpha: n.look.mw.alpha * 0.25 }, star: { ...n.look.star, maglim: 3.2, alpha: 0.85 }, lines: null, moon: { ...n.look.moon, halo: n.look.moon.halo * 0.6 } },
    page: [[0, '#101a46'], [0.45, '#2a3570'], [0.8, '#5b5a8a'], [1, '#8a7896']],
    glow: 'rgba(200,170,190,0.16)',
    sun: { disc: 1, glow: 1, glowRgb: [236, 170, 150] },
    clouds: { ...n.clouds, tint: [210, 170, 180, 0.28] },
  }
  const day: SceneLook = {
    ...n,
    look: { ...n.look, sky: ['#3f78c0', '#a9c8ea'], mw: { ...n.look.mw, alpha: 0 }, star: { ...n.look.star, maglim: -2, alpha: 0 }, lines: null, horizon: 'rgba(120,92,40,0.45)', below: 0.75, moon: { ...n.look.moon, halo: 0.2, alpha: 0.6, earthshine: 0 } },
    page: [[0, '#a3c4ea'], [0.32, '#b6d0ee'], [0.56, '#cfe0f2'], [1, '#eef1f2']],
    glow: 'rgba(255,255,255,0.12)',
    mwRes: 1,
    sun: { disc: 1, glow: 0.6, glowRgb: [255, 240, 200] },
    clouds: { ...n.clouds, tint: undefined },
    ring: { stroke: 'rgba(150,116,46,0.95)', thin: 'rgba(150,116,46,0.75)', qibla: '#8a6a26', label: '#6e521a', labelShadow: 'rgba(238,244,250,0.95)' },
    ink: 'dark',
  }
  const maghrib: SceneLook = {
    ...n,
    look: { ...n.look, sky: ['#3a3a78', '#1b1e52'], mw: { ...n.look.mw, alpha: n.look.mw.alpha * 0.15 }, star: { ...n.look.star, maglim: 2.6, alpha: 0.8 }, lines: null, moon: { ...n.look.moon, halo: n.look.moon.halo * 0.6 } },
    page: [[0, '#141a4a'], [0.4, '#3b3168'], [0.75, '#7a4a5e'], [1, '#a8685a']],
    glow: 'rgba(230,150,110,0.16)',
    sun: { disc: 1, glow: 1, glowRgb: [240, 130, 90] },
    clouds: { ...n.clouds, tint: [230, 150, 120, 0.3] },
  }
  return { night: n, fajr, day, maghrib }
}

// ---- «لازورد», Talal's choice (add-on 0072-add140): the night of direction-2.png, and its three other hours
const NIGHT_BAND = 'rgba(9,22,64,0.9)'
const L2 = {
  night: { ...night2, rays: { alpha: 0.1, rgb: [236, 196, 112] }, band: NIGHT_BAND } as SceneLook,
  // Fajr: rose and a little gold (§4); the stars fading, the dawn's glow toward the Sun under the horizon
  fajr: {
    ...night2,
    look: { ...night2.look, sky: ['#41558f', '#202d66'], mw: { ...night2.look.mw, alpha: 0.12 }, star: { ...night2.look.star, maglim: 3.0, alpha: 0.85 }, lines: 'rgba(236,200,120,0.16)', moon: { ...night2.look.moon, halo: 0.8 } },
    page: [[0, '#1d2a66'], [0.3, '#3b4380'], [0.5, '#7c6a98'], [0.62, '#c08f9c'], [0.72, '#2c3770'], [1, '#1f2a5c']],
    glow: 'rgba(240,190,170,0.22)',
    sun: { disc: 1, glow: 1, glowRgb: [246, 186, 150] },
    clouds: { alpha: 0.9, far: 0.85, near: 0.8, tint: [246, 200, 196, 0.34] },
    rays: { alpha: 0.12, rgb: [246, 206, 150] },
    photo: { name: 'fajr', alpha: 0.72 },
    band: 'rgba(22,32,84,0.9)',
  } as SceneLook,
  // Day: a clear blue, the Sun a soft disc with faint rays, the Moon pale white when it is up, fine marks (§4)
  day: {
    ...night2,
    look: { ...night2.look, sky: ['#3f7fcf', '#a8cbef'], mw: { ...night2.look.mw, alpha: 0 }, star: { ...night2.look.star, maglim: -2, alpha: 0 }, lines: null, horizon: 'rgba(120,92,40,0.5)', below: 0.8, moon: { ...night2.look.moon, halo: 0.15, haloRgb: [255, 255, 255], tint: [1.12, 1.12, 1.16], alpha: 0.62, earthshine: 0 }, reteTint: [255, 226, 160, 0.08] },
    page: [[0, '#a3c4ea'], [0.32, '#b4cfee'], [0.56, '#cfe0f2'], [1, '#e9eff5']],
    glow: 'rgba(255,248,226,0.2)',
    mwRes: 1,
    sun: { disc: 1, glow: 0.7, glowRgb: [255, 244, 210] },
    clouds: { alpha: 0.95, far: 0.9, near: 0.85, tint: undefined },
    rete: { ...night2.rete, shadow: 0.32 },
    ring: { stroke: 'rgba(140,106,40,0.95)', thin: 'rgba(140,106,40,0.7)', qibla: '#7c5d1e', label: '#5e4514', labelShadow: 'rgba(238,244,250,0.95)' },
    ink: 'dark',
    rays: { alpha: 0.1, rgb: [255, 236, 180] },
    photo: { name: 'day', alpha: 0.62 },
    marks: 'rgba(150,112,40,0.38)',
    band: 'rgba(246,248,252,0.92)',
  } as SceneLook,
  // Maghrib: red and amber (§4); the band of the sunset toward the west, the first bright stars
  maghrib: {
    ...night2,
    look: { ...night2.look, sky: ['#43407e', '#22205a'], mw: { ...night2.look.mw, alpha: 0.08 }, star: { ...night2.look.star, maglim: 2.4, alpha: 0.85 }, lines: 'rgba(236,200,120,0.14)', moon: { ...night2.look.moon, halo: 0.8 } },
    page: [[0, '#1e1c52'], [0.3, '#3e2f6a'], [0.5, '#874a62'], [0.62, '#c8664c'], [0.72, '#3a2c60'], [1, '#221f52']],
    glow: 'rgba(240,150,96,0.24)',
    sun: { disc: 1, glow: 1, glowRgb: [246, 128, 80] },
    clouds: { alpha: 0.9, far: 0.85, near: 0.8, tint: [246, 156, 110, 0.36] },
    rays: { alpha: 0.13, rgb: [248, 176, 104] },
    photo: { name: 'maghrib', alpha: 0.7, tint: [232, 120, 80, 0.22] },
    band: 'rgba(40,26,76,0.9)',
  } as SceneLook,
}
export const LOOKS: Record<Direction, Record<SkyTime, SceneLook>> = { 1: times(night1), 2: L2, 3: times(night3) }
