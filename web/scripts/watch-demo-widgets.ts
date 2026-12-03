// The widgets.json the app writes, for the watch simulator's pictures (add-on 0072-add278 §2; watch-sim-shots.sh):
// the app's own buildWidgetData for a city and a language at this moment, with no network (the ayah and the hadith
// are not on the watch). Nothing personal: a city from GeoNames, as worker/test/watch-278.test.ts.
//   cd worker && ./node_modules/.bin/vite-node ../web/scripts/watch-demo-widgets.ts -- <lang> <out.json>
const [lang = 'ar', out = 'widgets.json'] = process.argv.slice(2).filter((a) => a !== '--')
const store = new Map<string, string>()
;(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
}
globalThis.fetch = (async () => new Response('{}', { status: 404 })) as typeof fetch
store.set('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
store.set('muslim.place.v1', JSON.stringify({ lat: 21.4266, lng: 39.8256, timeZone: 'Asia/Riyadh', name: 'مكة', source: 'city', country: 'SA' }))
const { buildWidgetData } = await import('../src/native/widget-data')
const fs = await import('node:fs')
fs.writeFileSync(out, JSON.stringify(await buildWidgetData(new Date())))
console.log(`watch-demo-widgets: ${out} (${lang})`)
