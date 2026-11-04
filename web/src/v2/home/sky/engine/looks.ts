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
export const SKY_DIRECTION: Direction = 2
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

/** The other times from a direction's night: the same character, the light of the hour. */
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
    // lighter at the top than the r3 morning (#4f86c8), so the dark «مسلم» reads at 4.5:1 or more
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
export const LOOKS: Record<Direction, Record<SkyTime, SceneLook>> = { 1: times(night1), 2: times(night2), 3: times(night3) }
