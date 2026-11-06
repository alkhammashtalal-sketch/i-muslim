// Writes reviewed texts back into the sources by id (add-on 0072-add152 §3 أ3): exactly the value of each string,
// nothing around it.
//
//   node scripts/i18n/apply.mjs <strings.json> [--dry]
//
// <strings.json> is scripts/i18n/inventory.mjs's output for one language, with `fixed_text` on the strings a review
// changed. For each such string: the id is found again in the sources as they are now; the source must still hold the
// text the review read (`text`), else the string is refused as stale; the placeholders ({n}, ${…}) of the new text
// must be those of the old; the literal is rewritten in its own quoting (single, double or back quotes, JSON, Android
// XML) and read back to check. iOS .strings are read only here, and Android files written by a script are refused
// (their module is the place). A key the language lacks (`missing`, its reader shown another language's text) is added
// to the language's own object, beside its other keys, when the review gives it a text. Prints what it did and what it
// refused; exits 1 if anything was refused.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ROOT, clearCache, androidEscape } from './lib.mjs'
import { inventory, collectMaps } from './inventory.mjs'

export const placeholders = (s) =>
  [...String(s ?? '').matchAll(/\{[A-Za-z0-9_]+\}|\$\{[^}]*\}|%\d*\$?[sd@]/g)].map((m) => m[0]).sort().join(' ')

