// /today/qudsi/<n>: the book's hadith n whole, as the day's card shows it (QudsiOfDay with `n`), with its grade, takhrij,
// HadeethEnc's translation and explanation where it has it, and «شارك». Opened by a «قصة وفائدة» notification
// (add-on 0072-add246 §4.3, native/story-notif.ts) from the app's own files, with no connection. /today/qudsi alone
// shows the day's. Where the language cannot show that hadith (the card's rule), the card is absent as on the home, and
// the page says why in one line (QudsiOfDay `why`; a notification is planned only where it can, native/story-notif.ts).
// Where the text did not arrive it says that, as the other pages of «اليوم» do, and reads it again when asked.
import { lazy, useState } from 'react'
import { useI18n } from '../../../i18n'
import { Screen } from '../../daily/Screen'
import { Failed } from '../../daily/ToolParts'
import { InStyle } from '../../in-style'
import { QudsiOfDay } from './QudsiOfDay'
import { QUDSI } from './strings-qudsi'

// The page in «حبر» (theme/hadith/QudsiInk.tsx), in a build with VITE_THEME_INK=on only; in any other it is null
// (v2/in-style.tsx).
const QudsiInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../../theme/hadith/QudsiInk')) : null

/** The number in /today/qudsi/<n>, or undefined (the day's). */
export const qudsiOfPath = (path: string): number | undefined => {
  const m = path.match(/^\/today\/qudsi\/(\d{1,3})\/?$/)
  const n = m ? Number(m[1]) : NaN
  return n >= 1 ? n : undefined
}

export function QudsiPage() {
  const { lang } = useI18n()
  const [n] = useState(() => qudsiOfPath(location.pathname))
  const [times, setTimes] = useState(0)
  const page = (
    <Screen title={QUDSI[lang].title}>
      <div data-testid="qudsi-page">
        <QudsiOfDay key={times} n={n} why lost={<Failed onRetry={() => setTimes((x) => x + 1)} />} />
      </div>
    </Screen>
  )
  return QudsiInk ? <InStyle ink={<QudsiInk title={QUDSI[lang].title}>{page.props.children}</QudsiInk>} ornate={page} /> : page
}
