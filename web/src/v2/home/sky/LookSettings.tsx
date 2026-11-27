// «مظهر يومك» in the settings (add-on 0072-add223 «Looks», after add221 §2 and add222): the looks in Talal's order,
// the default first and marked, each with a small preview, loaded only while the settings are open: the looks of add255
// and «تصميمي» drawn from their real skins with the reader's city, times and language (builder/Thumbs.tsx, add256 §4:
// never a picture of text), the earlier ones from web/public/sky/thumb-*.webp. A choice is kept at once with the other
// settings. Above them «الشكل السابق»: the look used before this one with «ارجع إليه», and «وقبله: …»; after any change,
// the toast with «تراجع» (look-toast.ts).
// «رمز القبلة» (Talal's consolidated decision 1.2, 4 November 17:50): on the looks that draw the qibla (the compass ring
// of options 1 and 3), B the seal (the default) or A the cube, each previewed by the very glyph the sky draws
// (QiblaGlyph.tsx). Native radios: arrows move the choice (in either direction of writing), and the group is named for
// what the mark shows.
import type { Lang } from '../../../../../shared/api'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, MIHRAB_ARCHES, MIHRAB_CRESTS, QIBLA_DEFAULT, QIBLA_STYLES, archOf, changesSkyOnly, crestOf, drawsQibla, isNewLook, lookChange, variantSkins, type HomeLook, type MihrabArch, type MihrabCrest, type QiblaStyle } from './look'
import { looksText, type LooksText } from '../mihrab/strings'
import { CubeA, SealB } from './QiblaGlyph'
import { SKY_TEXT, fill, lookName } from './strings'
import { showLookToast } from './look-toast'
import { langMeta } from '../../../i18n'
import { creditText, OPEN_METEO_SITE } from './weather-credit'
import { builderText } from '../builder/strings'
import { DEFAULTS, defOf, designOf, type Design } from '../builder/model'
import { Thumb, ThumbFactory } from '../builder/Thumbs'
import { lookOf, type LookDef } from '../sections/registry'
import { useFit } from '../mihrab/fit'
import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './look-settings.css'

export type LookPatch = { look: HomeLook; lookHistory: HomeLook[] }
export type VariantPatch = { arch?: MihrabArch; crest?: MihrabCrest }
/** add-on 0072-add256: «صمّم صفحتك» — `mine` the saved «تصميمي», `mineOn` while it is the look, `drafting` a design left
 *  midway (the card then reads «أكمل تصميمك»), `onBuild` opens the builder, `onMine` makes «تصميمي» the look or not. */
export type BuildProps = { mine?: Design | null; mineOn?: boolean; drafting?: boolean; onBuild?: () => void; onMine?: (on: boolean) => void }
/** The live previews (thumbs255, add256 §4): `page` draws the home's page with a look (App.tsx, MihrabHome in preview
 *  mode), `open` while the settings show (the drawings are made only then, one at a time). */
