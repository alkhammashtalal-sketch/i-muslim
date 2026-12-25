// What counts as a reciter's name in mp3quran's lists (scripts/ingest/reciter-names.mjs, worker/test/reciters-1.3.test.ts).
// Its list of a language is not always a list of names. Seen in the lists kept here (25 December 2026):
//  - a page's search words in the name's place: fr 70, ru 256 and 259, ur 1 («…,MP3,…,عبدالرشید,صوفی», another reciter);
//  - a slip of the keys inside the name: pt 127 «Ra1d», id 97 «syuwai;iy»;
//  - in Urdu and Persian, the name's meaning put into the language by a machine: Bandar Balilah became «رات کو بندر»,
//    which an Urdu reader reads as «a monkey at night», and «بندر در شب», «a port at night».
// Nothing is spelled by us: such a row is left, and the reciter keeps a name mp3quran itself gives (its Arabic one where
// the language is written in Arabic letters, else its English one).

/** The spaces and the full stop a row was typed with, not part of the name. */
export const cleanName = (n) => String(n ?? '').replace(/[\s\u00a0]+/g, ' ').replace(/[\s.۔]+$/, '').trim()

/** Letters, their marks, and what joins the parts of a name; never a list of words, a digit or a stray sign. */
export const isName = (n) => !!n && /^[\p{L}\p{M}\u200c\u200d '’‘ʼʻ`.·\-–]+$/u.test(n) && !/MP3/i.test(n)

/** A name in Cyrillic letters (one stray Latin letter as mp3quran typed it is kept). */
export const isCyrillicName = (n) => isName(n) && (n.match(/[\u0400-\u04FF]/g) ?? []).length > (n.match(/[A-Za-z]/g) ?? []).length

// The two languages of mp3quran's lists written in Arabic letters. A row there is the name only when every word of
// mp3quran's Arabic name is in it: the letters' shapes in the two scripts, «ال» and the marks aside, and the father's
// name it may add allowed.
export const ARABIC_LETTERS = ['ur', 'fa']
const SAID_BEFORE = new Set(['بن', 'شيخ'])
const letters = (n) =>
  cleanName(n)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/\u200c/g, ' ')
    .replace(/[ىیي]/g, 'ي')
    .replace(/[کك]/g, 'ك')
    .replace(/[ہھهةۃۀە]/g, 'ه')
    .replace(/[أإآٱا]/g, 'ا')
    .replace(/[ئؤء]/g, '')
    .replace(/ں/g, 'ن')
    .replace(/(^| )عبد +ال/g, '$1عبدال') // «عبد الباسط» and «عبدالباسط» are one name
const words = (n) => letters(n).split(' ').map((w) => w.replace(/^ال(?=.{2})/, '')).filter((w) => w && !SAID_BEFORE.has(w))
export const sameArabicName = (n, ar) => {
  const a = words(ar)
  const b = words(n)
  return a.join('') === b.join('') || a.every((w) => b.includes(w))
}
