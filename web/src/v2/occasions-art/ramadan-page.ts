// Which page «رمضان» (/today/ramadan) is, in one place (islamic-art-1224.md «الصفحات»: «في «مزخرف» يبقى شكله، وتُضاف له
// المعلّقات وحدها»): the ornate style keeps its premium page (polish/times/RamadanPremium.tsx, which hangs the two
// lanterns itself, PremiumLanterns.tsx); every other case has the page in its night mihrab (RamadanMihrab.tsx). «حبر» draws
// the page its own way over the premium one (theme/ramadan/RamadanInk.tsx, by the calmer board of the two, the coordinator's sixth
// batch, 25 December), so it does not ask here. Pure.

/** «مزخرف» (the premium designs) and «حبر». */
export type AppStyle = 'ornate' | 'ink'
export type RamadanPageKind = 'premium' | 'mihrab' | 'plain'

/** `built`: the pages this build has (VITE_POLISH_TIMES, VITE_OCC_LANTERNS). */
export function ramadanPageOf(built: { premium: boolean; mihrab: boolean }, style: AppStyle = 'ornate'): RamadanPageKind {
  if (built.premium && (style === 'ornate' || !built.mihrab)) return 'premium'
  return built.mihrab ? 'mihrab' : 'plain'
}