export type PicProps = { page?: (def: LookDef) => ReactNode; open?: boolean }
export function LookSettings({ lang, value, history = [], onChange, qibla = QIBLA_DEFAULT, onQibla, arch, crest, onVariant, mine, mineOn = false, drafting = false, onBuild, onMine, page, open = true }: { lang: Lang; value: HomeLook; history?: HomeLook[]; onChange: (patch: LookPatch) => void; qibla?: QiblaStyle; onQibla?: (style: QiblaStyle) => void; arch?: MihrabArch; crest?: MihrabCrest; onVariant?: (patch: VariantPatch) => void } & BuildProps & PicProps) {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const on = mineOn && !!mine
  /** A look's preview at w×h: drawn live for the looks of add255, the kept picture for the earlier ones. */
  const pic = (id: HomeLook, w: number, h: number) =>
    isNewLook(id) ? <Thumb def={lookOf(id, variantSkins(id, arch, crest))} section="page" lang={lang} w={w} h={h} /> : <img src={`/sky/thumb-${id}.webp`} alt="" width={w} height={h} draggable={false} loading="lazy" decoding="async" />
  const pick = (next: HomeLook) => {
    if (on && onMine) {
      // from «تصميمي» to a ready look: «تصميمي» stays saved (add256 §5)
      onMine(false)
      if (next === value) return
    }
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
      {/* the drawings are made outside the sheet: inside it, the off-screen page would widen the sheet's scroll and its
          scroll anchoring would move the list while each one is drawn */}
      {open && page && createPortal(<ThumbFactory page={page} />, document.body)}
      <h3 id="set-home-look">{t.section}</h3>
      <p className="v2-look-sub">{t.hint}</p>
      {prev && prev !== value && (
        // «الشكل السابق» (add222 §2): the look before this one, back in one tap; and the one before that, named
        <div className="v2-look-prev" data-testid="look-prev">
          {pic(prev, 36, 52)}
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
      {onBuild && <BuildEntry lang={lang} drafting={drafting} onBuild={onBuild} />}
      {onBuild && <h4 className="v2-build-ready">{builderText(lang).readyLooks}</h4>}
      <div className="v2-set-group">
        <div className="v2-looks" role="radiogroup" aria-labelledby="set-home-look">
          {mine && onMine && (
            <button type="button" role="radio" className="v2-look" aria-checked={on} data-testid="home-look-mine" onClick={() => onMine(true)}>
              <span className="v2-look-pic">
                {/* the kept design read as MihrabHome reads it (an older or broken value: the paper's default) */}
                <Thumb def={defOf(designOf(mine) ?? DEFAULTS.paper)} section="page" lang={lang} w={144} h={208} />
                {on && <Check />}
              </span>
              <span className="v2-look-name">{builderText(lang).mine}</span>
            </button>
          )}
          {HOME_LOOKS.map((id) => (
            <button key={id} type="button" role="radio" className="v2-look" aria-checked={!on && value === id} data-testid={`home-look-${id}`} onClick={() => pick(id)}>
              <span className="v2-look-pic">
                {pic(id, 144, 208)}
                {!on && value === id && <Check />}
              </span>
              <span className="v2-look-name">{lookName(lang, id)}</span>
              {id === HOME_LOOK_DEFAULT && <span className="v2-look-default">{t.isDefault}</span>}
            </button>
          ))}
        </div>
      </div>
      {/* add255 §3: the default look's sub-options, under it while it is the look */}
      {onVariant && !on && value === 'mihrab' && <MihrabVariants lang={lang} arch={archOf(arch)} crest={crestOf(crest)} onVariant={onVariant} />}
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

function Check() {
  return (
    <span className="v2-look-check" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <path d="M5 12l5 5 9-10" />
      </svg>
    </span>
  )
}

/** add-on 0072-add256 §1: the entry card at the top of «مظهر يومك» (board Builder, screen 1): two small tilted pages,
 *  «صمّم صفحتك», its line, and «ابدأ» (or «أكمل تصميمك» while a draft is kept). */
function BuildEntry({ lang, drafting, onBuild }: { lang: Lang; drafting: boolean; onBuild: () => void }) {
  const b = builderText(lang)
  const titleRef = useRef<HTMLSpanElement>(null)
  const btnRef = useRef<HTMLSpanElement>(null)
  useFit(titleRef, undefined, [lang])
  useFit(btnRef, undefined, [lang, drafting])
  return (
    <div className="v2-build-entry" data-testid="build-entry">
      <div className="v2-build-row">
        <span className="v2-build-pics" aria-hidden="true">
          {/* the two bases' default pages (the builder's first step), drawn live */}
          <span className="v2-build-pic is-a">
            <Thumb def={lookOf('mihrab')} section="page" lang={lang} w={58} h={86} />
          </span>
          <span className="v2-build-pic is-b">
            <Thumb def={lookOf('sky1')} section="page" lang={lang} w={58} h={86} />
          </span>
        </span>
        <span className="v2-build-text">
          <span ref={titleRef} className="v2-build-title mh-fit">
            {b.title}
          </span>
          <span className="v2-build-hint">{b.entryHint}</span>
        </span>
      </div>
      <button type="button" className="v2-build-start" onClick={onBuild} data-testid="build-start">
        <span ref={btnRef} className="mh-fit">
          {drafting ? b.resume : b.start}
        </span>
      </button>
    </div>
  )
}
