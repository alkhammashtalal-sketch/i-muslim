// The lessons in the premium design (relay/w1/topics/lessons-premium.md B14), behind VITE_POLISH_LESSONS: what the
// premium frame (LessonsPremium.tsx) tells the lesson inside it. Read by lesson-host.tsx only where the flag is written
// in its own module, so a build without the flag never reads it; the context is made pure, so it is not in that build.
import { createContext } from "react";
import type { Light } from "../../home/wcard/wcard-model";

/** The painted figure's look (add-on 00:40ب, awaiting Talal's approval), in a build with VITE_LESSONS_PAINTED=on only:
 *  three.js's OutlineEffect, loaded by the frame in its own chunk and handed to the prayer lesson's figure. */
export type LessonPainted = { Outline: unknown };

/** The scene of «حبر» (lessons/ink-scene.js inkScene), handed to the three lessons by that style's page alone
 *  (theme/lessons/LessonsInk.tsx), so neither it nor its figure is in a build without VITE_THEME_INK. */
export type LessonInkScene = (
  kind: "prayer" | "wudu" | "hajj",
  stageOf: () => Element | null,
) => unknown;

/** The lesson's look in the premium frame: the time's light (the widget's SkyLight state), and the painted figure. */
export type LessonLook = {
  light: Light;
  painted?: LessonPainted | null;
  ink?: LessonInkScene | null;
};

export const LessonLookContext = /*#__PURE__*/ createContext<LessonLook | null>(
  null,
);
