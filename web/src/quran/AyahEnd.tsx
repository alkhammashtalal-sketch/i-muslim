import type { ReactNode } from 'react'

/** An ayah's text exactly as stored, with its marker kept on the line of the last word: the last word, a no-break
 *  space and the marker never wrap apart (command 14). `hidden`: the words are not read by VoiceOver (the reading,
 *  add-on 0072-add66: the ayah is its marker's label, «آية ٥ من سورة …»; no machine voice reads the Quran).
 *  The space before the last word is a node of its own, not the end of the words before it: on the iPhone (WebKit) a
 *  justified line gives no width to a space that ends its first piece of right-to-left text, so a line with an ayah's end
 *  in it began 3 to 12 px inside the margin, that gap tight (reader-1224). */
export function AyahEnd({ text, children, hidden }: { text: string; children: ReactNode; hidden?: boolean }) {
  const body = text.trimEnd()
  const i = body.lastIndexOf(' ')
  const head = body.slice(0, Math.max(i, 0))
  const last = body.slice(i + 1)
  return (
    <>
      {hidden ? head && <span aria-hidden="true">{head}</span> : head}
      {i >= 0 && ' '}
      <span className="ayah-end">
        {hidden ? <span aria-hidden="true">{last}</span> : last}
        {'\u00A0'}
        {children}
      </span>
    </>
  )
}
