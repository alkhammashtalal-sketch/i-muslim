import { useState } from 'react'

/** A piece's picture as it comes: until it has come whole its piece is not seen (`is-coming`, ornament.css), and where it
 *  cannot come (no connection, a file gone with an old release) the piece goes with all that is drawn beside it, the
 *  frame's rules too: never a broken picture, never a rule over the words. */
export function usePicture() {
  const [state, set] = useState<'coming' | 'here' | 'gone'>('coming')
  return { gone: state === 'gone', seen: state === 'here' ? '' : ' is-coming', on: { onLoad: () => set('here'), onError: () => set('gone') } }
}
