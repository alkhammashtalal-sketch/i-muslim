import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { WELCOME } from "../src/v2/welcome/strings";
import { BRIEF_WELCOME } from "../src/v2/welcome/seen";
import { RING_AYAH } from "../src/v2/welcome/ring-ayah";
import { cloudInPainting } from "../src/v2/welcome/cloud";
import served from "../../data/served-langs.json" with { type: "json" };

// The welcome page (0048-add2, add3) on a preview of next (never the live link), from nothing, as a first run:
// the painting's box, each element at the board's place, the language pill between the moon and the sun in the ten
// languages at three widths, «ابدأ» once, «صفحة الترحيب» in «عن التطبيق», the picker and back, the phone's language.
// 0049: «مسلم» centred on the disc by its ink (±1 px, read from the pixels), «ابدأ» a word alone, and the brief welcome
// of a later launch of the app (the installed web app here, as the iOS app).
//   cd web && BASE_URL=… npx playwright test e2e/v2-0048-welcome.spec.ts --project=mobile --workers=2
// SHOTS=dir saves the page at 440, 393 and 375 wide in Arabic and English, and the approved board beside it.
test.skip(
  !process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ""),
  "previews only, never the live link",
);
test.use({
  serviceWorkers: "block",
  storageState: { cookies: [], origins: [] },
});

const SHOTS = process.env.SHOTS;
const LANGS = [
  "ar",
  "en",
  "ur",
  "id",
  "ms",
  "tr",
  "fr",
  "es",
  "bn",
  "hi",
] as const;
const SIZES = [
  [440, 956],
  [393, 852],
  [375, 667],
] as const;
// The moon and the sun with its rays, in the painting (measured from welcome-B4's gold, scripts in the report; B5's
// moon and sun are the same pixels).
// add257: the lamp's foot and the ring's top in welcome-B5 (add-on 0072-add257 §2.2): the pill between them.
const LAMP_FOOT = 0.1399;
const RING_TOP = 0.1919;
// The premium welcome (relay/w1/topics/welcome-premium.md; src/v2/welcome/design.ts, the default since
// welcome-premium-140; B5 with VITE_WELCOME_DESIGN=b5): the disc lower (its centre measured, (660.5, 1145.4) of
// 1320 × 2857), the cloud's rim top in place of the ring's, «سورة الرعد» under the cloud at 890.7.
const PREMIUM = {
  disc: { x: 660.5 / 1320, y: 1145.4 / 2857 },
  top: cloudInPainting().top / 2857,
  label: cloudInPainting().label / 2857,
};
/** Which welcome the build draws (the class on the page): the premium one, or the flower arch (B8), whose disc is the
 *  premium painting's to 0.2 px (design.ts DESIGNS.flower) and whose cloud is the premium cloud. */
const premium = (page: Page) =>
  page.locator(".wl").evaluate((el) => el.classList.contains("wl-premium") || el.classList.contains("wl-flower"));
const MOON = { x0: 0.239, x1: 0.327, y0: 0.153, y1: 0.203 };
const SUN = { x0: 0.631, x1: 0.765, y0: 0.149, y1: 0.211 };

type Box = { x: number; y: number; width: number; height: number };
const art = (page: Page) =>
  page.locator(".wl-art").boundingBox() as Promise<Box>;
/** The painting loaded (3.3 MB on the web's first visit; in the app's bundle it is local). */
const painted = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((r) => {
        const i = new Image();
        i.onload = () => r();
        i.onerror = () => r();
        i.src =
          document.querySelector(".wl-paint")?.getAttribute("src") ??
          "/art/welcome-premium.webp";
      }),
  );
const rel = (b: Box, a: Box) => ({
  x0: (b.x - a.x) / a.width,
  x1: (b.x + b.width - a.x) / a.width,
  y0: (b.y - a.y) / a.height,
  y1: (b.y + b.height - a.y) / a.height,
});
const apart = (p: ReturnType<typeof rel>, q: typeof MOON) =>
  p.x1 <= q.x0 || p.x0 >= q.x1 || p.y1 <= q.y0 || p.y0 >= q.y1;

