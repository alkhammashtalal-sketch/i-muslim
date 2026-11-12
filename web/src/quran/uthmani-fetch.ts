import { isAndroid } from '../native/platform'

// How the mushafs' files are read (add-on 0072-add160 §ب12): the web and the iPhone app fetch them from the app itself,
// as before; the Android app, which does not carry the riwayat other than Hafs, reads those through its own loader
// (native/android/uthmani-remote.ts), loaded only there.
export const uthmaniFetch = (url: string): Promise<Response> =>
  isAndroid() ? import('../native/android/uthmani-remote').then((m) => m.androidUthmaniFetch(url)) : fetch(url)
