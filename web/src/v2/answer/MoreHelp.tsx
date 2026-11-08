// «إن أردت تفصيلًا أكثر فاسأل هنا، أو ارجع إلى…» (add-on 0072-add157 §4.2): the end of every fiqh answer, in the place of
// «للاستزادة» (c08), in its frame: Talal's line, then the three bodies with their links, then the checked official body
// of the reader's country outside Saudi Arabia (src/config/fatwa-bodies.ts), read on the device and sent nowhere.
import { useMemo } from 'react'
import { useI18n } from '../../i18n'
import { BODIES, countryBody, readerCountry } from '../../config/fatwa-bodies'
import { IconExternalV2, IconInfoCircle } from './icons'
import { ANSWER } from './strings'

export function MoreHelp() {
  const { lang } = useI18n()
  const a = ANSWER[lang]
  const country = useMemo(() => countryBody(readerCountry(), lang), [lang])
  const links = [...BODIES.map((b) => ({ text: a[b.key], url: b.url })), ...(country ? [{ text: a.moreCountry.replace('{body}', a[country.key]), url: country.url }] : [])]
  return (
    <section className="v2-more v2-more-help" aria-label={a.moreAsk} data-testid="more-help">
      <span className="v2-more-lead">
        <IconInfoCircle />
      </span>
      <div className="v2-more-text">
        <p className="v2-more-ask">{a.moreAsk}</p>
        <ul className="v2-more-list">
          {links.map((l) => (
            <li key={l.url}>
              <a className="v2-more-link" href={l.url} target="_blank" rel="noopener noreferrer">
                <span>{l.text}</span>
                <span className="v2-more-end">
                  <IconExternalV2 />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
