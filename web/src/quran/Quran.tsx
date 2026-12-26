import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Quote, SuraResponse } from '../../../shared/api'
import { AyahSheet, type WordStart } from './AyahSheet'
import { loadPrefs, readMode, savePrefs } from './prefs'
import { openedAsPlace, placeAsked } from './read/open-place'
import { lastPlace, rememberPlace } from './read/places'
import { QuranIndex } from './QuranIndex'
import { isCurrentPath, navigate, quranPath, useRoute } from './route'
import { PAGES } from '../v2/reading/meta'
import { Reciters } from '../v2/reading/Reciters'
import { DownloadsPage } from '../v2/reading/Downloads'
import { ReaderDisplayPage } from '../v2/reading/ReaderDisplay'
import { Saved } from '../v2/reading/Saved'
import { Ward } from '../v2/reading/Ward'
import { SuraView } from './SuraView'
import { MushafReader, startPage } from './mushaf/MushafReader'
import { edition, useMushafPrefs } from './mushaf/editions'
import { useEditionReady } from './mushaf/pages'
import { indopak, useIndopakPackage } from './mushaf/indopak'
import { SearchPage } from './mushaf/SearchPage'
import { HifzPlan } from './mushaf/HifzViews'
import { useI18n } from '../i18n'
import { InStyle } from '../v2/in-style'
import './quran.css'

// «محفوظاتي» with its third tab «الإجابات» (B19 «اسأل» item أ, relay/w1/topics/ask-premium.md), in a build with
// VITE_POLISH_ASK=on only: off, the branch below is dead code, its chunk is not in the build, and the page is as it was.
const SavedWithAnswers = import.meta.env.VITE_POLISH_ASK === 'on' ? lazy(() => import('../v2/polish/ask/SavedWithAnswers')) : null
// «القرّاء» and «التنزيلات» in the premium design (B22, relay/w1/topics/reciters-premium.md), in a build with
// VITE_POLISH_RECITERS=on only; off, the branches are dead code, their chunks are not in the build, and the two pages
// are the ones below as they were.
const RecitersPremium = import.meta.env.VITE_POLISH_RECITERS === 'on' ? lazy(() => import('../v2/polish/reciters/RecitersPremium')) : null
const DownloadsPremium = import.meta.env.VITE_POLISH_RECITERS === 'on' ? lazy(() => import('../v2/polish/reciters/DownloadsPremium')) : null
// The two pages in «حبر» (theme/reciters/, the boards of all-pages-1224), beside them in a build with VITE_THEME_INK=on as
// well; in any other build each is null (v2/in-style.tsx).
const RecitersInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_RECITERS === 'on' ? lazy(() => import('../theme/reciters/RecitersInk')) : null
const DownloadsInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_RECITERS === 'on' ? lazy(() => import('../theme/reciters/DownloadsInk')) : null
// «محفوظاتي» in «حبر» (theme/reader/SavedInk.tsx), with its three tabs, so beside the premium one.
const SavedInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_ASK === 'on' ? lazy(() => import('../theme/reader/SavedInk')) : null

type Props = {
  sura?: number
  aya?: number
  onAsk: (draft: string) => void
  onReport: (q: Quote) => void
}

