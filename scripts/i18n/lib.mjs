// The interface strings of every language, found by reading the sources (add-on 0072-add152 §3 أ3): the shared engine of
// scripts/i18n/inventory.mjs (lists them) and scripts/i18n/apply.mjs (writes reviewed texts back by id).
//
// Where strings live, and how each is found (no list of modules to keep in step: every file is read):
//   - TS/TSX/JS/MJS under web/src, worker/src and shared, and JSON under web/src, worker/src/config and data/*.json:
//     a «language map» is an object literal with the key `ar` or `en` and at least one more of the ten codes, every
//     other key being one of them too (`{ ar: '…', en: '…', ur: machine({…}) }`, or `{ ar, en, ur }` whose names are
//     consts of the same file). A language's value is followed through consts, `as`/`satisfies`, and calls such as
//     `machine({...})` (an object argument is the language's own keys; an identifier argument is the base it falls back
//     to). Its strings are the leaves: string literals, templates, and the lettered string literals inside functions
//     (path `~n`, in source order).
//   - web/src/i18n/<code>.ts: one file per language, map «i18n».
//   - web/android/app/src/main/res/values{,-xx}/*.xml (values = Arabic, values-in = Indonesian): <string name>.
//   - web/ios/App/App/<code>.lproj/*.strings (Base = English): read only (apply refuses them).
// The id of a string: `<file>#<map path>/<key path>`, stable across languages and across runs.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** The tree read and written: the repository, or I18N_ROOT (the tests' fixtures). */
export const ROOT = process.env.I18N_ROOT ? path.resolve(process.env.I18N_ROOT) : REPO
const require = createRequire(path.join(REPO, 'web/package.json'))
export const ts = require('typescript')

export const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
// The later languages (shared/langs.ts, langs-w1) are language keys too: a table that also holds them is still a
// language map. The inventory itself stays the ten's.
const LATER = (() => {
  try {
    return [...fs.readFileSync(path.join(REPO, 'shared/langs.ts'), 'utf8').matchAll(/\bcode: '([a-z]{2})'/g)].map((m) => m[1])
  } catch {
    return []
  }
})()
const LANGSET = new Set([...LANGS, ...LATER])
const LETTER = /\p{L}/u

// Maps whose values are not interface text (locale tags, codes), named; everything else found is listed.
export const NOT_TEXT = new Set([
  'web/src/voice/speaker.ts#PREFERRED', // speech locale tags
  // IslamHouse's edition marks by language code (data/sources.json, the source «islamhouse»; add-on 0072-add177 §3أ):
  // «en24v5.0 - 04/10/2026», the source's own version, shown as it is
  'data/sources.json#sources.10.versions',
])
// Files keyed by language codes that are not the interface's text: the language picker's names and aliases (each
// language's own name, its Arabic and English names), and Android's app name and identifiers («مسلم» in every
// language by CLAUDE.md §8).
// And the copies of CLDR's own names and units that stand in for what an old Android web view lacks
// (worker/test/android-0067.test.ts and android-webview74.test.ts hold them equal to Node's ICU): CLDR's, not ours.
export const NOT_TEXT_FILES = new Set([
  'data/lang-aliases.json',
  'data/served-langs.json',
  // the reciters' names as mp3quran.net writes them in each language (scripts/ingest/reciter-names.mjs): the source's
  'web/src/config/reciter-names.json',
  // the riwayat's recitations (add-on 0072-add160 §ب2): each reciter's name and moshaf label as mp3quran.net gives them
  // in Arabic and English (scripts/ingest/qiraat-recitations.mjs), the source's own, never translated
  'web/src/config/qiraat-recitations.json',
  'android:strings.xml',
  'web/src/native/android/hijri-names.ts',
  'web/src/native/android/webview74-polyfills.js',
  // «يومك وحفظك»'s hadiths (scripts/wird/build-hadiths.mjs): HadeethEnc's rows as they are, each language's own row
  // where HadeethEnc has it, else its English by the sources' rule (CLAUDE.md §4); data, never translated here
  'web/src/v2/wird/wird-hadiths.json',
  'web/src/v2/wird/state-sources.json',
  'web/src/v2/wird/forty.json',
  // «فضل الذهاب إلى المسجد» (B18, scripts/mosques/build-virtue-5436.mjs): HadeethEnc 5436 as its API gives it, each
  // language's own translation where HadeethEnc has one, else the Arabic alone (CLAUDE.md §4); data, never translated here
  'data/mosque-virtue.json',
  // the day hadiths each language can understand (add-on 0072-add177 §2, scripts/index/hadith-day-langs.mjs): bitsets of
  // seqs by language code, no text
  'worker/src/config/hadith-day-langs.json',
])