test("the first run: the painting, and each element at the board's place", async ({
  page,
}) => {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/?lang=ar");
    await expect(page.getByTestId("welcome")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await painted(page);
    const a = await art(page);
    if (w / h > 0.47) {
      // A shorter screen: whole at its height, centred, the sky's colour beside it.
      expect(Math.round(a.height)).toBe(h);
      expect(Math.abs(a.x + a.width / 2 - w / 2)).toBeLessThan(1);
    } else expect([Math.round(a.width), Math.round(a.height)]).toEqual([w, h]);
    const at = async (sel: string) =>
      rel((await page.locator(sel).boundingBox())!, a);
    const prem = await premium(page);
    const disc = prem ? PREMIUM.disc : { x: 0.499, y: 0.359 };
    const name = await at(".wl-name");
    expect(Math.abs((name.x0 + name.x1) / 2 - disc.x)).toBeLessThan(0.01);
    expect(Math.abs((name.y0 + name.y1) / 2 - disc.y)).toBeLessThan(0.01);
    // add257 §2.1: no tagline; §2.3: the reference's line from 53.53%, centred, within 60% of the painting's width.
    // The premium welcome: «سورة الرعد» centred under the cloud at 890.7 of 2857.
    await expect(page.locator(".wl-tagline")).toHaveCount(0);
    const ref = await at(".wl-ref");
    if (prem) expect(Math.abs((ref.y0 + ref.y1) / 2 - PREMIUM.label)).toBeLessThan(0.004);
    else expect(Math.abs(ref.y0 - 0.5353)).toBeLessThan(0.005);
    expect(Math.abs((ref.x0 + ref.x1) / 2 - 0.5)).toBeLessThan(0.005);
    expect(ref.x1 - ref.x0).toBeLessThanOrEqual(0.6 + 0.001);
    await expect(page.locator(".wl-ref")).toHaveText(prem ? "سورة الرعد" : "الرعد ١٧");
    const start = await at(".wl-start");
    expect(Math.abs((start.x0 + start.x1) / 2 - 0.477)).toBeLessThan(0.005);
    // down: its box goes with its ink, the word's drawn letters on the middle of the marks' row (welcome-premium-3 §4.4;
    // welcome-premium-140.spec.ts «by the ink»), so no longer its top at 90%; the box's middle within the marks' rows below
    const pill = await at(".wl-lang-pill");
    expect(Math.abs((pill.x0 + pill.x1) / 2 - 0.5)).toBeLessThan(0.005);
    // add257 §2.2: the pill's centre at (50%, 16.49%), between the lamp's foot and the ring's top.
    expect(Math.abs((pill.y0 + pill.y1) / 2 - 0.1649)).toBeLessThan(0.005);
    expect(pill.y0).toBeGreaterThan(LAMP_FOOT);
    expect(pill.y1).toBeLessThan(prem ? PREMIUM.top : RING_TOP);
    const i = await at(".wl-mark-i");
    const palm = await at(".wl-mark-palm");
    expect(
      [i.x0, i.x1, palm.x0, palm.x1, i.y0, i.y1].map(
        (x) => Math.round(x * 1000) / 10,
      ),
    ).toEqual([25.8, 30.9, 64.6, 76.2, 89, 95.4]);
    // «ابدأ» between the marks, apart from both, and in their row.
    expect(start.x0).toBeGreaterThan(i.x1);
    expect(start.x1).toBeLessThan(palm.x0);
    expect((start.y0 + start.y1) / 2).toBeGreaterThan(i.y0);
    expect((start.y0 + start.y1) / 2).toBeLessThan(i.y1);
    expect(
      (await page.locator(".wl-start").boundingBox())!.height,
    ).toBeGreaterThanOrEqual(44);
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(SHOTS, `welcome-ar-${w}.png`) });
    }
  }
});

