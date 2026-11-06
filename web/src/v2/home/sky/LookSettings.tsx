// «مظهر يومك» in the settings (relay/w1/0072-talal-sky-options.md, improvement 6): «الأصلي» first and marked as the
// default, then the three «سماء» instruments, each with a small preview (web/public/sky/thumb-*.webp, loaded only
// while the settings are open). A choice is kept at once with the other settings.
// «رمز القبلة» (Talal's consolidated decision 1.2, 4 November 17:50): on the looks that draw the qibla (the compass ring
// of options 1 and 3), B the seal (the default) or A the cube, each previewed by the very glyph the sky draws
// (QiblaGlyph.tsx). Native radios: arrows move the choice (in either direction of writing), and the group is named for
// what the mark shows.
import type { Lang } from '../../../../../shared/api'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, QIBLA_DEFAULT, QIBLA_STYLES, drawsQibla, type HomeLook, type QiblaStyle } from './look'
import { CubeA, SealB } from './QiblaGlyph'
import { SKY_TEXT } from './strings'
import { creditSwitches, creditText, OPEN_METEO_SITE } from './weather-credit'
import './look-settings.css'

/** D7 (weather-credit.ts, approved: on in every build): the weather's source under the looks, unless the build turns it off. */
const LOOK_CREDIT = creditSwitches().look

export function LookSettings({ lang, value, onChange, qibla = QIBLA_DEFAULT, onQibla }: { lang: Lang; value: HomeLook; onChange: (look: HomeLook) => void; qibla?: QiblaStyle; onQibla?: (style: QiblaStyle) => void }) {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  return (
    <section className="v2-set-section" aria-labelledby="set-home-look" data-testid="home-look-settings">
      <h3 id="set-home-look">{t.section}</h3>
      <div className="v2-set-group">
        <div className="v2-looks" role="radiogroup" aria-labelledby="set-home-look">
          {HOME_LOOKS.map((id) => (
            <button key={id} type="button" role="radio" className="v2-look" aria-checked={value === id} data-testid={`home-look-${id}`} onClick={() => onChange(id)}>
              <img src={`/sky/thumb-${id}.webp`} alt="" width={72} height={104} draggable={false} loading="lazy" decoding="async" />
              <span className="v2-look-name">{t.names[id]}</span>
              {id === HOME_LOOK_DEFAULT && <span className="v2-look-default">{t.isDefault}</span>}
            </button>
          ))}
        </div>
      </div>
      <p className="v2-set-hint">{t.hint}</p>
      {LOOK_CREDIT && value !== HOME_LOOK_DEFAULT && <WeatherSource lang={lang} />}
      {onQibla && drawsQibla(value) && (
        <div className="v2-qibla-pick" data-testid="qibla-mark-settings">
          <h4 id="set-qibla-mark">{t.qiblaMark}</h4>
          <div className="v2-set-group">
            <div className="v2-qiblas" role="radiogroup" aria-labelledby="set-qibla-mark" aria-describedby="set-qibla-hint">
              {QIBLA_STYLES.map((id) => (
                <label key={id} className="v2-qibla" data-testid={`qibla-mark-${id}`}>
                  <input type="radio" name="qibla-mark" value={id} checked={qibla === id} onChange={() => onQibla(id)} />
                  <span className="v2-qibla-tile" aria-hidden="true">
                    {id === 'A' ? <CubeA id="qa-pick" /> : <SealB id="qb-pick" angle={0} />}
                  </span>
                  <span className="v2-qibla-name">{t.qiblaStyles[id]}</span>
                  {id === QIBLA_DEFAULT && <span className="v2-look-default">{t.isDefault}</span>}
                </label>
              ))}
            </div>
          </div>
          <p className="v2-set-hint" id="set-qibla-hint">{t.qiblaHint}</p>
        </div>
      )}
    </section>
  )
}

/** «طقس مكانك من خدمة أوبن ميتيو، بموضع تقريبي» (Talal's words, add-on 0072-add150 §5): the service's name is the link to its site. */
function WeatherSource({ lang }: { lang: Lang }) {
  const c = creditText(lang)
  const [before, after = ''] = c.look.split('{name}')
  return (
    <p className="v2-set-hint" data-testid="look-weather-source">
      {before}
      <a href={OPEN_METEO_SITE} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        {c.name}
      </a>
      {after}
    </p>
  )
}
