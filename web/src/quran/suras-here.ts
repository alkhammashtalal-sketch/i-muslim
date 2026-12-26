// A reciter's suras on this device and their size, in one line of the downloads: «٣٦ سورة، ٣٢٤ م.ب», «سورتان، ١٨ م.ب». As a label
// («السور: ٣٦، ٣٢٤ م.ب») its two numbers read as one in Arabic (the council of 25 December 2026, item 15); elsewhere the label as it was.
import type { Lang } from '../../../shared/api'
import { countsApart } from '../i18n/digits'
import { num, plural } from '../v2/daily/format'
import type { DownloadStrings } from './download-strings'
import { fmt } from './format'

const COUNTED = { one: 'سورة واحدة', two: 'سورتان', few: '{n} سور', many: '{n} سورة', other: '{n} سورة' }

export const surasHere = (t: DownloadStrings, n: number, size: string, lang: Lang) =>
  countsApart(lang === 'ar' ? `${plural(COUNTED, n, lang)} · ${size}` : fmt(t.suras, { n: num(n, lang), size }), lang)
