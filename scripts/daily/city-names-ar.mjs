// The Arabic names the city list has from us, by country and by the list's own name (web/public/geo/cities.json's first
// field). The list takes the first Arabic-script name of GeoNames' cities15000 (geonames-build.mjs), a column that says no
// language: where that name is not the city's in Arabic, it is written here, and cities-web.mjs reads it, so a rebuild keeps it.
//
// al-Quds is one city with one name (the coordinator's decision, 25 December 2026: «القدس» وحدها; GeoNames' was «أورسالم», the
// Hebrew name in Arabic letters). Its three rows are one entry in the app's list (web/src/v2/daily/place.tsx oneEntry).
export const ARABIC = {
  IL: { Jerusalem: 'القدس', 'West Jerusalem': 'القدس' },
  PS: { 'East Jerusalem': 'القدس' },
}
