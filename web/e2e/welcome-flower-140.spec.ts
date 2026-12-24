import { expect, test, type Page } from "@playwright/test";

// B8, «القوس من الورد» (relay/w1/topics/welcome-flower-arch.md; Talal 13 December 16:34–17:03), on a flower-arch build
// (VITE_WELCOME_DESIGN=flower npm run build:native, then a preview; never the live link), with the app's own CSP in force
// (no bypass: what the page sets goes through the CSSOM). A browser knows no cutout: the rosette by default, the chain
// with ?wltop=chain (the launch image's and these tests' choice; never in the app).
//   cd web && VITE_WELCOME_DESIGN=flower npm run build:native && npx vite preview --port <p>
//   BASE_URL=http://localhost:<p> npx playwright test e2e/welcome-flower-140.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ""), "previews only, never the live link");
test.use({ serviceWorkers: "block", storageState: { cookies: [], origins: [] }, deviceScaleFactor: 3 });
// the app's own CSP is only in that build (as welcome-cloud-csp-140.spec.ts): GitHub builds the web app, the Mac this one
test.beforeEach(async ({ request }) => {
  test.skip(!/http-equiv="Content-Security-Policy"/.test(await (await request.get("/")).text()), "the native build only (npm run build:native)");
});

async function open(page: Page, query: string, w = 440, h = 956) {
  const refused: string[] = [];
  page.on("console", (m) => {
    if (/Refused to apply|Content Security Policy/.test(m.text())) refused.push(m.text());
  });
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`/?lang=ar${query}`);
  await page.locator(".wl-drawn").waitFor();
  test.skip((await page.locator(".wl").getAttribute("data-design")) !== "flower", "not a flower-arch build");
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content"), "run on build:native").toMatch(/style-src 'self'/);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  expect(refused, "the page's own styles refused by the CSP").toEqual([]);
}

test("a browser: the rosette painting as it is, no chain sprite and no cap", async ({ page }) => {
  await open(page, "");
  await expect(page.locator(".wl")).toHaveAttribute("data-top", "rosette");
  await expect(page.locator(".wl-paint")).toHaveAttribute("src", "/art/welcome-flower-rosette.webp");
  await expect(page.locator(".wl-chain")).toHaveCount(0);
  await expect(page.locator(".wl-cap")).toHaveCount(0);
  // the island's rim of the premium welcome is not drawn on the flower arch, anywhere
  await expect(page.locator(".wl-isle")).toHaveCount(0);
});

for (const [w, h] of [[440, 956], [375, 812], [375, 667]] as const)
  test(`?wltop=chain at ${w} × ${h}: the base painting and its own chain sprite over the band it came from, whole (no cutout known)`, async ({ page }) => {
    await open(page, "&wltop=chain", w, h);
    await expect(page.locator(".wl")).toHaveAttribute("data-top", "chain");
    await expect(page.locator(".wl-paint")).toHaveAttribute("src", "/art/welcome-flower.webp");
    const chain = page.locator(".wl-chain");
    await expect(chain).toHaveAttribute("src", "/art/welcome-flower-chain.webp");
    await expect(chain).toHaveAttribute("data-clip", "0.00");
    const art = (await page.locator(".wl-art").boundingBox())!;
    const c = (await chain.boundingBox())!;
    const k = art.width / 1320;
    expect(Math.abs(c.x - (art.x + 644 * k))).toBeLessThan(0.05);
    expect(Math.abs(c.y - art.y)).toBeLessThan(0.05);
    expect(Math.abs(c.width - 32 * k)).toBeLessThan(0.05);
    expect(Math.abs(c.height - (286 / 2857) * art.height)).toBeLessThan(0.05);
    // the sprite decoded, and drawn through the CSSOM (its clip-path), not a style attribute the CSP would refuse
    expect(await chain.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth === 32 && el.naturalHeight === 286)).toBe(true);
    expect(await chain.evaluate((el) => getComputedStyle(el).clipPath)).toMatch(/^inset\(0px/);
  });

test("the cloud: the medallion's cream (no glow, no paper noise) and «مسلم»'s ink #1b3466", async ({ page }) => {
  await open(page, "");
  const st = await page.evaluate(() => {
    const svg = document.querySelector(".wl-cloud-svg")!;
    const groups = [...svg.querySelectorAll(":scope > g")].map((g) => g.getAttribute("fill"));
    return {
      groups,
      image: svg.querySelector("#wlc-cream image")?.getAttribute("href"),
      glow: svg.querySelectorAll('[fill="url(#wlc-glow)"]').length,
      paper: svg.querySelectorAll('[filter="url(#wlc-paper)"]').length,
      ayah: getComputedStyle(document.querySelector(".wl-ayah")!).color,
      name: getComputedStyle(document.querySelector(".wl-name")!).color,
    };
  });
  expect(st.groups).toContain("url(#wlc-cream)");
  expect(st.groups).not.toContain("url(#wlc-fill)");
  expect(st.image).toBe("/art/welcome-flower-cream.webp");
  expect([st.glow, st.paper]).toEqual([0, 0]);
  expect(st.ayah).toBe("rgb(27, 52, 102)");
  expect(st.ayah).toBe(st.name);
  expect(await page.evaluate(async () => {
    const i = new Image();
    i.src = "/art/welcome-flower-cream.webp";
    await i.decode();
    return [i.naturalWidth, i.naturalHeight];
  })).toEqual([400, 400]);
});