test("the language pill sits between the moon and the sun, whole, in the ten languages at three widths (add3)", async ({
  page,
}) => {
  for (const lang of LANGS)
    for (const [w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`/?lang=${lang}`);
      await page.evaluate(() => document.fonts.ready);
      const a = await art(page);
      const pill = page.locator(".wl-lang-pill");
      const p = rel((await pill.boundingBox())!, a);
      expect(apart(p, MOON), `${lang} ${w}: the moon`).toBe(true);
      expect(apart(p, SUN), `${lang} ${w}: the sun`).toBe(true);
      expect(p.x1 - p.x0, `${lang} ${w}: at most 104/440`).toBeLessThanOrEqual(
        104 / 440 + 0.001,
      );
      // Whole: nothing of its name cut, and «ابدأ» and the reference under the ring (add257) not cut either.
      for (const sel of [".wl-lang-pill", ".wl-start", ".wl-ref"])
        expect(
          await page
            .locator(sel)
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          `${lang} ${w} ${sel}`,
        ).toBe(true);
      await expect(page.locator(".wl-start")).toHaveText(WELCOME[lang].start);
      // «ابدأ», however long its word, stays between the two marks.
      const start = rel((await page.locator(".wl-start").boundingBox())!, a);
      expect(start.x0, `${lang} ${w}: the «i» mark`).toBeGreaterThan(0.309);
      expect(start.x1, `${lang} ${w}: the palm`).toBeLessThan(0.646);
      if (SHOTS && lang === "en") {
        await painted(page);
        await page.screenshot({
          path: path.join(SHOTS, `welcome-en-${w}.png`),
        });
      }
    }
});

