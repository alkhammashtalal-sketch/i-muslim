// Whether a hadith's title is words of its own text. HadeethEnc's titles mostly are the text's main sentence, so on the pages of the
// seasons and the two Eids each hadith was read twice, a bold title and then the same words (the content critic, 24 December).

/** The words alone: the marks over and under the letters, the hamza's seats, the points and the letters' case aside. */
const words = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}|\u0640/gu, '')
    .replace(/\u0671/g, '\u0627')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Pure; whole words only. */
export function titleInText(title: string | null | undefined, text: string): boolean {
  const t = words(title ?? '')
  return !!t && ` ${words(text)} `.includes(` ${t} `)
}
