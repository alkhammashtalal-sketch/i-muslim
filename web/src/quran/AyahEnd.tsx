import type { ReactNode } from 'react'
import { lastWordAt, waqfTied } from './waqf'

/** An ayah's text exactly as stored, with its marker kept on the line of the last word: the last word, a no-break
 *  space and the marker never wrap apart (command 14). `hidden`: the words are not read by VoiceOver (the reading,
 *  add-on 0072-add66: the ayah is its marker's label, «آية ٥ من سورة …»; no machine voice reads the Quran).
 *  The space before the last word is a node of its own, not the end of the words before it: on the iPhone (WebKit) a
 *  justified line gives no width to a space that ends its first piece of right-to-left text, so a line with an ayah's end
 *  in it began 3 to 12 px inside the margin, that gap tight (reader-1224). A pause mark stays with its word (waqf.tsx). */
export function AyahEnd({ text, children, hidden }: { text: string; children: ReactNode; hidden?: boolean }) {
  const body = text.trimEnd()
  const at = lastWordAt(body)
  const head = body.slice(0, Math.max(at - 1, 0))
  const last = body.slice(at)
  return (
    <>
      {hidden ? head && <span aria-hidden="true">{waqfTied(head)}</span> : waqfTied(head)}
      {at > 0 && ' '}
      <span className="ayah-end">
        {hidden ? <span aria-hidden="true">{last}</span> : last}
        {'\u00A0'}
        {children}
      </span>
    </>
  )
}
