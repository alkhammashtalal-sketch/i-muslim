import { expect, test, type Page } from "@playwright/test";
import { RING_AYAH } from "../src/v2/welcome/ring-ayah";
import { AYAH_END, CLOUD, CLOUD_UNIT, LABEL_SIZE, RIM, cloudBox, cloudShape, footY } from "../src/v2/welcome/cloud";

// The premium welcome (relay/w1/topics/welcome-premium.md; Talal 11 December 17:01, approved 17:49): the gilded cloud
// with the ayah drawn live over the garden painting. On a preview (never the live link), as v2-0048-welcome.spec.ts:
//   cd web && BASE_URL=… [WEBKIT_BASE_URL=https://…] npx playwright test e2e/welcome-premium-140.spec.ts --project=mobile
// What it holds: the ayah in the cloud is ring-ayah.ts letter for letter with the spec's colours and sizes; its ink is
// centred on the cream within 1.5 px (Talal's rule, CLAUDE.md §8, read from the pixels: the text alone against the
// cloud alone, as premium.py measured it); the cloud never touches the moon, the sun or the language pill, and
// «سورة الرعد» never the medallion; the ayah follows the phone's text size and is never cut.
// B7 (relay/w1/topics/welcome-cloud-fix.md item 4): 20 painting px between the cloud's gold and the crescent's and the
// sun's, and «سورة الرعد» 6 painting px from the ring, column by column. This file runs with the CSP bypassed (it reads
// its screenshots from data: URLs); welcome-cloud-csp-140.spec.ts checks the ink with the app's CSP in force.
test.skip(
  !process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ""),
  "previews only, never the live link",
);
// The screenshots are read back in the page from data: URLs (the app's CSP refuses them); at 3×, as on an iPhone.
test.use({
  serviceWorkers: "block",
  storageState: { cookies: [], origins: [] },
  bypassCSP: true,
  deviceScaleFactor: 3,
});

const SIZES = [
  [440, 956],
  [393, 852],
  [375, 667],
] as const;
type Box = [number, number, number, number];

async function open(page: Page, lang: string, w: number, h: number, scale = 1) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`/?lang=${lang}`);
  await page.locator(".wl-drawn").waitFor();
  test.skip(
    !(await page.locator(".wl").evaluate((el) => el.classList.contains("wl-premium"))),
    "the B5 welcome (VITE_WELCOME_DESIGN=b5)",
  );
  if (scale !== 1)
    await page.evaluate((s) => (document.documentElement.style.fontSize = `${s * 100}%`), scale);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

/** One layer alone (`show`: a selector made visible over nothing), its pixels' box in CSS px: `ink` for any drawn
 *  pixel (alpha > 40, as premium.py), `cream` for the cloud's cream fill (no gold) inside `within` px of x; with
 *  `cols`, the ink's first and last row in each device column instead (CSS px, -1 where none). */
async function layer(page: Page, show: string, kind: "ink" | "cream", within?: [number, number]): Promise<Box>;
async function layer(page: Page, show: string, kind: "cols"): Promise<[number, number][]>;
async function layer(page: Page, show: string, kind: "ink" | "cream" | "cols", within?: [number, number]): Promise<Box | [number, number][]> {
  const tag = await page.addStyleTag({
    content: `html, body, body * { background: transparent !important } body * { visibility: hidden !important }
      ${show}, ${show} * { visibility: visible !important }`,
  });
  await page.waitForTimeout(120);
  const png = await page.screenshot({ omitBackground: true });
  await tag.evaluate((n) => n.remove());
  const k = 3;
  const b = await page.evaluate(
    async ([b64, kind, within]) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const c = document.createElement("canvas");
      c.width = bmp.width;
      c.height = bmp.height;
      const g = c.getContext("2d")!;
      g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      if (kind === "cols") {
        const cols: [number, number][] = [];
        for (let x = 0; x < c.width; x++) {
          let t = -1, b = -1;
          for (let y = 0; y < c.height; y++)
            if (d[(y * c.width + x) * 4 + 3] > 40) {
              if (t < 0) t = y;
              b = y + 1;
            }
          cols.push([t, b]);
        }
        return cols;
      }
      let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
      const lo = within ? within[0] * 3 : 0, hi = within ? within[1] * 3 : c.width;
      for (let y = 0; y < c.height; y++)
        for (let x = Math.max(0, Math.floor(lo)); x < Math.min(c.width, Math.ceil(hi)); x++) {
          const i = (y * c.width + x) * 4;
          const ok = kind === "ink" ? d[i + 3] > 40 : d[i + 3] > 200 && d[i] > 205 && d[i + 1] > 185 && d[i + 2] > 135 && d[i] - d[i + 2] < 78;
          if (ok) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x + 1);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y + 1);
          }
        }
      return [x0, y0, x1, y1];
    },
    [png.toString("base64"), kind, within ?? null] as const,
  );
  if (kind === "cols") return (b as [number, number][]).map(([t, bt]) => [t < 0 ? -1 : t / k, bt < 0 ? -1 : bt / k]);
  return (b as number[]).map((v) => v / k) as Box;
}
const centre = (b: Box) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
/** The cloud's cream (its lobes, rect and foot: B7 took the tails away, so the whole cream) and the ayah's ink, from
 *  their own layers. */
