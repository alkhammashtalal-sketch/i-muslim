import type { ReactNode } from 'react'
import type { ErrorResponse } from '../../../shared/api'
import { USE_MOCK } from '../api/client'
import { useI18n } from '../i18n'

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
  const { t } = useI18n()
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
    <article className="card" role="alert">
      {USE_MOCK && (
        <div className="badges">
          <DemoBadge />
        </div>
      )}
      <p className="card-body-strong">{msg}</p>
      {(code === 'network' || code === 'server') && onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          {t.retry}
        </button>
      )}
      {(code === 'monthly_cap' || code === 'answers_limited') && suggestions}
    </article>
  )
}
