// The ornament bands on the iPad from the screen's edge to its edge, the content in the column (Talal's decision 4,
// 26 November 23:03: «شريط الزخرفة في الآيباد من حافة الشاشة للحافة والمحتوى في العمود»). The gaps beside the column
// (components/bleed.ts), the CSS that takes the home's scroll and each band out to them, and the phone untouched (every
// rule under :root[data-bleed], set only where the column is narrower than the screen). The page test is
// web/e2e/bands-0072-add254.spec.ts (the iPad widths).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { bleedOf } from "../../web/src/components/bleed";
import { BAND_FILE, bandHeight } from "../../web/src/components/band-fit";

const ROOT = path.resolve(__dirname, "../..");
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("the gaps beside the column", () => {
  it("none on a phone, where the column is the screen", () => {
    for (const w of [320, 375, 390, 430, 440, 480])
      expect(bleedOf(0, w, w), `${w}`).toBeNull();
    expect(bleedOf(0.3, 389.8, 390)).toBeNull();
  });
  it("the iPad: centred upright, beside the side panel lying", () => {
    expect(bleedOf(170, 650, 820)).toEqual({ l: 170, r: 170 });
    expect(bleedOf(144, 624, 768)).toEqual({ l: 144, r: 144 });
    expect(bleedOf(84, 564, 1024)).toEqual({ l: 84, r: 460 });
  });
});

describe("a band across the iPad screen ends on whole motifs", () => {
  it("a whole number of half tiles across the screen, near the phone height", () => {
    for (const w of [768, 820, 1024, 1180, 1366])
      for (const base of [16, 20, 22, 22 * (480 / 430)]) {
        const h = bandHeight(w, base);
        const n = w / ((h * BAND_FILE.w) / BAND_FILE.h / 2);
        expect(Math.abs(n - Math.round(n)), `${w} ${base}`).toBeLessThan(1e-9);
        expect(Math.abs(h - base) / base, `${w} ${base}`).toBeLessThanOrEqual(
          0.5 / Math.round(n) + 1e-9,
        );
      }
  });
});

describe("the CSS: only where the page bleeds", () => {
  const app = read("web/src/styles/app.css");
  const mihrab = read("web/src/v2/home/mihrab/mihrab.css");
  const sky = read("web/src/v2/home/sky/full/sky-full.css");
  it("the home scroll reaches the screen and keeps its content box", () => {
    expect(app).toMatch(
      /:root\[data-bleed\] \.scroll\.is-home \{\s*margin-left: calc\(-1 \* var\(--bleed-l, 0px\)\);\s*margin-right: calc\(-1 \* var\(--bleed-r, 0px\)\);\s*padding-left: calc\(10px \+ var\(--bleed-l, 0px\)\);\s*padding-right: calc\(10px \+ var\(--bleed-r, 0px\)\);/,
    );
  });
  it("the sheet from edge to edge, its content in the column at the middle, the vine across", () => {
    expect(app).toMatch(
      /:root\[data-bleed\] dialog\.sheet \{[^}]*--sheet-in: calc\(\(100vw - var\(--col\)\) \/ 2\);[^}]*padding: 0 var\(--sheet-in\);/,
    );
    expect(app).toMatch(
      /:root\[data-bleed\] dialog\.sheet > \.tashjir \{[^}]*margin: 0 calc\(-1 \* var\(--sheet-in\)\);/,
    );
  });
  it("the bands of the add255 looks and «السماء» out to the edges; the Kaaba on the column", () => {
    expect(mihrab).toMatch(
      /:root\[data-bleed\] \.scroll\.is-home \.mh-bandrow,\s*:root\[data-bleed\] \.scroll\.is-home \.mh-orn-band \{/,
    );
    expect(mihrab).toMatch(
      /:root\[data-bleed\] \.scroll\.is-home \.mh-medal-at \{\s*left: calc\(50% \+ \(var\(--bleed-l, 0px\) - var\(--bleed-r, 0px\)\) \/ 2\);/,
    );
    expect(sky).toMatch(
      /:root\[data-bleed\]\[data-look='sky'\] \.scroll\.is-home \.sc-shortcuts\.is-ringed \.sc-head::before/,
    );
    expect(sky).toMatch(/:root\[data-bleed\] \.scroll > \.sf-back,/);
  });
  it("every new rule is under data-bleed (the phone unchanged)", () => {
    for (const css of [app, mihrab, sky])
      for (const m of css
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .matchAll(/([^{}]+)\{([^{}]*)\}/g))
        if (/--bleed-[lr]|--sheet-in|--band-base/.test(m[2]))
          for (const sel of m[1].split(","))
            expect(sel.trim()).toMatch(/^:root\[data-bleed\]/);
  });
});
