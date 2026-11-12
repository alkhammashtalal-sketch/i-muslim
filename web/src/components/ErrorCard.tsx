import type { ReactNode } from 'react'
import type { ErrorResponse } from '../../../shared/api'
import { USE_MOCK } from '../api/client'
import { useI18n } from '../i18n'
import { isOffline, OFFLINE_LINE } from '../offline-line/strings'

// From Cards.tsx (which re-exports it; add-on 0072-add160 §ب12): the answer's other cards load with their file when a
// question is first answered, but this one, «تعذّر الاتصال» and the limits, is in the app's first code, so it shows
// with no connection even before any other file of the answer was read.

function DemoBadge() {
  const { t } = useI18n()
  return USE_MOCK ? <span className="badge">{t.demoTag}</span> : null
}

export function ErrorCard({
  code,
  onRetry,
  suggestions,
}: {
  code: ErrorResponse['code'] | 'network'
  onRetry?: () => void
  suggestions?: ReactNode
}) {
  const { t, lang } = useI18n()
  // «بلا إنترنت» (B11 of 1.3): with no connection, one calm line in place of «تعذّر الاتصال», and the button to ask
  // again once it is back.
  const away = code === 'network' && isOffline()
  const msg = {
    network: t.errConnection,
    rate_limited: t.errRateLimited,
    answers_limited: t.errAnswersLimited,
    burst: t.errBurst,
    monthly_cap: t.errMonthlyCap,
    bad_input: t.errBadInput,
    server: t.errServer,
  }[code]
  return (
    <article className="card" role={away ? 'status' : 'alert'} data-testid={away ? 'offline-line' : undefined}>
      {USE_MOCK && (
        <div className="badges">
          <DemoBadge />
        </div>
      )}
      <p className="card-body-strong">{away ? OFFLINE_LINE[lang].connect : msg}</p>
      {(code === 'network' || code === 'server') && onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          {t.retry}
        </button>
      )}
      {(code === 'monthly_cap' || code === 'answers_limited') && suggestions}
    </article>
  )
}
