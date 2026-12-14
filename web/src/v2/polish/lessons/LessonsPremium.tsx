// The lessons in the premium design (relay/w1/topics/lessons-premium.md B14, Talal 13 Dec 23:15–14 Dec 00:40; the
// approved board relay/w1/0072-review-queue/design-audit/lessons/models_final.html, final-board.png and the shots
// final-1-wudu, final-1b-prayer-step, final-2-prayer, final-3-tajweed), read only in a build with VITE_POLISH_LESSONS=on:
// the frame of every lesson page (/today/lesson/<id>): the premium page (polish/empty/PremiumPage.tsx: the painted
// header clear of the clock and the island, header-safe-area.md; the paper by day and the lapis sky by night with
// «ضوء الوقت»; the night's stars clear of every frame; framed words centred by their ink) around the lesson as it is.
// The lesson's own renderer draws inside it unchanged (lesson-host.tsx); what changes is its look (lessons-premium.css)
// and, through LessonLookContext, the time's light for its figure and the prayer scene (the lessons' lesson.js
// opts.premium). No text, evidence, posture or step order changes here.
// Motion (motion-premium.md): the page comes in the way the language reads (PremiumPage); the moment is the figure's own
// soft move into the next posture as today (1.5 s, unchanged), the card sliding in with it (lessons-premium.css, 200 ms);
// with «تقليل الحركة» a fade or nothing.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useDaySky } from "../../daily/day-clock";
import { lightOf } from "../../home/wcard/wcard-model";
import type { InkAxes } from "../../ink-centre";
import { PremiumPage } from "../empty/PremiumPage";
import { LessonLookContext, type LessonPainted } from "./look";
import "./lessons-premium.css";

/** The lessons' framed words and marks, centred by their ink (CLAUDE.md §8; ink-nudge.ts): the stage's chips, the step
 *  bar's buttons, «استمع», the prayer's choice and its switch, the tajweed book's button and the chapters' numbers. */
export const LP_FRAMES: Record<string, InkAxes> = {
  ".lp .stage .cap": "both",
  ".lp .stage .noface": "both",
  ".lp .stepper .btn": "both",
  ".lp .hear-btn": "both",
  ".lp .pm-mode-btn": "both",
  ".lp .pm-bar .btn": "both",
  ".lp .tj-title .tj-src a": "both",
  ".lp .tj-n": "both",
  ".lp .tj-btn": "both",
};

/** What the night's stars keep clear of entire: the stage, the cards, the step bar and the prayer's rows. */
const LP_WHOLE =
  ".lp .stage, .lp .card, .lp .stepper, .lp .pm-bar, .lp .pm-map, .lp .tj-card, .lp footer section, .lp .content-note, .lp .tj-stepper";

export default function LessonsPremium({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const light = lightOf(useDaySky().state);
  // the painted figure (add-on 00:40ب, awaiting Talal's approval), in a build with VITE_LESSONS_PAINTED=on only: its ink
  // line's module loaded here, in a chunk of its own, before the lesson is drawn (so the figure is made once, painted)
  const [painted, setPainted] = useState<LessonPainted | null>(null);
  useEffect(() => {
    if (import.meta.env.VITE_LESSONS_PAINTED !== "on") return;
    let live = true;
    void import("three/addons/effects/OutlineEffect.js").then((m) => {
      if (live) setPainted({ Outline: m.OutlineEffect });
    });
    return () => {
      live = false;
    };
  }, []);
  const look = useMemo(() => ({ light, painted }), [light, painted]);
  const waiting = import.meta.env.VITE_LESSONS_PAINTED === "on" && !painted;
  return (
    <PremiumPage
      title={title}
      className={`lp lp-${id}`}
      frames={LP_FRAMES}
      whole={LP_WHOLE}
      testId="lessons-premium"
    >
      <LessonLookContext.Provider value={look}>
        {waiting ? null : children}
      </LessonLookContext.Provider>
    </PremiumPage>
  );
}
