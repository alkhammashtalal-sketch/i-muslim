// The reader's personal data (reply 0032 C): bookmarks, notes, the daily portion and favourite reciters. On this
// device (the storage layer), and on the iPhone in the person's own iCloud but the notes (storage/cloud.ts, add-on
// 0072-add174 §5); never sent to our server; no accounts. A small external store so every screen stays in step.
import { useSyncExternalStore } from 'react'
import { deviceStorage } from '../../storage/device'
import { endsAtStop } from './meta'

export type Bookmark = { sura: number; aya: number; first: string; more: boolean; at: string }
export type Note = { sura: number; aya: number; text: string; first: string; more: boolean; at: string }
/** The khatma plan: its length in days and how many portions are done. No dates, no streak: a missed day changes
 *  nothing, the next portion waits where the reader stopped. `since`: when this round began (a new length, or «ابدأ من
 *  جديد»), so that iCloud's merge keeps the furthest progress of one round and never brings an old round back over a new
 *  start (storage/cloud.ts, add-on 0072-add174 §5). */
export type Ward = { days: number; done: number; reminder: boolean; since?: string }
export type ReadingData = { bookmarks: Bookmark[]; notes: Note[]; ward: Ward; favReciters: number[] }

const KEY = 'muslim.reading.v1'
const EMPTY: ReadingData = { bookmarks: [], notes: [], ward: { days: 30, done: 0, reminder: false }, favReciters: [] }

/** The khatma as stored, with three days at the least (add-on 0072-add163 §٢.2: the bound in every plan the app makes;
 *  a length of one or two days kept before 1.3 reads as three). */
function wardOf(w: Partial<Ward> | undefined): Ward {
  const v = { ...EMPTY.ward, ...(w ?? {}) }
  return Number.isFinite(v.days) && v.days >= 3 ? v : { ...v, days: 3 }
}

/** Opening words kept before 1.4.0 were cut after four words, wherever that fell: «اللَّهُ لَا إِلَٰهَ إِلَّا …» of 2:255 (the
 *  council's sharia critic, 25 December 2026). Such words are never shown: the bookmark and the note keep their sura and
 *  number, and «محفوظاتي» writes the words anew from the ayah (openings.ts). */
const wellCut = <T extends { first: string; more: boolean }>(x: T): T => (typeof x.first === 'string' && (!x.more || endsAtStop(x.first)) ? x : { ...x, first: '', more: false })

function read(): ReadingData {
  try {
    const d = JSON.parse(deviceStorage.getItem(KEY) ?? 'null') as Partial<ReadingData> | null
    if (!d || typeof d !== 'object') return EMPTY
    return {
      bookmarks: Array.isArray(d.bookmarks) ? d.bookmarks.filter((b) => Number.isInteger(b?.sura) && Number.isInteger(b?.aya)).map(wellCut) : [],
      notes: Array.isArray(d.notes) ? d.notes.filter((n) => Number.isInteger(n?.sura) && typeof n?.text === 'string').map(wellCut) : [],
      ward: wardOf(d.ward),
      favReciters: Array.isArray(d.favReciters) ? d.favReciters.filter(Number.isInteger) : [],
    }
  } catch {
    return EMPTY
  }
}

let data: ReadingData = read()
const listeners = new Set<() => void>()
function write(next: ReadingData) {
  data = next
  try {
    deviceStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // storage unavailable: kept for this session only
  }
  for (const f of listeners) f()
}

export function useReading(): ReadingData {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => data,
    () => data,
  )
}

const same = (s: number, a: number) => (x: { sura: number; aya: number }) => x.sura === s && x.aya === a
const now = () => new Date().toISOString()

export const isBookmarked = (sura: number, aya: number) => data.bookmarks.some(same(sura, aya))
export function toggleBookmark(sura: number, aya: number, first: { cut: string; more: boolean }) {
  const has = isBookmarked(sura, aya)
  write({
    ...data,
    bookmarks: has ? data.bookmarks.filter((b) => !same(sura, aya)(b)) : [{ sura, aya, first: first.cut, more: first.more, at: now() }, ...data.bookmarks],
  })
  return !has
}
export const removeBookmark = (sura: number, aya: number) => write({ ...data, bookmarks: data.bookmarks.filter((b) => !same(sura, aya)(b)) })
/** One taken off is put back where it was, with its words and its day («تراجع»); nothing, where the ayah has been marked again since. */
export const putBookmark = (b: Bookmark, at: number) => void (isBookmarked(b.sura, b.aya) || write({ ...data, bookmarks: [...data.bookmarks.slice(0, at), b, ...data.bookmarks.slice(at)] }))

export const noteOf = (sura: number, aya: number) => data.notes.find(same(sura, aya))
export function saveNote(sura: number, aya: number, text: string, first: { cut: string; more: boolean }) {
  const rest = data.notes.filter((n) => !same(sura, aya)(n))
  const t = text.trim()
  write({ ...data, notes: t ? [{ sura, aya, text: t.slice(0, 2000), first: first.cut, more: first.more, at: now() }, ...rest] : rest })
}
export const deleteNote = (sura: number, aya: number) => write({ ...data, notes: data.notes.filter((n) => !same(sura, aya)(n)) })

/** The opening words of an ayah whose own were not kept (wellCut): its bookmark's and its note's, their time as it was. */
export function setOpening(sura: number, aya: number, first: { cut: string; more: boolean }) {
  const fill = <T extends { sura: number; aya: number; first: string }>(x: T): T => (same(sura, aya)(x) && !x.first ? { ...x, first: first.cut, more: first.more } : x)
  write({ ...data, bookmarks: data.bookmarks.map(fill), notes: data.notes.map(fill) })
}

/** The khatma as it is now. */
export const wardNow = (): Ward => data.ward

const started = (w: Ward) => w.done > 0 || !!w.since
/** A new round of the khatma: another length, or progress back to the start. */
const newRound = (w: Ward, patch: Partial<Ward>) => (patch.days !== undefined && patch.days !== w.days) || (patch.done === 0 && w.done !== 0)
/** A khatma begins with this change: a new round (another length, or «ابدأ من جديد»), or the first portion of the
 *  khatma no one has started read. The moment its reminder comes on by itself (D4, native/ward-default.ts). */
export const khatmaBegins = (before: Ward, patch: Partial<Ward>): boolean => newRound(before, patch) || (!started(before) && started({ ...before, ...patch }))

/** Returns whether the change began a khatma (khatmaBegins): its caller then calls native/ward-default.ts khatmaBegun. */
export const setWard = (patch: Partial<Ward>): boolean => {
  const begins = khatmaBegins(data.ward, patch)
  write({ ...data, ward: { ...data.ward, ...patch, ...(newRound(data.ward, patch) ? { since: now() } : {}) } })
  return begins
}

export function toggleFavReciter(read: number) {
  const has = data.favReciters.includes(read)
  write({ ...data, favReciters: has ? data.favReciters.filter((r) => r !== read) : [...data.favReciters, read] })
}