// Maps that hold the eight languages only, their Arabic and English being another map's (by its id): the lessons'
// frame words (web/src/lessons/chrome.ts says so). The other map's keys absent here are the lesson's content, which
// the eight show in English by design.
export const PAIRS = {
  'web/src/lessons/chrome.ts#CHROME': 'web/src/lessons/prayer/lesson.js#T',
  'web/src/lessons/chrome.ts#PRAYERS': 'web/src/lessons/prayer/lesson.js#PRAYER_T',
}

const SCAN_DIRS = ['web/src', 'worker/src', 'shared']
const SKIP_FILE = /(\.test\.|\.spec\.|\.d\.ts$|\/node_modules\/|\/e2e\/)/

function walk(dir, out = []) {
  const abs = path.join(ROOT, dir)
  if (!fs.existsSync(abs)) return out
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.join(dir, e.name)
    if (e.isSymbolicLink()) continue
    if (e.isDirectory()) walk(rel, out)
    else out.push(rel)
  }
  return out
}

export function sourceFiles() {
  const files = []
  for (const d of SCAN_DIRS) for (const f of walk(d)) if (/\.(ts|tsx|js|mjs|json)$/.test(f) && !SKIP_FILE.test(f)) files.push(f)
  if (fs.existsSync(path.join(ROOT, 'data'))) for (const f of fs.readdirSync(path.join(ROOT, 'data'))) if (f.endsWith('.json')) files.push(path.join('data', f))
  return files.sort()
}

const propName = (n) => {
  if (!n) return null
  if (ts.isIdentifier(n) || ts.isStringLiteral(n) || ts.isNumericLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text
  if (ts.isPrivateIdentifier?.(n)) return n.text
  return null
}

const unwrap = (n) => {
  while (n && (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isTypeAssertionExpression?.(n) || ts.isSatisfiesExpression?.(n) || ts.isNonNullExpression(n)))
    n = n.expression
  return n
}

function parse(file, text) {
  if (file.endsWith('.json')) {
    const sf = ts.parseJsonText(file, text)
    const link = (n) => ts.forEachChild(n, (c) => ((c.parent = n), link(c)))
    link(sf)
    return sf
  }
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind)
}

/** The keys of an object literal that are language codes, or null when it is not a language map. */
function langKeys(obj) {
  if (!ts.isObjectLiteralExpression(obj)) return null
  const keys = []
  for (const p of obj.properties) {
    if (ts.isSpreadAssignment(p)) return null
    const k = propName(p.name)
    if (k == null) return null
    keys.push(k)
  }
  const ls = keys.filter((k) => LANGSET.has(k))
  if (ls.length !== keys.length || ls.length < 2) return null
  if (!ls.includes('ar') && !ls.includes('en') && ls.length < 3) return null
  // `{ id: '301', ar: … }`: an `id` holding a code (digits, no spaces) is a record's id, not Indonesian
  if (ls.includes('id')) {
    const idp = obj.properties.find((p) => propName(p.name) === 'id')
    const v = idp && ts.isPropertyAssignment(idp) ? unwrap(idp.initializer) : null
    if (v && (ts.isNumericLiteral(v) || (ts.isStringLiteral(v) && !/\s/.test(v.text) && /\d/.test(v.text)))) {
      const rest = ls.filter((k) => k !== 'id')
      if (rest.length < 2 || (!rest.includes('ar') && !rest.includes('en') && rest.length < 3)) return null
      return null
    }
  }
  return ls
}

