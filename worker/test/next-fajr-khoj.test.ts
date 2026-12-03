// next's Fajr clips after 3 Dec 2026 (fajr-next/android-r2.md, Talal's approval of the Khoj Android change): Android
// 1.3.1 and 1.3.2 keep a downloaded sound's old notification channel and pick, among two editions of one sound, the
// channel whose id has the larger hash code; a phone then rings only the edition that hash order picks. So until R3
// (branch android-channels-279) is on the phones, each Android Fajr clip stays at that edition: Khoj's add275 cut
// (1d137052075b, its new channel wins), the others their earlier clip (their old channel wins). iOS keeps its files.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/sounds/manifest.json'), 'utf8')) as {
  sounds: { id: string; files: { ios?: { sha256: string; seconds: number }; android?: { sha256: string; bytes: number; seconds: number } } }[]
}
const entry = (id: string) => m.sounds.find((s) => s.id === id)!

describe('next-fajr-khoj: each Android Fajr clip at the edition its phones ring', () => {
  it('Khoj on Android: the add275 cut; on iOS: unchanged', () => {
    const e = entry('adhan-fajr-short--khoj')
    expect(e.files.android).toMatchObject({ sha256: '1d137052075b2dd2abf7db85ded24ebf48744d21d7cb85c5325255557bf8d3d8', bytes: 424555, seconds: 26.55 })
    expect(e.files.ios!.sha256).toBe('47b4db33d0d6f3ffa40f4810044af40efa4e21261e561b363ada918c6d0e2b8f')
    const b = fs.readFileSync(path.join(ROOT, 'web/public/sounds/adhan-fajr-short--khoj.m4a'))
    expect(b.length).toBe(424555)
  })
  it('Doha, Afifi, Daghriri and Surayhi on Android: their earlier clips', () => {
    expect(entry('adhan-fajr-short').files.android!.sha256.slice(0, 12)).toBe('3b6884c69707')
    expect(entry('adhan-fajr-short--afifi').files.android!.sha256.slice(0, 12)).toBe('bdb28eab2a5c')
    expect(entry('adhan-fajr-short--daghriri').files.android!.sha256.slice(0, 12)).toBe('e789744760bc')
    expect(entry('adhan-fajr-short--surayhi').files.android!.sha256.slice(0, 12)).toBe('323d6a8c110b')
  })
})
