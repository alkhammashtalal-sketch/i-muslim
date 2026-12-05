// The times screen's row to «جدول مواقيت الشهر» (add-on 0072-add68 §2, scope-1.3.2 row 2.5), a chunk of its own with
// the page's words (strings-month.ts): the times screen comes before the home's first screen, and the size budget
// (add-on 0072-add160 §ب12) leaves no room for the 32 languages' words of a row at the foot of another page.
import { useI18n } from '../../../i18n'
import { IcChevron } from '../icons'
import { openToday } from '../Screen'
import { MONTH, MONTH_PATH } from './strings-month'

export default function MonthEntry() {
  const { lang } = useI18n()
  return (
    <section className="dt-card dt-link-card">
      <button type="button" className="dt-linkrow" onClick={() => openToday(MONTH_PATH)} data-testid="month-open">
        <span className="dt-row-title">{MONTH[lang].title}</span>
        <IcChevron />
      </button>
    </section>
  )
}