async function creamAndInk(page: Page) {
  const svg = (await page.locator(".wl-cloud-svg").boundingBox())!;
  const vb = await page.locator(".wl-cloud-svg").evaluate((el) => el.getAttribute("viewBox")!.split(" ").map(Number));
  const cu = svg.width / vb[2];
  const cream = await layer(page, ".wl-cloud-svg", "cream");
  const ink = await layer(page, ".wl-ayah", "ink");
  return { cream, ink, cu };
}

test("the ayah in the cloud: ring-ayah.ts letter for letter, in the spec's faces and colours", async ({ page }) => {
  await open(page, "ar", 393, 852);
  const lines = await page.locator(".wl-ayah-line").allTextContents();
  expect(lines).toHaveLength(3);
  const all = lines.join(" ");
  expect(all.endsWith(` ${AYAH_END}`)).toBe(true);
  expect(all.slice(0, -(1 + AYAH_END.length)).replace(/ /g, " ")).toBe(RING_AYAH.text);
  expect((all.match(/ /g) ?? []).length).toBe(3);
  const st = await page.evaluate(() => {
    const cs = (s: string) => getComputedStyle(document.querySelector(s)!);
    const a = cs(".wl-ayah"), pm = cs(".wl-pm"), end = cs(".wl-end"), lab = cs(".wl-ref");
    const art = document.querySelector(".wl-art")!.getBoundingClientRect();
    return {
      u: art.width / 440,
      ayah: [a.color, a.fontWeight, a.fontFamily, parseFloat(a.fontSize), parseFloat(a.lineHeight) / parseFloat(a.fontSize)],
      pm: [pm.color, pm.position, parseFloat(pm.top) / parseFloat(pm.fontSize), parseFloat(pm.fontSize) / parseFloat(a.fontSize)],
      end: [end.color, end.fontWeight],
      lab: [lab.color, lab.fontWeight, lab.fontFamily, parseFloat(lab.fontSize)],
    };
  });
  // B8: the flower arch's ayah in «مسلم»'s lapis #1b3466 (relay/w1/topics/welcome-flower-arch.md item 4)
  const flower = (await page.locator(".wl").getAttribute("data-design")) === "flower";
  expect(st.ayah.slice(0, 2)).toEqual([flower ? "rgb(27, 52, 102)" : "rgb(27, 53, 99)", "700"]);
  expect(st.ayah[2]).toMatch(/Amiri/);
  expect(Math.abs((st.ayah[3] as number) - 14.2 * st.u)).toBeLessThan(0.05);
  expect(st.ayah[4]).toBeCloseTo(1.5, 3);
  expect(st.pm[0]).toBe("rgb(138, 106, 42)");
  expect(st.pm[1]).toBe("relative");
  expect(st.pm[2]).toBeCloseTo(0.8, 3);
  expect(st.pm[3]).toBeCloseTo(0.9, 3);
  expect(st.end).toEqual(["rgb(154, 116, 40)", "400"]);
  expect(st.lab.slice(0, 2)).toEqual(["rgb(236, 217, 166)", "400"]);
  expect(st.lab[2]).toMatch(/Amiri/);
  expect(Math.abs((st.lab[3] as number) - LABEL_SIZE * st.u)).toBeLessThan(0.05);
  await expect(page.locator(".wl-ref")).toHaveText("سورة الرعد");
  expect(await page.evaluate(() => document.fonts.check('700 20px "Amiri Arabic"', "فَأَمَّا"))).toBe(true);
});