/** The "Mushaf" section: sura index, or one sura with its ayah sheet. */
export function Quran({ sura, aya, onAsk, onReport }: Props) {
  const [meta, setMeta] = useState<{ n: number; name: string; ayat: number } | null>(null)
  const [openAya, setOpenAya] = useState<number | null>(null)
  // A long press on a word in the reading (add-on 0072-add66 §3): its ayah sheet with the word's sheet over it.
  const [wordStart, setWordStart] = useState<WordStart | null>(null)
  // The ayah an outside link opened, with its sura: a sura opened straight from another (the recitation going on to the
  // next, a sura found in the phone's search) is not given the other's ayah on its first drawing.
  const [link, setLink] = useState({ sura, aya })
  const internal = useRef(false)
  const route = useRoute()
  const page = route.view === 'quran' ? route.page : undefined
  const mushafPage = route.view === 'quran' ? route.mushafPage : undefined
  // The new reader (add-on 0072-add129): a print's pages when «صفحة» is chosen, the print is not «نص المصحف بلا
  // صفحات», and it can be drawn here (its fonts, the server's pages, and for 1439 the palettes); else SuraView as before.
  const prefs = useMushafPrefs()
  // The Indo-Pak mushaf (add-on 0072-add147 §4): readable once its package is on this device whole.
  const ip = prefs.edition === 'indopak'
  const ed = prefs.edition === 'text' || prefs.edition === 'indopak' ? null : edition(prefs.edition)
  const edReady = useEditionReady(ed)
  const ipView = useIndopakPackage()
  const ready = ip ? (indopak().loaded() ? ipView.status === 'ready' : undefined) : edReady
  const { lang } = useI18n()
  const pageMode = readMode(lang) === 'mushaf'

  // A route change we did not cause (deep link, back/forward, index search) scrolls to and opens the ayah.
  useEffect(() => {
    if (internal.current) {
      internal.current = false
      return
    }
    setLink((l) => (l.sura === sura && l.aya === aya ? l : { sura, aya }))
    setOpenAya(aya === undefined || (sura && openedAsPlace(sura, aya)) ? null : aya)
  }, [sura, aya])

  // Last position: opening a sura without an ayah opens it at its own last place (SuraView `last`) and keeps it.
  // An ayah is remembered only once the sura has loaded and the ayah exists (never «البقرة: ٩٩٩»).
  useEffect(() => {
    if (!sura) return
    const m = meta?.n === sura ? meta : null
    if (aya !== undefined && (!m || aya < 1 || aya > m.ayat)) return
    if (aya !== undefined) return rememberPlace(sura, aya, false)
    const prev = loadPrefs().last
    if (prev?.sura !== sura) savePrefs({ last: { sura, aya: lastPlace(sura) } })
  }, [sura, aya, meta])

  // Read once as the sura opens: the reading then writes it as it goes (read/useReader.ts). And once more as a print at the sura's
  // own address gives way to the text («آية آية», «نص المصحف بلا صفحات»): the page it showed has just been kept (read/open-place.ts).
  const inPrint = !!sura && pageMode && (!!ed || ip) && ready === true
  const place = useMemo(() => (sura && !inPrint ? lastPlace(sura) : 1), [sura, inPrint])
  const clearWordStart = useCallback(() => setWordStart(null), [])
  const select = (a: number | null) => {
    if (!sura) return
    setWordStart(null) // a tap is a tap: no word from an earlier long press
    setOpenAya(a)
    const path = quranPath(sura, a ?? undefined)
    if (isCurrentPath(path)) return
    internal.current = true
    navigate(path, { replace: true })
  }

  if (mushafPage && ready !== false) {
    if (ready === undefined) return <p className="small reader-state" role="status">…</p>
    return <MushafReader key="mushaf" page={mushafPage} onAsk={onAsk} onReport={onReport} />
  }
  if (sura && pageMode && (ed || ip) && ready) return <MushafReader key="mushaf" page={startPage(sura, aya)} focus={aya ? { sura, aya } : null} onAsk={onAsk} onReport={onReport} />
  if (sura && pageMode && ed && ready === undefined) return <p className="small reader-state" role="status">…</p>
  if (!sura) {
    if (mushafPage) {
      // The print cannot be drawn here: the page's sura in the reader as before.
      return <SuraFromPage key={mushafPage} page={mushafPage} />
    }
    if (page === 'search') return <SearchPage />
    if (page === 'hifz') return <HifzPlan />
    // The reader's own pages (reply 0032 C): saved, my portion, reciters.
    if (page === 'saved') {
      const ornate =
        import.meta.env.VITE_POLISH_ASK === 'on' && SavedWithAnswers ? (
          <Suspense fallback={null}>
            <SavedWithAnswers />
          </Suspense>
        ) : (
          <Saved />
        )
      return SavedInk ? <InStyle ink={<SavedInk />} ornate={ornate} /> : ornate
    }
    if (page === 'ward') return <Ward />
    if (page === 'reciters') {
      const ornate =
        import.meta.env.VITE_POLISH_RECITERS === 'on' && RecitersPremium ? (
          <Suspense fallback={null}>
            <RecitersPremium />
          </Suspense>
        ) : (
          <Reciters />
        )
      return RecitersInk ? <InStyle ink={<RecitersInk />} ornate={ornate} /> : ornate
    }
    if (page === 'downloads') {
      const ornate =
        import.meta.env.VITE_POLISH_RECITERS === 'on' && DownloadsPremium ? (
          <Suspense fallback={null}>
            <DownloadsPremium />
          </Suspense>
        ) : (
          <DownloadsPage />
        )
      return DownloadsInk ? <InStyle ink={<DownloadsInk />} ornate={ornate} /> : ornate
    }
    if (page === 'display') return <ReaderDisplayPage />
    return <QuranIndex />
  }

  const loaded = (s: SuraResponse) => setMeta({ n: s.n, name: s.name, ayat: s.ayat.length })
  const m = meta?.n === sura ? meta : null

  return (
    <>
      <SuraView
        key={sura}
        sura={sura}
        selected={openAya ?? undefined}
        scrollTo={link.sura === sura ? link.aya : aya}
        last={place}
        onOpen={(a) => select(a)}
        onLoaded={loaded}
        onWordLong={(a, w) => {
          select(a)
          setWordStart(w)
        }}
      />
      {m && openAya !== null && (
        <AyahSheet
          open
          sura={sura}
          aya={openAya}
          suraName={m.name}
          suraAyat={m.ayat}
          onClose={() => select(null)}
          onNav={(a) => {
            select(a)
            document.getElementById(`a-${a}`)?.scrollIntoView({ block: 'center' })
          }}
          onAsk={onAsk}
          onReport={onReport}
          wordStart={wordStart}
          onWordStartUsed={clearWordStart}
        />
      )}
    </>
  )
}

/** /quran/page/N where no print can be drawn: the sura of that page in SuraView, its first ayah at the top (or the ayah on it that
 *  read/open-place.ts asked for), as a place left is opened. A page was asked for («ابدأ المراجعة» of the wird, a memorised page), so no
 *  ayah's panel stands over it, as a link to an ayah has. */
function SuraFromPage({ page }: { page: number }) {
  // (read as it is drawn: the address, and the entry with it, is replaced just below)
  const [[s, a]] = useState(() => placeAsked(page) ?? PAGES[page - 1] ?? [1, 1])
  useEffect(() => {
    rememberPlace(s, a, false)
    navigate(quranPath(s), { replace: true })
  }, [s, a])
  return null
}
