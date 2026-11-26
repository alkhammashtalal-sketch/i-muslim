// «مظهر يومك» in the settings (add-on 0072-add223 «Looks», after add221 §2 and add222): the six looks in Talal's order,
// «السماء» first and marked as the default, each with a small preview (web/public/sky/thumb-*.webp, loaded only while
// the settings are open). A choice is kept at once with the other settings. Above them «الشكل السابق»: the look used
// before this one with «ارجع إليه», and «وقبله: …»; after any change, the toast with «تراجع» (look-toast.ts).
// «رمز القبلة» (Talal's consolidated decision 1.2, 4 November 17:50): on the looks that draw the qibla (the compass ring
// of options 1 and 3), B the seal (the default) or A the cube, each previewed by the very glyph the sky draws
// (QiblaGlyph.tsx). Native radios: arrows move the choice (in either direction of writing), and the group is named for
// what the mark shows.
import type { Lang } from '../../../../../shared/api'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, MIHRAB_ARCHES, MIHRAB_CRESTS, QIBLA_DEFAULT, QIBLA_STYLES, archOf, changesSkyOnly, crestOf, drawsQibla, lookChange, type HomeLook, type MihrabArch, type MihrabCrest, type QiblaStyle } from './look'
import { looksText, type LooksText } from '../mihrab/strings'
import { CubeA, SealB } from './QiblaGlyph'
import { SKY_TEXT, fill, lookName } from './strings'
import { showLookToast } from './look-toast'
import { langMeta } from '../../../i18n'
import { creditText, OPEN_METEO_SITE } from './weather-credit'
import './look-settings.css'

export type LookPatch = { look: HomeLook; lookHistory: HomeLook[] }
export type VariantPatch = { arch?: MihrabArch; crest?: MihrabCrest }
export function LookSettings({ lang, value, history = [], onChange, qibla = QIBLA_DEFAULT, onQibla, arch, crest, onVariant }: { lang: Lang; value: HomeLook; history?: HomeLook[]; onChange: (patch: LookPatch) => void; qibla?: QiblaStyle; onQibla?: (style: QiblaStyle) => void; arch?: MihrabArch; crest?: MihrabCrest; onVariant?: (patch: VariantPatch) => void }) {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const pick = (next: HomeLook) => {
    const patch = lookChange(value, history, next)
    if (!patch) return
    onChange(patch)
    // the toast's «تراجع» puts back exactly what was there: the look and its history
    const before: LookPatch = { look: value, lookHistory: [...history] }
    showLookToast({ text: fill(t.changed, { name: lookName(lang, next) }), undo: t.undo, onUndo: () => onChange(before), dir: langMeta(lang).dir, lang })
  }
  const prev = history[0]
  const prev2 = history[1]
  return (
    // its own paper sheet in the settings (the Looks board, decision 265 (أ) §8): «مظهر يومك» in Amiri, its line under it
    <section className="v2-set-section v2-look-sheet" aria-labelledby="set-home-look" data-testid="home-look-settings">
      <h3 id="set-home-look">{t.section}</h3>
      <p className="v2-look-sub">{t.hint}</p>
      {prev && prev !== value && (
        // «الشكل السابق» (add222 §2): the look before this one, back in one tap; and the one before that, named
        <div className="v2-look-prev" data-testid="look-prev">
          <img src={`/sky/thumb-${prev}.webp`} alt="" width={36} height={52} draggable={false} loading="lazy" decoding="async" />
          <div className="v2-look-prev-text">
            <span className="v2-look-prev-title">{t.prevLook}</span>
            <span className="v2-look-prev-name">{lookName(lang, prev)}</span>
            {prev2 && prev2 !== value && (
              // «وقبله: …» is a 44 px button (release 1.3.1, the sky viewer board): the look before the previous one in one tap
              <button type="button" className="v2-look-prev-before" onClick={() => pick(prev2)} data-testid="look-back-2">
                {fill(t.before, { name: lookName(lang, prev2) })}
              </button>
            )}
          </div>
          <button type="button" className="v2-look-back" onClick={() => pick(prev)} data-testid="look-back">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
            <span>{t.backTo}</span>
            <span className="sr-only">: {lookName(lang, prev)}</span>
          </button>
        </div>
      )}
      <div className="v2-set-group">
        <div className="v2-looks" role="radiogroup" aria-labelledby="set-home-look">
          {HOME_LOOKS.map((id) => (
            <button key={id} type="button" role="radio" className="v2-look" aria-checked={value === id} data-testid={`home-look-${id}`} onClick={() => pick(id)}>
              <span className="v2-look-pic">
                <img src={`/sky/thumb-${id}.webp`} alt="" width={144} height={208} draggable={false} loading="lazy" decoding="async" />
                {value === id && (
                  <span className="v2-look-check" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                      <path d="M5 12l5 5 9-10" />
                    </svg>
                  </span>
                )}
              </span>
              <span className="v2-look-name">{lookName(lang, id)}</span>
              {id === HOME_LOOK_DEFAULT && <span className="v2-look-default">{t.isDefault}</span>}
            </button>
          ))}
        </div>
      </div>
      {/* add255 §3: the default look's sub-options, under it while it is the look */}
      {onVariant && value === 'mihrab' && <MihrabVariants lang={lang} arch={archOf(arch)} crest={crestOf(crest)} onVariant={onVariant} />}
      {/* D7 (weather-credit.ts, approved: in every build): the weather's source under the sky's looks */}
      {changesSkyOnly(value) && <WeatherSource lang={lang} />}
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

const ARCH_KEY: Record<MihrabArch, keyof LooksText> = { lobed: 'archLobed', iwan: 'archIwan', band: 'archBand' }
const CREST_KEY: Record<MihrabCrest, keyof LooksText> = { dawn: 'crestDawn', icon: 'crestIcon', crown: 'crestCrown' }
/** «شكل المحراب» and «زينة الرأس» (add255 §3): native radios, each name in a chip that grows with it (§5). */
function MihrabVariants({ lang, arch, crest, onVariant }: { lang: Lang; arch: MihrabArch; crest: MihrabCrest; onVariant: (patch: VariantPatch) => void }) {
  const lt = looksText(lang)
  const group = <K extends string>(name: 'arch' | 'crest', title: string, ids: readonly K[], value: K, key: Record<K, keyof LooksText>, set: (v: K) => void) => (
    <div className="v2-look-variant" data-testid={`look-variant-${name}`}>
      <h4 id={`set-look-${name}`}>{title}</h4>
      <div className="v2-look-chips" role="radiogroup" aria-labelledby={`set-look-${name}`}>
        {ids.map((id) => (
          <label key={id} className="v2-look-chip" data-testid={`look-${name}-${id}`}>
            <input type="radio" name={`look-${name}`} value={id} checked={value === id} onChange={() => set(id)} />
            <span>{lt[key[id]]}</span>
          </label>
        ))}
      </div>
    </div>
  )
  return (
    <div className="v2-look-variants">
      {group('arch', lt.archTitle, MIHRAB_ARCHES, arch, ARCH_KEY, (v) => onVariant({ arch: v }))}
      {group('crest', lt.crestTitle, MIHRAB_CRESTS, crest, CREST_KEY, (v) => onVariant({ crest: v }))}
    </div>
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