/** The path of a node from the file's top: variable names, keys and array indices. */
function nodePath(node, sf) {
  const parts = []
  let n = node
  while (n && n !== sf) {
    const p = n.parent
    if (!p) break
    if (ts.isPropertyAssignment(p) && p.initializer === n) parts.unshift(propName(p.name) ?? '?')
    else if (ts.isArrayLiteralExpression(p)) parts.unshift(String(p.elements.indexOf(n)))
    else if (ts.isVariableDeclaration(p) && p.initializer === n) parts.unshift((p.name.getText?.(sf) ?? '?').replace(/_BASE$/, '')) // langs-w1: `X_BASE` (the ten) is wrapped by withPacks into `X`; the id keeps `X`
    else if (ts.isExportAssignment(p)) parts.unshift('default')
    else if (ts.isReturnStatement(p)) {
      const fn = ts.findAncestor(p, (a) => ts.isFunctionDeclaration(a) || ts.isVariableDeclaration(a) || ts.isMethodDeclaration(a))
      if (fn) {
        parts.unshift('return')
        parts.unshift(fn.name?.getText?.(sf) ?? '?')
        break
      }
    }
    n = p
  }
  return parts.join('.')
}

const CTX = new Map()
export const clearCache = () => CTX.clear()
/** A file's parse, its consts (name → initializer) and imports (local name → { from, name }). */
export function fileCtx(file, text) {
  if (text === undefined && CTX.has(file)) return CTX.get(file)
  const src = text ?? fs.readFileSync(path.join(ROOT, file), 'utf8')
  const sf = parse(file, src)
  const consts = new Map()
  const imports = new Map()
  let def = null
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && !consts.has(n.name.text)) consts.set(n.name.text, n.initializer)
    if (ts.isExportAssignment(n)) def = n.expression
    ts.forEachChild(n, visit)
  }
  visit(sf)
  for (const st of sf.statements ?? []) {
    if (!ts.isImportDeclaration(st) || !st.importClause || st.importClause.isTypeOnly) continue
    const spec = st.moduleSpecifier.text
    if (!spec.startsWith('.')) continue
    const from = resolveImport(file, spec)
    if (!from) continue
    const ic = st.importClause
    if (ic.name) imports.set(ic.name.text, { from, name: 'default' })
    if (ic.namedBindings && ts.isNamedImports(ic.namedBindings))
      for (const el of ic.namedBindings.elements) imports.set(el.name.text, { from, name: (el.propertyName ?? el.name).text })
  }
  const ctx = { file, sf, consts, imports, def }
  if (text === undefined) CTX.set(file, ctx)
  return ctx
}

function resolveImport(file, spec) {
  const base = path.join(path.dirname(file), spec)
  for (const c of [base, base.replace(/\.js$/, '.ts'), `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.mjs`, path.join(base, 'index.ts')])
    if (/\.(ts|tsx|js|mjs|json)$/.test(c) && fs.existsSync(path.join(ROOT, c)) && fs.statSync(path.join(ROOT, c)).isFile()) return c
  return null
}

/** The initializer a name stands for, and the file context it lives in: a const of the file or an import. */
function resolveName(ctx, name, depth = 0) {
  if (depth > 5) return null
  if (ctx.consts.has(name)) return { ctx, init: ctx.consts.get(name) }
  const im = ctx.imports.get(name)
  if (!im || im.from.endsWith('.json')) return null
  const t = fileCtx(im.from)
  if (im.name === 'default') {
    const d = t.def && unwrap(t.def)
    if (!d) return null
    return ts.isIdentifier(d) ? resolveName(t, d.text, depth + 1) : { ctx: t, init: d }
  }
  return resolveName(t, im.name, depth + 1)
}

const isMachineCall = (n, sf) => ts.isCallExpression(n) && /machine|^mt$/i.test(n.expression.getText(sf))

/**
 * The leaves of a language's value: [{ key, file, node, kind, value, machine, code }]. kind: 'string' (a literal,
 * value cooked), 'template' (a template with ${}, value its raw text between the backticks). `code`: a lettered literal
 * inside a function or another expression, its key path ending in ~n (n in source order). ctx.bases: what a
 * machine()/spread falls back to.
 */
