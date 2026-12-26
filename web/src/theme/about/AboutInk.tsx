// «عن التطبيق» in «حبر» (rest/ink/ink-about.png; rest-ink.md «عن التطبيق والمصادر»; all-pages-1224.md: the headpiece and the
// divider, «شارك التطبيق»), read only in a build with VITE_THEME_INK=on and only when the reader's style is «حبر». The page is
// its own (components/About.tsx), handed here whole, word for word: its title, the machine-translation mark and its opening in
// the headpiece, the divider, then its sections between hairlines. The app's bar gives way to the page's head: «back» as that
// bar's own, and its settings (whose first row is the language). What is new is a button the app has on its home alone:
// «شارك تطبيق مسلم», its words and its share sheet (native/share.ts).
import { useState, type ReactNode } from 'react'
import { IconSliders } from '../../components/Icons'
import { useI18n } from '../../i18n'
import { shareApp } from '../../native/share'
import { HOME_CARDS } from '../../v2/home/yourday/strings'
import { InkButton, InkDivider, InkHeadpiece, InkIconButton, InkMarks, InkPage, useWholeShell } from '../kit'
import { tied } from './tied'
import './about-ink.css'

export default function AboutInk({ title, children }: { title: string; children: ReactNode }) {
  const { lang, t } = useI18n()
  const H = HOME_CARDS[lang]
  const [said, setSaid] = useState('')
  useWholeShell()
  // the page's own order: its title, its mark, its opening; the rest under the divider
  const all = children as ReactNode[]
  const share = async () => {
    const { shared, text } = await shareApp(H.shareApp, H.shareInvite)
    if (shared === 'shared') return
    try {
      await navigator.clipboard.writeText(text)
      setSaid(H.copied)
      window.setTimeout(() => setSaid(''), 2500)
    } catch {
      // the clipboard refused: nothing more to do
    }
  }
  return (
    <InkPage
      title={title}
      testId="about-ink"
      className="abi"
      onBack={() => {
        location.hash = ''
      }}
      end={
        <InkIconButton label={t.settings} aria-haspopup="dialog" onClick={() => document.querySelector<HTMLElement>('.column > .topbar .v2-actions > button:last-child')?.click()}>
          <IconSliders />
        </InkIconButton>
      }
    >
      <InkHeadpiece>
        <div className="abi-top ik-opening">
          {all[0]}
          {all[1]}
          {tied(all[2])}
        </div>
      </InkHeadpiece>
      <InkDivider />
      <InkMarks of="section > h2" className="abi-page">
        {all.slice(3)}
      </InkMarks>
      <p className="abi-share">
        <InkButton kind="line" gold onClick={() => void share()} testId="about-share-app">
          {H.shareApp}
        </InkButton>
      </p>
      <p className="abi-said" aria-live="polite">
        {said}
      </p>
    </InkPage>
  )
}
