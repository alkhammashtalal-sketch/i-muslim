import type { Page } from '@playwright/test'

/** The words of the adhkar's tiles that stand on two lines: `out` what is wrong (parted where there is no hyphen, or though the word is narrower
 *  than its column), `n` how many were parted at their place (theme/adhkar/tile-words.tsx). */
export function partedWords(page: Page): Promise<{ out: string[]; n: number }> {
  return page.evaluate(() => {
    const out: string[] = []
    const range = document.createRange()
    let n = 0
    for (const t of document.querySelectorAll<HTMLElement>('.ai-grid .ai-tile-t')) {
      const column = t.parentElement!.clientWidth
      const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT)
      for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
        const box = (i: number) => (range.setStart(node!, i), range.setEnd(node!, i + 1), range.getBoundingClientRect())
        for (const m of node.data.matchAll(/[^\s/]{2,}/g)) {
          const word = m[0].replace(/\u00ad/g, '')
          let wide = 0
          let line = box(m.index).top
          for (let i = m.index; i < m.index + m[0].length; i++) {
            if (node.data[i] === '\u00ad') continue
            const b = box(i)
            wide += b.width
            if (b.top < line + 4) continue
            line = b.top
            if (/[\u00ad-]/.test(node.data[i - 1])) n++
            else out.push(`«${node.data.slice(m.index, i)} | ${node.data.slice(i, m.index + m[0].length)}»`)
          }
          if (line > box(m.index).top + 4 && !word.includes('-') && wide < column - 1) out.push(`«${word}» parted, ${wide.toFixed(1)} in ${column}`)
        }
      }
    }
    return { out, n }
  })
}
