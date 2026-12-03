// Add-on 0072-add264 (Talal 29 Nov 20:44): the adhkar widget holds every section, not travel alone. In build 33 the
// widget not set up showed the first seven sections of the app's order as one stream of pages (travel 12, sleep 11 …:
// «١ / ١٢» the dhikr of travel's, «١ / ٤٠» the page of all seven), so the reader saw travel and nothing to choose.
// Now: the list of the sections, a tap opens one, its pages with «التالي» and «السابق», the list's button back, all in
// the widget (iOS 17's Button + App Intent); one section chosen in «Edit Widget» is that section alone, as before; the
// order is the one the reader sets in the app. The state machine (web/ios/App/MuslimWidgets/AdhkarNav.swift) is
// compiled here on the Mac and walked; the wiring is read from the Swift and the app's code.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const W = 'web/ios/App/MuslimWidgets'

const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const canSwift = process.platform === 'darwin' && has('xcrun', ['--find', 'swiftc'])

describe('AdhkarNav.swift, compiled on the Mac: list → section → page → back', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adhkar-nav-'))
  const bin = path.join(dir, 'nav')
  /** A walk of taps from a kept state: o<id> open, b back, n«التالي», p«السابق» (each with its pages); the state after each. */
  const walk = (start: string, family: string, ids: string, taps: string[]) =>
    execFileSync(bin, ['walk', start, family, ids, ...taps], { encoding: 'utf8' }).trim().split('\n')
  const run = (...a: string[]) => execFileSync(bin, a, { encoding: 'utf8' }).trim()

  beforeAll(() => {
    if (!canSwift) return
    fs.mkdirSync(path.join(dir, 'main'))
    fs.copyFileSync(path.join(ROOT, W, 'AdhkarNav.swift'), path.join(dir, 'main/AdhkarNav.swift'))
    fs.writeFileSync(
      path.join(dir, 'main/main.swift'),
      `import Foundation
let a = CommandLine.arguments
func action(_ t: String) -> AdhkarNavAction {
    switch t.first! {
    case "o": return .open(String(t.dropFirst()))
    case "b": return .back
    case "n": return .next(pages: Int(t.dropFirst())!)
    default: return .prev(pages: Int(t.dropFirst())!)
    }
}
switch a[1] {
case "walk":
    // walk <encoded> <family> <ids,comma> <taps…>: each tap through the App Group store (a suite of its own), then resolved
    let suite = "adhkar-nav-test-\\(getpid())"
    let d = UserDefaults(suiteName: suite)!
    let ids = a[4].split(separator: ",").map(String.init)
    let scope = AdhkarNavStore.scope(family: a[3], ids: [])
    if let s = AdhkarNavState(encoded: a[2]) { AdhkarNavStore.save(s, scope, d) }
    for t in a.dropFirst(5) {
        AdhkarNavStore.apply(action(t), scope, d)
        print(AdhkarNav.resolve(AdhkarNavStore.load(scope, d), ids: ids, family: a[3]).encoded)
    }
    d.removePersistentDomain(forName: suite)
case "resolve":
    // resolve <encoded> <family> <ids,comma>
    let s = AdhkarNavState(encoded: a[2]) ?? AdhkarNavState()
    print(AdhkarNav.resolve(s, ids: a[4].split(separator: ",").map(String.init), family: a[3]).encoded)
case "decode":
    print(AdhkarNavState(encoded: a[2])?.encoded ?? "nil")
case "pages":
    // pages <family> <count>
    let f = a[2], n = Int(a[3])!
    let ids = (0..<n).map { "s\\($0)" }
    let p = AdhkarNav.listPages(n, family: f)
    print("\\(AdhkarNav.perPage(f)) \\(p) " + (0..<p).map { AdhkarNav.slice(ids, page: $0, family: f).joined(separator: ",") }.joined(separator: " | "))
case "ordered":
    // ordered <order> <all> <chosen>
    let s = { (x: String) in x.split(separator: ",").map(String.init) }
    print(AdhkarNav.ordered(order: s(a[2]), all: s(a[3]), chosen: s(a[4])).joined(separator: ","))
case "verb":
    // verb <verb> <item> <pages>: the intent's plain parameters back to the action, and its verb again
    if let x = AdhkarNavAction.from(verb: a[2], item: a[3], pages: Int(a[4])!) { print("\\(x) \\(x.verb)") } else { print("nil") }
default:
    print("?")
}
`,
    )
    execFileSync('xcrun', ['swiftc', '-o', bin, path.join(dir, 'main/main.swift'), path.join(dir, 'main/AdhkarNav.swift')], { stdio: 'pipe' })
  }, 180_000)

  // the seven of build 33's stream and the rest: 28 sections in the app's order
  const ALL = 'travel,sleep,waking,home,mosque,food,distress,toilet,adhan,iftar'

  it.runIf(canSwift)('the list, a section opened at its first page, its pages forward and back, the list again at the same page', () => {
    // medium: 6 to a page; start on the list's first page
    expect(walk('v1|0|-|0', 'medium', ALL, ['n2', 'osleep', 'n3', 'n3', 'p3', 'b'])).toEqual([
      'v1|1|-|0', //       «التالي» on the list: its second page
      'v1|1|sleep|0', //   a tap on «النوم»: its first page, the list's page kept
      'v1|1|sleep|1',
      'v1|1|sleep|2',
      'v1|1|sleep|1', //   «السابق»
      'v1|1|-|0', //       the list's button: back to the list at the page it was on
    ])
  })

  it.runIf(canSwift)('«التالي» on the last page returns to the first, «السابق» stops at the first (as the other text widgets)', () => {
    expect(walk('v1|0|travel|0', 'large', ALL, ['p4', 'n4', 'n4', 'n4', 'n4'])).toEqual(['v1|0|travel|0', 'v1|0|travel|1', 'v1|0|travel|2', 'v1|0|travel|3', 'v1|0|travel|0'])
    expect(walk('v1|0|-|0', 'medium', ALL, ['p2', 'n2', 'n2'])).toEqual(['v1|0|-|0', 'v1|1|-|0', 'v1|0|-|0'])
  })

  it.runIf(canSwift)('another section opens at its own first page; back and open again starts it anew', () => {
    expect(walk('v1|0|travel|5', 'medium', ALL, ['b', 'ohome', 'n2', 'b', 'ohome'])).toEqual(['v1|0|-|0', 'v1|0|home|0', 'v1|0|home|1', 'v1|0|-|0', 'v1|0|home|0'])
  })

  it.runIf(canSwift)('one section chosen: that section alone, no list, its page kept (build 33’s single widget)', () => {
    expect(run('resolve', 'v1|0|-|0', 'medium', 'travel')).toBe('v1|0|travel|0')
    expect(run('resolve', 'v1|0|travel|3', 'medium', 'travel')).toBe('v1|0|travel|3')
    expect(run('resolve', 'v1|2|sleep|3', 'large', 'travel')).toBe('v1|0|travel|0')
  })

  it.runIf(canSwift)('a section no longer chosen, or a list page past the end, falls back to the list', () => {
    expect(run('resolve', 'v1|0|food|2', 'medium', 'travel,sleep')).toBe('v1|0|-|0')
    expect(run('resolve', 'v1|9|-|0', 'medium', ALL)).toBe('v1|1|-|0')
    expect(run('decode', 'garbage')).toBe('nil')
    expect(run('decode', 'v1|-3|sleep|-1')).toBe('v1|0|sleep|0')
  })

  it.runIf(canSwift)('the list’s pages at each size: small 3, medium 6, large 12 to a page, nothing repeated or left out', () => {
    expect(run('pages', 'small', '28').split(' ')[0]).toBe('3')
    expect(run('pages', 'medium', '28').startsWith('6 5 s0,s1,s2,s3,s4,s5 | s6')).toBe(true)
    const large = run('pages', 'large', '28')
    expect(large.startsWith('12 3 ')).toBe(true)
    const seen = large.slice('12 3 '.length).split(' | ').flatMap((x) => x.split(','))
    expect(seen).toEqual(Array.from({ length: 28 }, (_, i) => `s${i}`))
  })

  it.runIf(canSwift)('the order is the app’s: all sections when none is chosen, the chosen ones in the app’s order', () => {
    expect(run('ordered', 'sleep,travel', 'travel,sleep,food', '')).toBe('sleep,travel,food')
    expect(run('ordered', 'sleep,travel,food', 'travel,sleep,food', 'food,travel')).toBe('travel,food')
    expect(run('ordered', 'sleep', 'travel,sleep', 'gone')).toBe('sleep,travel')
  })

  it.runIf(canSwift)('the intent’s parameters carry every action and back', () => {
    expect(run('verb', 'open', 'sleep', '0')).toBe('open("sleep") open')
    expect(run('verb', 'back', '', '0')).toBe('back back')
    expect(run('verb', 'next', '', '5')).toBe('next(pages: 5) next')
    expect(run('verb', 'prev', '', '5')).toBe('prev(pages: 5) prev')
    expect(run('verb', 'open', '', '0')).toBe('nil')
  })
})

