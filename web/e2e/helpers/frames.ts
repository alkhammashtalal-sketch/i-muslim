import type { Page } from '@playwright/test'

/** Waits for two frames of the page: the layout a resize leads to once the page has fitted itself to it. A part that
 *  fits itself from measuring (the lessons' step bar, web/src/lessons/stepper-fit.js) does so in the frame after the
 *  resize, and on a loaded machine that frame came after a fixed 250 ms wait: the Hausa «Na gaba» was measured in the
 *  one-row bar of the 390 width, off a 320 screen (visual-158, add-on 0072-add158 §2.2). */
export const frames = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))).catch(() => undefined)
