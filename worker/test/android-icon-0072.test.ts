// The Android launcher icon «المورّقة» (add-ons 0072-add31 §3, 0072-add32; web/scripts/android-launcher-icon.mjs): the
// approved files as they are in web/android/icon/; the whole painting in the middle 68 dp of the 108 dp foreground at every density,
// opaque there and transparent around it, so the launcher's mask is the only cut and the crescent and the sun stay in
// the 66 dp safe zone; the painting's own lapis behind it; icon-tinted.png as the themed icon's mask; the launch screen
// and the status-bar icon untouched (frozen, add-on 0072-add28); the launcher's entry by three aliases since 27
// December 2026 (the occasions' icons, worker/test/occasion-everywhere-1227.test.ts).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RES = 'web/android/app/src/main/res'
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const md5 = (f: string) => createHash('md5').update(fs.readFileSync(path.join(ROOT, f))).digest('hex')
const DENSITIES = { ldpi: 0.75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 } as const

/** A non-interlaced 8-bit RGB or RGBA PNG, decoded to RGBA. */
function decode(f: string) {
  const b = fs.readFileSync(path.join(ROOT, f))
  const w = b.readUInt32BE(16)
  const h = b.readUInt32BE(20)
  const [depth, type, , , interlace] = [b[24], b[25], b[26], b[27], b[28]]
  expect([depth, interlace], f).toEqual([8, 0])
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 0
  expect(bpp, f).toBeGreaterThan(0)
  const idat: Buffer[] = []
  for (let i = 8; i < b.length; ) {
    const len = b.readUInt32BE(i)
    if (b.subarray(i + 4, i + 8).toString('latin1') === 'IDAT') idat.push(b.subarray(i + 8, i + 8 + len))
    i += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = w * bpp
  const px = Buffer.alloc(h * stride)
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]
      const a = x >= bpp ? px[y * stride + x - bpp] : 0
      const up = y > 0 ? px[(y - 1) * stride + x] : 0
      const c = x >= bpp && y > 0 ? px[(y - 1) * stride + x - bpp] : 0
      const p = a + up - c
      const pr = Math.abs(p - a) <= Math.abs(p - up) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - up) <= Math.abs(p - c) ? up : c
      px[y * stride + x] = (v + [0, a, up, (a + up) >> 1, pr][ft]) & 255
    }
  }
  const alpha = (x: number, y: number) => (bpp === 4 ? px[(y * w + x) * 4 + 3] : 255)
  const rgb = (x: number, y: number) => [0, 1, 2].map((k) => px[(y * w + x) * bpp + k])
  return { w, h, alpha, rgb }
}