function leaves(node, fc, key, acc, ctx, seen = new Set()) {
  node = unwrap(node)
  const sf = fc.sf
  if (!node) return acc
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    acc.push({ key, file: fc.file, node, start: node.getStart(sf), end: node.end, kind: 'string', value: node.text, machine: ctx.machine })
  } else if (ts.isTemplateExpression(node)) {
    acc.push({ key, file: fc.file, node, start: node.getStart(sf), end: node.end, kind: 'template', value: sf.text.slice(node.getStart(sf) + 1, node.end - 1), machine: ctx.machine })
  } else if (ts.isObjectLiteralExpression(node)) {
    if (langKeys(node) && key !== '') return acc // a map of its own, listed by itself
    ctx.objs?.set(key, { file: fc.file, start: node.getStart(sf), end: node.end, json: fc.file.endsWith('.json') })
    for (const p of node.properties) {
      if (ts.isPropertyAssignment(p)) leaves(p.initializer, fc, join(key, propName(p.name) ?? '?'), acc, ctx, seen)
      else if (ts.isShorthandPropertyAssignment(p)) follow(p.name.text, fc, join(key, p.name.text), acc, ctx, seen)
      else if (ts.isSpreadAssignment(p)) ctx.bases.push(p.expression.getText(sf))
      else codeLeaves(p, fc, join(key, propName(p.name) ?? '?'), acc, ctx)
    }
  } else if (ts.isArrayLiteralExpression(node)) {
    node.elements.forEach((e, i) => leaves(e, fc, join(key, String(i)), acc, ctx, seen))
  } else if (ts.isIdentifier(node)) {
    follow(node.text, fc, key, acc, ctx, seen)
  } else if (ts.isCallExpression(node) && !isMachineCall(node, sf) && namedArgs(node, fc)) {
    // a small maker such as P(other, one): each argument under its parameter's name
    const names = namedArgs(node, fc)
    node.arguments.forEach((a, i) => leaves(a, fc, join(key, names[i]), acc, ctx, seen))
  } else if (ts.isCallExpression(node) && isMachineCall(node, sf)) {
    const c2 = { ...ctx, machine: true, bases: ctx.bases }
    // the base a machine() spreads inside itself (`(o) => ({ ...en, ...o })`)
    const r = ts.isIdentifier(node.expression) ? resolveName(fc, node.expression.text) : null
    const fn = r && unwrap(r.init)
    if (fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) {
      const params = new Set(fn.parameters.map((p) => p.name.getText(r.ctx.sf)))
      const look = (n) => {
        if (ts.isSpreadAssignment(n) && ts.isIdentifier(n.expression) && !params.has(n.expression.text)) ctx.bases.push(n.expression.text)
        ts.forEachChild(n, look)
      }
      look(fn.body)
    }
    for (const a of node.arguments) {
      const u = unwrap(a)
      if (ts.isObjectLiteralExpression(u)) leaves(u, fc, key, acc, c2, seen)
      else ctx.bases.push(a.getText(sf))
    }
  } else {
    codeLeaves(node, fc, key, acc, ctx)
  }
  return acc
}

/** The parameter names of a local arrow function called with literal arguments only, or null. */
function namedArgs(call, fc) {
  if (!ts.isIdentifier(call.expression) || !call.arguments.length) return null
  if (!call.arguments.every((a) => ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a) || ts.isTemplateExpression(a))) return null
  const r = resolveName(fc, call.expression.text)
  const fn = r && unwrap(r.init)
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return null
  const names = fn.parameters.map((p) => (ts.isIdentifier(p.name) ? p.name.text : null))
  if (names.length < call.arguments.length || names.some((n) => !n)) return null
  return names
}

function follow(name, fc, key, acc, ctx, seen) {
  const r = resolveName(fc, name)
  if (r && !seen.has(r.init)) {
    ctx.files?.add(r.ctx.file)
    leaves(r.init, r.ctx, key, acc, ctx, new Set([...seen, r.init]))
  } else ctx.unresolved.push(name)
}