const DEFAULT_VB = (() => {
  const c = cloudShape();
  const b = cloudBox(c);
  return `${b.x} ${b.y} ${b.w} ${b.h}`;
})();

test.describe("by the ink", () => {
  // welcome-premium-3 §4.4 (CLAUDE.md §8): «ابدأ» and «Start» by their drawn letters on the middle of the marks' row
  // (each mark by its own ink, the row's middle the mean of the two), within 1.5 px; the word alone, without its shadow.
  test("«ابدأ» and «Start» by their ink on the middle of the two marks within 1.5 px, three widths", async ({ page }) => {
    test.setTimeout(240_000);
    for (const lang of ["ar", "en"])
      for (const [w, h] of SIZES) {
        await open(page, lang, w, h);
        const flat = await page.addStyleTag({ content: ".wl-start { text-shadow: none !important }" });
        const word = await layer(page, ".wl-start", "ink");
        await flat.evaluate((n) => n.remove());
        // the marks are their colour through a mask: their ground kept (the layer clears every other ground)
        const ground = await page.addStyleTag({ content: ".wl-art .wl-mark { background: #000 !important }" });
        const i = await layer(page, ".wl-mark-i", "ink");
        const palm = await layer(page, ".wl-mark-palm", "ink");
        await ground.evaluate((n) => n.remove());
        const row = (centre(i)[1] + centre(palm)[1]) / 2;
        console.log(`${lang} ${w}: the word's ink − the marks' middle ${(centre(word)[1] - row).toFixed(2)} px (the marks apart ${(centre(i)[1] - centre(palm)[1]).toFixed(2)})`);
        expect(Math.abs(centre(word)[1] - row), `${lang} ${w}: down`).toBeLessThanOrEqual(1.5);
        // between the marks, apart from both
        expect(word[0], `${lang} ${w}: after the i`).toBeGreaterThan(i[2]);
        expect(word[2], `${lang} ${w}: before the palm`).toBeLessThan(palm[0]);
      }
  });

  // The coordinator, 27 December 01:10, 1: in the fifteen languages whose word is in the interface's own face since 26 December (Amiri's file
  // has Arabic letters alone), it keeps the middle of its button by its ink, on one line, and nothing of it is cut or meets a mark: on
  // a phone 320 wide, and with the phone's text at 200 %.
  test("«ابدأ» in the interface's face, fifteen languages: the middle of its button by its ink, one line, whole, at 320 and at 200 %", async ({ page }) => {
    test.setTimeout(900_000);
    const out: string[] = [];
    const LANGS = ["tr", "az", "bs", "vi", "yo", "ru", "uz", "bn", "hi", "am", "ta", "ml", "th", "zh", "ja"];
    for (const lang of LANGS)
      for (const [w, h, scale] of [[320, 568, 1], [320, 568, 2], [390, 844, 2]] as const) {
        await open(page, lang, w, h, scale);
        const at = `${lang} ${w} ${scale * 100}%`;
        const flat = await page.addStyleTag({ content: ".wl-start { text-shadow: none !important }" });
        const word = await layer(page, ".wl-start", "ink");
        await flat.evaluate((n) => n.remove());
        const ground = await page.addStyleTag({ content: ".wl-art .wl-mark { background: #000 !important }" });
        const [i, palm] = [await layer(page, ".wl-mark-i", "ink"), await layer(page, ".wl-mark-palm", "ink")];
        await ground.evaluate((n) => n.remove());
        const { box, lines, room, face } = await page.locator(".wl-start").evaluate((el) => {
          const b = el.getBoundingClientRect();
          const r = document.createRange();
          r.selectNodeContents(el);
          const rows = new Set([...r.getClientRects()].filter((x) => x.width > 0.5).map((x) => Math.round(x.top)));
          return { box: [b.left, b.top, b.right, b.bottom] as [number, number, number, number], lines: rows.size, room: el.clientWidth - el.scrollWidth, face: getComputedStyle(el).fontFamily };
        });
        const [across, down] = [centre(word)[0] - centre(box)[0], centre(word)[1] - (centre(i)[1] + centre(palm)[1]) / 2];
        const bad = [
          Math.abs(across) > 1.5 && `across ${across.toFixed(2)}`,
          Math.abs(down) > 1.5 && `down ${down.toFixed(2)}`,
          lines !== 1 && `${lines} lines`,
          room < 0 && `${-room} past its box`,
          !(word[0] >= box[0] && word[2] <= box[2] && word[1] >= box[1] && word[3] <= box[3]) && "ink out of its box",
          !(word[0] > i[2] && word[2] < palm[0]) && "meets a mark",
          !/Plex/.test(face) && face,
          word[3] - word[1] < 6 && "no word seen",
        ].filter(Boolean);
        if (bad.length) out.push(`${at}: ${bad.join(", ")} ${JSON.stringify({ word, box })}`);
        if (process.env.SHOTS && w === 320 && scale === 2) await page.screenshot({ path: `${process.env.SHOTS}/start-${lang}-320-200.png` });
      }
    expect(out).toEqual([]);
  });

  for (const scale of [1, 1.35, 2])
    test(`the ayah's ink centred on the cream within 1.5 px, Arabic and English, three widths, text at ${scale * 100}%`, async ({ page }) => {
      test.setTimeout(240_000);
      for (const lang of ["ar", "en"])
        for (const [w, h] of SIZES) {
          await open(page, lang, w, h, scale);
          const { cream, ink } = await creamAndInk(page);
          const [cx, cy] = centre(cream), [ix, iy] = centre(ink);
          expect(Math.abs(ix - cx), `${lang} ${w} ${scale}: across`).toBeLessThanOrEqual(1.5);
          expect(Math.abs(iy - cy), `${lang} ${w} ${scale}: down`).toBeLessThanOrEqual(1.5);
          // never cut: the whole ink inside the cream, with room round it
          expect(ink[0] - cream[0], `${lang} ${w} ${scale}: right of the cream's start`).toBeGreaterThan(2);
          expect(cream[2] - ink[2], `${lang} ${w} ${scale}: left of its end`).toBeGreaterThan(2);
          expect(ink[1] - cream[1], `${lang} ${w} ${scale}: under its top`).toBeGreaterThan(2);
          expect(cream[3] - ink[3], `${lang} ${w} ${scale}: over its foot`).toBeGreaterThan(2);
          // the size follows the text size as far as the cream holds it, never under the design size, never over the
          // phone's; at 100% the design size
          const f = await page.evaluate(() => [parseFloat(getComputedStyle(document.querySelector(".wl-ayah")!).fontSize), document.querySelector(".wl-art")!.getBoundingClientRect().width / 440]);
          const k = f[0] / (14.2 * f[1]);
          expect(k, `${lang} ${w} ${scale}: its size`).toBeGreaterThan(1 - 1e-3);
          expect(k, `${lang} ${w} ${scale}: its size`).toBeLessThan(scale + 1e-3);
          if (scale === 1) expect(k).toBeLessThan(1 + 1e-3);
          else expect(k, `${lang} ${w} ${scale}: larger than the design`).toBeGreaterThan(1.05);
          // one line each, never wrapped
          expect(await page.locator(".wl-ayah-text").evaluateAll((els) => els.map((e) => e.getClientRects().length))).toEqual([1, 1, 1]);
          // the cloud never grows: the default cloud, where it is at 100%
          const vb = await page.locator(".wl-cloud-svg").evaluate((el) => [el.getAttribute("viewBox"), (el.parentElement as HTMLElement).style.transform]);
          expect(vb, `${lang} ${w} ${scale}: the cloud as designed`).toEqual([DEFAULT_VB, ""]);
          // the cloud never over the pill
          const pill = (await page.locator(".wl-lang-pill").boundingBox())!;
          expect(cream[1], `${lang} ${w} ${scale}: under the pill`).toBeGreaterThan(pill.y + pill.height + 4);
        }
    });
});

