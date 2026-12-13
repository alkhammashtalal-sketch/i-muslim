// The version on «يتوفر إصدار جديد» in the language's digits («الإصدار ١٫٤٫٠»): its points the Arabic decimal
// separator where the digits are Arabic-Indic or Persian.
import { digitsIn, numberingSystem } from '../../i18n/digits'

export function versionText(v: string, lang: string): string {
  const sys = numberingSystem(lang)
  const d = digitsIn(v, lang)
  return sys === 'arab' || sys === 'arabext' ? d.replace(/\./g, '٫') : d
}