/** The source text of a literal holding `value`, quoted as `orig` is (its first character). */
export function serialize(value, orig, kind, file) {
  if (file.endsWith('.json')) return JSON.stringify(value)
  if (kind === 'android') return androidEscape(value)
  if (kind === 'template') return '`' + value + '`' // raw text, its ${…} kept (checked by placeholders)
  const q = orig[0]
  const body = value.replace(/\\/g, '\\\\').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
  if (q === '`') return '`' + body.replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`'
  if (q === '"') return '"' + body.replace(/"/g, '\\"') + '"'
  return "'" + body.replace(/'/g, "\\'") + "'"
}

/** Adds each `prop: value` of x.props as the object's last properties (before its closing brace at x.start), in the
 *  object's layout: one line for a one-line object, a line each otherwise. */
function insertProps(src, x, file) {
  const body = src.slice(x.objStart, x.start)
  let j = x.start - 1
  while (j > x.objStart && /\s/.test(src[j])) j--
  const sep = src[j] === ',' || src[j] === '{' ? '' : ','
  const q = (body.match(/'/g)?.length ?? 0) >= (body.match(/"/g)?.length ?? 0) ? "'" : '"'
  const props = x.props.map((p) => {
    const name = x.json || !/^[A-Za-z_$][\w$]*$/.test(p.prop) ? JSON.stringify(p.prop) : p.prop
    return `${name}: ${serialize(p.value, x.json ? '"' : q, 'string', file)}`
  })
  if (!body.includes('\n')) return src.slice(0, j + 1) + `${sep} ${props.join(', ')}` + src.slice(j + 1)
  const lineStart = src.lastIndexOf('\n', j) + 1
  if (/\/\/|\*\//.test(src.slice(lineStart, j + 1))) throw new Error(`${file}: a comment ends the object; add ${x.props.map((p) => p.prop).join(', ')} by hand`)
  const indent = /^[ \t]*/.exec(src.slice(lineStart))[0]
  return src.slice(0, j + 1) + sep + props.map((p) => `\n${indent}${p},`).join('') + src.slice(j + 1)
}

export function apply(reviewed, { dry = false } = {}) {
  const lang = reviewed.lang
  const want = reviewed.strings.filter((e) => typeof e.fixed_text === 'string' && e.fixed_text !== e.text && !e.read_only)
  const done = []
  const refused = []
  if (!want.length) return { done, refused }
  clearCache()
  const now = new Map(inventory(lang, { maps: collectMaps(), withLoc: true }).strings.map((e) => [e.id, e]))
  const edits = new Map() // file → [{ start, end, text, id }]
  for (const e of want) {
    const cur = now.get(e.id)
    if (cur && cur.missing && e.missing) {
      const ref = cur.ar ?? cur.en
      const why2 = !cur.insert ? 'no object of the language to add the key to' : placeholders(e.fixed_text) !== placeholders(ref) && placeholders(e.fixed_text) !== placeholders(cur.en) ? `placeholders differ from the Arabic/English: «${placeholders(ref)}» → «${placeholders(e.fixed_text)}»` : null
      if (why2) {
        refused.push({ id: e.id, why: why2 })
        continue
      }
      const { file, end, json, prop } = cur.insert
      const src = (edits.get(file)?.src) ?? fs.readFileSync(path.join(ROOT, file), 'utf8')
      const list = edits.get(file) ?? { src, list: [] }
      // every key added to one object goes in one insertion, in the review's order
      const same = list.list.find((x) => x.insert && x.start === end - 1)
      if (same) same.props.push({ prop, value: e.fixed_text }), same.ids.push(e.id)
      else list.list.push({ start: end - 1, end: end - 1, insert: true, objStart: cur.insert.start, json, props: [{ prop, value: e.fixed_text }], ids: [e.id] })
      edits.set(file, list)
      continue
    }
    const why =
      !cur ? 'id not found in the sources'
      : cur.read_only ? 'read only (iOS .strings)'
      : cur.generated_by ? `written by ${cur.generated_by}: edit the module`
      : !cur.loc ? 'the language has no text here to replace (missing key: add it by hand)'
      : cur.text !== e.text ? 'stale: the source no longer holds the reviewed text'
      : placeholders(e.fixed_text) !== placeholders(cur.text) ? `placeholders differ: «${placeholders(cur.text)}» → «${placeholders(e.fixed_text)}»`
      : null
    if (why) {
      refused.push({ id: e.id, why })
      continue
    }
    const { file, start, end, kind } = cur.loc
    const src = (edits.get(file)?.src) ?? fs.readFileSync(path.join(ROOT, file), 'utf8')
    const list = edits.get(file) ?? { src, list: [] }
    list.list.push({ start, end, text: serialize(e.fixed_text, src.slice(start, end), kind, file), id: e.id, value: e.fixed_text })
    edits.set(file, list)
  }
  for (const [file, { src, list }] of edits) {
    list.sort((a, b) => b.start - a.start)
    let out = src
    for (const x of list) {
      if (x.insert) out = insertProps(out, x, file)
      else out = out.slice(0, x.start) + x.text + out.slice(x.end)
    }
    if (!dry) fs.writeFileSync(path.join(ROOT, file), out)
    for (const x of list) for (const id of x.ids ?? [x.id]) done.push({ id, file })
  }
  if (!dry && done.length) {
    // read back: every written string must now hold its new value, and nothing else of the language changed
    clearCache()
    const after = new Map(inventory(lang, { maps: collectMaps() }).strings.map((e) => [e.id, e]))
    const fixed = new Map(want.map((e) => [e.id, e.fixed_text]))
    for (const [id, before] of now) {
      const a = after.get(id)
      const expect = fixed.has(id) && done.some((d) => d.id === id) ? fixed.get(id) : before.missing ? null : before.text
      if ((a?.text ?? null) !== expect) throw new Error(`read back failed at ${id}: «${a?.text}» ≠ «${expect}»`)
    }
  }
  return { done, refused }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, ...flags] = process.argv.slice(2)
  if (!file) {
    console.error('usage: node scripts/i18n/apply.mjs <strings.json> [--dry]')
    process.exit(2)
  }
  const r = apply(JSON.parse(fs.readFileSync(file, 'utf8')), { dry: flags.includes('--dry') })
  console.log(`apply: ${r.done.length} written${flags.includes('--dry') ? ' (dry run)' : ''}, ${r.refused.length} refused`)
  for (const x of r.refused) console.log(`  refused ${x.id}: ${x.why}`)
  process.exit(r.refused.length ? 1 : 0)
}
