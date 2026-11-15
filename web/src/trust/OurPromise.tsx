// «وعدنا» (add-on 0072-add174 §1, idea #1): short lines, each literally true (./promise-strings.ts and its evidence
// table). In the settings as a card like the other sections, and in «عن التطبيق» as a section of the page. The crash
// reports' line in the iPhone/Android app only, where the stores' tools exist; the web sends none at all.
import type { Lang } from '../../../shared/api'
import { isNative } from '../native/platform'
import { PROMISE, promiseLines } from './promise-strings'
import './promise.css'

export function OurPromise({ lang, place }: { lang: Lang; place: 'settings' | 'about' }) {
  const t = PROMISE[lang] ?? PROMISE.ar
  const id = `our-promise-${place}`
  const list = (
    <ul className="our-promise" data-testid={`our-promise-${place}`}>
      {promiseLines(isNative()).map((k) => (
        <li key={k} data-line={k}>
          {t[k]}
        </li>
      ))}
    </ul>
  )
  if (place === 'about')
    return (
      <section aria-labelledby={id}>
        <h2 id={id}>{t.title}</h2>
        {list}
      </section>
    )
  return (
    <section className="v2-set-section" aria-labelledby={id}>
      <h3 id={id}>{t.title}</h3>
      <div className="v2-set-group">{list}</div>
    </section>
  )
}
