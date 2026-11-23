// «قصة وفائدة» (add-on 0072-add246 §4.2): what the app carries for it in the reader's language, read on the device
// before planning, with no server and no connection: the qudsi files of the app (/qudsi/<lang>.json, add-on
// 0072-add236), the suras' names of the app's offline copy (/offline/suras.json), and the names' readings in the reader's
// script (data/names-i18n, in the app's own chunks). A file that is not there leaves its part empty: a qudsi is then not
// planned, a sura is named by its number, and a name keeps its Arabic. Nothing here is fetched from our server.
import { names } from '../../../data/reminders.json'
import { glossOf, loadNamesI18n } from '../v2/daily/names/name-i18n'
import { qudsiFiles } from '../v2/home/qudsi/bundle'
import type { QudsiBundle, StoryContent } from './story-notif'

async function qudsiOf(lang: string): Promise<QudsiBundle | null> {
  const f = await qudsiFiles(lang).catch(() => null)
  if (!f) return null
  const items: QudsiBundle['items'] = {}
  for (const it of f.ar.items) {
    const tr = f.own?.tr[it.n]?.text?.trim() || null
    // outside Arabic, the card's rule: HadeethEnc's Arabic row and its human translation, or nothing
    if (lang !== 'ar' && (!tr || !f.ar.he[it.n])) continue
    items[it.n] = { ar: it.text, tr }
  }
  return { m: f.ar.m, epoch: f.ar.epoch, own: lang === 'ar' ? null : (f.own?.numbers ?? []), items }
}

async function suraNames(lang: string): Promise<Record<number, string>> {
  if (lang !== 'ar') return {}
  try {
    const r = await fetch('/offline/suras.json')
    if (!r.ok) return {}
    const list = (await r.json()) as { n: number; name: string }[]
    return Object.fromEntries(list.filter((s) => s && typeof s.name === 'string').map((s) => [s.n, s.name]))
  } catch {
    return {}
  }
}

async function namePron(lang: string): Promise<Record<string, string>> {
  if (lang === 'ar') return {}
  const file = await loadNamesI18n(lang).catch(() => null)
  const out: Record<string, string> = {}
  for (const name of names.list) {
    const p = glossOf(file, lang, name)?.pron
    if (p) out[name] = p
  }
  return out
}

/** What the plan needs, for the interface language. */
export async function loadStoryContent(lang: string): Promise<StoryContent> {
  const [qudsi, suraName, pron] = await Promise.all([qudsiOf(lang), suraNames(lang), namePron(lang)])
  return { lang, qudsi, suraName, namePron: pron }
}