// The disc's centre, measured from the painting's pixels (Welcome.tsx; the premium one in PREMIUM above).
const DISC_B5 = { x: 0.4992, y: 0.3592 };
/** The drawn letters of «مسلم» alone (everything else hidden, the word in black on white), read from a screenshot. */
async function inkCentre(page: Page) {
  await page.evaluate(() => {
    const wl = document.querySelector<HTMLElement>(".wl")!;
    wl.style.background = "#fff";
    const art = document.querySelector<HTMLElement>(".wl-art")!;
    art.style.background = "none";
    for (const el of Array.from(art.children) as HTMLElement[])
      if (!el.classList.contains("wl-name")) el.style.visibility = "hidden";
    // and what lies beside the painting (the flower arch's edge strip, its cap at the cutout)
    for (const el of Array.from(wl.children) as HTMLElement[]) if (el !== art) el.style.visibility = "hidden";
    document.querySelector<HTMLElement>(".wl-name")!.style.color = "#000";
  });
  const n = (await page.locator(".wl-name").boundingBox())!;
  const clip = {
    x: Math.max(0, n.x - 40),
    y: Math.max(0, n.y - 40),
    width: n.width + 80,
    height: n.height + 80,
  };
  const png = await page.screenshot({ clip });
  const box = await page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${b64}`)).blob(),
    );
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const g = c.getContext("2d")!;
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -1,
      y1 = -1;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if ((d[i] + d[i + 1] + d[i + 2]) / 3 < 128) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
      }
    return { w: c.width, x0, x1: x1 + 1, y0, y1: y1 + 1 };
  }, png.toString("base64"));
  const k = box.w / clip.width;
  return {
    x: clip.x + (box.x0 + box.x1) / 2 / k,
    y: clip.y + (box.y0 + box.y1) / 2 / k,
    ink: box,
  };
}

test.describe("the ink", () => {
  // The screenshot is read back in the page from a data: URL, which the app's content security policy refuses. At 3×,
  // as on an iPhone: at 1× the pixels alone round the ink's edges by up to half a pixel each.
  test.use({ bypassCSP: true, deviceScaleFactor: 3 });
  test("«مسلم» by its ink on the disc's centre, within a pixel, in the ten languages at three widths (0049 أ)", async ({
    page,
  }) => {
    for (const lang of LANGS)
      for (const [w, h] of SIZES) {
        await page.setViewportSize({ width: w, height: h });
        await page.goto(`/?lang=${lang}`);
        await page.evaluate(() => document.fonts.ready);
        await painted(page);
        const a = await art(page);
        const DISC = (await premium(page)) ? PREMIUM.disc : DISC_B5;
        const c = await inkCentre(page);
        expect(
          Math.abs(c.x - (a.x + DISC.x * a.width)),
          `${lang} ${w}: across`,
        ).toBeLessThanOrEqual(1);
        expect(
          Math.abs(c.y - (a.y + DISC.y * a.height)),
          `${lang} ${w}: down`,
        ).toBeLessThanOrEqual(1);
      }
  });
});

test("«ابدأ» a word alone: no frame, no ground, Amiri 26/440 in gold, its box at least 44 × 44 (0049 ج)", async ({
  page,
}) => {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/?lang=ar");
    await page.evaluate(() => document.fonts.ready);
    const a = await art(page);
    const st = await page.locator(".wl-start").evaluate((el) => {
      const c = getComputedStyle(el);
      const after = getComputedStyle(el, "::after");
      return {
        border: c.borderTopWidth,
        bg: c.backgroundColor,
        img: c.backgroundImage,
        color: c.color,
        size: parseFloat(c.fontSize),
        family: c.fontFamily,
        weight: c.fontWeight,
        after: after.content,
      };
    });
    expect(st.border).toBe("0px");
    expect(st.bg).toBe("rgba(0, 0, 0, 0)");
    expect(st.img).toBe("none");
    expect(["none", "normal"]).toContain(st.after);
    expect(st.color).toBe("rgb(241, 211, 145)");
    expect(st.family).toMatch(/Amiri/);
    expect(Number(st.weight)).toBeGreaterThanOrEqual(700);
    expect(Math.abs(st.size - (a.width * 26) / 440)).toBeLessThan(0.05);
    const b = (await page.locator(".wl-start").boundingBox())!;
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
    // 0055 ب: no focus is set at load, so no ring frames the word (WebKit drew one for a programmatic focus), and the
    // word is drawn in Amiri's own bold face, loaded, not a fallback.
    expect(await page.locator(".wl-start").evaluate((el) => document.activeElement === el)).toBe(false);
    expect(await page.locator(".wl-start").evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("none");
    expect(await page.evaluate(() => document.fonts.check('700 26px "Amiri Arabic"', "ابدأ"))).toBe(true);
  }
  // A keyboard reaches it by Tab, and only then is the ring drawn.
  for (let i = 0; i < 6 && !(await page.locator(".wl-start").evaluate((el) => document.activeElement === el)); i++)
    await page.keyboard.press("Tab");
  expect(await page.locator(".wl-start").evaluate((el) => document.activeElement === el)).toBe(true);
  expect(await page.locator(".wl-start").evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
});

// A later launch of the app on its home (Talal, 1 November 12:31, add-on 0072-add62 §1, in place of 0072-add29 §4):
// the whole welcome again, «ابدأ» and the language button, within two seconds; a widget's or a link's page at once.
test.describe("a later launch of the app (0072-add62 §1)", () => {
  test.skip(BRIEF_WELCOME, "the brief welcome is on (BRIEF_WELCOME)");
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("muslim.welcome.v1", "1");
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q: string) =>
        q === "(display-mode: standalone)"
          ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false } as MediaQueryList)
          : mm(q);
    });
  });
  test("the whole welcome again (as the app, on its home), and «ابدأ» to «يومك»", async ({ page }) => {
    const t0 = Date.now();
    await page.goto("/?lang=ar");
    await expect(page.getByTestId("welcome-start")).toBeVisible({ timeout: 2000 });
    expect(Date.now() - t0).toBeLessThan(2500);
    await expect(page.getByTestId("welcome-lang")).toBeVisible();
    await page.getByTestId("welcome-start").click();
    await expect(page.locator("#q")).toBeVisible();
    await expect(page.getByTestId("welcome")).toHaveCount(0);
  });
  test("opened on another page (a widget's or a link's): that page at once, no welcome", async ({ page }) => {
    await page.goto("/today/adhkar?lang=ar&part=morning");
    await expect(page.locator(".tool-chip").first()).toBeVisible();
    await expect(page.getByTestId("welcome")).toHaveCount(0);
  });
});

test.describe("a later launch of the app (0049 ب)", () => {
  test.skip(!BRIEF_WELCOME, "the brief welcome is off since add-on 0072-add29 §4 (BRIEF_WELCOME)");
  // The installed web app, as the iOS app: «ابدأ» pressed before, opened on its home.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("muslim.welcome.v1", "1");
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q: string) =>
        q === "(display-mode: standalone)"
          ? ({
              matches: true,
              media: q,
              addEventListener() {},
              removeEventListener() {},
              addListener() {},
              removeListener() {},
              onchange: null,
              dispatchEvent: () => false,
            } as MediaQueryList)
          : mm(q);
    });
  });
  test("the welcome a second and a half, without its buttons, then the home by itself", async ({
    page,
  }) => {
    await page.goto("/?lang=ar");
    const wl = page.getByTestId("welcome");
    await expect(wl).toHaveAttribute("data-mode", "brief");
    await expect(page.locator(".wl-start")).toHaveCount(0);
    await expect(page.locator(".wl-lang")).toHaveCount(0);
    await expect(page.locator(".wl-name")).toBeVisible();
    const t0 = Date.now();
    await expect(wl).toHaveCount(0, { timeout: 5000 });
    const shown = Date.now() - t0;
    expect(shown).toBeGreaterThan(1200);
    expect(shown).toBeLessThan(3000);
    await expect(page.locator("#q")).toBeVisible();
    if (SHOTS)
      await page.screenshot({
        path: path.join(SHOTS, "home-after-brief-ar.png"),
      });
  });
  test("a touch cuts it short", async ({ page }) => {
    await page.goto("/?lang=ar");
    const wl = page.getByTestId("welcome");
    await expect(wl).toHaveAttribute("data-mode", "brief");
    const t0 = Date.now();
    await wl.click({ position: { x: 30, y: 300 } });
    await expect(wl).toHaveCount(0);
    expect(Date.now() - t0).toBeLessThan(1000);
  });
  test("with reduced motion, no fade", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?lang=ar");
    await page.evaluate(() => {
      const w = window as unknown as { faded?: boolean };
      new MutationObserver(() => {
        if (document.querySelector(".wl-leaving")) w.faded = true;
      }).observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ["class"],
      });
    });
    await expect(page.getByTestId("welcome")).toHaveCount(0, { timeout: 5000 });
    expect(
      await page.evaluate(
        () => (window as unknown as { faded?: boolean }).faded ?? false,
      ),
    ).toBe(false);
  });
  test("opened on another page (a widget's or a link's): that page at once, no welcome", async ({
    page,
  }) => {
    await page.goto("/today/adhkar?lang=ar&part=morning");
    await expect(page.locator(".tool-chip").first()).toBeVisible();
    await expect(page.getByTestId("welcome")).toHaveCount(0);
  });
});
test("in a browser tab, not as the app: no brief welcome after «ابدأ»", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("muslim.welcome.v1", "1"),
  );
  await page.goto("/?lang=ar");
  await expect(page.locator("#q")).toBeVisible();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
});

test("«ابدأ» once: the home, and no welcome on the next run; «صفحة الترحيب» in «عن التطبيق» shows it again", async ({
  page,
}) => {
  await page.goto("/?lang=ar");
  await page.getByTestId("welcome-start").click();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
  await expect(page).toHaveURL(/\/(\?lang=ar)?$/);
  await page.reload();
  await expect(page.locator("#q")).toBeVisible();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
  await page.goto("/?lang=ar#about");
  await page.getByTestId("about-welcome").click();
  await expect(page.getByTestId("welcome")).toBeVisible();
  await page.getByTestId("welcome-start").click();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
});

test("the pill opens the language picker, and the welcome comes back in the language chosen", async ({
  page,
}) => {
  await page.goto("/?lang=ar");
  await page.getByTestId("welcome-lang").click();
  await expect(page).toHaveURL(/\/language/);
  await expect(page.getByTestId("welcome")).toHaveCount(0);
  await page
    .getByRole("button", { name: /English/ })
    .first()
    .click();
  await expect(page.getByTestId("welcome")).toBeVisible();
  await expect(page.locator(".wl-start")).toHaveText(WELCOME.en.start);
});

// Persian is a built interface language since add-on 0072-add152 §3 (shared/langs.ts): a Persian phone opens in Persian,
// right to left, as a phone in any built language does (src/v2/lang/first-run.ts); before, the buttons were English.
const FA_WELCOME = (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../src/i18n/packs/fa.json"), "utf8")) as Record<string, Record<string, string>>)["web/src/v2/welcome/strings.ts#WELCOME"];
test.describe("a Persian phone", () => {
  test.use({ locale: "fa-IR" });
  test("the first run: the welcome in Persian, right to left", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("welcome")).toBeVisible();
    await expect(page.locator(".wl-start")).toHaveText(FA_WELCOME.start);
    await expect(page.locator("html")).toHaveAttribute("lang", "fa");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator(".wl-lang-pill bdi")).toHaveAttribute(
      "lang",
      "fa",
    );
  });
});

// Reply 0061: the launch screen is this page as first drawn (the painting, «مسلم», the marks); the page's own first frame
// is the same, never an empty medallion, and what changes with the language (the reference under the ring since add257,
// the tagline before it; the pill and «ابدأ» on the
// first run) comes in once the page is drawn, in 200 ms, at once with reduced motion. Every frame of the welcome is
// sampled from the page's start (requestAnimationFrame).
type Frame = { name: boolean; img: boolean; drawn: boolean; tag: number; start: number };
const sampleFrames = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __frames: unknown[] };
    w.__frames = [];
    const tick = () => {
      const wl = document.querySelector(".wl");
      if (wl) {
        const n = wl.querySelector<HTMLElement>(".wl-name");
        const cs = n && getComputedStyle(n);
        const op = (sel: string) => {
          const el = wl.querySelector<HTMLElement>(sel);
          return el ? Number(getComputedStyle(el).opacity) : -1;
        };
        w.__frames.push({
          name: !!n && !!cs && n.textContent?.trim() === "مسلم" && cs.opacity === "1" && cs.visibility === "visible" && n.getBoundingClientRect().width > 0,
          img: !!wl.querySelector(".wl-paint"),
          drawn: wl.classList.contains("wl-drawn"),
          tag: op(".wl-ref"),
          start: op(".wl-start"),
        });
      }
      if (w.__frames.length < 600) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
const frames = (page: Page) =>
  page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);

test.describe("the first frame is the full welcome (0061)", () => {
  test("no frame with an empty medallion: «مسلم» from the first; the reference, the pill and «ابدأ» after the page is drawn", async ({
    page,
  }) => {
    await sampleFrames(page);
    await page.goto("/?lang=ar");
    await page.locator(".wl-drawn").waitFor();
    await page.waitForTimeout(500);
    const f = await frames(page);
    expect(f.length).toBeGreaterThan(5);
    expect(f.filter((x) => !x.name || !x.img)).toEqual([]);
    expect(f[0].drawn).toBe(false);
    for (const x of f.filter((x) => !x.drawn)) expect([x.tag, x.start]).toEqual([0, 0]);
    expect([f.at(-1)!.tag, f.at(-1)!.start]).toEqual([1, 1]);
    // In between, a soft fade (some frame part way), 200 ms.
    expect(f.some((x) => x.tag > 0 && x.tag < 1)).toBe(true);
    expect(await page.locator(".wl-ref").evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0.2s");
  });
  // In the app the page waits for it to be decoded (seen in the simulator, relay/w1/0055-report.md); in a browser tab
  // nothing covers the page and the reference waits 0.8 s at most, so here only what it is.
  test("the painting is an <img decoding=sync>, not a CSS background", async ({
    page,
  }) => {
    await page.goto("/?lang=ar");
    await page.locator(".wl-drawn").waitFor();
    await expect.poll(() => page.locator(".wl-paint").evaluate((el: HTMLImageElement) => el.complete)).toBe(true);
    const p = await page.locator(".wl-paint").evaluate((el: HTMLImageElement) => ({
      complete: el.complete,
      w: el.naturalWidth,
      h: el.naturalHeight,
      decoding: el.decoding,
      alt: el.alt,
      hidden: el.getAttribute("aria-hidden"),
    }));
    expect(p).toEqual({ complete: true, w: 1320, h: 2857, decoding: "sync", alt: "", hidden: "true" });
    expect(await page.locator(".wl-art").evaluate((el) => getComputedStyle(el).backgroundImage)).toBe("none");
    // The painting fills the box, as the background did (100% 100%).
    const a = (await page.locator(".wl-art").boundingBox())!;
    const i = (await page.locator(".wl-paint").boundingBox())!;
    expect([i.x, i.y, i.width, i.height]).toEqual([a.x, a.y, a.width, a.height]);
  });
  test("with reduced motion: the reference at once, no frame part way", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await sampleFrames(page);
    await page.goto("/?lang=ar");
    await page.locator(".wl-drawn").waitFor();
    await page.waitForTimeout(300);
    const f = await frames(page);
    expect(f.filter((x) => !x.name)).toEqual([]);
    expect(f.filter((x) => x.tag > 0 && x.tag < 1)).toEqual([]);
    expect(f.at(-1)!.tag).toBe(1);
  });
  // The premium welcome too, «سورة الرعد» (.wl-ref) included: since 3ed6488cf the cloud never grows, so nothing on the page
  // moves with the text size (the independent review of welcome-premium-140, condition 1, report-3).
  test("at 135% text the welcome is as at 100%: every element in its place and size", async ({ page }) => {
    const boxes = async () => {
      await page.locator(".wl-drawn").waitFor();
      await page.evaluate(() => document.fonts.ready);
      return page.evaluate(() =>
        [".wl-art", ".wl-name", ".wl-ref", ".wl-lang-pill", ".wl-start", ".wl-mark-i", ".wl-mark-palm"].map((s) => {
          const r = document.querySelector(s)!.getBoundingClientRect();
          return [s, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
        }),
      );
    };
    for (const lang of ["ar", "en"]) {
      await page.goto(`/?lang=${lang}`);
      const at100 = await boxes();
      await page.evaluate(() => (document.documentElement.style.fontSize = "135%"));
      await page.waitForTimeout(200);
      expect(await boxes(), lang).toEqual(at100);
    }
  });
});

test.describe("a later launch, its first frame (0061)", () => {
  test.skip(!BRIEF_WELCOME, "the brief welcome is off since add-on 0072-add29 §4 (BRIEF_WELCOME)");
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("muslim.welcome.v1", "1");
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q: string) =>
        q === "(display-mode: standalone)"
          ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false } as MediaQueryList)
          : mm(q);
    });
  });
  test("the brief welcome: no frame with an empty medallion, the reference after the page is drawn", async ({ page }) => {
    await sampleFrames(page);
    await page.goto("/?lang=ar");
    await expect(page.getByTestId("welcome")).toHaveAttribute("data-mode", "brief");
    await page.locator(".wl-drawn").waitFor();
    await page.waitForTimeout(400);
    const f = (await frames(page)).filter((x) => x.tag >= 0);
    expect(f.length).toBeGreaterThan(5);
    expect(f.filter((x) => !x.name || !x.img)).toEqual([]);
    for (const x of f.filter((x) => !x.drawn)) expect(x.tag).toBe(0);
    expect(f.at(-1)!.tag).toBe(1);
  });
});

// add-on 0072-add257 §2.4: for VoiceOver the painting stays hidden, and after «مسلم» a paragraph holds the reference of
// the ayah painted round the shamsa in the interface's language, never the ayah's words (CLAUDE.md §11; the
// coordinator's decision pending Talal's answer to decision 379).
test("the ayah's reference for the screen reader after «مسلم», never its words (add257 §2.4, CLAUDE.md §11)", async ({ page }) => {
  await page.goto("/?lang=ar");
  await page.locator(".wl-drawn").waitFor();
  const prem = await premium(page);
  // B5: a hidden line after «مسلم»; the premium welcome: its cloud, an image named by the reference alone (the ayah
  // panel's title, cloudA11y), once
  const sr = prem ? page.getByTestId("welcome-cloud") : page.getByTestId("welcome-ayah-ref");
  const said = async () => (prem ? await sr.getAttribute("aria-label") : await sr.textContent());
  const AR = prem ? "سورة الرعد: ١٧" : "الرعد ١٧";
  await expect(sr).toHaveAttribute("lang", "ar");
  expect(await said()).toBe(AR);
  if (prem) {
    await expect(sr).toHaveAttribute("role", "img");
    await expect(page.getByTestId("welcome-ayah-ref")).toHaveCount(0);
  }
  // no word of the ayah anywhere a screen reader reads on the page: the accessibility tree (the premium welcome draws
  // the ayah live in its cloud, hidden from it: aria-hidden); in B5 not even in the page's text
  const tree = await page.getByTestId("welcome").ariaSnapshot();
  for (const word of RING_AYAH.text.split(" ").filter((w) => w.length > 3)) expect(tree.includes(word), word).toBe(false);
  expect(tree).toContain(AR);
  expect(tree.split(prem ? "١٧" : "الرعد ١٧").length - 1, "read once").toBe(1);
  if (!prem) {
    const read = await page.getByTestId("welcome").evaluate((el) => (el as HTMLElement).innerText + (el.textContent ?? ""));
    for (const word of RING_AYAH.text.split(" ").filter((w) => w.length > 3)) expect(read.includes(word), word).toBe(false);
  } else await expect(page.getByTestId("welcome-ayah")).toHaveAttribute("aria-hidden", "true");
  // read after «مسلم»: the next in the page's order
  const order = await page.evaluate((sel) => {
    const n = document.querySelector(".wl-name")!;
    const p = document.querySelector(sel)!;
    return !!(n.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING);
  }, prem ? "[data-testid=welcome-cloud]" : "[data-testid=welcome-ayah-ref]");
  expect(order).toBe(true);
  if (!prem) {
    const box = (await sr.boundingBox())!;
    expect(box.width * box.height).toBeLessThanOrEqual(1);
  }
  await expect(page.locator(".wl-paint")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator(".wl-ref")).toHaveAttribute("aria-hidden", "true");
  // in English: the reference in the panel's words
  await page.goto("/?lang=en");
  await page.locator(".wl-drawn").waitFor();
  await expect(page.locator(".wl-ref")).toHaveText("Surah 13, ayah 17");
  expect(await said()).toBe("Surah 13, ayah 17");
  await expect(sr).toHaveAttribute("lang", "en");
  // no island rim in a browser
  await expect(page.getByTestId("welcome-island")).toHaveCount(0);
});

// add-on 0072-add257 §5.4 (add255 §5): the pill's name, «ابدأ» and the reference whole in their frames, in every served
// language, at 375 and 430.
test.describe("text in its frame on the welcome page, every served language (add257 §5.4)", () => {
  const rows: { lang: string; width: number; bad: string[] }[] = [];
  for (const width of [375, 430])
    test(`at ${width}`, async ({ page }) => {
      test.setTimeout(600_000);
      await page.setViewportSize({ width, height: Math.round(width / 0.4602) });
      // every served language (data/served-langs.json, as web/src/v2/lang/served.ts): the 32 interface languages in
      // themselves, the others with the English interface and their own name on the pill
      for (const lang of (served.langs as { code: string }[]).map((l) => l.code)) {
        await page.goto(`/?lang=${lang}`);
        await page.locator(".wl-drawn").waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(100);
        const bad = await page.evaluate(() => {
          const out: string[] = [];
          const art = document.querySelector(".wl-art")!.getBoundingClientRect();
          const inFrame = (sel: string, frame: DOMRect) => {
            const el = document.querySelector<HTMLElement>(sel)!;
            const r = el.getBoundingClientRect();
            if (r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1 || r.bottom > frame.bottom + 1) out.push(`${sel} out of its frame`);
            if (el.scrollWidth > el.clientWidth + 1) out.push(`${sel} cut (${el.scrollWidth} > ${el.clientWidth})`);
          };
          inFrame(".wl-lang-pill", document.querySelector(".wl-lang")!.getBoundingClientRect());
          // «ابدأ» between the two marks
          const i = document.querySelector(".wl-mark-i")!.getBoundingClientRect();
          const palm = document.querySelector(".wl-mark-palm")!.getBoundingClientRect();
          const s = document.querySelector(".wl-start")!.getBoundingClientRect();
          if (s.left < i.right || s.right > palm.left) out.push(".wl-start over a mark");
          inFrame(".wl-start", art);
          // the reference: one line, within 60% of the painting's width
          const ref = document.querySelector<HTMLElement>(".wl-ref")!;
          const rr = ref.getBoundingClientRect();
          if (rr.width > art.width * 0.6 + 1) out.push(`.wl-ref wider than 60% (${Math.round(rr.width)} of ${Math.round(art.width)})`);
          const lh = parseFloat(getComputedStyle(ref).lineHeight);
          if (rr.height > lh * 1.5) out.push(".wl-ref on more than one line");
          inFrame(".wl-ref", art);
          return out;
        });
        rows.push({ lang, width, bad });
      }
      const failed = rows.filter((r) => r.width === width && r.bad.length);
      console.log(`${width}: ${rows.filter((r) => r.width === width).length} languages, ${failed.length} with text out of its frame`);
      expect(failed).toEqual([]);
    });
});

// add257 §5.8: accessibility of the welcome page, axe-core's WCAG 2.x A/AA rules as in a11y-1.3.spec.ts: no serious or
// critical violation, in Arabic, English and Urdu.
for (const lang of ["ar", "en", "ur"])
  test(`a11y of the welcome page in ${lang}: no serious or critical axe violation (add257)`, async ({ page }) => {
    await page.goto(`/?lang=${lang}`);
    await page.locator(".wl-drawn").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const r = await new AxeBuilder({ page }).include("[data-testid=welcome]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
    expect(bad).toEqual([]);
  });
