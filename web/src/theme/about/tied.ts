import { cloneElement, isValidElement, type ReactNode } from 'react'

/** An opening's paragraph with its last two words held together, so that its last line is never one word («يومك.»): at a large text its
 *  lines are more than an engine makes even (`text-wrap: balance`), and an old one makes none. */
export const tied = (p: ReactNode): ReactNode => {
  if (!isValidElement<{ children?: ReactNode }>(p) || typeof p.props.children !== 'string') return p
  return cloneElement(p, undefined, p.props.children.replace(/ (\S+)\s*$/, '\u00a0$1'))
}
