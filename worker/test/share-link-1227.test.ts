// The app's link in shared texts and codes (27 December 2026: 1.4.0 lives months with no update after it, relay/w1/QUEUE.md 27 Dec 01:30
// §ب 3): right on the day the stores open, and changeable from the server alone (worker/src/config/app-version.json `share`).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'

const kept = new Map<string, string>()
vi.mock('../../web/src/storage/device', () => ({ deviceStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } }))

import config from '../src/config/app-version.json'
import { appVersionReply } from '../src/app-version'
import { servedShare } from '../../web/src/native/share-served'
import { APP_STORE_URL, appInviteText, appShareData, appShareText, PLAY_STORE_NAME, PLAY_STORE_URL, shareLinkOf } from '../../web/src/native/share-text'
import { parseReply, UPDATE_KEY } from '../../web/src/native/update-rules'
import { closingLines } from '../../web/src/v2/cards/closing'
import { qrTarget, storeMark } from '../../web/src/v2/reading/store-mark'

const ROOT = path.resolve(import.meta.dirname, '../..')
const GET = 'https://i-muslim-site.alkhammashtalal.workers.dev/get'
const OWN = 'https://muslim.example/get'
const keep = (share: unknown) => kept.set(UPDATE_KEY, JSON.stringify({ shown: [], laterUntil: null, reply: { ios: {}, android: {}, notes: {}, share }, fetched: 1 }))
afterEach(() => kept.clear())

describe('the app’s link', () => {
  it('with nothing from the server: a text ends with its own store’s page, a code opens the site’s /get, in all 32 languages', () => {
    expect(config.share).toBeNull()
    expect(servedShare()).toBeNull()
    expect([shareLinkOf(false), shareLinkOf(true)]).toEqual([APP_STORE_URL, 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim'])
    expect(PLAY_STORE_URL).not.toMatch(/[?&]hl=/)
    for (const l of ALL_LANGS) {
      const t = appShareText('ayah [ref]', l, shareLinkOf(true)).split('\n')
      expect([t.length, t.at(-1)], l).toEqual([3, PLAY_STORE_URL])
      expect([storeMark(l, false).url, storeMark(l, true).url, closingLines(l).storeUrl], l).toEqual([GET, GET, GET])
      // the line beside the code names the reader's own store
      expect(storeMark(l, false).line.endsWith('App Store'), l).toBe(true)
      expect(storeMark(l, true).line.endsWith(PLAY_STORE_NAME[l]), l).toBe(true)
      // no text people read carries the site's present address, which has a personal name (reply 0037 §3.3)
      for (const android of [false, true]) expect(appInviteText('x', shareLinkOf(android, servedShare())), l).not.toMatch(/workers\.dev/)
    }
  })

  it('a link the server gives is in the texts and the codes at once, on both systems, with no update', () => {
    keep(OWN)
    expect(servedShare()).toBe(OWN)
    for (const android of [false, true]) {
      expect(shareLinkOf(android, servedShare())).toBe(OWN)
      expect(appShareData('t', { text: 'x', lang: 'ar' }, shareLinkOf(android, servedShare())).text.split('\n').at(-1)).toBe(OWN)
      expect(storeMark('ar', android).url).toBe(OWN)
    }
    expect([qrTarget(), closingLines('en').storeUrl]).toEqual([OWN, OWN])
  })

  it('only a plain https address of at most 60 characters; anything else is dropped, on the server and on the device', () => {
    // (GET: the site's present address, a personal name in it: never in a text people read)
    for (const bad of [GET, 'https://x.workers.dev', 'http://muslim.example/get', 'javascript:alert(1)', 'https://a b.example', 'https://muslim.example/get?x=1', 'https://user@muslim.example', `https://${'m'.repeat(60)}.example`, 'https://localhost', '', 5, {}, null]) {
      expect(parseReply({ share: bad })!.share, String(bad)).toBeNull()
      keep(bad)
      expect(servedShare(), String(bad)).toBeNull()
    }
    expect(appVersionReply({ share: OWN }).share).toBe(OWN)
    kept.set(UPDATE_KEY, '{broken')
    expect(servedShare()).toBeNull()
  })

  it('share.ts hands every shared text that link', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/native/share.ts'), 'utf8')
    expect(src.match(/shareLinkOf\(.*?, servedShare\(\)\)/g)).toEqual(['shareLinkOf(isAndroid(), servedShare())', 'shareLinkOf(isNative() && isAndroid(), servedShare())'])
  })
})