describe('the wiring (add264)', () => {
  const intents = read(`${W}/PageIntents.swift`)
  const views = read(`${W}/PagedViews.swift`)

  it('the buttons are App Intents in the widget (iOS 17), nothing opens, the widget reloads', () => {
    expect(intents).toContain('struct AdhkarNavIntent: AppIntent')
    expect(intents).toContain('AdhkarNavStore.apply(a, scope, UserDefaults(suiteName: WidgetStore.group))')
    expect(intents).toContain('WidgetCenter.shared.reloadTimelines(ofKind: MuslimKind.mawaqif)')
    expect(intents.slice(intents.indexOf('struct AdhkarNavIntent'))).toContain('static let openAppWhenRun: Bool = false')
    expect(intents).toContain('.environment(\\.mwAdhkarButton, AdhkarNavIntent.button)')
    expect(views).toContain('b(scope, .open(c.id), AnyView(face))')
    expect(views).toContain('b(scope, .back, AnyView(face))')
  })

  it('small, medium and large; the configuration chooses the sections, none is all of them', () => {
    expect(intents).toContain('.supportedFamilies([.systemSmall, .systemMedium, .systemLarge])')
    expect(intents).toContain('var categories: [AdhkarCategoryEntity]?')
    // add279 §1: through AdhkarNav.shown, which is `ordered` over the sections that have a dhikr
    expect(views).toContain('AdhkarNav.shown(order: a.order, sections: sections, chosen: ids)')
    expect(read(`${W}/AdhkarNav.swift`)).toContain('ordered(order: order, all: sections.filter(\\.filled).map(\\.id), chosen: chosen)')
    // build 33's stream of the first seven is gone
    expect(views).not.toContain('a.order.prefix(unconfigured)')
  })

  it('the order goes one way, from the app to the widget: the widget no longer writes its own', () => {
    expect(intents).not.toContain('AdhkarOrderShare')
    expect(read('web/src/native/widget-data.ts')).not.toContain('WidgetBridge.adhkarOrder')
  })

  it('the texts are the app’s, as before: each dhikr in the hadith’s words with its count and source', () => {
    expect(views).toContain('blocks.append(MWBlock(part: part, runs: [MWRun(text: item.text)], face: .amiri')
    expect(views).toContain('Text(item.attribution ?? "")')
  })

  it('AdhkarNav.swift is in the widget target', () => {
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    expect(pbx).toContain('/* AdhkarNav.swift in Sources */ = {isa = PBXBuildFile;')
    expect(pbx).toMatch(/\t\t\t\t\w+ \/\* AdhkarNav\.swift in Sources \*\/,\n/)
  })
})

