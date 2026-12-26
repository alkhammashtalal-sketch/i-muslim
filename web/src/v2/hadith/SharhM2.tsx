// «معناه» on the hadith page (item A2 of 1.3; decisions-1.3 #82): under HadeethEnc's Arabic explanation, or under its
// Arabic benefits, our translation of it in the reader's language, reviewed, marked «ترجمة آلية» (the interface's
// `badgeMT`, in each of the 32 languages) and «اجتازت مراجعة مستقلة» (`reviewedTag`), with HadeethEnc named as the
// source of the Arabic and linked. The Arabic stays above it, always. Paragraphs from `breaks`; the benefits a numbered
// list. The hadith's own words kept in Arabic are set in Naskh, right to left, inside the line (lang="ar" dir="rtl").
// `named`: where it stands right under the hadith's own words, with no heading and no Arabic explanation above it, it says
// that it is the explanation («الشرح» in the reader's language), so «ترجمة آلية» is not read as said of the hadith.
import { useId } from 'react'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../../quran/format'
import { contentDir } from '../lang/served'
import { M2Mark } from '../method2/M2Mark'
import { versionText } from '../update/version-text'
import { HADITH } from './strings'
import { sharhParagraphs, type SharhFile, type SharhPiece, type SharhRow } from './sharh-m2-model'

function Pieces({ pieces }: { pieces: SharhPiece[] }) {
  return (
    <>
      {pieces.map((p, k) =>
        p.ar ? (
          <span key={k} className="hd-m2-ar" lang="ar" dir="rtl">
            {p.text}
          </span>
        ) : (
          p.text
        ),
      )}
    </>
  )
}

export function SharhM2({ file, row, field, withSource, named = false }: { file: SharhFile; row: SharhRow; field: 'sharh' | 'benefits'; withSource: boolean; named?: boolean }) {
  const { t, lang } = useI18n()
  const s = HADITH[lang]
  const num = numFmt(lang)
  const labelId = useId()
  const nameId = useId()
  const dir = contentDir(file.lang)
  const paras = sharhParagraphs(row)
  const version = file.source.version?.replace(/^v/, '')
  return (
    <div className={`hd-m2 hd-m2-${field}`} role="group" aria-labelledby={named ? `${nameId} ${labelId}` : labelId} data-testid={`sharh-m2-${field}`}>
      {named && (
        <p className="hd-part-sub" id={nameId}>
          {s.explanation}
        </p>
      )}
      <p className="hd-m2-badges" id={labelId}>
        <M2Mark />
        <span className="m2-mark">{t.reviewedTag}</span>
      </p>
      {field === 'sharh' ? (
        <div className="hd-m2-text" lang={file.lang} dir={dir}>
          {paras.map((p, k) => (
            <p key={k} className="hd-m2-p">
              <Pieces pieces={p} />
            </p>
          ))}
        </div>
      ) : (
        <ol className="hd-hints hd-m2-hints" lang={file.lang} dir={dir}>
          {paras.map((p, k) => (
            <li key={k}>
              <span className="hd-num" aria-hidden="true">
                {num(k + 1)}
              </span>
              <span className="hd-m2-p">
                <Pieces pieces={p} />
              </span>
            </li>
          ))}
        </ol>
      )}
      {withSource && (
        <a className="hd-m2-src" href={file.source.url} target="_blank" rel="noopener noreferrer" data-testid="sharh-m2-source">
          <bdi lang="en" dir="ltr">
            HadeethEnc
          </bdi>
          {version && <> · {fmt(s.sourceVersion, { v: versionText(version, lang) })}</>}
        </a>
      )}
    </div>
  )
}
