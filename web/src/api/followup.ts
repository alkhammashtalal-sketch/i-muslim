// Follow-up questions in the same conversation (add-on 0072-add157 §4.3, worker/src/followup.ts): a question goes with the
// one before it and the ids of the texts its card showed, so the server can read it in their light. Nothing else of the
// conversation is sent, and nothing is stored.
import type { AskResponse } from '../../../shared/api'

/** The ids of the texts a reply showed: an answer's or a referral's quotes, a referral's evidence, a grade's hadith. */
export function shownIds(res: AskResponse): string[] {
  if (res.type === 'answer') return res.quotes.map((q) => q.id)
  if (res.type === 'referral') return [...(res.quotes ?? []), ...(res.evidence ?? [])].map((q) => q.id)
  if (res.type === 'grade') return [`hadith:${res.hadith.id}`]
  return []
}

type TurnLike = { id: number; q: string; status: string; res?: AskResponse }

/** The earlier question of a conversation for the turn `id`: the last turn before it with a reply (not an error), with the
 *  ids of the texts it showed (at most six); none for the first question. */
export function prevTurnOf(turns: readonly TurnLike[], id: number): { q: string; ids: string[] } | null {
  const before = [...turns].reverse().find((x) => x.id < id && x.status === 'done' && x.res && x.res.type !== 'error')
  return before?.res ? { q: before.q.slice(0, 500), ids: [...new Set(shownIds(before.res))].slice(0, 6) } : null
}
