import { reciterLabel, type Reciter } from '../../quran/recitation'
import qatami from './photos/nasser-alqatami.jpg'
import sudais from './photos/abdulrahman-alsudais.jpg'
import afasy from './photos/mishary-alafasy.jpg'
import ajmi from './photos/ahmad-alajmi.jpg'
import dosari from './photos/yasser-aldosari.jpg'
import basit from './photos/abdulbasit-abdulsamad.jpg'
import nauina from './photos/ahmad-nauina.jpg'
import taher from './photos/shirazad-taher.jpg'
import abdulhakam from './photos/saber-abdulhakam.jpg'
import alahmad from './photos/abdulaziz-alahmad.jpg'
import minshawi from './photos/muhammad-alminshawi.jpg'
import './ReciterAvatar.css'

/** The reciters' photos (reply 0047 §1; CLAUDE.md §8: real photos of reciters with a known licence and its credit), by
 *  mp3quran's read id, cut to the head and shoulders and cut out on white with rembg, one frame for all (reply 0054 أ1):
 *  Nasser Alqatami by Ayman dhū alghiná (CC BY-SA 4.0, VRT ticket 2024071410002913), Abdulrahman Alsudais by the Prime
 *  Minister's Office of India (GODL-India), Mishary Alafasy from quranic.ru («Copyrighted free use» on Commons), Ahmad
 *  Al-Ajmi by أحمد زين (CC BY-SA 3.0) and Yasser Al-Dosari by Hudhayfah Ammar on Flickr (CC BY-SA 2.0); the cuts of
 *  the CC BY-SA ones stay under their licence. The last three by Talal's decision and on his responsibility (0054-add1).
 *  Abdulbasit Abdulsamad from an archive portrait on assabile.com, by Talal's decision and on his responsibility, its
 *  licence not required (0055-add1). Then four more from Wikimedia Commons, each an author's own work under the
 *  licence its page states (add-on 0072-add62 §3, read 1 November 2026; docs/sources-quran-reader.md): Ahmad Nauina,
 *  Shirazad Taher, Saber Abdulhakam and Abdulaziz Al-Ahmad (CC BY-SA 4.0; the cuts stay under it). Muhammad Siddiq
 *  al-Minshawi (add-on 0072-add160 §ب3, read 11 November 2026): an archive portrait on Commons, its author unknown, in
 *  the public domain in Egypt and the US by its page ({{PD-Egypt}}). The initial stays for a reciter without a photo.
 *  Credits on «المصادر والشكر». */
export const RECITER_PHOTOS: Partial<Record<number, string>> = {
  86: qatami,
  54: sudais,
  123: afasy,
  5: ajmi,
  92: dosari,
  53: basit,
  9: nauina,
  38: taher,
  39: abdulhakam,
  55: alahmad,
  112: minshawi,
}

/** A reciter's circle (board RecitersFav): his photo where there is one, else the initial of his name in a medallion.
 *  His name is always written beside it, so the circle is hidden from screen readers. */
export function ReciterAvatar({ reciter, small = false, large = false }: { reciter: Reciter; small?: boolean; large?: boolean }) {
  // Another recording of the same reciter (add-on 0072-add160 §ب3) shows his photo too.
  const photo = RECITER_PHOTOS[reciter.read] ?? (reciter.like ? RECITER_PHOTOS[reciter.like] : undefined)
  return (
    // The initial is drawn by CSS (data-initial), not written in the page: the row's name, beside it, is what a screen
    // reader and Voice Control take as the row's label (WCAG 2.5.3), with no stray letter before it.
    <span
      className={`rd-avatar${photo ? ' has-photo' : ''}${small ? ' is-small' : ''}${large ? ' is-large' : ''}`}
      aria-hidden="true"
      data-photo={photo ? reciter.read : undefined}
      data-initial={photo ? undefined : reciterLabel(reciter, 'ar').trim().charAt(0)}
    >
      {photo ? <img src={photo} alt="" width={48} height={48} decoding="async" draggable={false} /> : null}
    </span>
  )
}
