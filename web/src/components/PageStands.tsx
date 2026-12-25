import { Component, type ReactNode } from 'react'
import { INTERFACE_LANGS, langDir, langTag, type Lang } from '../../../shared/langs'
import { activateWorld, applyRoot } from '../anylang/overlay'
import { I18nContext, STRINGS } from '../i18n'
import { launchReady } from '../native/launch'
import { sayDrawn } from '../native/page-resume'
import { isNative } from '../native/platform'
import { EVENT } from '../quran/route'
import { initialLang, initialWorld } from '../settings'
import { ErrorCard } from './ErrorCard'

const said = (e: unknown) => (e instanceof Error ? e.message : String(e))
/** A part's own file that could not be had, in the browsers' words (Chrome, Safari, Firefox) and Vite's for its style sheet: a line that
 *  drops on a first visit to the web app, or a page left open while a release replaced its files. The phones read their own copy. */
export const lostFile = (e: unknown): boolean => /dynamically imported module|module script|preload CSS/i.test(said(e))
/** Its address, where the words hold it. Safari's do not, and need not: a file gone with a release has other words there («'text/html' is
 *  not a valid JavaScript MIME type»). */
const fileOf = (e: unknown) => said(e).match(/(?:https?:\/\/[^\s/]+)?\/[^\s'"]+\.(?:js|css)\b/)?.[0]

type Code = 'network' | 'server'
/** «تعذّر الاتصال» only where it is so: asked at the lost file's own address, the file itself answers, or nothing does, where the line had
 *  dropped; the app's page in its place (worker/wrangler.jsonc, not_found_handling) where a release took it away. Two seconds at the most. */
const lineOrOurs = (file: string): Promise<Code> =>
  Promise.race([
    fetch(file, { method: 'HEAD', cache: 'no-store' }).then((r): Code => (/javascript|css/.test(r.headers.get('content-type') ?? '') ? 'network' : 'server')),
    new Promise<Code>((ok) => setTimeout(ok, 2000, 'network')),
  ]).catch(() => 'network')

/** The language in use: the root's, where the app writes it at every change (App.tsx), else the one it opens in. (A link's `?lang=` stays
 *  in the address after another was chosen.) */
const langNow = (): Lang => {
  const root = globalThis.document?.documentElement
  return (root?.dataset?.font && INTERFACE_LANGS.find((l) => langTag(l) === root.lang)) || initialLang()
}

/** Back, a changed address, and the app's own way to a page (a notification's press). */
const MOVES = ['popstate', 'hashchange', EVENT]
type State = { fell: boolean; why?: unknown; code?: Code }
const STANDS: State = { fell: false, why: undefined, code: undefined }

/** The whole app's last stand. A screen whose file cannot be had, or that fails while it is drawn, takes React's whole tree with it,
 *  and the person was left with an empty page and no word. In its place one calm card, the one an answer has in the same case
 *  (ErrorCard.tsx: no connection, or a fault of ours), in the language in use; its button opens the same page anew, and any way to
 *  another page opens that one. */
export class PageStands extends Component<{ children: ReactNode }, State> {
  state = STANDS
  static getDerivedStateFromError(why: unknown): State {
    return { fell: true, why, code: isNative() || !lostFile(why) ? 'server' : fileOf(why) ? undefined : 'network' }
  }
  componentDidCatch(why: unknown) {
    // fallen before its first drawing, the page is still in index.html's Arabic, right to left
    const root = document.documentElement
    if (!root.dataset.font) applyRoot(root, activateWorld(initialWorld()), { tag: langTag(initialLang()), dir: langDir(initialLang()) })
    // the launch screen gives way to it (native/launch.ts), and the cover of a page that ended (page-resume.ts), should it fall before
    // the first screen
    launchReady()
    if (isNative()) sayDrawn()
    // React tells a fault that was caught to the console alone: said to the page too, as before this card, for the checks that listen
    if (typeof reportError === 'function') reportError(why)
    const file = fileOf(why)
    if (!this.state.code && file) void lineOrOurs(file).then((code) => this.setState((s) => (s.why === why ? { code } : null)))
  }
  componentDidMount() {
    for (const m of MOVES) window.addEventListener(m, this.again)
  }
  componentWillUnmount() {
    for (const m of MOVES) window.removeEventListener(m, this.again)
  }
  /** Fallen, and the address another now: the app anew, on that page. */
  again = () => {
    if (this.state.fell) this.setState(STANDS)
  }
  render() {
    const { fell, code } = this.state
    if (!fell) return this.props.children
    const lang = langNow()
    return (
      <I18nContext.Provider value={{ lang, t: STRINGS[lang], content: lang }}>
        <main data-testid="page-stands" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
          {code && <ErrorCard code={code} onRetry={() => window.location.reload()} />}
        </main>
      </I18nContext.Provider>
    )
  }
}