describe('the Android launcher icon «المورّقة»', () => {
  it('its sources are the approved files byte for byte (relay/w1/0072-icon-v2/MD5)', () => {
    expect(md5('web/android/icon/icon-default.png')).toBe('9d991f2ffa939529aae8293154a0cd67')
    expect(md5('web/android/icon/icon-tinted.png')).toBe('30ce7e08b6953d6ceaa0980c3c15e1d2')
    expect(fs.existsSync(path.join(ROOT, 'web/android/icon/icon-final.png'))).toBe(false)
  })

  it('the adaptive icon: lapis background, the painting as foreground, the tinted file as the themed icon', () => {
    for (const f of ['ic_launcher', 'ic_launcher_round']) {
      const xml = read(`${RES}/mipmap-anydpi-v26/${f}.xml`)
      expect(xml).toContain('<background android:drawable="@color/ic_launcher_lapis" />')
      expect(xml).toContain('<foreground android:drawable="@mipmap/ic_launcher_foreground" />')
      expect(xml).toContain('<monochrome android:drawable="@mipmap/ic_launcher_monochrome" />')
      expect(xml).not.toContain('inset')
    }
    // The median of the painting's outer 6 px ring.
    expect(read(`${RES}/values/ic_launcher_lapis.xml`)).toContain('<color name="ic_launcher_lapis">#182D52</color>')
  })

  it('at each density: 108 dp layers, the painting opaque over exactly the middle 68 dp, nothing outside it', () => {
    for (const [dpi, k] of Object.entries(DENSITIES)) {
      const size = Math.round(108 * k)
      const fg = decode(`${RES}/mipmap-${dpi}/ic_launcher_foreground.png`)
      expect([fg.w, fg.h], dpi).toEqual([size, size])
      const lo = 20 * k
      const hi = 88 * k
      // Inside, a pixel's centre one pixel in from the edge: opaque. Outside, one pixel beyond: transparent.
      for (const t of [lo + 1, size / 2, hi - 2]) {
        for (const u of [lo + 1, size / 2, hi - 2]) expect(fg.alpha(Math.floor(t), Math.floor(u)), `${dpi} ${t},${u}`).toBe(255)
      }
      for (const t of [Math.floor(lo) - 2, Math.ceil(hi) + 1]) {
        expect(fg.alpha(t, Math.floor(size / 2)), `${dpi} x ${t}`).toBe(0)
        expect(fg.alpha(Math.floor(size / 2), t), `${dpi} y ${t}`).toBe(0)
      }
      const mono = decode(`${RES}/mipmap-${dpi}/ic_launcher_monochrome.png`)
      expect([mono.w, mono.h], dpi).toEqual([size, size])
      for (const f of ['ic_launcher', 'ic_launcher_round']) {
        const l = decode(`${RES}/mipmap-${dpi}/${f}.png`)
        expect([l.w, l.h], `${dpi} ${f}`).toEqual([Math.round(48 * k), Math.round(48 * k)])
      }
    }
  })

  it('the crescent and the sun inside the 66 dp safe zone (the script measures them on the painting)', () => {
    const s = read('web/scripts/android-launcher-icon.mjs')
    expect(s).toContain('export const ICON_DP = 68')
    expect(s).toContain('export const REACH = { crescent: 463.7, sun: 480.7 }')
    for (const r of [463.7, 480.7]) expect((r / 512) * 34).toBeLessThan(33)
  })

  it('the colours are the painting’s: the foreground’s middle pixel is icon-default.png’s, scaled', () => {
    const src = decode('web/android/icon/icon-default.png')
    const fg = decode(`${RES}/mipmap-xxxhdpi/ic_launcher_foreground.png`)
    // 1024 → 272 px: the 3.76 source pixels around the middle, averaged, within a few levels.
    const avg = [0, 1, 2].map((c) => {
      let s = 0
      for (let y = 510; y < 514; y++) for (let x = 510; x < 514; x++) s += src.rgb(x, y)[c]
      return s / 16
    })
    fg.rgb(216, 216).forEach((v, c) => expect(Math.abs(v - avg[c]), `channel ${c}`).toBeLessThan(12))
  })

  it('the themed icon: white, its opacity the tinted file’s lightness (dark ground transparent)', () => {
    const mono = decode(`${RES}/mipmap-xxxhdpi/ic_launcher_monochrome.png`)
    // Inside the 68 dp square: the black ground of the tinted file transparent (most of it), the gold opaque.
    let clear = 0
    let solid = 0
    for (let y = 80; y < 352; y++)
      for (let x = 80; x < 352; x++) {
        const a = mono.alpha(x, y)
        if (a < 16) clear++
        else if (a > 128) {
          solid++
          expect(Math.min(...mono.rgb(x, y))).toBeGreaterThan(250)
        }
      }
    expect(clear / 272 ** 2).toBeGreaterThan(0.5)
    expect(solid / 272 ** 2).toBeGreaterThan(0.05)
  })

  it('the launch screen and the status-bar icon are not this work’s: unchanged (frozen, add-on 0072-add28)', () => {
    const SPLASH: Record<string, string> = {
      hdpi: 'bd8df93dfc775e72d16688f323f5a95e',
      ldpi: '1ea9db8b3080173a66083f9bba024b66',
      mdpi: 'e8e2fe6ed8ea5aeb5e35ef82f65fbfba',
      xhdpi: 'e1a2123f83d9fbb206218527eecde6d1',
      xxhdpi: 'f602a84a2777e80b877f2d6c33d5c1d7',
      xxxhdpi: 'b89f43f052595a65d7534eb8627320e1',
    }
    for (const [d, sum] of Object.entries(SPLASH)) expect(md5(`${RES}/drawable-${d}/splash_icon.png`), d).toBe(sum)
    const s = read('web/scripts/android-assets.mjs')
    expect(s).not.toContain('ic_launcher_foreground.png`] =')
    expect(read('web/scripts/android-launcher-icon.mjs')).not.toMatch(/splash_icon|ic_stat_muslim/)
  })

  it('the launcher’s entry: three aliases of the one activity, the ordinary icon’s alone on (Talal, 27 December 2026: Ramadan’s and the Eids’ icon, then back)', () => {
    const manifest = read('web/android/app/src/main/AndroidManifest.xml')
    const alias = [...manifest.matchAll(/<activity-alias([\s\S]*?)<\/activity-alias>/g)].map((m) => m[1])
    expect(alias.map((a) => [/android:name="([^"]+)"/.exec(a)![1], /android:enabled="([^"]+)"/.exec(a)![1], /android:icon="([^"]+)"/.exec(a)![1], /android:targetActivity="([^"]+)"/.exec(a)![1]])).toEqual([
      // by the name every version to 1.3.4 had: an update changes nothing on the home screen (the finding of 27 December, android-icon-1227.md)
      ['.MainActivity', 'true', '@mipmap/ic_launcher', '.AppActivity'],
      ['.IconRamadan', 'false', '@mipmap/ic_launcher_ramadan', '.AppActivity'],
      ['.IconEid', 'false', '@mipmap/ic_launcher_eid', '.AppActivity'],
    ])
    for (const a of alias) expect(a.match(/android\.intent\.category\.LAUNCHER/g)).toHaveLength(1)
    expect(manifest.match(/android\.intent\.category\.LAUNCHER/g)).toHaveLength(3)
    // what opens the app by its package (a notification kept over a restart) is given the activity itself, which never goes off
    const main = /<activity\s[\s\S]*?<\/activity>/.exec(manifest)![0]
    expect(main).toContain('android:name=".AppActivity"')
    expect(main).toContain('<category android:name="android.intent.category.INFO" />')
    for (const n of ['ramadan', 'eid']) {
      const xml = read(`${RES}/mipmap-anydpi-v26/ic_launcher_${n}.xml`)
      expect(xml).toContain('<background android:drawable="@color/ic_launcher_lapis" />')
      expect(xml).toContain(`<foreground android:drawable="@mipmap/ic_launcher_${n}_foreground" />`)
      expect(xml).toContain('<monochrome android:drawable="@mipmap/ic_launcher_monochrome" />')
      for (const d of Object.keys(DENSITIES)) expect(fs.existsSync(path.join(ROOT, `${RES}/mipmap-${d}/ic_launcher_${n}_foreground.webp`)), `${n} ${d}`).toBe(true)
    }
  })
})

