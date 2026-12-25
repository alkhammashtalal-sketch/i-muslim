// «حبر»'s style sheets and its font, in one lazy chunk (theme/ink-runtime.ts loads it the first time the reader's style
// is «حبر», never before): the tokens (tokens-ink.css), the shared components (ink-components.css), and Markazi
// Text 400/500/600 from its Arabic subset (@fontsource/markazi-text 5.3.1, SIL OFL 1.1, self-hosted; its licence text
// beside it in ./fonts/OFL-markazi-text.txt), held to the Arabic letters (./fonts/markazi.css); and the dress of the Quran's
// reading and of the sheets over it, whose elements are the same in both looks (./reader/read-ink.css, sheets-ink.css), so that a
// sura opens in it at once. Off the flag this module is in no build.
import './fonts/markazi.css'
import './tokens-ink.css'
import './ink-components.css'
import './reader/read-ink.css'
import './reader/sheets-ink.css'

export const INK_STYLES_LOADED = true
