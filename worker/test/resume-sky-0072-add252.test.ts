// The launch sky is for the launch (AppViewController.swift: "until the first page paints"). The soak of add-on
// 0072-add252 §1 recorded it for about half a second each time the app came back from the background to the Quran
// reader: WebKit draws a long page again after a resume, and what it has not drawn yet is see-through. §2: as the app
// leaves the screen the colour behind the page becomes the page's own, and the launch sky returns 1.5 s after the app is
// back, once the page has drawn again. The launch itself, and the colour past the page's ends in use,
// stay the launch sky.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const vc = fs.readFileSync(path.resolve(__dirname, '../../web/ios/App/App/AppViewController.swift'), 'utf8')

describe('the colour behind the page on a return from the background', () => {
  it('the launch is as before: the launch sky until the first page paints', () => {
    expect(vc).toContain('let sky = UIColor(named: "LaunchSky") ?? .systemBackground')
    expect(vc).toContain('webView?.isOpaque = false')
    expect(vc).toContain('webView?.backgroundColor = sky')
    expect(vc).toContain('webView?.scrollView.backgroundColor = sky')
    expect(vc).toContain('webView?.underPageBackgroundColor = sky')
  })
  it('leaving the screen: the page’s own colour behind it (its scrolling column’s, else the body’s)', () => {
    expect(vc).toMatch(/addObserver\(self, selector: #selector\(pageColourBehind\), name: UIScene\.willDeactivateNotification/)
    expect(vc).toMatch(/document\.querySelector\('\.scroll'\), document\.body, document\.documentElement/)
    expect(vc).toMatch(/AppViewController\.colour\(css: css\)/)
    expect(vc).toMatch(/self\.behind\(colour\)/)
  })
  it('back on the screen: the launch sky again once the page has drawn, unless the app left again meanwhile', () => {
    expect(vc).toMatch(/addObserver\(self, selector: #selector\(launchSkyBack\), name: UIScene\.didActivateNotification/)
    expect(vc).toMatch(/private static let skyBack = 1\.5/)
    // Objective-C WebKit calls only: the Swift overlay (the async JavaScript call's Result form) links libswiftWebKit, which
    // iOS before 26 lacks; the first build with it did not launch on the iOS 18.5 simulator (dyld: Library missing)
    expect(vc).not.toMatch(/callAsyncJavaScript/)
    expect(vc).toMatch(/guard let self, self\.resumes == turn else \{ return \}\s*self\.behind\(UIColor\(named: "LaunchSky"\) \?\? \.systemBackground\)/)
    // the three colours that can show behind or past the page, set together
    expect(vc).toMatch(/private func behind\(_ colour: UIColor\) \{\s*webView\?\.backgroundColor = colour\s*webView\?\.scrollView\.backgroundColor = colour\s*webView\?\.underPageBackgroundColor = colour\s*\}/)
  })
  it('soak255: the launch sky waits for the page to draw again, not for a fixed moment (bounded)', () => {
    // under load the reader was not drawn 1.5 s after the return, and the launch sky showed for 0.3–0.9 s
    expect(vc).toMatch(/requestAnimationFrame\(\(\) => requestAnimationFrame\(\(\) => \{ window\.__skyDrawn = true \}\)\)/)
    expect(vc).toMatch(/evaluateJavaScript\("window\.__skyDrawn === true"\)/)
    expect(vc).toMatch(/\(drawn && waited >= AppViewController\.skyBack\) \|\| waited >= AppViewController\.skyMax/)
    expect(vc).toMatch(/private static let skyMax = 10\.0/)
    expect(vc).toMatch(/self\.waitForPage\(turn: turn, since: since\)/)
  })
  it('the CSS colour is read as rgb()/rgba() only', () => {
    expect(vc).toMatch(/css\.hasPrefix\("rgb"\)/)
    expect(vc).toMatch(/UIColor\(red: r \/ 255, green: g \/ 255, blue: b \/ 255, alpha: a\)/)
  })
})
