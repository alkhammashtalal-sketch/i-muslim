// A version as the app writes it, wherever it is written («الإصدار ١٫٧٫٠»; the council of 25 December 2026: a source's was «v1.7.0» on one
// page, «1.0.0» on another, «١٫٧٫٠» on a third): in the language's digits, its points the Arabic decimal separator where the digits are
// Arabic-Indic or Persian, and with no «v» before it.
import { digitsIn, numberingSystem } from '../../i18n/digits'

export function versionText(v: string, lang: string): string {
  const sys = numberingSystem(lang)
  const d = digitsIn(v.replace(/^v(?=\d)/i, ''), lang)
  return sys === 'arab' || sys === 'arabext' ? d.replace(/\./g, '٫') : d
}

/** Whether it is a version's number («1.7.0», «v1.25.0»), and no name («WMM2025») or date beside one. */
export const isVersion = (v: string) => /^v?\d+(\.\d+)+$/i.test(v)
