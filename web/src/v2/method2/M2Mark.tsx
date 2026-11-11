// The mark beside our machine translation (CLAUDE.md §1 «الطريقة 2»: «ترجمة آلية» always on it), in the interface's
// language (its `badgeMT`), never on a human line.
import { useI18n } from '../../i18n'
import './m2.css'

export function M2Mark() {
  const { t } = useI18n()
  return (
    <span className="m2-mark" data-testid="m2-mark">
      {t.badgeMT}
    </span>
  )
}