/** The cloud apart from the moon, the sun and the pill, and «سورة الرعد» between the foot's gold and the ring, in the
 *  browser `page` runs in; the label's measured gaps logged and annotated. */
async function apart(page: Page, engine: string) {
  // The cloud's outline in painting px: its lobes and rect with the gold rim round them (cloud.ts), at its default size.
  const c = cloudShape();
  const K = CLOUD_UNIT, X = CLOUD.x * 1320, Y = CLOUD.y * 2857;
  const dist = (x: number, y: number) => {
    let d = Infinity;
    for (const k of c.circles) d = Math.min(d, Math.hypot(x - (X + k.x * K), y - (Y + k.y * K)) - (k.r + RIM) * K);
    const rx0 = X + (c.rect.x - RIM) * K, rx1 = X + (c.rect.x + c.rect.w + RIM) * K, ry0 = Y + (c.rect.y - RIM) * K, ry1 = Y + (c.rect.y + c.rect.h + RIM) * K;
    const dx = Math.max(rx0 - x, 0, x - rx1), dy = Math.max(ry0 - y, 0, y - ry1);
    return Math.min(d, Math.hypot(dx, dy));
  };
  await open(page, "ar", 393, 852);
  // the moon's and the sun's gold, from the painting's own pixels (their boxes measured from painting-premium.png)
  const gold = await page.evaluate(async () => {
    const src = document.querySelector(".wl-paint")!.getAttribute("src")!;
    const bmp = await createImageBitmap(await (await fetch(src)).blob());
    const cv = document.createElement("canvas");
    cv.width = bmp.width;
    cv.height = bmp.height;
    const g = cv.getContext("2d")!;
    g.drawImage(bmp, 0, 0);
    const take = (x0: number, y0: number, x1: number, y1: number) => {
      const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      const out: number[] = [];
      for (let y = 0; y < y1 - y0; y++)
        for (let x = 0; x < x1 - x0; x++) {
          const i = (y * (x1 - x0) + x) * 4;
          if (d[i] > 120 && d[i] > d[i + 2] + 40) out.push(x0 + x, y0 + y);
        }
      return out;
    };
    return { moon: take(312, 433, 428, 584), sun: take(830, 391, 1034, 616) };
  });
  const near = (pts: number[]) => {
    let m = Infinity;
    for (let i = 0; i < pts.length; i += 2) m = Math.min(m, dist(pts[i], pts[i + 1]));
    return m;
  };
  expect(gold.moon.length).toBeGreaterThan(1000);
  expect(gold.sun.length).toBeGreaterThan(1000);
  // B7 item 4: at least 20 painting px between the gold rim and the moon's or the sun's gold
  expect(near(gold.moon), "the moon").toBeGreaterThanOrEqual(20);
  expect(near(gold.sun), "the sun").toBeGreaterThanOrEqual(20);
  // the ring's top gold in each painting column round «سورة الرعد» (r − b > 40, r > 90, as the unit test)
  const ring = await page.evaluate(async () => {
    const src = document.querySelector(".wl-paint")!.getAttribute("src")!;
    const bmp = await createImageBitmap(await (await fetch(src)).blob());
    const cv = document.createElement("canvas");
    cv.width = bmp.width;
    cv.height = bmp.height;
    const g = cv.getContext("2d")!;
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(500, 860, 320, 240).data;
    const top: number[] = [];
    for (let x = 0; x < 320; x++) {
      let t = 9999;
      for (let y = 0; y < 240; y++) {
        const i = (y * 320 + x) * 4;
        if (d[i] - d[i + 2] > 40 && d[i] > 90) { t = 860 + y; break; }
      }
      top.push(t);
    }
    return top;
  });
  expect(Math.min(...ring)).toBeGreaterThanOrEqual(916);
  // the foot's rim (the foot grown by RIM) under a painting column, in painting px
  const rimFoot = (px: number) => {
    const x = (px - X) / K;
    let y = -Infinity;
    for (let dx = -RIM; dx <= RIM; dx += 0.25) {
      const f = footY(x + dx);
      if (f !== null) y = Math.max(y, f + Math.sqrt(RIM * RIM - dx * dx));
    }
    return Y + y * K;
  };
  for (const lang of ["ar", "en"])
    for (const [w, h] of SIZES) {
      await open(page, lang, w, h);
      const a = (await page.locator(".wl-art").boundingBox())!;
      const toY = (py: number) => a.y + (py / 2857) * a.height;
      // the cloud at its default size here (the SVG's viewBox is the default cloud's)
      const vb = await page.locator(".wl-cloud-svg").evaluate((el) => el.getAttribute("viewBox"));
      expect(vb!.split(" ").map((v) => Math.round(Number(v)))).toEqual([-447, Math.round(c.top - 30), 894, Math.round(c.bottom + 50 - (c.top - 30))]);
      const rimTop = toY(Y + (c.top - RIM) * K);
      const pill = (await page.locator(".wl-lang-pill").boundingBox())!;
      expect(rimTop - (pill.y + pill.height), `${lang} ${w}: the pill`).toBeGreaterThan(4);
      // «سورة الرعد» by its letters' ink (its soft shadow off), column by column, in painting px: at least 2 under the
      // foot's gold rim and at least 4 over the ring's gold, in this engine as in the other (the coordinator's ruling of
      // 13 December 18:15 and its follow-up, B8; AyahCloud.tsx puts the label by its ink at the middle of that band).
      // With B7's fixed gap (foot 100, LABEL_GAP 21) Chromium's alef and lam met the rim (−0.44 / −0.85 CSS px at 440 /
      // 393), WebKit's cleared it by 0.15–0.27 CSS px only.
      const flat = await page.addStyleTag({ content: ".wl-ref { text-shadow: none !important }" });
      const cols = await layer(page, ".wl-ref", "cols");
      await flat.evaluate((n) => n.remove());
      const fromY = (y: number) => ((y - a.y) / a.height) * 2857;
      let toRing = Infinity, toRim = Infinity;
      cols.forEach(([t, b], i) => {
        if (t < 0) return;
        const px = Math.round((((i + 0.5) / 3 - a.x) / a.width) * 1320);
        if (px >= 500 && px < 820) toRing = Math.min(toRing, ring[px - 500] - fromY(b));
        toRim = Math.min(toRim, fromY(t) - rimFoot(px));
      });
      const css = (pp: number) => (pp / 2857) * a.height;
      const design = await page.locator(".wl").evaluate((el) => (el.classList.contains("wl-flower") ? "flower" : "premium"));
      console.log(`${design} ${engine} ${lang} ${w}: «سورة الرعد» to the foot's rim ${toRim.toFixed(2)} painting px (${css(toRim).toFixed(2)} CSS px), to the ring ${toRing.toFixed(2)} painting px (${css(toRing).toFixed(2)} CSS px)`);
      test.info().annotations.push({ type: `${engine} ${lang} ${w}: «سورة الرعد» to the foot's rim / the ring (painting px)`, description: `${toRim.toFixed(2)} / ${toRing.toFixed(2)}` });
      expect.soft(toRim, `${engine} ${lang} ${w}: ≥ 2 painting px under the foot's gold`).toBeGreaterThanOrEqual(2);
      expect.soft(toRing, `${engine} ${lang} ${w}: ≥ 4 painting px over the ring`).toBeGreaterThanOrEqual(4);
    }
}

