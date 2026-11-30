// The situations' grid of «أذكار المواقف» (reply 0050 ج), the adhkar page's tab «المواقف» since add-on 0072-add160 §ب10
// (adhkar/Adhkar.tsx). A file of its own, so the adhkar page does not carry the situation's page (Mawaqif.tsx) with it.
import { useI18n } from '../../../i18n'
import { isAndroid, isNative } from '../../../native/platform'
import { ANDROID } from '../../../native/android/strings'
import { openToday } from '../Screen'
import { IcCarAuto, SituationIcon } from './icons'
import { situations } from './mawaqif-model'
import { MAWAQIF } from './strings-mawaqif'
import { WidgetOrder } from './WidgetOrder'
import './mawaqif.css'

/** The situations' grid with «افتحها تلقائيًا» above it, inside the adhkar page's tab «المواقف» (add-on 0072-add160 §ب10). */
export function MawaqifTiles() {
  const { lang } = useI18n()
  const s = MAWAQIF[lang]
  const list = situations()
  return (
    <div data-testid="mawaqif-tab">
      {/* «افتحها تلقائيًا» (Siri, Shortcuts, NFC) in the app only (add-on 0072-add61 §2): a browser cannot open the app
          by voice, by the car or by a tag, so the web shows no entry to it. */}
      {isNative() && (
        <a className="mq-auto" href="/mawaqif/auto" onClick={(e) => (e.preventDefault(), openToday('/mawaqif/auto'))} data-testid="mawaqif-auto">
          <span className="mq-auto-ic">
            <IcCarAuto />
          </span>
          <span>
            <b>{s.autoTitle}</b>
            {/* Android's three ways (reply 0067, native/android/Mawaqif.tsx). */}
            <span>{isAndroid() ? ANDROID[lang].autoSub : s.autoSub}</span>
          </span>
        </a>
      )}
      {list.length === 0 ? (
        <p className="tool-note">{s.empty}</p>
      ) : (
        <ul className="mq-grid" aria-label={s.grid}>
          {list.map((x) => (
            <li key={x.id}>
              <a className="mq-tile" href={`/mawaqif/${x.id}`} onClick={(e) => (e.preventDefault(), openToday(`/mawaqif/${x.id}`))} data-testid={`mq-${x.id}`}>
                <SituationIcon name={x.icon} />
                <span>{x.name[lang]}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {/* The order of the iPhone widget «أذكار» (add-on 0072-add264): the iPhone app only. */}
      {list.length > 0 && <WidgetOrder />}
    </div>
  )
}