// Only when the person left by choice, never in front of them; and the icon's own shortcuts live through the update from 1.3.4 and
// through every change (the review of 27 December 2026, relay/w1/0072-review-queue/review-occ-all-1227.md, 1 to 3).
describe('the change of the launcher’s entry (AppIconPlugin.java)', () => {
  const JAVA = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim'
  let javac = true
  try {
    execFileSync('javac', ['-version'], { stdio: 'ignore' })
  } catch {
    javac = false
  }
  // Android's classes as far as the plugin asks them, on a phone of a few lines (fake.Phone): what Android itself does with a shortcut whose
  // entry goes off is as its own code has it (ShortcutPackage.rescanPackageIfNeeded: dropped, or greyed when it stands on the home screen)
  const FAKES: Record<string, string> = {
    'fake.Phone': `import android.content.ComponentName; import android.content.pm.ShortcutInfo; import java.util.*;
      public class Phone { public static final String PKG = "com.alkhammashtalal.imuslim"; public static long now; public static boolean interactive, limited, deaf; public static List<String> log = new ArrayList<>();
      public static Map<String, Integer> state = new HashMap<>(); public static Map<String, String> prefs = new HashMap<>(); public static Map<String, ShortcutInfo> shortcuts = new TreeMap<>(); public static List<Object[]> due = new ArrayList<>();
      public static void reset() { now = 0; interactive = true; limited = deaf = false; log.clear(); state.clear(); prefs.clear(); shortcuts.clear(); due.clear(); shortcut("quick-ask", "MainActivity", false); shortcut("quick-tasbih", "MainActivity", true); }
      public static void shortcut(String id, String entry, boolean pinned) { ShortcutInfo s = new ShortcutInfo(); s.id = id; s.activity = entry == null ? null : new ComponentName(PKG, PKG + "." + entry); s.pinned = pinned; s.dynamic = entry != null; s.intent = new android.content.Intent("").setClass(null, com.alkhammashtalal.imuslim.AppActivity.class); shortcuts.put(id, s); }
      public static String shortcuts() { StringBuilder b = new StringBuilder(); for (ShortcutInfo s : shortcuts.values()) b.append(b.length() > 0 ? ", " : "").append(s.id).append(" of ").append(s.activity == null ? "none" : s.activity.name.substring(PKG.length() + 1)).append(s.greyed ? " greyed" : "").append(" opens ").append(s.intent.component.name.substring(PKG.length() + 1)); return b.toString(); }
      public static boolean on(ComponentName c) { int s = state.getOrDefault(c.name, 0); return s == 0 ? c.name.endsWith(".MainActivity") : s == 1; }
      public static void turn(ComponentName c, int s) { if (deaf && s == 1) return; state.put(c.name, s); log.add((s == 1 ? "+" : "-") + c.name.substring(PKG.length() + 1)); if (s == 1) return;
        for (Iterator<ShortcutInfo> i = shortcuts.values().iterator(); i.hasNext(); ) { ShortcutInfo x = i.next(); if (!x.dynamic || !c.equals(x.activity)) continue; if (x.pinned) { x.dynamic = false; x.greyed = true; log.add("greyed " + x.id); } else { i.remove(); log.add("lost " + x.id); } } }
      public static void pass(long ms) { long end = now + ms; for (;;) { Object[] next = null; for (Object[] d : due) if ((long) d[0] <= end && (next == null || (long) d[0] < (long) next[0])) next = d; if (next == null) break; due.remove(next); now = (long) next[0]; ((Runnable) next[1]).run(); } now = end; } }`,
    'android.content.ComponentName': `public class ComponentName { public final String name; public ComponentName(String pkg, String cls) { name = cls; } public String getClassName() { return name; } @Override public boolean equals(Object o) { return o instanceof ComponentName && ((ComponentName) o).name.equals(name); } @Override public int hashCode() { return name.hashCode(); } }`,
    'android.content.Context': `public class Context { public static final int MODE_PRIVATE = 0; public Context getApplicationContext() { return this; } public String getPackageName() { return fake.Phone.PKG; } public android.content.pm.PackageManager getPackageManager() { return new android.content.pm.PackageManager(); } public SharedPreferences getSharedPreferences(String n, int m) { return new SharedPreferences(); }
      @SuppressWarnings("unchecked") public <T> T getSystemService(Class<T> c) { return c == android.os.PowerManager.class ? (T) new android.os.PowerManager() : c == android.content.pm.ShortcutManager.class ? (T) new android.content.pm.ShortcutManager() : null; } }`,
    'android.content.SharedPreferences': `public class SharedPreferences { public String getString(String k, String d) { return fake.Phone.prefs.getOrDefault(k, d); } public SharedPreferences edit() { return this; } public SharedPreferences putString(String k, String v) { fake.Phone.prefs.put(k, v); return this; } public void apply() {} }`,
    'android.content.Intent': `public class Intent { public static final String ACTION_MAIN = "", CATEGORY_LAUNCHER = ""; public ComponentName component; public Intent(String a) {} public Intent(Intent i) { component = i.component; } public ComponentName getComponent() { return component; } public Intent setClass(Context c, Class<?> t) { component = new ComponentName("", t.getName()); return this; } public Intent addCategory(String c) { return this; } public Intent setPackage(String p) { return this; } }`,
    'android.content.pm.ActivityInfo': `public class ActivityInfo { public String name; }`,
    'android.content.pm.ResolveInfo': `public class ResolveInfo { public ActivityInfo activityInfo = new ActivityInfo(); }`,
    'android.content.pm.PackageManager': `import android.content.*; import java.util.*; public class PackageManager { public static final int COMPONENT_ENABLED_STATE_DEFAULT = 0, COMPONENT_ENABLED_STATE_ENABLED = 1, COMPONENT_ENABLED_STATE_DISABLED = 2, DONT_KILL_APP = 1;
      public int getComponentEnabledSetting(ComponentName c) { return fake.Phone.state.getOrDefault(c.name, 0); } public void setComponentEnabledSetting(ComponentName c, int s, int f) { if (f != DONT_KILL_APP) throw new IllegalStateException(); fake.Phone.turn(c, s); }
      public List<ResolveInfo> queryIntentActivities(Intent i, int f) { List<ResolveInfo> l = new ArrayList<>(); for (String n : new String[] { "MainActivity", "IconRamadan", "IconEid" }) if (fake.Phone.on(new ComponentName("", fake.Phone.PKG + "." + n))) { ResolveInfo r = new ResolveInfo(); r.activityInfo.name = fake.Phone.PKG + "." + n; l.add(r); } return l; } }`,
    'android.content.pm.ShortcutInfo': `import android.content.*; public class ShortcutInfo { public String id; public ComponentName activity; public Intent intent; public boolean dynamic, pinned, greyed; public String getId() { return id; } public ComponentName getActivity() { return activity; } public Intent getIntent() { return intent; }
      public static class Builder { ShortcutInfo s = new ShortcutInfo(); public Builder(Context c, String id) { s.id = id; } public Builder setActivity(ComponentName a) { s.activity = a; return this; } public Builder setIntent(Intent i) { s.intent = i; return this; } public ShortcutInfo build() { return s; } } }`,
    'android.content.pm.ShortcutManager': `import java.util.*; import fake.Phone; public class ShortcutManager { public boolean isRateLimitingActive() { return Phone.limited; } public List<ShortcutInfo> getDynamicShortcuts() { List<ShortcutInfo> l = new ArrayList<>(); for (ShortcutInfo s : Phone.shortcuts.values()) if (s.dynamic) l.add(s); return l; } public List<ShortcutInfo> getPinnedShortcuts() { List<ShortcutInfo> l = new ArrayList<>(); for (ShortcutInfo s : Phone.shortcuts.values()) if (s.pinned) l.add(s); return l; }
      public boolean updateShortcuts(List<ShortcutInfo> l) { for (ShortcutInfo s : l) { if (s.activity != null && !Phone.on(s.activity)) throw new IllegalStateException("is not main activity"); ShortcutInfo t = Phone.shortcuts.get(s.id); if (s.activity != null) t.activity = s.activity; if (s.intent != null) t.intent = s.intent; } Phone.log.add("moved " + l.size()); return true; } }`,
    'android.net.Uri': `public class Uri { private final java.net.URI u; private Uri(String s) { u = java.net.URI.create(s); } public static Uri parse(String s) { return new Uri(s); } public String getPath() { return u.getPath(); } public String getFragment() { return u.getFragment(); } }`,
    'android.os.Looper': `public class Looper { public static Looper getMainLooper() { return null; } }`,
    'android.os.Handler': `public class Handler { public Handler(Looper l) {} public void removeCallbacks(Runnable r) { fake.Phone.due.removeIf((d) -> d[1] == r); } public void postDelayed(Runnable r, long ms) { fake.Phone.due.add(new Object[] { fake.Phone.now + ms, r }); } }`,
    'android.os.PowerManager': `public class PowerManager { public boolean isInteractive() { return fake.Phone.interactive; } }`,
    'android.service.notification.StatusBarNotification': `public class StatusBarNotification { public android.app.Notification getNotification() { return null; } }`,
    'android.app.Notification': `public class Notification { public static final int FLAG_FOREGROUND_SERVICE = 64; public int flags; }`,
    'android.app.NotificationManager': `public class NotificationManager { public android.service.notification.StatusBarNotification[] getActiveNotifications() { return null; } }`,
    'android.app.AlarmManager': `public class AlarmManager { public static class AlarmClockInfo { public long getTriggerTime() { return 0; } } public AlarmClockInfo getNextAlarmClock() { return null; } }`,
    'android.app.ActivityManager': `public class ActivityManager { public static class RecentTaskInfo { public int numActivities; } public static class AppTask { public RecentTaskInfo getTaskInfo() { return null; } } public java.util.List<AppTask> getAppTasks() { return null; } }`,
    'android.webkit.WebView': `public class WebView { public String url; public String getUrl() { return url; } }`,
    'com.getcapacitor.Bridge': `public class Bridge { private final android.webkit.WebView w = new android.webkit.WebView(); public Bridge(String url) { w.url = url; } public android.webkit.WebView getWebView() { return w; } }`,
    'com.getcapacitor.JSObject': `public class JSObject { public static final Object NULL = new Object(); public JSObject put(String k, Object v) { return this; } }`,
    'com.getcapacitor.PluginCall': `public class PluginCall { public String name; public String getString(String k) { return name; } public void resolve(JSObject o) {} public void reject(String m) { throw new IllegalStateException(m); } }`,
    'com.getcapacitor.PluginMethod': `public @interface PluginMethod {}`,
    'com.getcapacitor.annotation.CapacitorPlugin': `public @interface CapacitorPlugin { String name(); }`,
    'com.alkhammashtalal.imuslim.MainActivity': `public class MainActivity {}`,
    'com.alkhammashtalal.imuslim.AppActivity': `public class AppActivity {}`,
    'com.getcapacitor.Plugin': `public class Plugin { public Bridge bridge; public Bridge getBridge() { return bridge; } public android.content.Context getContext() { return new android.content.Context(); } public void load() {} protected void handleOnStart() {} protected void handleOnResume() {} protected void handleOnStop() {} protected void handleOnDestroy() {} }`,
  }

  it.skipIf(!javac)('the plugin itself, driven as Android drives it: three seconds after the person left from the home page, and at no other moment', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'app-icon-'))
    const files = Object.entries(FAKES).map(([cls, body]) => {
      const f = path.join(dir, 'src', `${cls.replaceAll('.', '/')}.java`)
      fs.mkdirSync(path.dirname(f), { recursive: true })
      fs.writeFileSync(f, `package ${cls.slice(0, cls.lastIndexOf('.'))}; ${body}`)
      return f
    })
    execFileSync('javac', ['-nowarn', '-d', path.join(dir, 'out'), ...files, path.join(ROOT, JAVA, 'AppIconPlugin.java'), path.join(import.meta.dirname, 'java/AppIconMain.java')], { stdio: 'pipe' })
    const out = execFileSync('java', ['-cp', path.join(dir, 'out'), 'com.alkhammashtalal.imuslim.AppIconMain'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    // the new entry on, the two shortcuts moved to it, and only then the old one off: nothing lost, nothing greyed
    expect(out.trim().split('\n')).toEqual([
      'in front: MainActivity',
      'home, not yet three seconds: MainActivity',
      'home: IconRamadan | +IconRamadan, moved 2, -MainActivity',
      'after the occasion: MainActivity | +MainActivity, moved 2, -IconRamadan',
      'opened again within the three seconds: MainActivity',
      'a new screen within the three seconds: MainActivity',
      'the old screen stopped under the new: MainActivity',
      'made anew by the phone: MainActivity',
      'the screen locked: MainActivity',
      'a call over it: MainActivity',
      'a page of the phone\'s opened by the app: MainActivity',
      'then left by home: IconRamadan | +IconRamadan, moved 2, -MainActivity',
      'home, and locked at once: MainActivity',
      'left from /quran/2: MainActivity',
      'left from /#about: MainActivity',
      'left from /ask: MainActivity',
      'past the phone\'s limit of changes: MainActivity',
      'the phone does not put the new entry on: MainActivity',
      'updated: MainActivity | moved 3',
      'and once is enough: MainActivity',
      'shortcuts: pin-home of MainActivity opens AppActivity, quick-ask of MainActivity opens AppActivity, quick-tasbih of MainActivity opens AppActivity',
    ])
  }, 120_000)

  it('what the plugin is told by the app’s own screen, and by the update', () => {
    const main = read(`${JAVA}/MainActivity.java`)
    expect(main).toMatch(/void onUserLeaveHint\(\) \{\s*super\.onUserLeaveHint\(\);\s*AppIconPlugin\.leaving\(\);/)
    expect(main).toMatch(/boolean moveTaskToBack\(boolean nonRoot\) \{\s*AppIconPlugin\.leaving\(\);\s*return super\.moveTaskToBack\(nonRoot\);/)
    expect(main).toMatch(/void startActivityForResult\(Intent intent, int requestCode, Bundle options\) \{\s*AppIconPlugin\.opening\(\);\s*super\.startActivityForResult\(intent, requestCode, options\);/)
    // Android's back button on the home page is that moveTaskToBack (@capacitor/app, minimizeApp)
    expect(read('web/src/native/android/back.ts')).toContain("if (location.pathname === '/') return void App.minimizeApp()")
    expect(read(`${JAVA}/widget/WidgetActions.java`)).toContain('if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) AppIconPlugin.moveShortcuts(ctx);')
    const manifest = read('web/android/app/src/main/AndroidManifest.xml')
    expect(/<receiver android:name="\.widget\.WidgetActions"[\s\S]*?<\/receiver>/.exec(manifest)![0]).toContain('android.intent.action.MY_PACKAGE_REPLACED')
    // every shortcut says whose it is: the icon's own, and a dhikr pinned from its page
    const plugin = read(`${JAVA}/ShortcutsPlugin.java`)
    expect(plugin).toContain('.setActivity(AppIconPlugin.entry(ctx))')
    // MainActivity is an entry, off while an occasion's icon is up: nothing of the app opens it by that name
    const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.java') ? [path.join(d, e.name)] : []))
    for (const f of files(path.join(ROOT, JAVA))) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/MainActivity\.class|"\.?MainActivity"\)/)
    expect(read(`${JAVA}/AppActivity.java`)).toContain('public class AppActivity extends MainActivity {}')
  })
})
