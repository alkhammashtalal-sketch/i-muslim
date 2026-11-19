// How a world language is drawn (add-on 0072-add181 §3: «بخطها وأرقامها واتجاهها، وفحص كسر النص»): from its entry in
// shared/world-langs.json, the root's lang, direction, digits and two marks the style sheet reads (anylang.css):
//   data-anylang-script  the script (ISO 15924), for the font rule: a script IBM Plex Sans Arabic and the system's own
//                        UI font (system-ui) do not both draw reaches the system's fonts through `sans-serif`, as the
//                        add60 languages do (styles/fonts-add60.css; system-ui draws LastResort boxes for them in iOS's
//                        web view, relay/w1/0072-store/screenshots/bnhi-tofu-cause.md);
//   data-anylang-nospace a script written without spaces between words (Thai, Lao, Khmer, Myanmar, Tibetan, Chinese,
//                        Japanese): a long line may break inside a word, so no text runs out of its box.
// Pure: checked by worker/test/anylang-layout-1.3.test.ts.
import type { WorldLang } from '../../../shared/world-langs'

/** Scripts the interface font stack (IBM Plex Sans Arabic, then system-ui) draws as it is. */
export const DRAWN_BY_UI_STACK: ReadonlySet<string> = new Set(['Latn', 'Arab', 'Cyrl', 'Grek'])
/** Scripts written without spaces between words. */
export const NO_SPACES: ReadonlySet<string> = new Set(['Thai', 'Laoo', 'Khmr', 'Mymr', 'Tibt', 'Hans', 'Hant', 'Jpan'])
const RTL: ReadonlySet<string> = new Set(['Arab', 'Hebr', 'Thaa', 'Nkoo', 'Syrc', 'Adlm', 'Rohg'])

export type Layout = { tag: string; dir: 'rtl' | 'ltr'; numbering: string; script: string; systemFont: boolean; noSpaces: boolean }

export function layoutOf(w: Pick<WorldLang, 'tag' | 'dir' | 'numbering' | 'script'>): Layout {
  return {
    tag: w.tag,
    // the direction follows the script, whatever the entry says
    dir: RTL.has(w.script) ? 'rtl' : 'ltr',
    numbering: w.numbering || 'latn',
    script: w.script,
    systemFont: !DRAWN_BY_UI_STACK.has(w.script),
    noSpaces: NO_SPACES.has(w.script),
  }
}

/** The root's attributes for a layout (null: none, the 32's own). */
export function rootAttrs(l: Layout | null): Record<string, string | null> {
  return {
    'data-anylang-script': l ? l.script : null,
    'data-anylang-font': l?.systemFont ? 'system' : null,
    'data-anylang-nospace': l?.noSpaces ? '' : null,
  }
}
