// Markazi Text's line on «المصادر والشكر» (v2/sources/Sources.tsx; relay/w1/topics/design-system-ink.md §3: «السطر يُضاف
// إلى صفحة المصادر»), with its licence text shipped beside it (./fonts/OFL-markazi-text.txt, emitted into the build only
// with this module). Loaded lazily by Sources.tsx only in a build with VITE_THEME_INK=on.
import { useI18n } from '../i18n'
import { INK_TEXT } from './strings-ink'
import licenceUrl from './fonts/OFL-markazi-text.txt?url'

export default function InkCredit() {
  const { lang } = useI18n()
  const s = INK_TEXT[lang] ?? INK_TEXT.ar
  return (
    <p data-testid="sources-markazi" style={{ margin: '4px 4px 0', fontSize: '0.875rem', lineHeight: 1.7, color: 'var(--muted)' }}>
      {s.credit}{' '}
      <a className="text-link" href={licenceUrl} target="_blank" rel="noopener noreferrer">
        {s.licence}
      </a>
    </p>
  )
}
