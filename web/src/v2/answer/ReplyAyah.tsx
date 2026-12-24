// An ayah of a reply outside the answer's own card (the texts under a referral and a disputed matter, trust/DisputedBadge.tsx; a
// near text, Clarify.tsx), read only in a build with VITE_THEME_INK=on: in «حبر» the ayah is in the Mushaf's own script wherever it
// stands (the coordinator's order of 24 Dec 2026, 3), drawn as the answer's is (quran/mushaf-ayah/MushafAyah.tsx: its page's font,
// else the Complex's Hafs, else the text the place had); in «مزخرف» the paragraph it was.
import { Mkp } from '../../components/Ornaments'
import { MushafAyah } from '../../quran/mushaf-ayah/MushafAyah'
import { useInk } from '../in-style'

export function ReplyAyah({ id, text }: { id: string; text: string }) {
  const ink = useInk()
  const at = /^quran:(\d{1,3}):(\d{1,3})$/.exec(id)
  if (!ink || !at)
    return (
      <p className="sacred" lang="ar" dir="rtl">
        {text}
      </p>
    )
  return <MushafAyah sura={Number(at[1])} aya={Number(at[2])} id={id} fallback={text} srText={text} className="sacred" mark={(n) => <Mkp n={n} size={30} />} />
}
