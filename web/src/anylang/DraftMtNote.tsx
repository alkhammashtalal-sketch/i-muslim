// The label of a draft machine interface (shared/static-ui.ts, 1.4.0 option (b)): «ترجمة آلية — تحتاج مراجعة» in the
// language's own words and in Arabic, wherever its pack is in use: the language picker's row, the settings, the home page.
import { langDir, langTag } from '../../../shared/langs'
import { draftMtParts } from '../../../shared/static-ui'
import { worldLang } from '../../../shared/world-langs'

export function DraftMtNote({ code, className = 'al-draft', as: Tag = 'p' }: { code: string | null | undefined; className?: string; as?: 'p' | 'span' }) {
  const parts = draftMtParts(code)
  if (!parts || !code) return null
  const w = worldLang(code)
  // inline: the label's few rules stay out of the first screen's style sheet (size budget). 0.82 of the 16 px around it:
  // 13.1 px, no text under 13 (docs/V2_UI_SPEC.md §1.4; the picker's was 12.8)
  const style = { fontSize: '0.82em', lineHeight: 1.5, opacity: 0.85, ...(Tag === 'span' ? { display: 'block' } : { margin: '0.8em 18px', textAlign: 'center' as const }) }
  return (
    <Tag className={className} style={style} role="note" data-testid="draft-mt" data-lang={code}>
      <span lang={w?.tag ?? langTag(code)} dir={w?.dir ?? langDir(code)}>{parts.own}</span>
      <span className="al-draft-sep" aria-hidden="true"> · </span>
      <span lang="ar" dir="rtl">{parts.ar}</span>
    </Tag>
  )
}
