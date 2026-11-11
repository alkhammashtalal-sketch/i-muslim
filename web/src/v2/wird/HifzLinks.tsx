// «الحفظ» in «أهدافي»: the way into the memorisation plan, the khatma, the hadiths to memorise and the self-test
// (add-on 0072-add163 §٢). Rows only: each opens its own page.
import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { navigate } from '../../quran/route'
import { openToday } from '../daily/Screen'
import { IcBook, IcChevron, IcTarget } from '../daily/icons'
import { SealQuote } from '../home/yourday/Card'
import { WIRD } from './strings'

function Row({ href, icon, title, daily = true, testId }: { href: string; icon: ReactNode; title: string; daily?: boolean; testId: string }) {
  return (
    <a
      className="dt-linkrow wd-linkrow"
      href={href}
      data-testid={testId}
      onClick={(e) => {
        e.preventDefault()
        if (daily) openToday(href)
        else navigate(href)
      }}
    >
      <span className="wd-seal" aria-hidden="true">
        {icon}
      </span>
      <span className="dt-row-title">{title}</span>
      <IcChevron />
    </a>
  )
}

export function HifzLinks() {
  const { lang } = useI18n()
  const W = WIRD[lang]
  return (
    <section className="dt-card wd-card" aria-labelledby="wd-hifz">
      <div className="wd-head">
        <h2 id="wd-hifz">{W.hifzSection}</h2>
      </div>
      <Row href="/today/wird" icon={<IcBook size={20} />} title={W.rowPlan} testId="row-plan" />
      <Row href="/quran/ward" icon={<IcBook size={20} />} title={W.partKhatma} daily={false} testId="row-khatma" />
      <Row href="/today/forty" icon={<SealQuote />} title={W.rowForty} testId="row-forty" />
      <Row href="/today/selftest" icon={<IcTarget />} title={W.rowTest} testId="row-test" />
    </section>
  )
}
