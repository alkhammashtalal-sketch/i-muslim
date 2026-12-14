// The lessons in the premium design (relay/w1/topics/lessons-premium.md B14), behind VITE_POLISH_LESSONS: what the
// premium frame (LessonsPremium.tsx) tells the lesson inside it. Read by lesson-host.tsx only where the flag is written
// in its own module, so a build without the flag never reads it; the context is made pure, so it is not in that build.
import { createContext } from "react";
import type { Light } from "../../home/wcard/wcard-model";

/** The lesson's look in the premium frame: the time's light (the widget's SkyLight state). */
export type LessonLook = { light: Light };

export const LessonLookContext = /*#__PURE__*/ createContext<LessonLook | null>(
  null,
);
