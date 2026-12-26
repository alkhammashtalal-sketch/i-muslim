// The page between the phone's bars (web/android AndroidBarsPlugin.java), with a web view older than 140: Capacitor pads the
// window, and Android takes that padding away each time the window's background is replaced (DecorView.drawableChanged). So the
// background is replaced once and recoloured where it stands after that. On the phone: scripts/android-emu, `bars`.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const JAVA = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim'

describe('the window keeps its padding when the bars’ colours change', () => {
  const plugin = read(`${JAVA}/AndroidBarsPlugin.java`)
  it('one background of ours, a colour drawable, changed in place; the first time over the theme’s the padding is kept', () => {
    expect(plugin).toMatch(/class Ground extends ColorDrawable/)
    expect(plugin).toMatch(/instanceof Ground\) \{\n\s+\(\(Ground\) decor\.getBackground\(\)\)\.set\(behind\);\n\s+return;/)
    // whoever recolours the window's background (SystemBars) leaves ours as it is
    expect(plugin).toMatch(/@Override\s+public void setColor\(int color\) \{\}/)
    const once = plugin.slice(plugin.indexOf('private void apply()'), plugin.indexOf('private static final class Ground'))
    expect(once.match(/setBackground\(/g)).toHaveLength(1)
    expect(once.indexOf('getPaddingTop()')).toBeLessThan(once.indexOf('decor.setBackground(ground)'))
    expect(once.indexOf('decor.setBackground(ground)')).toBeLessThan(once.indexOf('decor.setPadding(left, top, right, bottom)'))
  })
  it('when the phone’s theme has changed the bars’ room is asked for again, twice, after the change (Android 14 left the page under its gesture bar, once in eight)', () => {
    const at = plugin.slice(plugin.indexOf('protected void handleOnConfigurationChanged'), plugin.indexOf('private void apply()'))
    expect(at).toMatch(/web\.post\(this::apply\);/)
    expect(at).toMatch(/web\.post\(this::apply\);[^}]*\s+askRoomAtRest\(\);\s+\}/)
    expect(at).toMatch(/private void askRoomAtRest\(\) \{\s+for \(int ms : new int\[\] \{ 400, 1500 \}\) getBridge\(\)\.getWebView\(\)\.postDelayed\(this::askRoom, ms\);/)
    expect(at).toMatch(/private void askRoom\(\) \{\s+if \(getActivity\(\) == null\) return;\s+View decor = getActivity\(\)\.getWindow\(\)\.getDecorView\(\);\s+ViewCompat\.requestApplyInsets\(decor\);/)
  })
  it('and where the window still holds the bars as they were in between, the page is laid out by the phone’s own answer (Android 14, five of twenty-four, 26 December 2026)', () => {
    expect(plugin).toMatch(/if \(Build\.VERSION\.SDK_INT >= Build\.VERSION_CODES\.R\) decor\.post\(\(\) -> roomOfThePhone\(decor\)\);/)
    const at = plugin.slice(plugin.indexOf('private void roomOfThePhone'), plugin.indexOf('private void apply()'))
    // never with the keyboard up, nor where the two agree
    expect(at).toMatch(/if \(held == null \|\| held\.isVisible\(WindowInsets\.Type\.ime\(\)\)\) return;/)
    expect(at).toMatch(/getWindowManager\(\)\.getCurrentWindowMetrics\(\)\.getWindowInsets\(\)/)
    expect(at.indexOf('.equals(phone.getInsets(bars))) return;')).toBeGreaterThan(0)
    expect(at.indexOf('.equals(phone.getInsets(bars))) return;')).toBeLessThan(at.indexOf('decor.dispatchApplyWindowInsets(phone);'))
  })
  it('and when that background is first set, at the app’s opening (Android 10 left the page 24 points too tall, once in seven)', () => {
    const once = plugin.slice(plugin.indexOf('private void apply()'), plugin.indexOf('private static final class Ground'))
    expect(once).toMatch(/decor\.setPadding\(left, top, right, bottom\);\s+ViewCompat\.requestApplyInsets\(decor\);(\s+\/\/[^\n]*)+\s+askRoomAtRest\(\);\s+\}/)
    // recoloured in place, nothing is asked: the page does not move
    expect(once.slice(0, once.indexOf('return;', once.indexOf('instanceof Ground')))).not.toContain('askRoom')
  })
  it('nothing else of ours replaces the window’s background', () => {
    const files = fs.readdirSync(path.join(ROOT, JAVA), { recursive: true }).map(String).filter((f) => /\.(java|kt)$/.test(f))
    expect(files.length).toBeGreaterThan(20)
    const at = files.filter((f) => /getDecorView\(\)\s*\.setBackground|getWindow\(\)\s*\.setBackgroundDrawable/.test(read(`${JAVA}/${f}`)))
    expect(at).toEqual([])
  })
  it('Capacitor still recolours it by setBackgroundColor, which changes a colour drawable in place (after an update of it: read again)', () => {
    const bars = read('web/node_modules/@capacitor/android/capacitor/src/main/java/com/getcapacitor/plugin/SystemBars.java')
    expect(bars.match(/\.setBackground\w*\(/g)).toEqual(['.setBackgroundColor('])
    expect(bars).toContain('getActivity().getWindow().getDecorView().setBackgroundColor(')
  })
})
