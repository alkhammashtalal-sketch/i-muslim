// Under a scholar's Arabic words and under a plain sentence of the card, outside Arabic (add-on 0072-add178 §3.4): its
// translation in the reader's language from the reviewed file (name-sharh.ts), marked «ترجمة آلية», the Arabic kept above it
// as it is. An ayah or a hadith in it stands between « » in its human translation with its translator named, or in Arabic
// (lang="ar"), with HadeethEnc's English labelled as such beside a kept Arabic hadith run (decision 135 (ب)). Nothing when the
// item has no entry: the Arabic alone, as before.
import { Fragment, useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { M2Mark } from '../../method2/M2Mark'
import { fill } from '../strings-tools'
import { loadNamesSharh, peekNamesSharh, sharhDir, sharhPieces, sharhSource, type NamesSharhFile, type SharhUnit } from './name-sharh'
import { NAME_CARD } from './strings-name-card'

/** The reader's file: the language of the sources' translations (`content`), as the name's meaning is. */
export function useNamesSharh(): { lang: string; file: NamesSharhFile | null } {
  const { content } = useI18n()
  const [file, setFile] = useState<NamesSharhFile | null>(() => peekNamesSharh(content))
  useEffect(() => {
    let alive = true
    loadNamesSharh(content).then((f) => alive && setFile(f))
    return () => {
      alive = false
    }
  }, [content])
  return { lang: content, file: file?.lang === content ? file : null }
}

export function SharhTr({ unit, file, lang, q }: { unit: SharhUnit | null; file: NamesSharhFile | null; lang: string; q?: { author?: string; by?: string; book?: string } }) {
  const { lang: ui } = useI18n()
  const c = NAME_CARD[ui] ?? NAME_CARD.ar
  if (!unit || !file || lang === 'ar') return null
  const dir = sharhDir(lang)
  const src = q ? sharhSource(file, q) : ''
  return (
    <div className="nc-tr" lang={file.tag} dir={dir} data-testid="name-sharh" data-machine={unit.human ? undefined : 'true'} data-human={unit.human ? 'true' : undefined}>
      <p className="nc-tr-text">
        {sharhPieces(unit).map((p, i) =>
          'text' in p ? (
            p.text
          ) : p.quote.kind === 'arabic' ? (
            // The English beside the Arabic run, not inside it: inside the right-to-left span it was laid out right to
            // left too, its first words drawn before the Arabic and its quote marks crossed (heavy check, 19 November).
            <Fragment key={i}>
              <span className="nc-tr-ar" lang="ar" dir="rtl" data-testid="name-sharh-ar">
                {'«'}
                {p.quote.text}
                {'»'}
              </span>
              {p.quote.en && (
                <>
                  {' '}
                  <span className="nc-tr-en" lang="en" dir="ltr" data-testid="name-sharh-en">
                    {'«'}
                    {p.quote.en.text}
                    {'»'} <small>{c.sharhEnglish}</small>
                  </span>
                </>
              )}
            </Fragment>
          ) : (
            <span key={i} className="nc-tr-human" data-testid="name-sharh-human">
              {'«'}
              {p.quote.text}
              {'»'}
              {p.quote.translator && <small className="nc-tr-by"> {fill(c.sharhBy, { who: p.quote.translator })}</small>}
            </span>
          ),
        )}
        {!unit.human && <M2Mark />}
      </p>
      {src && (
        <p className="nc-tr-src" data-testid="name-sharh-src">
          {src}
        </p>
      )}
    </div>
  )
}
