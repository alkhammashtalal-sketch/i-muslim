// The size of what loads before the first screen, and of what the phone apps carry (add-on 0072-add160 §ب12,
// docs/PERFORMANCE.md). Builds the web app, the iPhone app's and the Android app's web parts with web/vite.config.ts into
// a temporary folder (never web/dist), and prints one JSON object. worker/test/budget-0072-add160.test.ts holds the
// numbers under their budget.
//   cd web && node scripts/size-report.mjs [--public] [--offline]
//     --public    copy public/ as the builds do (the native builds then drop what the apps do not carry): `assets` is
//                 the whole folder the app packages
//     --offline   and the app's offline copy (scripts/native-offline-gen.ts; needs data/processed)
// For each build: `main` the app's own code before the first screen (the web entry, or the native main chunk), `boot`
// every script read before the first screen, `css` the first screen's style sheet (raw and gzip bytes), `cssOrder` its
// style sheets' modules in their order, `assets` the bytes of the whole folder, and `undrawn` where the build still has
// or names a picture that leaves the two apps (vite.config.ts UNDRAWN_ART): «file: the words before the name», and for a name kept in
// a constant whether anything that runs asks for it: «never asked for» when its one use stands behind a function that
// returns false in this build. `ink`: the files of the second look (src/theme/) this build carries: none while its switch is off; `v2`: how many
// of the first look's the same count finds, so an empty `ink` is an answer.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { build, runnerImport } from 'vite'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const withPublic = process.argv.includes('--public')
const withOffline = process.argv.includes('--offline')
const gz = (b) => zlib.gzipSync(b, { level: 9 }).length
// stdout carries the report alone: what the builds and the offline copy print goes to stderr.
console.log = (...a) => console.error(...a)

function folderBytes(dir) {
  let n = 0
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    n += e.isDirectory() ? folderBytes(p) : fs.statSync(p).size
  }
  return n
}

const UNDRAWN = JSON.parse(fs.readFileSync(path.join(web, 'vite.config.ts'), 'utf8').match(/const UNDRAWN_ART = (\[[^\]]*\])/)[1].replaceAll("'", '"'))
/** The address at `i` of the built script `s` is a constant whose every use is «off() ? load(it) : …», `off` returning
 *  false there (the share cards' switch of the development server, v2/cards/draw.ts useB4). */
