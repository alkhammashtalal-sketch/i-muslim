// The build's zero-missing gate (add-on 0072-add157 §7.1): web's `npm run build` (and build:native) runs it after the
// type check; it fails the build when a built language lacks a string beyond scripts/i18n/complete-baseline.json, or
// when that list holds a string that is no longer missing (scripts/i18n/complete.ts). The check reads the
// TypeScript tables, so it runs through the Worker's vite-node: `npm ci` in worker/ first (as scripts/deploy.sh does).
//   node ../scripts/i18n/complete-gate.mjs     (from web/)
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const bin = path.join(ROOT, 'worker/node_modules/.bin/vite-node')
if (!fs.existsSync(bin)) {
  console.error('i18n gate: worker/node_modules is missing (run `npm ci` in worker/): the zero-missing check cannot run, so the build stops')
  process.exit(1)
}
const r = spawnSync(bin, ['../scripts/i18n/complete-cli.ts', '--', '--gate', '--quiet'], { cwd: path.join(ROOT, 'worker'), stdio: 'inherit' })
process.exit(r.status ?? 1)
