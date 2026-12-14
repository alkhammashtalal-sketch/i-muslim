// /today/lesson/<id>: a lesson in the daily screens' frame (back and title). The page itself is a lazy chunk
// (registry.ts), so three.js and the lesson's texts are fetched only when the lesson is opened, never on the home page.
import { lazy, Suspense, useEffect, useState, type ComponentType, type LazyExoticComponent } from 'react'
import type { Lang } from '../../../shared/api'
import { useI18n } from '../i18n'
import { navigate } from '../quran/route'
import { Screen } from '../v2/daily/Screen'
import { LESSONS, lessonOfPath, loadLesson } from './registry'
import { LESSON_CARD } from './strings'

// The lessons in the premium design (relay/w1/topics/lessons-premium.md B14), in a build with VITE_POLISH_LESSONS=on
// only: the premium frame around the same lesson page (polish/lessons/LessonsPremium.tsx). The flag is read here, where
// it is written, so off it is the literal false and the frame's chunk is not in the build.
const Premium = import.meta.env.VITE_POLISH_LESSONS === 'on' ? lazy(() => import('../v2/polish/lessons/LessonsPremium')) : null

const cache = new Map<string, LazyExoticComponent<ComponentType<{ lang: Lang }>>>()
function pageOf(id: string) {
  let c = cache.get(id)
  const load = loadLesson(id)
  if (!c && load) {
    c = lazy(load)
    cache.set(id, c)
  }
  return c
}

function usePathname() {
  const [p, setP] = useState(() => location.pathname)
  useEffect(() => {
    const h = () => setP(location.pathname)
    window.addEventListener('popstate', h)
    window.addEventListener('imuslim:navigate', h)
    return () => {
      window.removeEventListener('popstate', h)
      window.removeEventListener('imuslim:navigate', h)
    }
  }, [])
  return p
}

export function LessonScreen() {
  const { lang } = useI18n()
  const id = lessonOfPath(usePathname())
  const meta = id ? LESSONS[id] : undefined
  const Page = meta ? pageOf(meta.id) : undefined
  useEffect(() => {
    if (!Page) navigate('/', { replace: true })
  }, [Page])
  if (!meta || !Page) return null
  if (import.meta.env.VITE_POLISH_LESSONS === 'on' && Premium)
    return (
      <Suspense fallback={<p className="lsn-wait">{LESSON_CARD[lang].loading}</p>}>
        <Premium id={meta.id} title={meta.title[lang] ?? meta.title.en}>
          <Suspense fallback={<p className="lsn-wait">{LESSON_CARD[lang].loading}</p>}>
            <Page key={meta.id} lang={lang} />
          </Suspense>
        </Premium>
      </Suspense>
    )
  return (
    <Screen title={meta.title[lang] ?? meta.title.en}>
      <Suspense fallback={<p className="lsn-wait">{LESSON_CARD[lang].loading}</p>}>
        <Page key={meta.id} lang={lang} />
      </Suspense>
    </Screen>
  )
}
