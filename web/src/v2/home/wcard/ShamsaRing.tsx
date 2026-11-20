// The four circles of «يومك» (add-on 0072-add220 §3): drawn crisp in code from the widget's ShamsaRings
// (NameViews.swift: sixteen rays and two rings, here in the board's gold, build.py `tile`) round a lapis disc, the
// parchment disc inside it and the icon in lapis; never the bitmap shamsa at a small size. «الله» in Amiri bold.
import type { ReactNode } from 'react'

const D = 76

/** The rays and rings for a disc of side D, as the board draws them. */
const RAYS = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI) / 8
  const r0 = D * 0.4
  const r1 = D * (i % 2 === 0 ? 0.49 : 0.455)
  return { x0: D / 2 + r0 * Math.sin(a), y0: D / 2 - r0 * Math.cos(a), x1: D / 2 + r1 * Math.sin(a), y1: D / 2 - r1 * Math.cos(a), major: i % 2 === 0 }
})

export function ShamsaRing({ children }: { children: ReactNode }) {
  return (
    <span className="wc-ring" aria-hidden="true">
      <svg className="wc-ring-art" width={D} height={D} viewBox={`0 0 ${D} ${D}`} focusable="false">
        {RAYS.map((r, i) => (
          <line key={i} x1={r.x0.toFixed(2)} y1={r.y0.toFixed(2)} x2={r.x1.toFixed(2)} y2={r.y1.toFixed(2)} stroke="#e2c27c" strokeWidth={r.major ? 1.6 : 1.1} strokeLinecap="round" opacity={r.major ? 0.95 : 0.7} />
        ))}
        <circle cx={D / 2} cy={D / 2} r={(D * 0.37).toFixed(2)} fill="none" stroke="#c9a04e" strokeWidth="1.6" />
        <circle cx={D / 2} cy={D / 2} r={(D * 0.335).toFixed(2)} fill="none" stroke="#e2c27c" strokeWidth="0.8" opacity=".7" />
      </svg>
      <span className="wc-ring-disc">{children}</span>
    </span>
  )
}

/** «الله» in the disc, in Amiri bold (the «هو الله» circle). */
export const AllahWord = () => (
  <span className="wc-allah" lang="ar" dir="rtl">
    الله
  </span>
)
