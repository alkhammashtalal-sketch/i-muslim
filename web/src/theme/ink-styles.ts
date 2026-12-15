// «حبر»'s style sheets and its font, in one lazy chunk (theme/ink-runtime.ts loads it the first time the reader's style
// is «حبر», never before): the tokens (styles/tokens-ink.css), the shared components (ink-components.css), and Markazi
// Text 400/500/600 from its Arabic subset (@fontsource/markazi-text 5.3.1, SIL OFL 1.1, self-hosted; its licence text
// beside it in ./fonts/OFL-markazi-text.txt). Off the flag this module is in no build.
import '@fontsource/markazi-text/arabic-400.css'
import '@fontsource/markazi-text/arabic-500.css'
import '@fontsource/markazi-text/arabic-600.css'
import '../styles/tokens-ink.css'
import './ink-components.css'

export const INK_STYLES_LOADED = true
