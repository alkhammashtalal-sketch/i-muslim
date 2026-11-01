import type { ReactNode } from 'react'

/** An ayah's text exactly as stored, with its marker kept on the line of the last word: the last word, a no-break
 *  space and the marker never wrap apart (command 14). `hidden`: the words are not read by VoiceOver (the reading,
 *  add-on 0072-add66: the ayah is its marker's label, «آية ٥ من سورة …»; no machine voice reads the Quran). */
export function AyahEnd({ text, children, hidden }: { text: string; children: ReactNode; hidden?: boolean }) {
  const body = text.trimEnd()
  const i = body.lastIndexOf(' ')
  const head = i < 0 ? '' : body.slice(0, i + 1)
  const last = body.slice(i + 1)
  return (
    <>
      {hidden ? head && <span aria-hidden="true">{head}</span> : head}
      <span className="ayah-end">
        {hidden ? <span aria-hidden="true">{last}</span> : last}
        {'\u00A0'}
        {children}
      </span>
    </>
  )
}