function neverAsked(s, i) {
  const name = s.slice(Math.max(0, i - 60), i).match(/[\s,;]([\w$]+)=["'`]\/art\/$/)?.[1]?.replace(/\$/g, '\\$')
  if (!name) return false
  // as code reads it, never the same letters in a text of the chunk (a table of code points has «ya 116»)
  const uses = [...s.matchAll(new RegExp(`(?:[(=:[?&|!{+]|return |typeof |,(?=${name}[,)\\]}]))${name}(?![\\w$])`, 'g'))]
  const held = [...s.matchAll(new RegExp(`(?<![\\w$.])([\\w$]+)\\(\\)\\?[\\w$]+\\(${name}\\):`, 'g'))].map((m) => m[1])
  return uses.length === 1 && held.length === 1 && s.includes(`function ${held[0]}(){return!1}`)
}
function undrawnIn(dir, rel = '') {
  const found = []
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const p = path.posix.join(rel, e.name)
    if (e.isDirectory()) found.push(...undrawnIn(dir, p))
    else if (UNDRAWN.includes(e.name)) found.push(`${p}: the file itself`)
    else if (/\.(m?js|css|html|json|webmanifest|svg)$/.test(e.name)) {
      const s = fs.readFileSync(path.join(dir, p), 'utf8')
      for (const u of UNDRAWN)
        for (let i = s.indexOf(u); i >= 0; i = s.indexOf(u, i + 1)) found.push(`${p.replace(/-[\w-]{8}(\.\w+)$/, '$1')}: ${neverAsked(s, i) ? 'never asked for' : s.slice(Math.max(0, i - 14), i)}`)
    }
  }
  return found
}

/** What loads before the first screen: index.html's script, style sheets and preloads, the native entry's preload list
 *  for main.tsx, and every script they import statically. */
function bootSet(dir) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
  const read = (rel) => fs.readFileSync(path.join(dir, rel))
  const entry = html.match(/<script type="module" crossorigin src="\/(assets\/index-[^"]+\.js)"/)[1]
  const files = [entry]
  for (const m of html.matchAll(/<link rel="(?:modulepreload|stylesheet)" crossorigin href="\/([^"]+)"/g)) files.push(m[1])
  const native = html.includes('http-equiv="Content-Security-Policy"')
  let main = entry
  if (native) {
    const ej = read(entry).toString('utf8')
    const list = JSON.parse(ej.match(/m\.f=(\[[^\]]*\])/)?.[1] ?? '[]')
    for (const m of ej.matchAll(/import\([`"']\.\/([^`"']+)[`"']\)[^,]*,__vite__mapDeps\(\[([\d,]+)\]\)/g)) {
      if (!/(^|-)main-[\w-]+\.js$/.test(m[1])) continue
      main = `assets/${m[1]}`
      for (const i of m[2].split(',')) files.push(list[Number(i)])
    }
  }
  const boot = new Set(files)
  const queue = files.filter((f) => f.endsWith('.js'))
  while (queue.length) {
    const s = read(queue.shift()).toString('utf8')
    for (const m of s.matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([^"']+\.js)["']/g)) {
      const r = `assets/${m[1]}`
      if (!boot.has(r)) boot.add(r), queue.push(r)
    }
  }
  const sum = (fs_) => fs_.reduce((a, f) => ((a.raw += read(f).length), (a.gzip += gz(read(f))), a), { raw: 0, gzip: 0 })
  const css = [...boot].filter((f) => f.endsWith('.css'))
  return { main: { file: main, ...sum([main]) }, boot: { files: [...boot].filter((f) => f.endsWith('.js')).length, ...sum([...boot].filter((f) => f.endsWith('.js'))) }, css: { files: css, ...sum(css) } }
}

async function one(name, mode, env) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), `muslim-size-${name}-`))
  const before = { ...process.env }
  Object.assign(process.env, env)
  const cssOf = new Map()
  const ink = new Set()
  const v2 = new Set()
  try {
    await build({
      configFile: path.join(web, 'vite.config.ts'),
      root: web,
      mode,
      logLevel: 'error',
      build: { outDir: out, emptyOutDir: true, copyPublicDir: withPublic },
      plugins: [
        {
          name: 'size-report-css-order',
          generateBundle(_o, bundle) {
            for (const c of Object.values(bundle)) {
              if (c.type !== 'chunk') continue
              // a style sheet is written apart, so its module has no length here; a script left out whole has none either
              for (const [m, { renderedLength }] of Object.entries(c.modules)) {
                const rel = path.relative(web, m).split(path.sep).join('/')
                if (renderedLength > 0 || /\.css($|\?)/.test(rel)) (rel.startsWith('src/theme/') ? ink : rel.startsWith('src/v2/') ? v2 : null)?.add(rel)
              }
              const mods = c.moduleIds.filter((m) => /\.css($|\?)/.test(m)).map((m) => path.relative(web, m).split(path.sep).join('/').replace(/^.*node_modules\//, ''))
              for (const f of c.viteMetadata?.importedCss ?? []) cssOf.set(f, mods)
            }
          },
        },
      ],
    })
    if (withOffline && mode === 'native' && fs.existsSync(path.join(web, '../data/processed'))) {
      const { module } = await runnerImport(path.join(web, 'scripts/native-offline-gen.ts'), { configFile: false, root: web, logLevel: 'error' })
      await module.generate(path.join(out, 'offline'))
    }
    const b = bootSet(out)
    return { ...b, cssOrder: b.css.files.flatMap((f) => cssOf.get(f) ?? []), assets: folderBytes(out), undrawn: undrawnIn(out), ink: [...ink].sort(), v2: v2.size, offline: fs.existsSync(path.join(out, 'offline')) }
  } finally {
    for (const k of Object.keys(env)) if (k in before) process.env[k] = before[k]
    else delete process.env[k]
    fs.rmSync(out, { recursive: true, force: true })
  }
}

const report = {
  web: await one('web', 'production', {}),
  ios: await one('ios', 'native', {}),
  android: await one('android', 'native', { MUSLIM_NATIVE_PLATFORM: 'android' }),
}
process.stdout.write(JSON.stringify(report, null, 1) + '\n')
