// Builds the site's live card (site/live/date-card.ts and its CSS) into site/public/assets/live.js and live.css: one
// small script with no imports at run time, from the app's own modules. Run from web/, where vite is installed:
//   cd web && npx vite build -c ../site/live/vite.config.mjs
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export default {
  root: here,
  publicDir: false,
  // corner-fit.ts's hook, the app's interface languages, the reciters' list and what reads the phone's storage stay out (stubs/, each
  // explained there).
  resolve: { alias: [{ find: /^react$/, replacement: path.join(here, 'stubs/react.ts') }, { find: /^(\.\.\/)+i18n$/, replacement: path.join(here, 'stubs/i18n.ts') }, { find: /^(\.\.\/)+config\/recitation-more\.json$/, replacement: path.join(here, 'stubs/recitation-more.json') }, { find: /^(\.\.\/)+daily\/(location|store)$/, replacement: path.join(here, 'stubs/no-place.ts') }] },
  logLevel: 'warn',
  build: {
    outDir: path.join(here, '../public/assets'),
    emptyOutDir: false,
    target: 'es2020',
    minify: true,
    cssCodeSplit: false,
    lib: { entry: path.join(here, 'entry.ts'), formats: ['iife'], name: 'MuslimLive', fileName: () => 'live.js', cssFileName: 'live' },
  },
}
