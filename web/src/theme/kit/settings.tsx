// The settings at the end of the head of a page that takes the whole shell (shell.ts useWholeShell), as «عن التطبيق» has them: the app
// bar's own button, which that page puts out of sight, pressed for the reader (App.tsx keeps the sheet). Its first row is the
// language, so nothing of that bar is lost there.
import { IconSliders } from '../../components/Icons'
import { useI18n } from '../../i18n'
import { InkIconButton } from './parts'

export function InkSettings() {
  const { t } = useI18n()
  return (
    <InkIconButton label={t.settings} aria-haspopup="dialog" onClick={() => document.querySelector<HTMLElement>('.column > .topbar .v2-actions > button:last-child')?.click()} testId="ik-settings">
      <IconSliders />
    </InkIconButton>
  )
}
