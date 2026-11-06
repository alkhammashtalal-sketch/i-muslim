// The human review page of a later language (add-on 0072-add152 §3 أ3): every string of its pack beside the Arabic
// (and the English it was translated from), the buttons «صحيح / خطأ / اقتراح», progress kept in the browser, and the
// results exported as JSON; the same page as the eight's (relay/w1/0072-review-queue/langs/ur/review.html), one file
// with nothing outside it. Also strings.json (each string by its table and key, with its Arabic and English).
//   cd worker && npx vite-node ../scripts/i18n/review-page.ts <code> <out dir>
import fs from 'node:fs'
import path from 'node:path'
import { langEntry } from '../../shared/langs'
import { checkPack, loadTables, needsOf, readPack } from './pack-lib'

// The page's own words: Arabic first, then the language (a reviewer reads both).
const UI: Record<string, { name: string; title: string; ok: string; bad: string; sug: string; left: string; search: string; only: string; export: string; intro: string }> = {
  fa: { name: 'الفارسية', title: 'بازبینی متن‌های برنامه', ok: 'درست', bad: 'نادرست', sug: 'پیشنهاد', left: 'مانده', search: 'جستجو', only: 'تنها مانده‌ها', export: 'ذخیرهٔ نتایج', intro: 'هر متن را با عربی مقایسه کنید: معنا، اصطلاح و لحن. «درست»، «نادرست» یا «پیشنهاد» را بزنید و در پیشنهاد، متن بهتر را بنویسید. پیشرفت شما در همین مرورگر نگه داشته می‌شود. در پایان «ذخیرهٔ نتایج» را بزنید و پرونده را بفرستید.' },
  zh: { name: 'الصينية', title: '应用文字审核', ok: '正确', bad: '错误', sug: '建议', left: '剩余', search: '搜索', only: '只显示未审', export: '导出结果', intro: '请将每段文字与阿拉伯语对照：意思、术语和语气。点按“正确”“错误”或“建议”，并在建议中写下更好的文字。您的进度保存在此浏览器中。最后点按“导出结果”并发送文件。' },
  ru: { name: 'الروسية', title: 'Проверка текстов приложения', ok: 'Верно', bad: 'Ошибка', sug: 'Предложение', left: 'осталось', search: 'Поиск', only: 'Только оставшиеся', export: 'Экспорт результатов', intro: 'Сравните каждый текст с арабским: смысл, термин и тон. Нажмите «Верно», «Ошибка» или «Предложение» и напишите в предложении лучший текст. Ваш прогресс сохраняется в этом браузере. В конце нажмите «Экспорт результатов» и отправьте файл.' },
  de: { name: 'الألمانية', title: 'Prüfung der App-Texte', ok: 'Richtig', bad: 'Fehler', sug: 'Vorschlag', left: 'offen', search: 'Suche', only: 'Nur offene', export: 'Ergebnisse exportieren', intro: 'Vergleichen Sie jeden Text mit dem Arabischen: Bedeutung, Fachbegriff und Ton. Drücken Sie «Richtig», «Fehler» oder «Vorschlag» und schreiben Sie im Vorschlag den besseren Text. Ihr Fortschritt bleibt in diesem Browser. Drücken Sie am Ende «Ergebnisse exportieren» und senden Sie die Datei.' },
  bs: { name: 'البوسنية', title: 'Pregled tekstova aplikacije', ok: 'Tačno', bad: 'Greška', sug: 'Prijedlog', left: 'preostalo', search: 'Pretraga', only: 'Samo preostali', export: 'Izvezi rezultate', intro: 'Uporedite svaki tekst s arapskim: značenje, termin i ton. Pritisnite «Tačno», «Greška» ili «Prijedlog» i u prijedlogu napišite bolji tekst. Vaš napredak se čuva u ovom pregledniku. Na kraju pritisnite «Izvezi rezultate» i pošaljite datoteku.' },
  ps: { name: 'البشتو', title: 'د اپلیکېشن د متنونو بیاکتنه', ok: 'سم', bad: 'غلط', sug: 'وړاندیز', left: 'پاتې', search: 'لټون', only: 'یوازې پاتې', export: 'پایلې خوندي کړئ', intro: 'هر متن له عربي سره پرتله کړئ: مانا، اصطلاح او لهجه. «سم»، «غلط» یا «وړاندیز» کېکاږئ او په وړاندیز کې غوره متن ولیکئ. ستاسو پرمختګ په همدې براوزر کې خوندي کېږي. په پای کې «پایلې خوندي کړئ» کېکاږئ او فایل ولېږئ.' },
  uz: { name: 'الأوزبكية', title: 'Илова матнларини текшириш', ok: 'Тўғри', bad: 'Хато', sug: 'Таклиф', left: 'қолди', search: 'Қидириш', only: 'Фақат қолганлари', export: 'Натижаларни экспорт қилиш', intro: 'Ҳар бир матнни арабчаси билан солиштиринг: маъно, атама ва оҳанг. «Тўғри», «Хато» ёки «Таклиф»ни босинг ва таклифда яхшироқ матнни ёзинг. Жараёнингиз шу браузерда сақланади. Охирида «Натижаларни экспорт қилиш»ни босинг ва файлни юборинг.' },
  sw: { name: 'السواحيلية', title: 'Ukaguzi wa maandishi ya programu', ok: 'Sahihi', bad: 'Kosa', sug: 'Pendekezo', left: 'yamebaki', search: 'Tafuta', only: 'Yaliyobaki tu', export: 'Hamisha matokeo', intro: 'Linganisha kila maandishi na Kiarabu: maana, istilahi na mtindo. Bonyeza «Sahihi», «Kosa» au «Pendekezo» na uandike maandishi bora katika pendekezo. Maendeleo yako yanahifadhiwa katika kivinjari hiki. Mwishoni bonyeza «Hamisha matokeo» na utume faili.' },
  ha: { name: 'الهوسا', title: 'Duba rubuce-rubucen manhaja', ok: 'Daidai', bad: 'Kuskure', sug: 'Shawara', left: 'saura', search: 'Nema', only: 'Sauran kawai', export: 'Fitar da sakamako', intro: 'Kwatanta kowane rubutu da Larabci: ma\'ana, kalma da salo. Danna «Daidai», «Kuskure» ko «Shawara» ka rubuta rubutu mafi kyau a shawara. Ana adana ci gabanka a wannan burauza. A ƙarshe danna «Fitar da sakamako» ka aika fayil ɗin.' },
  so: { name: 'الصومالية', title: 'Dib-u-eegista qoraallada barnaamijka', ok: 'Sax', bad: 'Qalad', sug: 'Talo', left: 'haray', search: 'Raadi', only: 'Kuwa haray oo keliya', export: 'Dhoofi natiijooyinka', intro: 'Qoraal kasta la barbar dhig Carabiga: macnaha, ereyga iyo hadal-qaabka. Riix «Sax», «Qalad» ama «Talo» oo talada ku qor qoraalka ka wanaagsan. Horumarkaagu wuxuu ku kaydsan yahay biraawsarkan. Dhammaadka riix «Dhoofi natiijooyinka» oo dir faylka.' },
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const [code, outDir] = process.argv.slice(2)
if (!code || !outDir || !UI[code]) throw new Error('usage: review-page.ts <code> <out dir>')
const entry = langEntry(code)!
const pack = readPack(code)
if (!pack) throw new Error(`${code}: no pack`)
const tables = [...(await loadTables()).values()]
const { problems, needed, done } = checkPack(code, pack, tables)

type Row = { table: string; key: string; ar: string; en: string; text: string }
const rows: Row[] = []
for (const t of tables) {
  const own = (pack[t.id] ?? {}) as Record<string, string>
  for (const n of needsOf(t).needs) {
    if (n.plural) {
      for (const [k, v] of Object.entries(own).filter(([k]) => k.startsWith(`${n.plural}.`)))
        rows.push({ table: t.id, key: k, ar: n.ar, en: n.en, text: v })
    } else if (own[n.key] !== undefined) rows.push({ table: t.id, key: n.key, ar: n.ar, en: n.en, text: own[n.key] })
  }
}
// One card for the same text with the same Arabic (the eight's page does the same).
const cards = new Map<string, { ids: string[]; ar: string; en: string; t: string; m: string }>()
for (const r of rows) {
  const k = `${r.ar}\u0000${r.text}`
  const c = cards.get(k)
  if (c) c.ids.push(`${r.table}/${r.key}`)
  else cards.set(k, { ids: [`${r.table}/${r.key}`], ar: r.ar, en: r.en, t: r.text, m: r.table })
}
const items = [...cards.values()]
const u = UI[code]
const dir = entry.dir
const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>مراجعة ${esc(u.name)}</title>
<style>
:root{--bg:#f7f5ef;--card:#fff;--ink:#1d2433;--muted:#5b6475;--line:#dcd6c8;--ok:#1f7a4d;--bad:#a8322d;--sug:#8a5a00;--accent:#1f4e8c}
@media (prefers-color-scheme:dark){:root{--bg:#14171d;--card:#1d222b;--ink:#e9ecf2;--muted:#a3abba;--line:#323a47;--ok:#5fc08f;--bad:#f08a84;--sug:#e3b25a;--accent:#8db4ef}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}
header{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 16px;z-index:2}
h1{font-size:20px;margin:0 0 4px}.sub{color:var(--muted);font-size:14px;margin:0}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
.bar input[type=search]{flex:1;min-width:160px;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)}
button{font:inherit;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:6px 12px;cursor:pointer;min-height:40px}
button:focus-visible,textarea:focus-visible,input:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
main{max-width:900px;margin:0 auto;padding:12px 16px 80px}
.intro{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:12px 0}
.intro p{margin:4px 0}
.mod{color:var(--muted);font-size:13px;margin:22px 0 6px;border-bottom:1px solid var(--line)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:8px 0}
.card.ok{border-inline-start:6px solid var(--ok)}.card.bad{border-inline-start:6px solid var(--bad)}.card.sug{border-inline-start:6px solid var(--sug)}
.ar{font-size:18px}.tx{font-size:18px;margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);white-space:pre-wrap}
.en{color:var(--muted);font-size:13px;margin-top:4px}
.lab{color:var(--muted);font-size:12px}
.act{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.act button[aria-pressed=true].b-ok{background:var(--ok);color:#fff;border-color:var(--ok)}
.act button[aria-pressed=true].b-bad{background:var(--bad);color:#fff;border-color:var(--bad)}
.act button[aria-pressed=true].b-sug{background:var(--sug);color:#fff;border-color:var(--sug)}
textarea{width:100%;min-height:70px;margin-top:8px;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit}
</style></head><body>
<header><h1>مراجعة نصوص الواجهة بـ${esc(u.name)} · <span lang="${entry.tag}" dir="${dir}">${esc(u.title)}</span></h1>
<p class="sub">ترجمة آلية لم يراجعها متحدث بعد · <span id="count"></span></p>
<div class="bar"><input type="search" id="q" placeholder="ابحث · ${esc(u.search)}" aria-label="ابحث"><label><input type="checkbox" id="only"> الباقي فقط · <span lang="${entry.tag}" dir="${dir}">${esc(u.only)}</span></label><button id="export">صدّر النتائج · <span lang="${entry.tag}" dir="${dir}">${esc(u.export)}</span> (JSON)</button></div></header>
<main><div class="intro"><p>قارن كل نص بالعربي: المعنى، والمصطلح، والنبرة. اضغط «صحيح» أو «خطأ» أو «اقتراح»، واكتب في الاقتراح النص الأفضل. يُحفظ تقدّمك في هذا المتصفح، وفي الآخر اضغط «صدّر النتائج» وأرسل الملف.</p><p lang="${entry.tag}" dir="${dir}">${esc(u.intro)}</p></div><div id="list"></div></main>
<script id="data" type="application/json">${JSON.stringify(items).replace(/</g, '\\u003c')}</script>
<script>
(function(){
var LANG=${JSON.stringify(entry.tag)},DIR=${JSON.stringify(dir)},KEY='review-152-'+${JSON.stringify(code)},items=JSON.parse(document.getElementById('data').textContent);
var L=${JSON.stringify({ ok: `صحيح · ${u.ok}`, bad: `خطأ · ${u.bad}`, sug: `اقتراح · ${u.sug}`, left: u.left })};
var st={};try{st=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){st={};}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));}catch(e){}count();}
function count(){var n=0;items.forEach(function(it,i){if(st[i]&&st[i].v)n++;});document.getElementById('count').textContent=n+' / '+items.length+' · '+(items.length-n)+' '+L.left;}
var list=document.getElementById('list'),cards=[],lastMod=null;
items.forEach(function(it,i){
 if(it.m!==lastMod){var h=document.createElement('div');h.className='mod';h.textContent=it.m;list.appendChild(h);lastMod=it.m;}
 var c=document.createElement('section');c.className='card';c.setAttribute('aria-label','#'+(i+1));
 var ar=document.createElement('div');ar.className='ar';ar.lang='ar';ar.dir='rtl';ar.innerHTML='<span class="lab">العربي</span><br>';ar.appendChild(document.createTextNode(it.ar==null||it.ar===''?'—':it.ar));c.appendChild(ar);
 var tx=document.createElement('div');tx.className='tx';tx.lang=LANG;tx.dir=DIR;tx.appendChild(document.createTextNode(it.t));c.appendChild(tx);
 if(it.en){var en=document.createElement('div');en.className='en';en.lang='en';en.dir='ltr';en.textContent='English: '+it.en;c.appendChild(en);}
 var act=document.createElement('div');act.className='act';var bs={};
 ['ok','bad','sug'].forEach(function(v){var b=document.createElement('button');b.type='button';b.className='b-'+v;b.textContent=L[v];b.setAttribute('aria-pressed','false');b.onclick=function(){set(i,v);};act.appendChild(b);bs[v]=b;});
 c.appendChild(act);var ta=null;
 function paint(){var s=st[i]||{};['ok','bad','sug'].forEach(function(v){bs[v].setAttribute('aria-pressed',String(s.v===v));});c.className='card'+(s.v?' '+s.v:'');
  if((s.v==='sug'||s.v==='bad')&&!ta){ta=document.createElement('textarea');ta.lang=LANG;ta.dir=DIR;ta.setAttribute('aria-label',L.sug);ta.value=s.s||'';ta.oninput=function(){st[i]=st[i]||{};st[i].s=ta.value;save();};c.appendChild(ta);}
 }
 cards.push({el:c,paint:paint,it:it});list.appendChild(c);paint();
});
function set(i,v){st[i]=st[i]||{};st[i].v=(st[i].v===v?null:v);save();cards[i].paint();}
function filter(){var q=document.getElementById('q').value.trim().toLowerCase(),only=document.getElementById('only').checked;
 cards.forEach(function(c,i){var s=st[i]||{};var hit=!q||(c.it.t+' '+(c.it.ar||'')+' '+(c.it.en||'')).toLowerCase().indexOf(q)>=0;c.el.hidden=!(hit&&(!only||!s.v));});}
document.getElementById('q').oninput=filter;document.getElementById('only').onchange=filter;
document.getElementById('export').onclick=function(){
 var res=items.map(function(it,i){var s=st[i]||{};return {ids:it.ids,ar:it.ar,text:it.t,verdict:s.v||null,suggestion:s.s||''};});
 var blob=new Blob([JSON.stringify({lang:${JSON.stringify(code)},page:'review-152',exported:new Date().toISOString(),results:res},null,1)],{type:'application/json'});
 var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='review-'+${JSON.stringify(code)}+'.json';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);
};
count();
})();
</script></body></html>
`
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'review.html'), html)
fs.writeFileSync(path.join(outDir, 'strings.json'), JSON.stringify({ lang: code, tag: entry.tag, status: entry.status, waiting: entry.waiting ?? null, needed, done, problems, strings: rows }, null, 1))
console.log(`${code}: ${rows.length} strings, ${items.length} cards, ${done}/${needed} needed, ${problems.length} problems → ${outDir}`)
