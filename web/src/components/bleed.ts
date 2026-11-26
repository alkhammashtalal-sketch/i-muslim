// The ornament bands from the screen's edge to its edge on the iPad, the content in the column (Talal's decision 4,
// 26 November 23:03: «شريط الزخرفة في الآيباد من حافة الشاشة للحافة والمحتوى في العمود»). Wherever the page is a
// column narrower than the screen (the iPad, a wide window), the gaps between the column and the screen's two edges are
// measured here, as --bleed-l and --bleed-r on the root (px), with data-bleed set. The home's scroll then reaches the
// screen's edges by as much (its content box, the column's, unchanged), and each band goes out to them (bleed.css).
// On a phone the column is the screen: nothing is set, and nothing changes (0 px against the phone references).
import { useLayoutEffect, type RefObject } from "react";
import { bandHeight } from "./band-fit";

export type Bleed = { l: number; r: number };

/** The gaps on each side of a column whose box runs from `left` to `right` on a screen `vw` wide (whole px; a gap under
 *  one px is none). */
export function bleedOf(left: number, right: number, vw: number): Bleed | null {
  const l = Math.max(0, Math.round(left));
  const r = Math.max(0, Math.round(vw - right));
  return l + r >= 1 ? { l, r } : null;
}

/** The root's bleed, as set by watchBleed (null on a phone), for an element on the home's scroll (null elsewhere: a
 *  look's preview in a sheet keeps its bands in its own frame). */
export function currentBleed(el: Element): Bleed | null {
  const root = document.documentElement;
  if (!root.hasAttribute("data-bleed") || !el.closest(".scroll.is-home"))
    return null;
  const cs = getComputedStyle(root);
  return {
    l: parseFloat(cs.getPropertyValue("--bleed-l")) || 0,
    r: parseFloat(cs.getPropertyValue("--bleed-r")) || 0,
  };
}

export const BLEED_EVENT = "muslim:bleed";

/** Measures `col` against the screen on every resize; returns the stop. */
export function watchBleed(col: HTMLElement): () => void {
  const root = document.documentElement;
  let last = "";
  const run = () => {
    const r = col.getBoundingClientRect();
    const b = r.width > 0 ? bleedOf(r.left, r.right, root.clientWidth) : null;
    const key = b ? `${b.l},${b.r}` : "";
    if (key === last) return;
    last = key;
    if (b) {
      root.style.setProperty("--bleed-l", `${b.l}px`);
      root.style.setProperty("--bleed-r", `${b.r}px`);
      root.setAttribute("data-bleed", "");
    } else {
      root.style.removeProperty("--bleed-l");
      root.style.removeProperty("--bleed-r");
      root.removeAttribute("data-bleed");
    }
    window.dispatchEvent(new Event(BLEED_EVENT));
  };
  run();
  const ro =
    typeof ResizeObserver === "function" ? new ResizeObserver(run) : null;
  ro?.observe(col);
  ro?.observe(root);
  window.addEventListener("resize", run);
  return () => {
    ro?.disconnect();
    window.removeEventListener("resize", run);
    root.style.removeProperty("--bleed-l");
    root.style.removeProperty("--bleed-r");
    root.removeAttribute("data-bleed");
  };
}

/** A band.webp band that runs to the screen's edges where the page bleeds: its height (--band-h on the element) is the
 *  one at which a whole number of half tiles fills its width (band-fit.ts), from `base` (--band-base), its height on a
 *  phone; with no bleed both properties are removed and the band is drawn exactly as before. */
export function useBleedBand(ref: RefObject<HTMLElement | null>, base: number) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const w = el.getBoundingClientRect().width;
      if (currentBleed(el) && w > 0) {
        el.style.setProperty("--band-h", `${bandHeight(w, base).toFixed(3)}px`);
        el.style.setProperty("--band-base", `${base.toFixed(3)}px`);
      } else {
        el.style.removeProperty("--band-h");
        el.style.removeProperty("--band-base");
      }
    };
    fit();
    const ro =
      typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    window.addEventListener(BLEED_EVENT, fit);
    return () => {
      ro?.disconnect();
      window.removeEventListener(BLEED_EVENT, fit);
    };
  }, [ref, base]);
}
