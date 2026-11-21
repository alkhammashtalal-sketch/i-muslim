// The qibla's two marks, A the cube and B the seal (web/src/v2/home/sky/Marks.tsx), as drawn in f753ada4 and unchanged:
// one code for the sky and for their preview in «مظهر يومك» (LookSettings.tsx), so what is chosen is what is drawn.
// Vector only; no figure of a person or an animal.
/** The brass of the qibla mark: its light (the polished rim), body and shadow, and the dark edge. The rim and the edge
 *  together hold it 3:1 against any sky: the light against the dark and middle ones, the edge against the light. */
export const BRASS = { light: '#f6dc96', body: '#c89a45', shade: '#7a5520', edge: '#2e1c06' }

/** A: the cube in a slight perspective (top, front, side), lit from the upper left like the rete, its belt engraved. */
export const CubeA = ({ id }: { id: string }) => (
  <svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={BRASS.body} />
        <stop offset="1" stopColor={BRASS.shade} />
      </linearGradient>
      <linearGradient id={`${id}-t`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={BRASS.light} />
        <stop offset="1" stopColor={BRASS.body} />
      </linearGradient>
    </defs>
    {/* the polished rim: a light hairline round the whole silhouette, outside its dark edge (so the mark holds 3:1 on
        dark, middle and light skies alike) */}
    <path d="M-6.5-2.5-3-5.5H7V4.5L3.5 7.5H-6.5Z" fill="none" stroke={BRASS.light} strokeWidth="2.6" strokeLinejoin="round" />
    {/* front, side, top */}
    <path d="M-6.5-2.5H3.5V7.5H-6.5Z" fill={`url(#${id}-f)`} stroke={BRASS.edge} strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M3.5-2.5 7-5.5V4.5L3.5 7.5Z" fill={BRASS.shade} stroke={BRASS.edge} strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M-6.5-2.5-3-5.5H7L3.5-2.5Z" fill={`url(#${id}-t)`} stroke={BRASS.edge} strokeWidth="0.9" strokeLinejoin="round" />
    {/* the belt, engraved: a light line over its dark cut */}
    <path d="M-6.5 0.6H3.5L7-2.4" fill="none" stroke={BRASS.edge} strokeWidth="1.5" />
    <path d="M-6.5 0.1H3.5L7-2.9" fill="none" stroke={BRASS.light} strokeWidth="0.7" />
  </svg>
)
/** B: the flat seal, a square plate with a thin gold band and a small notch that points to the qibla (rotated). */
export const SealB = ({ id, angle }: { id: string; angle: number }) => (
  <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true" focusable="false" style={{ transform: `rotate(${angle}deg)` }}>
    <defs>
      <linearGradient id={`${id}-p`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={BRASS.light} />
        <stop offset="0.55" stopColor={BRASS.body} />
        <stop offset="1" stopColor={BRASS.shade} />
      </linearGradient>
    </defs>
    {/* the polished rim round the plate and its notch */}
    <path d="M-6.6-6.6H-2.2L0-10 2.2-6.6H6.6V6.6H-6.6Z" fill="none" stroke={BRASS.light} strokeWidth="2.8" strokeLinejoin="round" />
    {/* the notch, outward (up before the rotation) */}
    <path d="M-2.2-6.6 0-10 2.2-6.6Z" fill={BRASS.body} stroke={BRASS.edge} strokeWidth="0.9" strokeLinejoin="round" />
    <rect x="-6.6" y="-6.6" width="13.2" height="13.2" rx="1.2" fill={`url(#${id}-p)`} stroke={BRASS.edge} strokeWidth="1" />
    <path d="M-6.6-2.6H6.6" stroke={BRASS.edge} strokeWidth="1.8" />
    <path d="M-6.6-3.1H6.6" stroke={BRASS.light} strokeWidth="0.7" />
    <rect x="-4.4" y="-4.4" width="8.8" height="8.8" rx="0.6" fill="none" stroke={BRASS.edge} strokeWidth="0.5" opacity="0.55" />
  </svg>
)

/** The qibla on «السماء»'s night horizon as the NightHome board draws it (build2.py qibla_mark, decision 265 (أ) §2):
 *  the cube in outline, dark with a gold edge and its gold belt, and a thin stem down to the ridge. */
export const HorizonCube = () => (
  <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden="true" focusable="false">
    <path d="M11 2l9 4.5v11L11 22 2 17.5v-11z" fill="#11131a" stroke="#e2c27c" strokeWidth="1" />
    <path d="M2 9.3l9 4.5 9-4.5" fill="none" stroke="#d4ad5e" strokeWidth="2.2" />
    <path d="M11 13.8V22" stroke="#e2c27c" strokeWidth=".8" />
  </svg>
)
