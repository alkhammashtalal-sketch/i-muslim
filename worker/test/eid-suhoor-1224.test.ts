// An Eid announced while the app is closed takes its day's suhoor alarm away on Android (SuhoorRules.java parseEids, offByEid),
// by the server's file the phone reads itself; the iPhone's side is the same rule in SuhoorPlanCore.swift, compiled on the
// Mac. And a file whose offset is spoilt still turns «ramadan» off there. Skipped where there is no javac.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const has = (() => {
  try {
    execFileSync('javac', ['-version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})()
let dir = ''
const run = (file: unknown, ...zones: string[]) => {
  const [eids, ramadan, off] = execFileSync('java', ['-cp', dir, 'EidRulesMain', ...zones], { input: typeof file === 'string' ? file : JSON.stringify(file, null, 1), encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }).trim().split('|')
  return { eids, ramadan: Number(ramadan), off: off ? off.split(',') : [] }
}
describe.skipIf(!has)('the suhoor and the two Eids on Android', { timeout: 120_000 }, () => {
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eid-rules-'))
    execFileSync('javac', ['-d', dir, path.join(ROOT, 'web/android/app/src/main/java/com/alkhammashtalal/imuslim/suhoor/SuhoorRules.java'), path.join(import.meta.dirname, 'java/EidRulesMain.java')], { stdio: 'ignore' })
  }, 180_000)
  const FITR = { on: true, date: '2027-03-09' }
  const ADHA = { on: true, date: '2027-05-16' }
  const R = 'Asia/Riyadh'
  it('the day of the Fitr and every Ramadan day after it; the day of the Adha and the three of Tashreeq', () => {
    const file = { ...JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/config/hijri.json'), 'utf8')) }
    expect(run(file, R, R)).toEqual({ eids: 'null null', ramadan: 1, off: [] })
    const told = { ...file, occasions: { ...file.occasions, eidFitr: FITR, eidAdha: ADHA } }
    expect(run(told, R, R)).toEqual({ eids: '2027-03-09 2027-05-16', ramadan: 1, off: ['2027-03-09', '2027-03-10', '2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19'] })
  })
  it('to those it was announced for: the place’s zone and the phone’s own both among its zones', () => {
    const f = (x: object) => ({ offset: 0, occasions: { eidFitr: { ...FITR, ...x } } })
    expect(run(f({}), R, 'Asia/Karachi').eids).toBe('null null')
    expect(run(f({ zones: [R, 'Asia/Karachi'] }), R, 'Asia/Karachi').eids).toBe('2027-03-09 null')
    expect(run(f({ zones: [] }), R, R).eids).toBe('null null')
    expect(run(f({})).eids).toBe('null null')
  })
  it('off, with no day, or with a day that is none: not an Eid; no occasions at all: nothing read', () => {
    for (const e of [{ ...FITR, on: false }, { on: true }, { on: true, date: '2027-02-30' }, { on: 'true', date: FITR.date }]) expect(run({ offset: 0, occasions: { eidFitr: e } }, R).eids, JSON.stringify(e)).toBe('null null')
    expect(run({ offset: 0 }, R).eids).toBe('null')
    expect(run('<!doctype html>', R)).toMatchObject({ eids: 'null', ramadan: -1 })
  })
  it('a spoilt offset does not keep a switch-off from arriving', () => {
    expect(run({ offset: 'x', occasions: { ramadan: { on: false } } }, R).ramadan).toBe(0)
    expect(run({ occasions: { ramadan: { on: false }, eidFitr: FITR } }, R)).toMatchObject({ ramadan: 0, eids: '2027-03-09 null' })
  })
})
