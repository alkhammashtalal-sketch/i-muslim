/** One row of rules-screens-1225-known.json: a finding of the rules' walk known and answered, with its reason. `most`: of what is cut,
 *  no more than so many px; of a word off its frame's middle, no more than so many between its two sides. */
export type Known = { kind: string; page?: string; style?: string; has: string; most?: number; why: string }

/** Whether the row answers this finding. It lets off what it names, and nothing that only stands beside it: of a card in a card, the card
 *  inside (the outer one's name follows « inside »: any card in a hadith's box was let off by the box's own row); of two controls or two
 *  texts too near, both of the kind it names (a day by a day, not a day by the month's arrow). Pure: worker/test/rules-known-1226.test.ts. */
export function letsOff(k: Known, page: string, style: string, f: string): boolean {
  if (!f.startsWith(k.kind) || (k.page && k.page !== page) || (k.style && k.style !== style)) return false
  if (k.most !== undefined) {
    const off = /: (?:above\/under|start\/end) (-?[\d.]+)\/(-?[\d.]+) px in /.exec(f)
    const far = off ? Math.abs(Number(off[1]) - Number(off[2])) : Number(/ cut ([\d.]+) px /.exec(f)?.[1])
    if (!(far <= k.most)) return false
  }
  const own = k.kind === 'card: ' ? `${f.split('» inside ')[0]}»` : f
  const sides = k.kind === 'glue: ' || k.kind === 'near: ' ? 2 : 1
  return own.split(k.has).length > sides
}
