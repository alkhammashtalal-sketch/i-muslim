// The sound choices of the settings as rows (add-on 0072-add267 §3): each choice a radio row, and «استمع» beside every
// choice that makes a sound, so the person hears it before choosing. One group per setting (role="group", labelled by
// the setting's name), the choices role="radio" with aria-checked as before (their test ids unchanged), and «استمع» a
// button of its own (44 px at least, «أوقف» while it plays, its name saying which sound). The sound itself:
// sound-listen.ts. Styles: adhan-settings.css (.sound-rows). The name in a span of its own, so its ink is centred in the
// row without moving the drawn ring beside it (CLAUDE.md §8, ink-nudge.ts).
import './adhan-settings.css'

export type SoundRow = {
  value: string
  label: string
  testid: string
  /** The tap on «استمع»; absent: the choice makes no sound (vibrate, silent). */
  listen?: () => void
  /** It is the one playing now. */
  hearing?: boolean
}

export function SoundRows({ labelledBy, rows, value, onPick, preview, stopPreview }: { labelledBy: string; rows: SoundRow[]; value: string; onPick: (v: string) => void; preview: string; stopPreview: string }) {
  return (
    <div className="sound-rows" role="group" aria-labelledby={labelledBy}>
      {rows.map((r) => (
        <div key={r.value} className="sound-row">
          <button type="button" role="radio" className="sound-pick" aria-checked={value === r.value} data-testid={r.testid} onClick={() => onPick(r.value)}>
            <span>{r.label}</span>
          </button>
          {r.listen && (
            <button type="button" className="text-link sound-listen" aria-pressed={!!r.hearing} aria-label={`${r.hearing ? stopPreview : preview}: ${r.label}`} data-testid={`${r.testid}-listen`} onClick={r.listen}>
              {r.hearing ? stopPreview : preview}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
