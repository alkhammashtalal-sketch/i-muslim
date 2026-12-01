// A source line's book name, linked to its entry in «المكتبة» (Talal 1 Dec 10:33, item 4: «من كل بطاقة أو جواب سطر
// المصدر يفتح الكتاب في المكتبة»). The words stay the line's own; only the link is added, labelled for the screen reader.
import type { MouseEvent, ReactNode } from 'react'
import { useI18n } from '../i18n'
import { navigate } from '../quran/route'
import { libraryPath } from './library-path'
import { LIB } from './strings-library'
import './book-link.css'

export function BookLink({ id, to, className, onGo, children }: { id: string | null | undefined; to?: string; className?: string; onGo?: () => void; children: ReactNode }) {
  const { lang } = useI18n()
  if (!id) return <>{children}</>
  const href = to ?? libraryPath(id)
  const go = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    onGo?.()
    navigate(href)
  }
  return (
    <a className={`book-link${className ? ` ${className}` : ''}`} href={href} onClick={go} title={LIB[lang].inLibrary} data-book={id} data-testid="book-link">
      {children}
    </a>
  )
}
