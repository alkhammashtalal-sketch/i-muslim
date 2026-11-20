// The languages fetched from HadeethEnc (source ب), read by hadeethenc-fetch.mjs and hadeethenc-build.mjs.
// TEN: the app's ten interface languages (reply 0031-add4). MORE: the 21 content languages that had no hadith rows on
// next until reply 0033-add2 §2; every one is in https://hadeethenc.com/api/v1/languages (checked 13 October 2026).
export const TEN = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
export const MORE = ['fa', 'ps', 'ug', 'ku', 'zh', 'ta', 'ml', 'ff', 'ja', 'vi', 'th', 'km', 'tl', 'bs', 'sr', 'az', 'uz', 'ky', 'si', 'te', 'as']
// LATER: the later interface languages of shared/langs.ts (add-on 0072-add130 §2, wave 1) whose HadeethEnc rows were not
// fetched before (every one is in /languages, read 6 November 2026): fetched with --langs de,so,sw,ha,ru, built into
// data/processed/hadith.jsonl with the rest, and loaded on next only with Talal's word (the deploy plan,
// relay/w1/0072-review-queue/langs/README-w1.md). Wave 2 (add-on 0072-add152 §3 ب3) adds am, yo, pt and it, fetched with
// --langs am,yo,pt,it on 6 November 2026; its other eight (tl, ta, ml, ku, th, vi, ja, az) are in MORE already.
export const LATER = ['de', 'so', 'sw', 'ha', 'ru', 'am', 'yo', 'pt', 'it']
export const HADEETHENC_LANGS = [...TEN, ...MORE, ...LATER]
// ADD216: six of the 16 languages with the English interface (add-on 0072-add216 §1, decision 235 (ب) of 1.3) that
// HadeethEnc has (Fula, the seventh, is in MORE). Fetched with --langs ak,ln,mos,om,rn,yao on 20 November 2026 and built
// apart (hadeethenc-build.mjs --add216 → data/processed/hadith-add216.jsonl and hadith_weak-add216.jsonl), so the
// files the other languages use stay as they are.
export const ADD216 = ['ak', 'ln', 'mos', 'om', 'rn', 'yao']
