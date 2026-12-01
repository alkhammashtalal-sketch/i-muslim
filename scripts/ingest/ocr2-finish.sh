#!/bin/zsh
# Add-on 0072-add269: one language of the scanned Hisn al-Muslim editions, after its two engines have read it
# (scripts/ingest/ocr2-books.json): compare the engines line by line (taking the review's verdicts where they equal one
# engine's reading), build the language's rows, and export the lines still waiting with their page crops.
#   OCR2_WORK=<scratch folder with full/<lang>/{a,b}.jsonl, pages/<lang>/, tl/, ar2-*.jsonl> scripts/ingest/ocr2-finish.sh <lang>
# Not run by any test or build; outputs: data/raw/staging-1.3/islamhouse-hisn/<lang>/<file>.ocr2.{txt,json} (outside git),
# data/hisn-meanings/<lang>.json, relay/w1/0072-review-queue/add269/ocr-diff/<lang>/{pending.json,diff.jsonl,crops/}.
set -e
S=${OCR2_WORK:-/private/tmp/claude-501/-Users-talal-i-muslim/6fc53cb9-13ae-4010-8e9a-c4adc20e8235/scratchpad/ocr269}
W=$(cd "$(dirname $0)/../.." && pwd)
ST=$W/data/raw/staging-1.3/islamhouse-hisn
l=$1
typeset -A FILE AR ITEM EB A
FILE=(hi hi/risala_hi_hisnul-muslim_4.0.pdf bn bn/risala_bn_hisn_almuslim.pdf ta ta/ta_hisn_almuslim2.pdf ps ps/ps-fortress.pdf ml ml/ml_Muslim_bastion.pdf yo yo/yo-bn-hisn754.pdf vi vi/vi-hisn-almuslim.pdf lg lg/lg_hisn_muslim.pdf)
AR=(hi $S/tl/risala_hi_hisnul-muslim_4.0.jsonl vi $S/tl/vi-hisn-almuslim.jsonl bn $S/ar2-bn.jsonl ta $S/ar2-ta.jsonl ps $S/ar2-ps.jsonl ml $S/ar2-ml.jsonl yo $S/ar2-yo.jsonl lg $S/ar2-lg.jsonl)
ITEM=(hi 2842335 bn 2842275 ta 411808 ps 727736 ml 1083 yo 1087 vi 193987 lg 1594)
EB=(hi "EasyOCR 1.7.2" bn "EasyOCR 1.7.2" ta "EasyOCR 1.7.2" ps "Surya 0.4.15" ml "Surya 0.4.15" yo "EasyOCR 1.7.2" vi "macOS Vision" lg "macOS Vision")
# Vietnamese: engine A is the edition's own text layer (tesseract vie read it worse than Vision on the test pages)
A=(hi $S/full/hi/a.jsonl bn $S/full/bn/a.jsonl ta $S/full/ta/a.jsonl ps $S/full/ps/a.jsonl ml $S/full/ml/a.jsonl yo $S/full/yo/a.jsonl vi $S/tl/vi-hisn-almuslim.jsonl lg $S/full/lg/a.jsonl)
EA="tesseract.js 5.1.1"; [ $l = vi ] && EA="PDF text layer (PDFKit)"
fl=(); [ $l = ps ] && fl=(--voweled --rtl --num $S/tl/ps-fortress.jsonl)
D=$W/relay/w1/0072-review-queue/add269/ocr-diff/$l
mkdir -p $D
cd $W
python3 -I scripts/ingest/ocr-compare.py $ST/$FILE[$l] $l $A[$l] $S/full/$l/b.jsonl $AR[$l] $fl --verdicts $D/verdicts.jsonl | tee $S/compare-$l.json
python3 -I scripts/ingest/islamhouse-hisn-build.py --ocr2 $l
$S/venv/bin/python -I scripts/ingest/ocr-diff-export.py $l $ST/$FILE[$l] $S/pages/$l "$EA" "$EB[$l]" $ITEM[$l]