describe('the app’s order of the sections (add264, mawaqif/WidgetOrder.tsx)', () => {
  it('«قدّم» and «أخّر» move one place; nothing moves past either end; the order is kept and goes to the widget', async () => {
    const { moveAdhkar, writeAdhkarOrder, loadAdhkarOrder } = await import('../../web/src/native/adhkar-order')
    const { adhkarBlock } = await import('../../web/src/native/widget-adhkar')
    const o = ['travel', 'sleep', 'waking']
    expect(moveAdhkar(o, 'sleep', -1)).toEqual(['sleep', 'travel', 'waking'])
    expect(moveAdhkar(o, 'sleep', 1)).toEqual(['travel', 'waking', 'sleep'])
    expect(moveAdhkar(o, 'travel', -1)).toBe(o)
    expect(moveAdhkar(o, 'waking', 1)).toBe(o)
    expect(moveAdhkar(o, 'gone', 1)).toBe(o)
    localStorage.clear()
    writeAdhkarOrder(['food', 'sleep', 'travel'])
    expect(loadAdhkarOrder()).toEqual(['food', 'sleep', 'travel'])
    expect(adhkarBlock('ar')!.order.slice(0, 3)).toEqual(['food', 'sleep', 'travel'])
    localStorage.clear()
  })

  it('shown in the iPhone app only, under the moments’ grid, with the cards’ words in every language', () => {
    const c = read('web/src/v2/daily/mawaqif/WidgetOrder.tsx')
    expect(c).toContain("if (!force && platform() !== 'ios') return null")
    expect(c).toContain('fill(c.moveUp, { name })')
    expect(c).toContain("window.dispatchEvent(new Event('muslim:widgets'))")
    expect(read('web/src/v2/daily/mawaqif/MawaqifTiles.tsx')).toContain('<WidgetOrder />')
  })
})