function codeLeaves(node, fc, key, acc, ctx) {
  const sf = fc.sf
  let i = 0
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (LETTER.test(n.text) && !LANGSET.has(n.text) && !isKeyish(n)) acc.push({ key: `${key}~${i++}`, file: fc.file, node: n, start: n.getStart(sf), end: n.end, kind: 'string', value: n.text, machine: ctx.machine, code: true })
      return
    }
    if (ts.isTemplateExpression(n)) {
      const raw = sf.text.slice(n.getStart(sf) + 1, n.end - 1)
      if (LETTER.test(raw.replace(/\$\{[^}]*\}/g, ''))) acc.push({ key: `${key}~${i++}`, file: fc.file, node: n, start: n.getStart(sf), end: n.end, kind: 'template', value: raw, machine: ctx.machine, code: true })
      return
    }
    ts.forEachChild(n, visit)
  }
  visit(node)
}

// Literals that are keys or comparisons in code, not text: `x === 'ar'`, `case 'id':`, element access, lookups.
function isKeyish(n) {
  const p = n.parent
  if (!p) return false
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(p.operatorToken.kind)) return true
  if (ts.isCaseClause(p)) return true
  if (ts.isElementAccessExpression(p) && p.argumentExpression === n) return true
  if (ts.isCallExpression(p) && ts.isPropertyAccessExpression(p.expression)) {
    const m = p.expression.name.text
    if (m === 'replace' && p.arguments[1] === n) return false
    if (m === 'join') return false
    if (['includes', 'startsWith', 'endsWith', 'test', 'get', 'has', 'getItem', 'setItem', 'querySelector', 'split', 'replace', 'padStart', 'toLocaleString', 'localeCompare'].includes(m)) return true
  }
  if (ts.isNewExpression(p) && /Intl\.|RegExp/.test(p.expression.getText())) return true
  return false
}

const join = (a, b) => (a ? `${a}.${b}` : b)