test("apart: the cloud from the moon, the sun and the pill; «سورة الرعد» from the foot's gold and the medallion (any text size: the cloud never grows)", async ({ page }) => {
  test.setTimeout(240_000);
  // Chromium sets the label's alef and lam higher than WebKit in the same line box; the label is put by its ink, so
  // both engines hold ≥ 2 under the rim and ≥ 4 over the ring (B8).
  await apart(page, "chromium");
});

// The same in WebKit (the iPhone's engine), with this file's context: the label's glyphs sit differently there. WebKit
// draws the welcome only from https (as launch-image.mjs), so this runs on WEBKIT_BASE_URL, an https server of the same
// build (e.g. a static https server of web/dist), and is skipped without it.
test("apart, in WebKit", async ({ playwright }) => {
  const baseURL = process.env.WEBKIT_BASE_URL;
  test.skip(!baseURL || /workers\.dev/.test(baseURL), "WEBKIT_BASE_URL: an https preview, never the live link");
  test.setTimeout(240_000);
  // the config's Chrome channel is not WebKit's
  const browser = await playwright.webkit.launch({ channel: undefined });
  try {
    const ctx = await browser.newContext({ baseURL, ignoreHTTPSErrors: true, serviceWorkers: "block", bypassCSP: true, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await apart(await ctx.newPage(), "webkit");
  } finally {
    await browser.close();
  }
});
