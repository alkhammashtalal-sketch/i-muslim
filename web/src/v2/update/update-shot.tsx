// «يتوفر إصدار جديد» drawn on demand for its approval shots (update-prompt.md §(ب)7: normal and mandatory, day and
// night, ar and en, in the iOS simulator's own app build; and the ink measures in WebKit), in TEST builds only: App.tsx
// imports this file only when VITE_UPDATE_SHOT=1 at build time, so the store's and the web's builds do not contain it
// (worker/test/update-shot-144.test.ts). It never decides anything: the real screen's rules (update-rules.ts) and its
// request are not used, and nothing is stored.
// What to draw: /update-shot.json, which web/scripts/update-sim-shots.sh writes into the installed app's own folder for
// each shot (as cal-test.ts reads /cal-test.json); or, in a browser, the page's `?update-shot=` with the same JSON.
//   { "kind": "normal" | "mandatory", "light": "night" | "fajr" | "morning" | "dhuhr" | "asr" | "maghrib",
//     "lang": "ar", "version": "1.4.0", "notes": ["…"] }
import { useEffect, useState } from 'react'
import { LIGHTS, type Light } from '../home/wcard/wcard-model'
import { loadPack } from '../../i18n/pack-load'
import { UpdateScreen } from './UpdatePrompt'

type Shot = { kind: 'normal' | 'mandatory'; light: Light; lang: string; version: string; notes: string[] }

function parse(v: unknown): Shot | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const light = (LIGHTS as readonly string[]).includes(o.light as string) ? (o.light as Light) : 'morning'
  return {
    kind: o.kind === 'mandatory' ? 'mandatory' : 'normal',
    light,
    lang: typeof o.lang === 'string' ? o.lang : 'ar',
    version: typeof o.version === 'string' ? o.version : '1.4.0',
    notes: Array.isArray(o.notes) ? o.notes.filter((n): n is string => typeof n === 'string') : [],
  }
}

async function read(): Promise<Shot | null> {
  const q = new URLSearchParams(location.search).get('update-shot')
  if (q) {
    try {
      return parse(JSON.parse(q))
    } catch {
      return null
    }
  }
  try {
    const r = await fetch('/update-shot.json', { cache: 'no-store' })
    return r.ok ? parse(await r.json()) : null
  } catch {
    return null
  }
}

export default function UpdateShot() {
  const [shot, setShot] = useState<Shot | null>(null)
  useEffect(() => {
    let alive = true
    void read().then(async (s) => {
      if (!s) return
      await loadPack(s.lang)
      if (alive) setShot(s)
    })
    return () => {
      alive = false
    }
  }, [])
  if (!shot) return null
  const none = () => undefined
  return (
    <UpdateScreen
      shown={{ kind: shot.kind, version: shot.version, store: '', notes: shot.notes }}
      lang={shot.lang}
      light={shot.light}
      onLater={none}
      onUpdate={none}
    />
  )
}
