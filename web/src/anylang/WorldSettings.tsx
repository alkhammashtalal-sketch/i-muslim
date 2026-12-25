// The settings of a world language (add-on 0072-add179 §1): under «اللغة», shown only while one is the interface.
//   - «لغة مساندة»: the language of the human translation of the meanings and the hadiths beside the Arabic (the app's
//     content language; any served language), its nearest one by default (shared/world-langs.ts `support`);
//   - the truthful line: the ayah's and the hadith's own text is never machine translated;
//   - «ترجمة آلية — بلّغنا عن خطأ» (not for the 16 with the English interface, add-on 0072-add216 §1): a short note, sent as a translation report (POST /api/report {kind: 'translation'},
//     the existing route, with the language's code and nothing about the person).
import { useMemo, useState } from 'react'
import { useI18n } from '../i18n'
import { worldLang } from '../../../shared/world-langs'
import { sendSourceReport } from '../v2/sources/api'
import { nativeName, SERVED } from '../v2/lang/served'
import { anyText } from './overlay'
import { DraftMtNote } from './DraftMtNote'

export function WorldSettings({ world, content, onSupport }: { world: string; content: string; onSupport: (code: string) => void }) {
  const { t, lang } = useI18n()
  const w = worldLang(world)
  const options = useMemo(() => SERVED.filter((l) => l.code !== 'ar').map((l) => ({ code: l.code, name: nativeName(l.code) })).sort((a, b) => a.name.localeCompare(b.name)), [])
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [sent, setSent] = useState<'idle' | 'busy' | 'sent' | 'failed'>('idle')
  if (!w) return null
  return (
    <div className="v2-set-group" data-testid="anylang-settings">
      <DraftMtNote code={world} />
      <label className="v2-set-row">
        <span className="v2-set-label">{anyText('supportLang', lang)}</span>
        <select className="v2-set-value al-select" value={content} onChange={(e) => onSupport(e.target.value)} data-testid="anylang-support">
          {options.map((o) => (
            <option key={o.code} value={o.code} lang={o.code}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      <p className="v2-set-hint al-line">{anyText('supportHelp', lang)}</p>
      <p className="v2-set-hint al-line">{anyText('sacredLine', lang, { lang: nativeName(content) })}</p>
      {/* the 16 with the English interface (add-on 0072-add216 §1) have no machine translation to report */}
      {w.englishUi ? null : !open ? (
        <button type="button" className="v2-set-row al-ask" onClick={() => setOpen(true)} data-testid="anylang-report">
          {anyText('mtReport', lang)}
        </button>
      ) : sent === 'sent' ? (
        <p className="v2-set-hint al-line" role="status">
          {t.reportSent}
        </p>
      ) : (
        <form
          className="al-report"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!note.trim()) return
            setSent('busy')
            const r = await sendSourceReport({ kind: 'translation', note: `[anylang ${w.code}] ${note.trim()}`.slice(0, 500) })
            setSent(r === 'sent' ? 'sent' : 'failed')
          }}
        >
          <textarea aria-label={anyText('mtReport', lang)} value={note} maxLength={480} rows={3} onChange={(e) => setNote(e.target.value)} lang={w.tag} dir="auto" />
          <button type="submit" className="al-ask" disabled={sent === 'busy' || !note.trim()}>
            {t.reportSend}
          </button>
        </form>
      )}
    </div>
  )
}
