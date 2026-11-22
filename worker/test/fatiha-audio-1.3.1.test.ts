// Al-Fatiha's recitation inside the app (go.md 18:02, add-on 0072-add236 §2, «صوت الفاتحة داخل التطبيق»): the lesson
// «علّمني الصلاة» (web/src/lessons/prayer/lesson.js) plays mp3quran's own file from the app's public folder, so it works
// with no internet, and mp3quran's URL only when the bundled file cannot play.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import data from '../../web/src/lessons/prayer-data.json'
import { FATIHA_FROM, FATIHA_LOCAL, fatihaSources } from '../../web/src/lessons/prayer/fatiha-audio.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const FILE = path.join(ROOT, 'web/public', FATIHA_LOCAL)
const R = (data as { recitation: { audio: string; reciter: { ar: string }; ayat: [number, number, number][] } }).recitation

describe('al-Fatiha’s audio is in the app', () => {
  it('the bundled file exists, is not empty, and is mp3quran’s file byte for byte', () => {
    expect(fs.existsSync(FILE)).toBe(true)
    const buf = fs.readFileSync(FILE)
    expect(buf.length).toBe(584_094)
    expect(buf.subarray(0, 3).toString('latin1')).toBe('ID3')
    // mp3quran's ETag for the file on cdn.mp3quran.net (read 22 Nov 2026), and its SHA-256
    expect(crypto.createHash('md5').update(buf).digest('hex')).toBe('489e4649cbf9c35ebbcbf2847cd5225c')
    expect(crypto.createHash('sha256').update(buf).digest('hex')).toBe('ba4e63cf06b33a683b84b4244fee3cd6036c76ba14ffa3126d2c80bd6e8a4d2b')
  })

  it('the lesson’s recording is the bundled one, and its timings end within the file', () => {
    expect(R.audio).toBe(FATIHA_FROM)
    expect(R.reciter.ar).toBe('عبدالرحمن السديس')
    expect(R.ayat.map(([a]) => a)).toEqual([1, 2, 3, 4, 5, 6, 7])
    // 128 kbps CBR: about 36.5 s of audio, the last ayah ends at 32.26 s
    expect(R.ayat[6][2] / 1000).toBeLessThan((584_094 * 8) / 128_000)
  })

  it('the player resolves the local path first, mp3quran’s URL as fallback', () => {
    expect(fatihaSources(R)).toEqual([FATIHA_LOCAL, FATIHA_FROM])
    expect(FATIHA_LOCAL.startsWith('/lessons/fatiha/')).toBe(true)
    // another recording in the data keeps its own URL (the timings belong to it)
    expect(fatihaSources({ audio: 'https://cdn.mp3quran.net/audio/other/001.mp3' })).toEqual(['https://cdn.mp3quran.net/audio/other/001.mp3'])
    expect(fatihaSources(null)).toEqual([])
  })

  it('the player is built from fatihaSources and falls back on error', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/lessons/prayer/lesson.js'), 'utf8')
    expect(src).toContain('const srcs = fatihaSources(R)')
    expect(src).toContain('audio = new Audio(srcs[0])')
    expect(src).not.toContain('new Audio(R.audio)')
    expect(src).toMatch(/addEventListener\('error'[\s\S]{0,160}a\.src = srcs\[1\]/)
  })

  it('a native build checks the file is in the app', () => {
    expect(fs.readFileSync(path.join(ROOT, 'web/scripts/offline-bundle-check.mjs'), 'utf8')).toContain('lessons/fatiha/abdulrahman-sudais-r1-001.mp3')
  })
})
