// «الحديث القدسي لليوم»: al-ʿAdawi's takhrij symbols in words (add-on 0072-add225 §1, decision 251(أ)), applied
// mechanically by ./qudsi-text.ts to the takhrij as stored: a takhrij whose symbols are exactly one entry's set (in any
// order) reads that entry's words; any other stays as the book writes it, and `left` lists the symbols of those (for
// Talal). A module, not JSON, so that the e2e tests read the same key (Playwright loads no JSON from a module).
export const TAKHRIJ_KEY = {
  book_key:
    "none: the book's introduction (shamela.ws/book/9230, pages 1–3) and its other 177 saved pages state no key of its symbols (data/raw/shamela-qudsi/, read 20 November 2026).",
  said: [
    { symbols: ["خ", "م"], words: 'متفق عليه', from: "add-on 0072-add225 §1, Talal's own example «(خ، م)» → «متفق عليه»" },
    { symbols: ["خ"], words: 'رواه البخاري', from: "add-on 0072-add225 §1, Talal's own example «(خ)» → «رواه البخاري»" },
  ],
  left: ["م", "ن", "حم", "خ", "د", "جه", "ت", "ك", "عبد", "حب", "طب", "يع", "أبو نعيم", "عا", "هق", "بخ", "أوسط"],
} as const
