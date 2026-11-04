// «مظهر يومك» in the settings (relay/w1/0072-talal-sky-options.md, improvement 6): «الأصلي» first and marked as the
// default, then the three «سماء» instruments, each with a small preview (web/public/sky/thumb-*.webp, loaded only
// while the settings are open). A choice is kept at once with the other settings.
import type { Lang } from '../../../../../shared/api'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, type HomeLook } from './look'
import { SKY_TEXT } from './strings'
import './look-settings.css'

export function LookSettings({ lang, value, onChange }: { lang: Lang; value: HomeLook; onChange: (look: HomeLook) => void }) {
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
    </section>
  )
}