/** Every language map of one TS/JSON file: [{ file, map, langs: { code: { leaves, machine, bases, unresolved } } }]. */
export function mapsOfFile(file, text) {
  const fc = fileCtx(file, text)
  const sf = fc.sf
  const maps = []
  const files = new Set([file])
  const perLangFile = /^web\/src\/i18n\/([a-z]{2})\.ts$/.exec(file)
  if (perLangFile) {
    const code = perLangFile[1]
    const d = fc.def && unwrap(fc.def)
    const init = d && ts.isIdentifier(d) ? fc.consts.get(d.text) : d
    if (init) {
      const ctx = { machine: false, bases: [], unresolved: [], files, objs: new Map() }
      maps.push({ file, map: 'i18n', langs: { [code]: { leaves: leaves(init, fc, '', [], ctx), ...ctx } } })
    }
    return { sf, maps, files }
  }
  if (NOT_TEXT_FILES.has(file)) return { sf, maps: [], files }
  const visit = (n) => {
    const codes = langKeys(n)
    if (codes) {
      const map = nodePath(n, sf)
      if (NOT_TEXT.has(`${file}#${map}`)) maps.push({ file, map, langs: {}, notText: true })
      else {
        const langs = {}
        for (const p of n.properties) {
          const code = propName(p.name)
          const ctx = { machine: false, bases: [], unresolved: [], files, objs: new Map() }
          const acc = []
          if (ts.isShorthandPropertyAssignment(p)) follow(p.name.text, fc, '', acc, ctx, new Set())
          else leaves(p.initializer, fc, '', acc, ctx)
          langs[code] = { leaves: acc, ...ctx }
        }
        maps.push({ file, map, langs })
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return { sf, maps, files }
}

// ---- native resources -------------------------------------------------------------------------------------------
const RES = 'web/android/app/src/main/res'
const ANDROID_DIR = { ar: 'values', en: 'values-en', ur: 'values-ur', id: 'values-in', ms: 'values-ms', tr: 'values-tr', fr: 'values-fr', es: 'values-es', bn: 'values-bn', hi: 'values-hi' }
const IOS = 'web/ios/App/App'
const IOS_DIR = { ar: 'ar.lproj', en: 'en.lproj', ur: 'ur.lproj', id: 'id.lproj', ms: 'ms.lproj', tr: 'tr.lproj', fr: 'fr.lproj', es: 'es.lproj', bn: 'bn.lproj', hi: 'hi.lproj' }
// The later languages' native folders (add-on 0072-add158 §1.8), by their registry tags (shared/langs.ts): Apple's
// <tag>.lproj; Android's values-<code>, or values-b+<tag> where the tag names a script or a three-letter language.
const TAGS = (() => {
  try {
    return Object.fromEntries([...fs.readFileSync(path.join(REPO, 'shared/langs.ts'), 'utf8').matchAll(/\bcode: '([a-z]{2})'[^}]*?\btag: '([A-Za-z-]+)'/g)].map((m) => [m[1], m[2]]))
  } catch {
    return {}
  }
})()
/** Android's resource folder for a language: the ten's as they are (Indonesian keeps «in»), a later one's by its tag. */
export const androidDirOf = (code) => ANDROID_DIR[code] ?? (/^[a-z]{2}$/.test(TAGS[code] ?? code) ? `values-${TAGS[code] ?? code}` : `values-b+${(TAGS[code] ?? code).split('-').join('+')}`)
/** Apple's localization folder for a language: <tag>.lproj (zh-Hans, uz-Cyrl, ckb, fil). */
export const iosDirOf = (code) => IOS_DIR[code] ?? `${TAGS[code] ?? code}.lproj`

export const androidUnescape = (s) => s.replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
export const androidEscape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\n/g, '\\n')

/** [{ file, key, value, start, end }] of an Android strings file: start/end bound the raw text between the tags. */
export function androidStrings(file) {
  const abs = path.join(ROOT, file)
  if (!fs.existsSync(abs)) return []
  const text = fs.readFileSync(abs, 'utf8')
  const out = []
  const re = /<string\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g
  let m
  while ((m = re.exec(text))) {
    const start = m.index + m[0].indexOf('>') + 1
    out.push({ key: m[1], value: androidUnescape(m[2]), start, end: start + m[2].length })
  }
  return out
}

export function iosStrings(file) {
  const abs = path.join(ROOT, file)
  if (!fs.existsSync(abs)) return []
  const text = fs.readFileSync(abs, 'utf8')
  const out = []
  const re = /^\s*"((?:[^"\\]|\\.)*)"\s*=\s*"((?:[^"\\]|\\.)*)"\s*;/gm
  let m
  while ((m = re.exec(text))) out.push({ key: m[1], value: m[2].replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\') })
  return out
}

export function nativeFiles() {
  const android = new Set()
  for (const d of Object.values(ANDROID_DIR)) {
    const abs = path.join(ROOT, RES, d)
    if (fs.existsSync(abs)) for (const f of fs.readdirSync(abs)) if (f.endsWith('.xml') && androidStrings(path.join(RES, d, f)).length) android.add(f)
  }
  const ios = new Set()
  for (const d of Object.values(IOS_DIR)) {
    const abs = path.join(ROOT, IOS, d)
    if (fs.existsSync(abs)) for (const f of fs.readdirSync(abs)) if (f.endsWith('.strings')) ios.add(f)
  }
  return { android: [...android].sort(), ios: [...ios].sort() }
}

export const androidPath = (lang, f) => path.join(RES, ANDROID_DIR[lang], f)
export const iosPath = (lang, f) => path.join(IOS, IOS_DIR[lang], f)

// Android files written by a script from a TS module: edit the module, then run the script.
export const ANDROID_GENERATED = { 'widget_strings.xml': 'web/scripts/android-widgets.mjs (from web/src/native/widget-strings.ts)' }

/** Languages the interface marks «ترجمة آلية» (web/src/i18n/index.ts, reviewed: false). */
export function machineMarkedLangs() {
  const out = new Set()
  // The languages' list: web/src/i18n/index.ts, or since langs-w1 the registry shared/langs.ts it reads.
  for (const f of [path.join(ROOT, 'web/src/i18n/index.ts'), path.join(ROOT, 'shared/langs.ts')]) {
    if (!fs.existsSync(f)) continue
    const text = fs.readFileSync(f, 'utf8')
    for (const m of text.matchAll(/code:\s*'([a-z]{2})'[^}]*reviewed:\s*false/g)) out.add(m[1])
  }
  return out
}
