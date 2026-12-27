// «No connection» under a page's own head (own.ts): the app's words and the crossed cloud, as «اسأل» has had them since B19
// (premium-empty.css .pe-offbar) and in «حبر» (kit.css .ik-off).
import { useI18n } from '../i18n'
import { useOnline } from '../quran/recitation'
import { useOwnOfflineLine } from './own'

export function OfflineLine({ className, testId, online: given }: { className: string; testId: string; /** As the page was told; none: asked here. */ online?: boolean }) {
  const { t } = useI18n()
  const asked = useOnline()
  const online = given ?? asked
  useOwnOfflineLine()
  if (online) return null
  return (
    <p className={className} role="status" data-testid={testId}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.3 9.2 4.4 4.4 0 0 0 7 18z" />
        <path d="M4 4l16 16" />
      </svg>
      <span>{t.offline}</span>
    </p>
  )
}
