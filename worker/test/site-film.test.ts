// The film on the site's home page (Talal, 25 Dec 2026, 01:55: «الفيديو حق آي مسلم أبغاه يكون في الموقع حق مسلم»; 02:01:
// «أوريدي يكون مشغل جزء من المقطع، مشهد كذا يعني رئيسي… يضغط عليه يشوف المقطع كامل. زي في مسلم مثلا صف الصلاة»).
// The page's behaviour is driven in web/e2e-site/film.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { INTERFACE_LANGS } from '../../shared/langs'
// @ts-expect-error a plain ES module without types
import { build } from '../../site/scripts/site-build.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
/** The kinds of an mp4's tracks («vide», «soun»), read from its hdlr boxes. */
const tracks = (f: string) => {
  const b = fs.readFileSync(path.join(PUBLIC, f))
  const out: string[] = []
  for (let i = b.indexOf('hdlr'); i >= 0; i = b.indexOf('hdlr', i + 4)) out.push(b.toString('latin1', i + 12, i + 16))
  return out.filter((x) => x === 'vide' || x === 'soun')
}

describe('the film (25 Dec 2026)', async () => {
  const { files, facts, T } = (await build()) as { files: Record<string, string>; facts: { play: string | null; film: { dur: number; lo: { u: string; t: string }; hi: { u: string; t: string } } }; T: Record<string, Record<string, string>> }

  it('the cut on the site says of the Play Store what the site says: «soon» while its switch is off, all three once on', () => {
    const cut = facts.play ? 'play' : 'today'
    expect(facts.film.lo.u).toBe(`/film/muslim-${cut}-720.mp4`)
    expect(facts.film.hi.u).toBe(`/film/muslim-${cut}-1080.mp4`)
    // the other cut is not on the site at all, not even unlinked
    const films = fs.readdirSync(path.join(PUBLIC, 'film')).filter((f) => f.startsWith('muslim-'))
    expect(films.sort()).toEqual([`muslim-${cut}-1080.mp4`, `muslim-${cut}-720.mp4`])
  })

  it('every file is under Cloudflare’s 25 MiB, the film in pieces a browser can start on at once, the scene silent', () => {
    for (const f of fs.readdirSync(path.join(PUBLIC, 'film'))) expect(fs.statSync(path.join(PUBLIC, 'film', f)).size, f).toBeLessThan(25 * 1024 * 1024)
    for (const q of [facts.film.lo, facts.film.hi]) {
      const b = fs.readFileSync(path.join(PUBLIC, q.u))
      expect(tracks(q.u), q.u).toEqual(['vide', 'soun'])
      // fragmented: moof boxes near its start; and the codec string app.js asks the browser about is the file's own
      expect(b.subarray(0, 200_000).includes('moof'), q.u).toBe(true)
      const i = b.indexOf('avcC')
      expect(q.t).toBe(`video/mp4; codecs="avc1.${b.subarray(i + 5, i + 8).toString('hex')},mp4a.40.2"`)
    }
    for (const f of ['film/scene.mp4', 'film/scene-s.mp4']) expect(tracks(f), f).toEqual(['vide'])
    expect(fs.statSync(path.join(PUBLIC, 'film/scene-s.mp4')).size).toBeLessThan(900_000)
  })

  it('its section, texts and subtitles in every language of the site', () => {
    for (const l of [...INTERFACE_LANGS, 'kk', 'kmr', 'ky', 'sq', 'tg', 'tk'])
      for (const k of ['film_h', 'film_p', 'film_play', 'film_note', 'film_fail']) expect(T[l][k]?.length, `${l} ${k}`).toBeGreaterThan(3)
    const times = (v: string) => v.match(/^\d\d:\d\d\.\d{3} --> \d\d:\d\d\.\d{3}$/gm)
    const ar = times(files['film/ar.vtt'])
    expect(ar).toHaveLength(33)
    for (const l of INTERFACE_LANGS) {
      const html = files[l === 'ar' ? 'index.html' : `${l}/index.html`]
      expect(html, l).toContain('id="filmOpen"')
      expect(html, l).toContain(`<h2 data-t="film_h">${T[l].film_h}</h2>`)
      expect(files[`film/${l}.vtt`], l).toMatch(/^WEBVTT\n\n/)
      expect(times(files[`film/${l}.vtt`]), l).toEqual(ar)
      expect(files[`film/${l}.vtt`], l).not.toMatch(/\{n\}|\n@\n/)
    }
  })

  it('the hadith is never our translation: Arabic as in the film, the others from HadeethEnc with its source named', () => {
    const cap = JSON.parse(read('site/src/film-captions.json')) as { hadith: Record<string, [string, string]> }
    expect(files['film/ar.vtt']).toContain('«بَلِّغُوا عَنِّي وَلَوْ آيَةً»\nرواه البخاري، ٣٤٦١\n')
    expect(files['film/en.vtt']).toContain('“Convey from me even if one verse”\nAl-Bukhari, 3461 · HadeethEnc.com\n')
    for (const l of INTERFACE_LANGS) {
      const [words, src] = cap.hadith[l]
      expect(files[`film/${l}.vtt`], l).toContain(`${words}\n${src}${l === 'ar' ? '' : ' · HadeethEnc.com'}\n`)
    }
  })

  it('nothing of the film is asked for before its section comes near', () => {
    const html = files['index.html']
    expect(html).toMatch(/<img src="\/film\/poster\.webp"[^>]* loading="lazy"/)
    expect(html).toMatch(/<video id="filmScene" muted loop playsinline preload="none" aria-hidden="true"><\/video>/)
    expect(html).toMatch(/<video id="filmV" controls playsinline preload="none"><\/video>/)
    expect(html).not.toMatch(/\/film\/[^"]*\.(mp4|vtt)/)
  })
})
