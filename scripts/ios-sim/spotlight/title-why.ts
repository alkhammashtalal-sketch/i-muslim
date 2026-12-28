// What the phone answers when the app hands its titles to the search (cloud.sh spotlight puts this beside web/src/sky-test.ts, in a TEST build
// alone; no other build holds it). In run 52306881912 neither «سورة الكهف» nor «أذكار • النوم» was among the search's results on the simulator,
// and nothing said whether the titles had been written. The second start with the same list must answer written: false: the index kept its mark.
type Bridge = { nativePromise: (plugin: string, method: string, o?: unknown) => Promise<unknown> }

export function titleWhy() {
  const t0 = performance.now()
  const say = (mark: string, data: unknown) => console.log(`TITLEWHY ${mark} ${Math.round(performance.now() - t0)} ${JSON.stringify(data)}`)
  const cap = (window as unknown as { Capacitor: Bridge }).Capacitor
  const was = cap.nativePromise
  cap.nativePromise = (plugin, method, a) => {
    const r = was.call(cap, plugin, method, a)
    if (plugin === 'TitleIndex') {
      const o = a as { mark?: string; items?: { title: string; url: string }[] } | undefined
      say('call', { mark: o?.mark, n: o?.items?.length, some: o?.items?.filter((x) => /\/18$|mawaqif\/sleep|qibla$/.test(x.url)).map((x) => `${x.title} ${x.url}`) })
      r.then(
        (v) => say('answer', v),
        (e: { message?: string }) => say('refused', String(e?.message ?? e)),
      )
    }
    return r
  }
  say('ready', {})
  setTimeout(() => say('end', {}), 100_000)
}
