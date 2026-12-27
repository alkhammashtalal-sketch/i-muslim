// The phone's text size on Android, as the app's own part tells it (PhoneTextPlugin.java): its web view leaves every size as it is
// written, and what is written in rem grows by this, as on the iPhone (text-size.ts). Null in a browser, on the iPhone, and in an app
// whose web view still puts the phone's size on every word itself.

/** 1 at the phone's default, 1.3 at 130 %; null where nobody says. */
export function androidTextScale(from: unknown = globalThis): number | null {
  try {
    const s = (from as { MuslimPhoneText?: { scale(): number } }).MuslimPhoneText?.scale()
    return typeof s === 'number' && Number.isFinite(s) && s > 0 ? s : null
  } catch {
    return null
  }
}
