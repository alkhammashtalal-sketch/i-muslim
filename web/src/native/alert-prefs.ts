// The morning and evening adhkar reminders' choice (add-on 0072-add18 §2), on the device only: off by default, a
// quarter of an hour after sunrise and after Asr. The bells and the portion reminder keep their own key
// (web/src/v2/daily/push.ts); the plan joins them (web/src/native/bells.ts).
import { ADHKAR_DEFAULTS, adhkarMinutes, type AdhkarReminders } from './bells'
import { deviceStorage } from '../storage/device'
import { isNative } from './platform'
import { rawWithDefault } from './first-run-defaults'
import { readExtra, type ExtraReminders } from './reminders'
import { readPre, type PreAlert } from './pre-prayer'
import { readOccasions, type OccasionPrefs } from './occasions'
import { readWird, type WirdReminder } from './wird-reminder'
import { readStory, type StoryPrefs } from './story-notif'

const KEY = 'muslim.adhkarReminders.v1'
/** A key never touched reads as 1.4.0's default in the app (first-run-defaults.ts; off until the journey is live). */
const stored = (key: string) => rawWithDefault(key, { storage: deviceStorage, native: isNative() })

export function loadAdhkarReminders(): AdhkarReminders {
  try {
    const v = JSON.parse(stored(KEY) ?? '{}') as Partial<AdhkarReminders>
    return { morning: v.morning === true, evening: v.evening === true, morningMin: adhkarMinutes(v.morningMin), eveningMin: adhkarMinutes(v.eveningMin) }
  } catch {
    return { ...ADHKAR_DEFAULTS }
  }
}

export function saveAdhkarReminders(p: AdhkarReminders) {
  try {
    deviceStorage.setItem(KEY, JSON.stringify(p))
  } catch {}
}

// The optional reminders of add-on 0072-add30 §5 (reminders.ts), on the device only, all off by default.
const EXTRA_KEY = 'muslim.extraReminders.v1'

export function loadExtraReminders(): ExtraReminders {
  try {
    return readExtra(JSON.parse(stored(EXTRA_KEY) ?? '{}') as Partial<ExtraReminders>)
  } catch {
    return readExtra(null)
  }
}

export function saveExtraReminders(p: ExtraReminders) {
  try {
    deviceStorage.setItem(EXTRA_KEY, JSON.stringify(p))
  } catch {}
}

// The alert before the five prayers (add-on 0072-add68 §3, pre-prayer.ts), on the device only, off by default.
const PRE_KEY = 'muslim.preAlert.v1'

export function loadPreAlert(): PreAlert {
  try {
    return readPre(JSON.parse(deviceStorage.getItem(PRE_KEY) ?? '{}') as Partial<PreAlert>)
  } catch {
    return readPre(null)
  }
}

export function savePreAlert(p: PreAlert) {
  try {
    deviceStorage.setItem(PRE_KEY, JSON.stringify(p))
  } catch {}
}

// The gentle reminders of the calendar's seasons (add-on 0072-add160 §ب10, occasions.ts), on the device only, off by
// default: the one switch and the seasons turned off under it.
const OCCASIONS_KEY = 'muslim.occasions.v1'

export function loadOccasions(): OccasionPrefs {
  try {
    return readOccasions(JSON.parse(stored(OCCASIONS_KEY) ?? '{}') as Partial<OccasionPrefs>)
  } catch {
    return readOccasions(null)
  }
}

export function saveOccasions(p: OccasionPrefs) {
  try {
    deviceStorage.setItem(OCCASIONS_KEY, JSON.stringify(p))
  } catch {}
}

// The wird's gentle reminder (add-on 0072-add174 §4, wird-reminder.ts), on the device only, off by default: the switch,
// the prayer it follows and the minutes after it.
const WIRD_KEY = 'muslim.wirdReminder.v1'

export function loadWirdReminder(): WirdReminder {
  try {
    return readWird(JSON.parse(deviceStorage.getItem(WIRD_KEY) ?? '{}') as Partial<WirdReminder>)
  } catch {
    return readWird(null)
  }
}

export function saveWirdReminder(p: WirdReminder) {
  try {
    deviceStorage.setItem(WIRD_KEY, JSON.stringify(p))
  } catch {}
}

// «قصة وفائدة» (add-on 0072-add246 §4, story-notif.ts), on the device only, off by default: the switch, the time, the
// frequency, the types and the day it was switched on.
const STORY_KEY = 'muslim.storyNotif.v1'

export function loadStoryPrefs(): StoryPrefs {
  try {
    return readStory(JSON.parse(deviceStorage.getItem(STORY_KEY) ?? '{}') as Partial<StoryPrefs>)
  } catch {
    return readStory(null)
  }
}

export function saveStoryPrefs(p: StoryPrefs) {
  try {
    deviceStorage.setItem(STORY_KEY, JSON.stringify(p))
  } catch {}
}
