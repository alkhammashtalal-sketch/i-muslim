import zlib from "node:zlib";
import { expect, test, type Page } from "@playwright/test";

// The welcome's ayah under the app's own Content-Security-Policy (style-src 'self': the <meta> of the native build), not
// bypassed: welcome-premium-140.spec.ts bypasses it to read its screenshots from data: URLs, and so it could not see the
// iPhone's launch jump, the CSP refusing AyahCloud's style="" write and the block left where it was measured, its ink
// 3.5–7.3 px under the cream (13 December 2026, relay/w1/0072-review-queue/welcome/ink-fix). Here every layer is shown
// through the CSSOM (which the CSP allows) and the screenshots are decoded in Node.
//   cd web && npm run build:native && npx vite preview --port <p>; BASE_URL=http://localhost:<p> npx playwright test e2e/welcome-cloud-csp-140.spec.ts --project=mobile
test.skip(
  !process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ""),
  "previews only, never the live link",
);
test.use({ serviceWorkers: "block", storageState: { cookies: [], origins: [] }, deviceScaleFactor: 3 });

type Box = [number, number, number, number];

/** PNG (8-bit RGB or RGBA, not interlaced) to RGBA, as Playwright writes them. */
function decode(png: Buffer) {
  let p = 8, w = 0, h = 0, ct = 0;
  const idat: Buffer[] = [];
  while (p < png.length) {
    const len = png.readUInt32BE(p), type = png.toString("latin1", p + 4, p + 8), d = png.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") [w, h, ct] = [d.readUInt32BE(0), d.readUInt32BE(4), d[9]];
    else if (type === "IDAT") idat.push(d);
    p += 12 + len;
  }
  const ch = ct === 6 ? 4 : 3, st = w * ch, raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * 4);
  let prev = Buffer.alloc(st);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)], cur = Buffer.from(raw.subarray(y * (st + 1) + 1, (y + 1) * (st + 1)));
    for (let i = 0; i < st; i++) {
      const a = i >= ch ? cur[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      cur[i] = (cur[i] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]) & 255;
    }
    for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) out[(y * w + x) * 4 + k] = k < ch ? cur[x * ch + k] : 255;
    prev = cur;
  }
  return { w, h, d: out };
}

/** One layer alone, shown through the CSSOM; its pixels' box in CSS px: `ink` alpha > 40, `cream` the cloud's cream. */
async function layer(page: Page, show: string, kind: "ink" | "cream"): Promise<Box> {
  await page.evaluate((show) => {
    const w = window as unknown as { __saved: [HTMLElement, string, string, string, string][] };
    w.__saved = [];
    const keep = new Set([...document.querySelectorAll(`${show}, ${show} *`)]);
    for (const el of [document.documentElement, document.body, ...document.querySelectorAll<HTMLElement>("body *")]) {
      const s = (el as HTMLElement).style;
      if (!s) continue;
      w.__saved.push([el as HTMLElement, s.getPropertyValue("visibility"), s.getPropertyPriority("visibility"), s.getPropertyValue("background"), s.getPropertyPriority("background")]);
      s.setProperty("background", "transparent", "important");
      if (el !== document.documentElement && el !== document.body) s.setProperty("visibility", keep.has(el) ? "visible" : "hidden", "important");
    }
  }, show);
  await page.waitForTimeout(120);
  const { w, h, d } = decode(await page.screenshot({ omitBackground: true }));
  await page.evaluate(() => {
    for (const [el, v, vp, bg, bp] of (window as unknown as { __saved: [HTMLElement, string, string, string, string][] }).__saved) {
      el.style.setProperty("visibility", v, vp);
      el.style.setProperty("background", bg, bp);
    }
  });
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const ok = kind === "ink" ? d[i + 3] > 40 : d[i + 3] > 200 && d[i] > 205 && d[i + 1] > 185 && d[i + 2] > 135 && d[i] - d[i + 2] < 78;
      if (ok) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
    }
  return [x0 / 3, y0 / 3, x1 / 3, y1 / 3];
}
const centre = (b: Box) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

for (const scale of [1, 2])
  test(`under the app's CSP: the ayah's ink centred on the cream within 1.5 px, ar and en, three widths, text at ${scale * 100}%`, async ({ page, request }) => {
    test.skip(!/http-equiv="Content-Security-Policy"/.test(await (await request.get("/")).text()), "the native build only (npm run build:native)");
    test.setTimeout(240_000);
    const refused: string[] = [];
    page.on("console", (m) => {
      if (/Refused to apply|Content Security Policy/.test(m.text())) refused.push(m.text());
    });
    for (const lang of ["ar", "en"])
      for (const [w, h] of [[440, 956], [393, 852], [375, 667]] as const) {
        await page.setViewportSize({ width: w, height: h });
        await page.goto(`/?lang=${lang}`);
        await page.locator(".wl-drawn").waitFor();
        // the native build's CSP is there, and nothing of the page's own was refused before any screenshot
        expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content"), "run on build:native").toMatch(/style-src 'self'/);
        test.skip(!(await page.locator(".wl").evaluate((el) => el.classList.contains("wl-premium"))), "the B5 welcome");
        if (scale !== 1) await page.evaluate((s) => (document.documentElement.style.fontSize = `${s * 100}%`), scale);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(600);
        expect(refused, `${lang} ${w}: the page's own styles refused`).toEqual([]);
        // the block where React put it (its measured move), never the measuring state left behind
        const tr = await page.locator(".wl-ayah").evaluate((el) => (el as HTMLElement).style.transform);
        expect(tr, `${lang} ${w}`).toMatch(/^translate\(calc\(-50% [+-] [\d.]+px\), calc\(-50% [+-] [\d.]+px\)\)$/);
        const cream = await layer(page, ".wl-cloud-svg", "cream");
        const ink = await layer(page, ".wl-ayah", "ink");
        refused.length = 0; // Playwright's own screenshot style is refused by the same CSP: not the page's
        const [cx, cy] = centre(cream), [ix, iy] = centre(ink);
        console.log(`${lang} ${w} ${scale}: ink − cream ${(ix - cx).toFixed(2)}, ${(iy - cy).toFixed(2)} px`);
        expect(Math.abs(ix - cx), `${lang} ${w} ${scale}: across`).toBeLessThanOrEqual(1.5);
        expect(Math.abs(iy - cy), `${lang} ${w} ${scale}: down`).toBeLessThanOrEqual(1.5);
        expect(ink[0] - cream[0], `${lang} ${w} ${scale}: inside`).toBeGreaterThan(2);
        expect(cream[2] - ink[2], `${lang} ${w} ${scale}: inside`).toBeGreaterThan(2);
        expect(ink[1] - cream[1], `${lang} ${w} ${scale}: inside`).toBeGreaterThan(2);
        expect(cream[3] - ink[3], `${lang} ${w} ${scale}: inside`).toBeGreaterThan(2);
      }
  });
