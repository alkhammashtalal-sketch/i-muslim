// «الترجمة قيد التنفيذ» (add-on 0072-add241 §1, laid out by add-on 0072-add243 §1): above an Arabic explanation that
// stands in because the reader's language has no translation of it yet, one quiet line in the interface language, and
// under it one quiet row:
//   1. «ترجمة فورية»: the slot of instant-slot.ts, empty until another part registers it (it draws nothing where the
//      device cannot translate the pair);
//   2. «ما فهمت؟»: a secondary button that opens «اسأل» with the question drafted in the box (App.tsx's
//      `muslim:ask-draft`, as the adhkar's ayah sheet does): the reader reads it and sends it, under «اسأل»'s own rules;
//   3. «راسلنا»: a small text link that opens the device's own mail app (mailto:) to the support address, the language,
//      the type and the id in the subject. The reader writes and sends the mail; the app sends nothing and calls no server.
// No mail app: in the iOS/Android app, @capacitor/app-launcher (the app's way out, as native/maps.ts) says it could not
// open; in a browser, the page neither hid nor lost focus after the press. Then the address is copied and a short line
// says so, the address beside it so it can be read even where copying is refused.
// Only for explanations (the four PendingType values): never on an ayah or a hadith's own words.
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react'
import { useI18n } from '../../i18n'
import { isNative } from '../../native/platform'
import { ASK_DRAFT_EVENT, askDraft, mailtoHref, SUPPORT_EMAIL, type PendingType } from './pending-model'
import { instantSlot, onInstantSlot } from './instant-slot'
import { PENDING_TR } from './strings'
import './pending.css'

/** `id`: the verse (sura:aya), the hadith's number, or `<name number>.<part>`, as the mail's subject carries it.
 *  `askRef`: the reference «ما فهمت؟» writes in the question (the verse, the hadith's number, the Name); `id` if none.
 *  `text`: the Arabic text that stands in, for the «ترجمة فورية» slot (no slot without it). */
export function PendingTranslation({ type, id, askRef, text }: { type: PendingType; id: string; askRef?: string; text?: string }) {
  const { lang, content } = useI18n()
  const s = PENDING_TR[lang] ?? PENDING_TR.en
  const href = mailtoHref(content, type, id, s.mailBody)
  const Instant = useSyncExternalStore(onInstantSlot, instantSlot, instantSlot)
  const [toast, setToast] = useState<'copied' | 'address' | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), [])

  const copyAddress = async () => {
    let ok = false
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL)
      ok = true
    } catch {
      // copying refused: the address is shown to be read
    }
    setToast(ok ? 'copied' : 'address')
    timers.current.push(window.setTimeout(() => setToast(null), 4000))
  }

  const onMail = (e: MouseEvent<HTMLAnchorElement>) => {
    if (isNative()) {
      e.preventDefault()
      void (async () => {
        try {
          const { AppLauncher } = await import('@capacitor/app-launcher')
          const r = await AppLauncher.openUrl({ url: href })
          if (!r.completed) await copyAddress()
        } catch {
          await copyAddress()
        }
      })()
      return
    }
    // The browser follows the link; if no mail app took it, the page keeps its focus and stays shown.
    let left = false
    const away = () => {
      left = true
    }
    window.addEventListener('blur', away, { once: true })
    document.addEventListener('visibilitychange', away, { once: true })
    timers.current.push(
      window.setTimeout(() => {
        window.removeEventListener('blur', away)
        document.removeEventListener('visibilitychange', away)
        if (!left && document.visibilityState === 'visible' && document.hasFocus()) void copyAddress()
      }, 1500),
    )
  }

  const onUnclear = () => window.dispatchEvent(new CustomEvent(ASK_DRAFT_EVENT, { detail: { text: askDraft(s, type, askRef ?? id) } }))

  return (
    <div className="pt-box" data-testid="pending-translation" data-type={type}>
      <p className="pt-note" role="note">
        {s.note}
      </p>
      <div className="pt-row">
        {Instant && text ? <Instant type={type} id={id} text={text} lang={lang} content={content} /> : null}
        <button type="button" className="pt-unclear" onClick={onUnclear} aria-label={s.unclearLabel} data-testid="pending-unclear">
          {s.unclear}
        </button>
        <a className="pt-mail" href={href} onClick={onMail} aria-label={s.mailLabel} data-testid="pending-mail">
          {s.mail}
        </a>
      </div>
      {/* Always there, empty until needed, so a screen reader hears the line when it appears. */}
      <p className="pt-toast" role="status">
        {toast && (
          <>
            {toast === 'copied' && <>{s.copied} · </>}
            <bdi dir="ltr" lang="en">
              {SUPPORT_EMAIL}
            </bdi>
          </>
        )}
      </p>
    </div>
  )
}
