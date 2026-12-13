// The visual polish, batch 1 (relay/w1/topics/design-audit-1.md G1, Talal 12 Dec 18:43: «ابغى جمالية، ابغى واقعية، ابغى
// نظافة … ابغى شيء هاي اند»). Talal's rule «التصميم الحالي لا يُحذف»: every change of look sits behind this one switch, and
// the current look stays the default. On only when the build sets VITE_POLISH_G1=on. Vite writes the value into the code
// at build time (as VITE_ADHKAR_FOCUS, adhkar/focus/flag.ts), so off it is the literal false. Each place in the app reads
// `import.meta.env.VITE_POLISH_G1 === 'on'` itself (App.tsx, ToolParts.tsx, place.tsx), not this constant: the bundler
// folds a value in the module where it is written before it splits the chunks, so off, every branch is dead code, the
// polish's chunks (start.ts and its style sheet, head.tsx) are not in the build, and the build is byte for byte the one
// without this batch. Outside a vite build (the unit tests) it is not set: off.

/** The switch from the build's setting. */
export const polishOn = (setting: string | undefined) => setting === 'on'

export const POLISH_G1: boolean = import.meta.env.VITE_POLISH_G1 === 'on'
