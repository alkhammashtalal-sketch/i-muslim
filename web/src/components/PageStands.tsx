import { Component, type ReactNode } from 'react'
import { I18nContext, STRINGS } from '../i18n'
import { launchReady } from '../native/launch'
import { initialLang } from '../settings'
import { ErrorCard } from './ErrorCard'

/** A part's own file that could not be had, in the browsers' words (Chrome, Safari, Firefox) and Vite's for its style sheet: a line that
 *  drops on a first visit to the web app, or a page left open while a release replaced its files. The phones read their own copy. */
export const lostFile = (e: unknown): boolean => /dynamically imported module|module script|preload CSS/i.test(e instanceof Error ? e.message : String(e))

/** The whole app's last stand. A screen whose file cannot be had, or that fails while it is drawn, takes React's whole tree with it,
 *  and the person was left with an empty page and no word. In its place one calm card, the one an answer has in the same case
 *  (ErrorCard.tsx: no connection, or a fault of ours), in the language in use; its button opens the same page anew. */
export class PageStands extends Component<{ children: ReactNode }, { fell: boolean; why?: unknown }> {
  state: { fell: boolean; why?: unknown } = { fell: false }
  static getDerivedStateFromError(why: unknown) {
    return { fell: true, why }
  }
  componentDidCatch() {
    // the launch screen gives way to it (native/launch.ts), should it fall before the first screen
    launchReady()
  }
  render() {
    if (!this.state.fell) return this.props.children
    const lang = initialLang()
    return (
      <I18nContext.Provider value={{ lang, t: STRINGS[lang], content: lang }}>
        <main data-testid="page-stands" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
          <ErrorCard code={lostFile(this.state.why) ? 'network' : 'server'} onRetry={() => window.location.reload()} />
        </main>
      </I18nContext.Provider>
    )
  }
}
