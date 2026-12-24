// The sheet of a month's table as a picture: its preview, «شارك الصورة» and «احفظ الصورة» (scope-1.3.2 row 2.5), for «جدول
// مواقيت الشهر» (MonthPage.tsx) and «أرسل جدول رمضان» (ramadan/SendTimetable.tsx). Drawn on the device (month-image.ts). In
// the iPhone and Android apps the system's own sheet takes it, which offers to save it too (the council, 24 December, item
// 21; the phone's Photos text speaks of any picture made in the app: ios/App/App/*.lproj/InfoPlist.strings).
import { useEffect, useState } from 'react'
import { Sheet } from '../../../components/Sheet'
import { useI18n } from '../../../i18n'
import { isNative } from '../../../native/platform'
import { shareImage } from '../../../native/share'
import { toBlob } from '../../reading/share-image'
import { useReadingStrings } from '../../reading/ui'
import { drawMonthImage, type MonthImageInput } from './month-image'

export function MonthShareSheet({ open, onClose, input, fileBase }: { open: boolean; onClose: () => void; input: MonthImageInput; fileBase: string }) {
  const { t } = useI18n()
  const r = useReadingStrings()
  const [got, setGot] = useState<{ url: string; canvas: HTMLCanvasElement } | null>(null)
  const key = JSON.stringify(input)
  useEffect(() => {
    if (!open) return
    let alive = true
    setGot(null)
    void drawMonthImage(JSON.parse(key) as MonthImageInput).then((canvas) => alive && setGot({ url: canvas.toDataURL('image/png'), canvas }))
    return () => {
      alive = false
    }
  }, [open, key])
  const fileName = `${fileBase}.png`
  const save = async () => {
    if (!got) return
    const blob = await toBlob(got.canvas)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
  }
  // the system's share sheet with the picture; in a browser without one, a download
  const share = async () => {
    if (!got) return
    const done = await toBlob(got.canvas)
      .then((b) => shareImage(b, fileName, input.title, `${input.title}\n${input.placeLine}`))
      .catch(() => 'none' as const)
    if (done === 'none') await save()
  }
  return (
    <Sheet open={open} onClose={onClose} title={input.title}>
      {got ? (
        <img className="rd-share-preview mt-preview" src={got.url} alt={input.title} data-testid="month-share-image" />
      ) : (
        <p className="small" role="status">
          {t.readerLoading}
        </p>
      )}
      <div className="rd-share-buttons">
        <button type="button" className="rd-primary" onClick={share} disabled={!got} data-testid="month-share-go">
          {r.shareImage}
        </button>
        {!isNative() && (
          <button type="button" className="rd-secondary" onClick={save} disabled={!got}>
            {r.saveImage}
          </button>
        )}
      </div>
    </Sheet>
  )
}
export default MonthShareSheet
