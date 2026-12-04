(function () {
'use strict';
var BOX = {"ar":{"start":[183,839,44,44],"ask":[259,1217,109,40],"lesson":[219,1526,89,99],"names":[316,1526,89,99],"wudu":[123,1526,89,99],"adhkar":[26,1526,89,99],"times":[24,808,382,62],"qudsi":[24,2164,382,145],"muezzins":[20,56,44,44],"look":[20,56,44,44],"lang":[338,58,72,40],"quran":[187,803,91,46,1]},"en":{"start":[169,839,72,44],"ask":[62,1324,126,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,234],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,85,40],"quran":[132,803,99,46,1]},"fr":{"start":[138,839,135,44],"ask":[62,1324,176,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,93,40],"quran":[152,803,136,46,1]},"ur":{"start":[151,839,107,44],"ask":[268,1255,99,40],"lesson":[219,1564,89,117],"names":[316,1564,89,117],"wudu":[123,1564,89,117],"adhkar":[26,1564,89,117],"times":[24,808,382,62],"qudsi":[24,2220,382,234],"muezzins":[20,56,44,44],"look":[20,56,44,44],"lang":[354,58,56,40],"quran":[184,803,105,46,1]},"id":{"start":[167,839,77,44],"ask":[62,1324,124,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,256],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,104,40],"quran":[129,803,106,46,1]},"ms":{"start":[170,839,70,44],"ask":[62,1324,148,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,84,40],"quran":[129,803,106,46,1]},"tr":{"start":[168,839,75,44],"ask":[62,1299,109,40],"lesson":[123,1608,89,117],"names":[26,1608,89,117],"wudu":[219,1608,89,117],"adhkar":[316,1608,89,117],"times":[24,808,382,106],"qudsi":[24,2264,382,234],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,81,40],"quran":[101,803,124,46,1]},"es":{"start":[146,839,117,44],"ask":[62,1324,141,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,205],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,90,40],"quran":[136,803,116,46,1]},"bn":{"start":[145,839,120,44],"ask":[62,1326,94,40],"lesson":[123,1635,89,117],"names":[26,1635,89,117],"wudu":[219,1635,89,117],"adhkar":[316,1635,89,117],"times":[24,808,382,106],"qudsi":[24,2291,382,235],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,70,40],"quran":[150,803,101,46,1]},"hi":{"start":[162,839,86,44],"ask":[62,1278,108,40],"lesson":[123,1587,89,117],"names":[26,1587,89,117],"wudu":[219,1587,89,117],"adhkar":[316,1587,89,117],"times":[24,808,382,106],"qudsi":[24,2243,382,235],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,63,40],"quran":[139,803,107,46,1]},"fa":{"start":[183,839,44,44],"ask":[258,1232,110,40],"lesson":[219,1541,89,117],"names":[316,1541,89,117],"wudu":[123,1541,89,117],"adhkar":[26,1541,89,117],"times":[24,808,382,62],"qudsi":[24,2197,382,205],"muezzins":[20,56,44,44],"look":[20,56,44,44],"lang":[340,58,70,40],"quran":[181,803,95,46,1]},"ru":{"start":[157,839,95,44],"ask":[62,1324,153,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,234],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,96,40],"quran":[162,803,135,46,1]},"zh":{"start":[174,839,63,44],"ask":[62,1255,144,40],"lesson":[123,1564,89,99],"names":[26,1564,89,99],"wudu":[219,1564,89,99],"adhkar":[316,1564,89,99],"times":[24,808,382,62],"qudsi":[24,2202,382,140],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,65,40],"quran":[152,803,83,46,1]},"sw":{"start":[169,839,72,44],"ask":[62,1324,133,40],"lesson":[123,1633,89,136],"names":[26,1633,89,136],"wudu":[219,1633,89,136],"adhkar":[316,1633,89,136],"times":[24,808,382,106],"qudsi":[24,2308,382,234],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,98,40],"quran":[119,803,109,46,1]},"ha":{"start":[173,839,64,44],"ask":[62,1324,161,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,78,40],"quran":[125,803,126,46,1]},"de":{"start":[155,839,101,44],"ask":[62,1350,150,40],"lesson":[123,1659,89,117],"names":[26,1659,89,117],"wudu":[219,1659,89,117],"adhkar":[316,1659,89,117],"times":[24,808,382,106],"qudsi":[24,2315,382,256],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,91,40],"quran":[136,803,119,46,1]},"ps":{"start":[183,839,44,44],"ask":[237,1255,131,40],"lesson":[219,1564,89,117],"names":[316,1564,89,117],"wudu":[123,1564,89,117],"adhkar":[26,1564,89,117],"times":[24,808,382,62],"qudsi":[24,2220,382,169],"muezzins":[20,56,44,44],"look":[20,56,44,44],"lang":[347,58,63,40],"quran":[181,803,92,46,1]},"uz":{"start":[151,839,109,44],"ask":[62,1324,123,40],"lesson":[123,1633,89,136],"names":[26,1633,89,136],"wudu":[219,1633,89,136],"adhkar":[316,1633,89,136],"times":[24,808,382,106],"qudsi":[24,2308,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,82,40],"quran":[130,803,125,46,1]},"bs":{"start":[167,839,76,44],"ask":[62,1324,112,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,234],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,97,40],"quran":[141,803,119,46,1]},"so":{"start":[166,839,79,44],"ask":[62,1324,176,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,99,40],"quran":[110,803,118,46,1]},"am":{"start":[167,839,77,44],"ask":[62,1350,159,40],"lesson":[123,1659,89,117],"names":[26,1659,89,117],"wudu":[219,1659,89,117],"adhkar":[316,1659,89,117],"times":[24,808,382,106],"qudsi":[24,2315,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,82,40],"quran":[121,803,138,46,1]},"yo":{"start":[174,839,61,44],"ask":[62,1324,123,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,113,40],"quran":[124,803,115,46,1]},"tl":{"start":[138,839,135,44],"ask":[62,1350,130,40],"lesson":[123,1659,89,117],"names":[26,1659,89,117],"wudu":[219,1659,89,117],"adhkar":[316,1659,89,117],"times":[24,808,382,106],"qudsi":[24,2315,382,256],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,86,40],"quran":[151,803,103,46,1]},"ta":{"start":[143,839,123,44],"ask":[62,1395,183,40],"lesson":[123,1704,89,136],"names":[26,1704,89,136],"wudu":[219,1704,89,136],"adhkar":[316,1704,89,136],"times":[24,808,382,151],"qudsi":[24,2378,382,256],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,67,40],"quran":[145,803,100,46,1]},"ml":{"start":[146,839,119,44],"ask":[62,1379,145,40],"lesson":[123,1688,89,136],"names":[26,1688,89,136],"wudu":[219,1688,89,136],"adhkar":[316,1688,89,136],"times":[24,808,382,106],"qudsi":[24,2363,382,170],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,89,40],"quran":[147,803,111,46,1]},"ku":{"start":[151,839,108,44],"ask":[265,1276,103,40],"lesson":[219,1585,89,99],"names":[316,1585,89,99],"wudu":[123,1585,89,99],"adhkar":[26,1585,89,99],"times":[24,808,382,106],"qudsi":[24,2223,382,205],"muezzins":[20,56,44,44],"look":[20,56,44,44],"lang":[340,58,70,40],"quran":[192,803,96,46,1]},"th":{"start":[181,839,48,44],"ask":[62,1276,121,40],"lesson":[123,1585,89,117],"names":[26,1585,89,117],"wudu":[219,1585,89,117],"adhkar":[316,1585,89,117],"times":[24,808,382,106],"qudsi":[24,2241,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,59,40],"quran":[140,803,104,46,1]},"vi":{"start":[154,839,103,44],"ask":[62,1324,104,40],"lesson":[123,1633,89,136],"names":[26,1633,89,136],"wudu":[219,1633,89,136],"adhkar":[316,1633,89,136],"times":[24,808,382,106],"qudsi":[24,2308,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,104,40],"quran":[109,803,109,46,1]},"ja":{"start":[148,839,113,44],"ask":[62,1326,197,40],"lesson":[123,1635,89,117],"names":[26,1635,89,117],"wudu":[219,1635,89,117],"adhkar":[316,1635,89,117],"times":[24,808,382,106],"qudsi":[24,2291,382,170],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,79,40],"quran":[126,803,117,46,1]},"pt":{"start":[146,839,117,44],"ask":[62,1324,137,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,105,40],"quran":[149,803,118,46,1]},"it":{"start":[165,839,80,44],"ask":[62,1324,146,40],"lesson":[123,1633,89,117],"names":[26,1633,89,117],"wudu":[219,1633,89,117],"adhkar":[316,1633,89,117],"times":[24,808,382,106],"qudsi":[24,2289,382,234],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,89,40],"quran":[114,803,114,46,1]},"az":{"start":[168,839,75,44],"ask":[62,1324,110,40],"lesson":[123,1633,89,136],"names":[26,1633,89,136],"wudu":[219,1633,89,136],"adhkar":[316,1633,89,136],"times":[24,808,382,106],"qudsi":[24,2308,382,169],"muezzins":[366,56,44,44],"look":[366,56,44,44],"lang":[20,58,116,40],"quran":[130,803,119,46,1]}};
var META = {"ar-ask":{"h":880,"top":"#eaf0f4"},"ar-lesson":{"h":878,"top":"#9fc0e8"},"ar-mushaf":{"h":880,"top":"#f6f4ef"},"ar-adhkar":{"h":878,"top":"#e2ecf5"},"ar-welcome":{"h":932,"top":"#a2814b"},"ar-home":{"h":2337,"top":"#223553"},"ar-wudu":{"h":878,"top":"#9fc0e8"},"ar-names":{"h":878,"top":"#e2ecf5"},"ar-path":{"h":878,"top":"#8a8376"},"ar-lang":{"h":878,"top":"#a0c0e8"},"ar-calendar":{"h":878,"top":"#9fc0e8"},"ar-nav":{"h":878,"top":"#00000000"},"en-ask":{"h":880,"top":"#eaf0f4"},"en-lesson":{"h":878,"top":"#9fc0e8"},"en-mushaf":{"h":880,"top":"#f6f4ef"},"en-adhkar":{"h":878,"top":"#e2ecf5"},"en-welcome":{"h":932,"top":"#a2814b"},"en-home":{"h":2551,"top":"#223553"},"en-wudu":{"h":878,"top":"#9fc0e8"},"en-names":{"h":878,"top":"#e2ecf5"},"en-path":{"h":878,"top":"#898274"},"en-lang":{"h":878,"top":"#a0c0e8"},"en-calendar":{"h":878,"top":"#9fc0e8"},"en-nav":{"h":878,"top":"#00000000"},"fr-welcome":{"h":932,"top":"#a2814b"},"fr-home":{"h":2486,"top":"#223553"},"fr-lesson":{"h":878,"top":"#9fc0e8"},"fr-wudu":{"h":878,"top":"#9fc0e8"},"fr-names":{"h":878,"top":"#e2ecf5"},"fr-path":{"h":878,"top":"#8a8376"},"fr-lang":{"h":878,"top":"#a0c0e8"},"fr-calendar":{"h":878,"top":"#a0c0e8"},"fr-nav":{"h":878,"top":"#00000000"},"ur-welcome":{"h":932,"top":"#a2814b"},"ur-home":{"h":2482,"top":"#223553"},"ur-lesson":{"h":878,"top":"#9fc0e8"},"ur-wudu":{"h":878,"top":"#9fc0e8"},"ur-names":{"h":878,"top":"#e2ecf5"},"ur-path":{"h":878,"top":"#8b8476"},"ur-lang":{"h":878,"top":"#a0c0e8"},"ur-calendar":{"h":878,"top":"#9fc0e8"},"ur-nav":{"h":878,"top":"#00000000"},"id-welcome":{"h":932,"top":"#a2814b"},"id-home":{"h":2573,"top":"#223553"},"id-lesson":{"h":878,"top":"#9fc0e8"},"id-wudu":{"h":878,"top":"#a0c0e8"},"id-names":{"h":878,"top":"#e2ecf5"},"id-path":{"h":878,"top":"#948e7f"},"id-lang":{"h":878,"top":"#a0c0e8"},"id-calendar":{"h":878,"top":"#a0c0e8"},"id-nav":{"h":878,"top":"#00000000"},"ms-welcome":{"h":932,"top":"#a2814b"},"ms-home":{"h":2486,"top":"#223553"},"ms-lesson":{"h":878,"top":"#9fc0e8"},"ms-wudu":{"h":878,"top":"#9fc0e8"},"ms-names":{"h":878,"top":"#e2ecf5"},"ms-path":{"h":878,"top":"#242937"},"ms-lang":{"h":878,"top":"#a0c0e8"},"ms-calendar":{"h":878,"top":"#9fc0e8"},"ms-nav":{"h":878,"top":"#00000000"},"tr-welcome":{"h":932,"top":"#a2814b"},"tr-home":{"h":2526,"top":"#223553"},"tr-lesson":{"h":878,"top":"#9fc0e8"},"tr-wudu":{"h":878,"top":"#9fc0e8"},"tr-names":{"h":878,"top":"#e2ecf5"},"tr-path":{"h":878,"top":"#8a8275"},"tr-lang":{"h":878,"top":"#a0c0e8"},"tr-calendar":{"h":878,"top":"#a0c0e8"},"tr-nav":{"h":878,"top":"#00000000"},"es-welcome":{"h":932,"top":"#a2814b"},"es-home":{"h":2522,"top":"#223553"},"es-lesson":{"h":878,"top":"#9fc0e8"},"es-wudu":{"h":878,"top":"#9fc0e8"},"es-names":{"h":878,"top":"#e2ecf5"},"es-path":{"h":878,"top":"#8c8376"},"es-lang":{"h":878,"top":"#a0c0e8"},"es-calendar":{"h":878,"top":"#9fc0e8"},"es-nav":{"h":878,"top":"#00000000"},"bn-welcome":{"h":932,"top":"#a2814b"},"bn-home":{"h":2554,"top":"#223553"},"bn-lesson":{"h":878,"top":"#9fc0e8"},"bn-wudu":{"h":878,"top":"#9fc0e8"},"bn-names":{"h":878,"top":"#e2ecf5"},"bn-path":{"h":878,"top":"#90897b"},"bn-lang":{"h":878,"top":"#a0c0e8"},"bn-calendar":{"h":878,"top":"#9fc0e8"},"bn-nav":{"h":878,"top":"#00000000"},"hi-welcome":{"h":932,"top":"#a2814b"},"hi-home":{"h":2506,"top":"#223553"},"hi-lesson":{"h":878,"top":"#9fc0e8"},"hi-wudu":{"h":878,"top":"#a0c0e8"},"hi-names":{"h":878,"top":"#e2ecf5"},"hi-path":{"h":878,"top":"#8b8476"},"hi-lang":{"h":878,"top":"#9fc0e8"},"hi-calendar":{"h":878,"top":"#9fc0e8"},"hi-nav":{"h":878,"top":"#00000000"},"fa-welcome":{"h":932,"top":"#a2814b"},"fa-home":{"h":2430,"top":"#223553"},"fa-lesson":{"h":878,"top":"#9fc0e8"},"fa-wudu":{"h":878,"top":"#a0c0e8"},"fa-names":{"h":878,"top":"#e2ecf5"},"fa-path":{"h":878,"top":"#8b8576"},"fa-lang":{"h":878,"top":"#a0c0e8"},"fa-calendar":{"h":878,"top":"#9fc0e8"},"fa-nav":{"h":878,"top":"#00000000"},"ru-welcome":{"h":932,"top":"#a2814b"},"ru-home":{"h":2551,"top":"#223553"},"ru-lesson":{"h":878,"top":"#a0c0e8"},"ru-wudu":{"h":878,"top":"#a0c0e8"},"ru-names":{"h":878,"top":"#e2ecf5"},"ru-path":{"h":878,"top":"#242937"},"ru-lang":{"h":878,"top":"#a0c0e8"},"ru-calendar":{"h":878,"top":"#a0c0e8"},"ru-nav":{"h":878,"top":"#00000000"},"zh-welcome":{"h":932,"top":"#a2814b"},"zh-home":{"h":2370,"top":"#223553"},"zh-lesson":{"h":878,"top":"#9fc0e8"},"zh-wudu":{"h":878,"top":"#9fc0e8"},"zh-names":{"h":878,"top":"#e2ecf5"},"zh-path":{"h":878,"top":"#898274"},"zh-lang":{"h":878,"top":"#9fc0e8"},"zh-calendar":{"h":878,"top":"#9fc0e8"},"zh-nav":{"h":878,"top":"#00000000"},"sw-welcome":{"h":932,"top":"#a2814b"},"sw-home":{"h":2570,"top":"#223553"},"sw-lesson":{"h":878,"top":"#9fc0e8"},"sw-wudu":{"h":878,"top":"#a0c0e8"},"sw-names":{"h":878,"top":"#e2ecf5"},"sw-path":{"h":878,"top":"#8d887a"},"sw-lang":{"h":878,"top":"#a0c0e8"},"sw-calendar":{"h":878,"top":"#9fc0e8"},"sw-nav":{"h":878,"top":"#00000000"},"ha-welcome":{"h":932,"top":"#a2814b"},"ha-home":{"h":2486,"top":"#223553"},"ha-lesson":{"h":878,"top":"#a0c0e8"},"ha-wudu":{"h":878,"top":"#9fc0e8"},"ha-names":{"h":878,"top":"#e2ecf5"},"ha-lang":{"h":878,"top":"#a0c0e8"},"ha-calendar":{"h":878,"top":"#9fc0e8"},"ha-nav":{"h":878,"top":"#00000000"},"de-welcome":{"h":932,"top":"#a2814b"},"de-home":{"h":2599,"top":"#223553"},"de-lesson":{"h":878,"top":"#9fc0e8"},"de-wudu":{"h":878,"top":"#9fc0e8"},"de-names":{"h":878,"top":"#e2ecf5"},"de-path":{"h":878,"top":"#928a7d"},"de-lang":{"h":878,"top":"#a0c0e8"},"de-calendar":{"h":878,"top":"#9fc0e8"},"de-nav":{"h":878,"top":"#00000000"},"ps-welcome":{"h":932,"top":"#a2814b"},"ps-home":{"h":2417,"top":"#223553"},"ps-lesson":{"h":878,"top":"#9fc0e8"},"ps-wudu":{"h":878,"top":"#a0c0e8"},"ps-names":{"h":878,"top":"#e2ecf5"},"ps-lang":{"h":878,"top":"#a0c0e8"},"ps-calendar":{"h":878,"top":"#9fc0e8"},"ps-nav":{"h":878,"top":"#00000000"},"uz-welcome":{"h":932,"top":"#a2814b"},"uz-home":{"h":2505,"top":"#223553"},"uz-lesson":{"h":878,"top":"#9fc0e8"},"uz-wudu":{"h":878,"top":"#9fc0e8"},"uz-names":{"h":878,"top":"#e2ecf5"},"uz-path":{"h":878,"top":"#8c8476"},"uz-lang":{"h":878,"top":"#a0c0e8"},"uz-calendar":{"h":878,"top":"#a0c0e8"},"uz-nav":{"h":878,"top":"#00000000"},"bs-welcome":{"h":932,"top":"#a2814b"},"bs-home":{"h":2551,"top":"#223553"},"bs-lesson":{"h":878,"top":"#9fc0e8"},"bs-wudu":{"h":878,"top":"#9fc0e8"},"bs-names":{"h":878,"top":"#e2ecf5"},"bs-path":{"h":878,"top":"#8b8477"},"bs-lang":{"h":878,"top":"#a0c0e8"},"bs-calendar":{"h":878,"top":"#9fc0e8"},"bs-nav":{"h":878,"top":"#00000000"},"so-welcome":{"h":932,"top":"#a2814b"},"so-home":{"h":2486,"top":"#223553"},"so-lesson":{"h":878,"top":"#9fc0e8"},"so-wudu":{"h":878,"top":"#9fc0e8"},"so-names":{"h":878,"top":"#e2ecf5"},"so-lang":{"h":878,"top":"#a0c0e8"},"so-calendar":{"h":878,"top":"#9fc0e8"},"so-nav":{"h":878,"top":"#00000000"},"am-welcome":{"h":932,"top":"#a2814b"},"am-home":{"h":2512,"top":"#223553"},"am-lesson":{"h":878,"top":"#9fc0e8"},"am-wudu":{"h":878,"top":"#9fc0e8"},"am-names":{"h":878,"top":"#e2ecf5"},"am-lang":{"h":878,"top":"#a0c0e8"},"am-calendar":{"h":878,"top":"#a0c0e8"},"am-nav":{"h":878,"top":"#00000000"},"yo-welcome":{"h":932,"top":"#a2814b"},"yo-home":{"h":2486,"top":"#223553"},"yo-lesson":{"h":878,"top":"#9fc0e8"},"yo-wudu":{"h":878,"top":"#9fc0e8"},"yo-names":{"h":878,"top":"#e2ecf5"},"yo-lang":{"h":878,"top":"#a0c0e8"},"yo-calendar":{"h":878,"top":"#a0c0e8"},"yo-nav":{"h":878,"top":"#00000000"},"tl-welcome":{"h":932,"top":"#a2814b"},"tl-home":{"h":2599,"top":"#223553"},"tl-lesson":{"h":878,"top":"#9fc0e8"},"tl-wudu":{"h":878,"top":"#a0c0e8"},"tl-names":{"h":878,"top":"#e2ecf5"},"tl-path":{"h":878,"top":"#928d7e"},"tl-lang":{"h":878,"top":"#a0c0e8"},"tl-calendar":{"h":878,"top":"#9fc0e8"},"tl-nav":{"h":878,"top":"#00000000"},"ta-welcome":{"h":932,"top":"#a2814b"},"ta-home":{"h":2662,"top":"#223553"},"ta-lesson":{"h":878,"top":"#9fc0e8"},"ta-wudu":{"h":878,"top":"#9fc0e8"},"ta-names":{"h":878,"top":"#e2ecf5"},"ta-lang":{"h":878,"top":"#a0c0e8"},"ta-calendar":{"h":878,"top":"#9fc0e8"},"ta-nav":{"h":878,"top":"#00000000"},"ml-welcome":{"h":932,"top":"#a2814b"},"ml-home":{"h":2561,"top":"#223553"},"ml-lesson":{"h":878,"top":"#a0c0e8"},"ml-wudu":{"h":878,"top":"#9fc0e8"},"ml-names":{"h":878,"top":"#e2ecf5"},"ml-lang":{"h":878,"top":"#a0c0e8"},"ml-calendar":{"h":878,"top":"#9fc0e8"},"ml-nav":{"h":878,"top":"#00000000"},"ku-welcome":{"h":932,"top":"#a2814b"},"ku-home":{"h":2456,"top":"#223553"},"ku-lesson":{"h":878,"top":"#9fc0e8"},"ku-wudu":{"h":878,"top":"#9fc0e8"},"ku-names":{"h":878,"top":"#e2ecf5"},"ku-lang":{"h":878,"top":"#a0c0e8"},"ku-calendar":{"h":878,"top":"#9fc0e8"},"ku-nav":{"h":878,"top":"#00000000"},"th-welcome":{"h":932,"top":"#a2814b"},"th-home":{"h":2438,"top":"#223553"},"th-lesson":{"h":878,"top":"#9fc0e8"},"th-wudu":{"h":878,"top":"#a0c0e8"},"th-names":{"h":878,"top":"#e2ecf5"},"th-path":{"h":878,"top":"#8c8779"},"th-lang":{"h":878,"top":"#a0c0e8"},"th-calendar":{"h":878,"top":"#9fc0e8"},"th-nav":{"h":878,"top":"#00000000"},"vi-welcome":{"h":932,"top":"#a2814b"},"vi-home":{"h":2505,"top":"#223553"},"vi-lesson":{"h":878,"top":"#9fc0e8"},"vi-wudu":{"h":878,"top":"#9fc0e8"},"vi-names":{"h":878,"top":"#e2ecf5"},"vi-path":{"h":878,"top":"#8b8476"},"vi-lang":{"h":878,"top":"#a0c0e8"},"vi-calendar":{"h":878,"top":"#9fc0e8"},"vi-nav":{"h":878,"top":"#00000000"},"ja-welcome":{"h":932,"top":"#a2814b"},"ja-home":{"h":2489,"top":"#223553"},"ja-lesson":{"h":878,"top":"#9fc0e8"},"ja-wudu":{"h":878,"top":"#9fc0e8"},"ja-names":{"h":878,"top":"#e2ecf5"},"ja-path":{"h":878,"top":"#353637"},"ja-lang":{"h":878,"top":"#a0c0e8"},"ja-calendar":{"h":878,"top":"#9fc0e8"},"ja-nav":{"h":878,"top":"#00000000"},"pt-welcome":{"h":932,"top":"#a2814b"},"pt-home":{"h":2486,"top":"#223553"},"pt-lesson":{"h":878,"top":"#a0c0e8"},"pt-wudu":{"h":878,"top":"#9fc0e8"},"pt-names":{"h":878,"top":"#e2ecf5"},"pt-path":{"h":878,"top":"#8c8678"},"pt-lang":{"h":878,"top":"#a0c0e8"},"pt-calendar":{"h":878,"top":"#9fc0e8"},"pt-nav":{"h":878,"top":"#00000000"},"it-welcome":{"h":932,"top":"#a2814b"},"it-home":{"h":2551,"top":"#223553"},"it-lesson":{"h":878,"top":"#9fc0e8"},"it-wudu":{"h":878,"top":"#9fc0e8"},"it-names":{"h":878,"top":"#e2ecf5"},"it-path":{"h":878,"top":"#8b8477"},"it-lang":{"h":878,"top":"#a0c0e8"},"it-calendar":{"h":878,"top":"#9fc0e8"},"it-nav":{"h":878,"top":"#00000000"},"az-welcome":{"h":932,"top":"#a2814b"},"az-home":{"h":2505,"top":"#223553"},"az-lesson":{"h":878,"top":"#9fc0e8"},"az-wudu":{"h":878,"top":"#9fc0e8"},"az-names":{"h":878,"top":"#e2ecf5"},"az-path":{"h":878,"top":"#8b8476"},"az-lang":{"h":878,"top":"#a0c0e8"},"az-calendar":{"h":878,"top":"#a0c0e8"},"az-nav":{"h":878,"top":"#00000000"},"en-muezzins":{"h":878,"top":"#202837"},"en-look":{"h":878,"top":"#202837"},"en-library":{"h":878,"top":"#e2ecf5"},"ar-muezzins":{"h":878,"top":"#202837"},"ar-look":{"h":878,"top":"#202837"},"ar-library":{"h":878,"top":"#e2ecf5"},"ur-muezzins":{"h":878,"top":"#202837"},"ur-look":{"h":878,"top":"#202837"},"ur-library":{"h":878,"top":"#e2ecf5"},"ur-adhkar":{"h":878,"top":"#e2ecf5"},"id-muezzins":{"h":878,"top":"#202837"},"id-look":{"h":878,"top":"#202837"},"id-library":{"h":878,"top":"#e2ecf5"},"id-adhkar":{"h":878,"top":"#e2ecf5"},"ms-muezzins":{"h":878,"top":"#202837"},"ms-look":{"h":878,"top":"#202837"},"ms-library":{"h":878,"top":"#e2ecf5"},"ms-adhkar":{"h":878,"top":"#e2ecf5"},"tr-muezzins":{"h":878,"top":"#202837"},"tr-look":{"h":878,"top":"#202837"},"tr-library":{"h":878,"top":"#e2ecf5"},"tr-adhkar":{"h":878,"top":"#e2ecf5"},"fr-muezzins":{"h":878,"top":"#202837"},"fr-look":{"h":878,"top":"#202837"},"fr-library":{"h":878,"top":"#e2ecf5"},"fr-adhkar":{"h":878,"top":"#e2ecf5"},"es-muezzins":{"h":878,"top":"#202837"},"es-look":{"h":878,"top":"#202837"},"es-library":{"h":878,"top":"#e2ecf5"},"es-adhkar":{"h":878,"top":"#e2ecf5"},"bn-muezzins":{"h":878,"top":"#202837"},"bn-look":{"h":878,"top":"#202837"},"bn-library":{"h":878,"top":"#e2ecf5"},"bn-adhkar":{"h":878,"top":"#e2ecf5"},"hi-muezzins":{"h":878,"top":"#202837"},"hi-look":{"h":878,"top":"#202837"},"hi-library":{"h":878,"top":"#e2ecf5"},"hi-adhkar":{"h":878,"top":"#e2ecf5"},"fa-muezzins":{"h":878,"top":"#202837"},"fa-look":{"h":878,"top":"#202837"},"fa-library":{"h":878,"top":"#e2ecf5"},"fa-adhkar":{"h":878,"top":"#e2ecf5"},"ru-muezzins":{"h":878,"top":"#202837"},"ru-look":{"h":878,"top":"#202837"},"ru-library":{"h":878,"top":"#e2ecf5"},"ru-adhkar":{"h":878,"top":"#e2ecf5"},"zh-muezzins":{"h":878,"top":"#202837"},"zh-look":{"h":878,"top":"#202837"},"zh-library":{"h":878,"top":"#e2ecf5"},"zh-adhkar":{"h":878,"top":"#e2ecf5"},"sw-muezzins":{"h":878,"top":"#202837"},"sw-look":{"h":878,"top":"#202837"},"sw-library":{"h":878,"top":"#e2ecf5"},"sw-adhkar":{"h":878,"top":"#e2ecf5"},"ha-muezzins":{"h":878,"top":"#202837"},"ha-look":{"h":878,"top":"#202837"},"ha-library":{"h":878,"top":"#e2ecf5"},"ha-adhkar":{"h":878,"top":"#e2ecf5"},"de-muezzins":{"h":878,"top":"#202837"},"de-look":{"h":878,"top":"#202837"},"de-library":{"h":878,"top":"#e2ecf5"},"de-adhkar":{"h":878,"top":"#e2ecf5"},"ps-muezzins":{"h":878,"top":"#202837"},"ps-look":{"h":878,"top":"#202837"},"ps-library":{"h":878,"top":"#e2ecf5"},"ps-adhkar":{"h":878,"top":"#e2ecf5"},"uz-muezzins":{"h":878,"top":"#202837"},"uz-look":{"h":878,"top":"#202837"},"uz-library":{"h":878,"top":"#e2ecf5"},"uz-adhkar":{"h":878,"top":"#e2ecf5"},"bs-muezzins":{"h":878,"top":"#202837"},"bs-look":{"h":878,"top":"#202837"},"bs-library":{"h":878,"top":"#e2ecf5"},"bs-adhkar":{"h":878,"top":"#e2ecf5"},"so-muezzins":{"h":878,"top":"#202837"},"so-look":{"h":878,"top":"#202837"},"so-library":{"h":878,"top":"#e2ecf5"},"so-adhkar":{"h":878,"top":"#e2ecf5"},"am-muezzins":{"h":878,"top":"#202837"},"am-look":{"h":878,"top":"#202837"},"am-library":{"h":878,"top":"#e2ecf5"},"am-adhkar":{"h":878,"top":"#e2ecf5"},"yo-muezzins":{"h":878,"top":"#202837"},"yo-look":{"h":878,"top":"#202837"},"yo-library":{"h":878,"top":"#e2ecf5"},"yo-adhkar":{"h":878,"top":"#e2ecf5"},"tl-muezzins":{"h":878,"top":"#202837"},"tl-look":{"h":878,"top":"#202837"},"tl-library":{"h":878,"top":"#e2ecf5"},"tl-adhkar":{"h":878,"top":"#e2ecf5"},"ta-muezzins":{"h":878,"top":"#202837"},"ta-look":{"h":878,"top":"#202837"},"ta-library":{"h":878,"top":"#e2ecf5"},"ta-adhkar":{"h":878,"top":"#e2ecf5"},"ml-muezzins":{"h":878,"top":"#202837"},"ml-look":{"h":878,"top":"#202837"},"ml-library":{"h":878,"top":"#e2ecf5"},"ml-adhkar":{"h":878,"top":"#e2ecf5"},"ku-muezzins":{"h":878,"top":"#202837"},"ku-look":{"h":878,"top":"#202837"},"ku-library":{"h":878,"top":"#e2ecf5"},"ku-adhkar":{"h":878,"top":"#e2ecf5"},"th-muezzins":{"h":878,"top":"#202837"},"th-look":{"h":878,"top":"#202837"},"th-library":{"h":878,"top":"#e2ecf5"},"th-adhkar":{"h":878,"top":"#e2ecf5"},"vi-muezzins":{"h":878,"top":"#202837"},"vi-look":{"h":878,"top":"#202837"},"vi-library":{"h":878,"top":"#e2ecf5"},"vi-adhkar":{"h":878,"top":"#e2ecf5"},"ja-muezzins":{"h":878,"top":"#202837"},"ja-look":{"h":878,"top":"#202837"},"ja-library":{"h":878,"top":"#e2ecf5"},"ja-adhkar":{"h":878,"top":"#e2ecf5"},"pt-muezzins":{"h":878,"top":"#202837"},"pt-look":{"h":878,"top":"#202837"},"pt-library":{"h":878,"top":"#e2ecf5"},"pt-adhkar":{"h":878,"top":"#e2ecf5"},"it-muezzins":{"h":878,"top":"#202837"},"it-look":{"h":878,"top":"#202837"},"it-library":{"h":878,"top":"#e2ecf5"},"it-adhkar":{"h":878,"top":"#e2ecf5"},"az-muezzins":{"h":878,"top":"#202837"},"az-look":{"h":878,"top":"#202837"},"az-library":{"h":878,"top":"#e2ecf5"},"az-adhkar":{"h":878,"top":"#e2ecf5"},"ha-path":{"h":878,"top":"#8c8578"},"ps-path":{"h":878,"top":"#8d8779"},"so-path":{"h":878,"top":"#242937"},"am-path":{"h":878,"top":"#8f8679"},"yo-path":{"h":878,"top":"#8c8578"},"ta-path":{"h":878,"top":"#8d8677"},"ml-path":{"h":878,"top":"#948d7c"},"ku-path":{"h":878,"top":"#8f887a"},"bn-ask":{"h":880,"top":"#eaf0f4"},"bn-mushaf":{"h":880,"top":"#f6f4ef"},"de-ask":{"h":880,"top":"#eaf0f4"},"de-mushaf":{"h":880,"top":"#f6f4ef"},"es-ask":{"h":880,"top":"#eaf0f4"},"es-mushaf":{"h":880,"top":"#f6f4ef"},"fr-ask":{"h":880,"top":"#eaf0f4"},"fr-mushaf":{"h":880,"top":"#f6f4ef"},"hi-ask":{"h":880,"top":"#eaf0f4"},"hi-mushaf":{"h":880,"top":"#f6f4ef"},"id-ask":{"h":880,"top":"#eaf0f4"},"id-mushaf":{"h":880,"top":"#f6f4ef"},"it-ask":{"h":880,"top":"#eaf0f4"},"it-mushaf":{"h":880,"top":"#f6f4ef"},"ja-ask":{"h":880,"top":"#eaf0f4"},"ja-mushaf":{"h":880,"top":"#f6f4ef"},"ml-ask":{"h":880,"top":"#eaf0f4"},"ml-mushaf":{"h":880,"top":"#f6f4ef"},"ms-ask":{"h":880,"top":"#eaf0f4"},"ms-mushaf":{"h":880,"top":"#f6f4ef"},"pt-ask":{"h":880,"top":"#eaf0f4"},"pt-mushaf":{"h":880,"top":"#f6f4ef"},"ru-ask":{"h":880,"top":"#eaf0f4"},"ru-mushaf":{"h":880,"top":"#f6f4ef"},"ta-ask":{"h":880,"top":"#eaf0f4"},"ta-mushaf":{"h":880,"top":"#f6f4ef"},"th-ask":{"h":880,"top":"#eaf0f4"},"th-mushaf":{"h":880,"top":"#f6f4ef"},"tr-ask":{"h":880,"top":"#eaf0f4"},"tr-mushaf":{"h":880,"top":"#f6f4ef"},"ur-ask":{"h":880,"top":"#eaf0f4"},"ur-mushaf":{"h":880,"top":"#f6f4ef"},"vi-ask":{"h":880,"top":"#eaf0f4"},"vi-mushaf":{"h":880,"top":"#f6f4ef"},"zh-ask":{"h":880,"top":"#eaf0f4"},"zh-mushaf":{"h":880,"top":"#f6f4ef"},"ar-widgets-1":{"h":935,"top":"#001230"},"ar-widgets-2":{"h":935,"top":"#07142d"},"ar-widgets-3":{"h":935,"top":"#001230"}};
var SITE_URL = 'https://i-muslim-site.alkhammashtalal.workers.dev/';   /* shared links and the QR open this page: every phone finds its button here */
var WEB_URL = 'https://i-muslim-next.alkhammashtalal.workers.dev/';    /* the app itself in the browser, for phones that cannot install it */
/* The numbers and lists of the app, read from its code when the site is built (facts.js, site/scripts/site-build.mjs;
   add-on 0072-add277 §1.6): the languages, the books of the library, the card designs in the app's order, the
   muezzins with their two short clips, and the Play Store's link (null: «قيد الاختبار», the one switch). */
var FACTS = window.MUSLIM_FACTS || {langs: [], books: 0, designs: [], muezzins: [], play: null};

/* ---------- copy: ar + en inline, every other language loaded from i18n/<code>.json ---------- */
var T = {ar: {"dir":"rtl","name":"العربية","title":"مسلم · تعلّم وتثقّف في الإسلام بلغتك","nav_tour":"جولة في التطبيق","nav_feat":"المزايا","nav_share":"شارك العلم","nav_src":"المصادر","nav_get":"حمّل التطبيق","h1":"تعلّم وتثقّف في الإسلام بلغتك،\nوكل نص بمصدره","lead":"اسأل وخذ الجواب من النصوص، واقرأ المصحف، وتعلّم الصلاة خطوة بخطوة، واعرف أسماء الله الحسنى. كل ذلك بلغتك، في تطبيق واحد هادئ.","as_small":"حمّله من","play":"بلاي ستور","play_state":"قيد الاختبار","p1":"بلا إعلانات","p2":"بلا حساب ولا تتبّع","p3":"مجاني بالكامل","hint_start":"اضغط «ابدأ»","start_tour":"ابدأ الجولة","hint_tap":"اضغط الشاشة للمتابعة","next":"التالي","again":"من البداية","feat_h":"كل يومك في مكان واحد","feat_p":"اضغط أي ميزة لتراها تعمل في الجولة.","see":"شاهدها في الجولة","step":"الخطوة {n} من {t}","share_h":"شارك العلم","share_p":"آية، أو حديث، أو اسم من أسماء الله، أو قول من أقوال السلف، في كروت تختار تصميمها. احفظها صورًا وانشرها حيث تحب.","designs":"{n} تصميمًا، ولكل تصميم خطه وألوانه","wa":"شاركهم الأجر عبر واتساب","wa_text":"تطبيق «مسلم»: القرآن والأذكار والحديث وأسماء الله الحسنى، بلغتك وكل نص بمصدره. مجاني وبلا إعلانات.","src_h":"كل نص بمصدره","src_p":"لا نكتب آية ولا حديثًا من الذاكرة. كل نص من مصدره المنشور، ومعه رابطه، لتتحقق بنفسك.","vow_h":"هادئ، وأمين، ولك وحدك","vow_p":"التطبيق صُنع ليخدمك، لا ليشغلك.","lang_h":"التطبيق يتكلم لغتك","lang_p":"الواجهة والشرح والتفسير بلغتك، بخطها وأرقامها. والآية تبقى بنصها العربي ومعها معناها.","get_h":"حمّل «مسلم»","get_p":"مجاني، بلا إعلانات، بلا حساب. امسح الرمز بكاميرا جوالك أو اضغط الزر.","qr":"امسح الرمز","f_priv":"الخصوصية","f_sup":"الدعم","lang_choose":"لغة الموقع","sources":["مجمع الملك فهد لطباعة المصحف الشريف","المصحف الإلكتروني بجامعة الملك سعود","موسوعة القرآن الكريم المترجمة","موسوعة الأحاديث النبوية المترجمة","دار الإسلام","المكتبة الشاملة"],"vows":{"ad":["بلا إعلانات","لا يقاطعك إعلان، ولا يُباع انتباهك."],"acc":["بلا حساب","تفتح التطبيق وتبدأ. لا بريد ولا كلمة مرور."],"dev":["بياناتك على جوالك","أهدافك وحفظك على جهازك، ولا تصلنا."],"sch":["ليس مفتيًا","مساعد معرفي مقيّد بالمصادر، ويحيلك إلى أهل العلم فيما يحتاج إلى فتوى."]},"ch":{"start":"البداية","ask":"اسأل","prayer":"الصلاة","quran":"القرآن","names":"هو الله","adhkar":"الأذكار","day":"يومك","new":"جديد على الإسلام","share":"شارك العلم","lang":"بلغتك","get":"حمّل"},"steps":{"start":["يفتح بلغتك","أول شاشة لوحة هادئة، وزر لغتك في أعلاها. اختر لغتك واضغط «ابدأ»، ويتذكّر التطبيق اختيارك.","لا تسجيل ولا حساب. تبدأ مباشرة."],"home":["يومك في صفحة واحدة","«السماء في المحراب» تتبع ساعتك، وفيها مسار الشمس بأوقات الصلاة، والقبلة. وتحتها الصلاة القادمة بنهاية وقتها ومصدره، والحديث القدسي لليوم، ونصوص يومك.","كل شيء على بُعد لمسة من الصفحة الرئيسية."],"ask":["اسأل، والجواب من النصوص","اكتب سؤالك أو قله بصوتك وبلغتك. يأتيك الجواب من القرآن والسنة بنصه ومصدره ورابطه، مع درجة الحديث.","جواب تتحقق منه بنفسك، لا كلام بلا مصدر."],"lesson":["علّمني الصلاة","درس خطوة بخطوة مع مجسّم بلا ملامح على سجادته: القيام، والركوع، والسجود. ولكل خطوة ما تقوله ودليلها.","تتعلّم الصلاة كاملة وأنت تراها أمامك."],"wudu":["علّمني الوضوء","الوضوء بترتيبه، خطوة بعد خطوة، ولكل خطوة دليلها من القرآن والسنة. تمضي فيه على مهلك.","تعرف ماذا تفعل، ولماذا تفعله."],"times":["الأذان والمواقيت","مواقيت مدينتك بطريقة بلدك، والأذان كاملًا بصوت مؤذن، وتحت كل صلاة سننها وعدد ركعاتها.","لا تفوتك صلاة، وتعرف سننها في مكان واحد."],"mushaf":["المصحف","صفحات مصحف المدينة كما طُبعت، واضغط أي كلمة لترى أحكام تجويدها ملوّنة، والتفسير والمعنى بلغتك.","تقرأ وتتعلّم التجويد في الصفحة نفسها."],"names":["هو الله","تسعة وتسعون اسمًا من أسماء الله الحسنى، جمعها الشيخ ابن عثيمين بالتتبّع من القرآن والسنة، ولكل اسم دليله وشرحه.","تعرف ربك باسم جديد كل يوم."],"adhkar":["الأذكار","أذكار الصباح والمساء بنصها ودرجتها ومصدرها، وذكر لكل موقف. ولغير العربي النطق والمعنى بلغته تحت كل ذكر.","تذكر الله بما ثبت، وتفهم ما تقول."],"mawaqif":["ذكر لكل موقف","السفر، والمطر، والطعام، والمسجد، وعيادة المريض… ذكر كل موقف بضغطة واحدة.","تجد الذكر المناسب في لحظته."],"calendar":["التقويم ويومك","تقويم أم القرى بالأيام التي يُستحب صيامها وتذكير قبلها بدليلها، وصلواتك الخمس وخطة حفظك وختمتك، تبقى على جوالك وحده.","لا تفوتك الأيام الفاضلة، وعبادتك منتظمة بلا ضغط."],"goals":["يومك وحفظك","صلواتك الخمس، وخطة حفظ القرآن ومراجعته، وختمتك. أهداف تختارها أنت، وتبقى على جوالك فقط.","عبادة منتظمة بلا ضغط ولا مقارنة."],"path":["جديد على الإسلام؟","مسار من عشر خطوات بلغتك: الإسلام، ومن هو الله، وأركان الإيمان والإسلام، والطهارة، والصلاة… خطوة بسؤالها وجوابها.","بداية واضحة لمن يتعرّف على الإسلام."],"cards":["شارك العلم","اختر قولًا أو آية أو حديثًا، ثم اختر تصميمه. تتحول الكروت أمامك، فتحفظها كلها أو تشاركها.","تنشر الخير بصورة تليق به."],"lang":["بلغتك","اختر لغتك من القائمة، فيتحول التطبيق كله: الواجهة، والشرح، والتفسير، والأرقام. وكل لغة يظهر عندها ما يتوفر لها.","لا حاجز لغة بينك وبين دينك."],"end":["ابدأ يومك مع «مسلم»","هذه جولة سريعة، وفي التطبيق أكثر: المسبحة، والقبلة، والمساجد القريبة، وكتب العقيدة، وكل ذلك بـ{langs} لغة.","مجاني، بلا إعلانات، بلا حساب."],"muezzins":["الأذان بصوت من تختار","{muezzins} مؤذنين: الدوحة، ومؤذنو المسجد الحرام والمسجد النبوي. لكل صلاة صوتها، الأذان كاملًا أو مطلعه، وفي الفجر «الصلاة خير من النوم».","تسمع كل مؤذن قبل أن تختاره."],"library":["المكتبة","{books} كتابًا ينقل منها التطبيق، كل كتاب بعنوانه ومؤلفه ورابطه، وما عندنا نصه يُقرأ في التطبيق نفسه.","تعرف من أين جاء كل نص."],"widgets":["ودجت على شاشتك","مسار الشمس بأوقات الصلاة، والصلاة القادمة، والأذكار بأقسامها، والحديث القدسي، وآية اليوم، وعلى شاشة القفل أيضًا.","يومك على الشاشة الرئيسية دون أن تفتح التطبيق."],"look":["{look}","اختر شكل رئيسيتك، أو «{builder}»: رتّب أقسامها وأخفِ ما لا تحتاجه.","صفحتك كما تحبها."]},"feats":{"ask":["اسأل","سؤالك بلغتك، والجواب بمصدره"],"lesson":["علّمني الصلاة","درس ثلاثي الأبعاد خطوة بخطوة"],"wudu":["علّمني الوضوء","كل خطوة بدليلها"],"times":["الأذان والمواقيت","كل وقت ونهايته، ومصدر حسابه"],"mushaf":["المصحف","صفحات مصحف المدينة والتجويد"],"names":["هو الله","الأسماء الحسنى بأدلتها وشرحها"],"adhkar":["الأذكار","بنصها ودرجتها ومصدرها"],"mawaqif":["ذكر لكل موقف","السفر والمطر والطعام وغيرها"],"calendar":["التقويم الهجري","أيام الصيام المستحبة بدليلها"],"goals":["يومك وحفظك","صلواتك وحفظك وختمتك"],"path":["جديد على الإسلام","عشر خطوات بلغتك"],"cards":["شارك العلم","كروت جميلة تنشرها"],"muezzins":["المؤذنون","{muezzins} مؤذنين، وفي الفجر «الصلاة خير من النوم»"],"meaning":["النطق والمعنى","تحت كل ذكر، لغير العربي بلغته"],"qudsi":["{qudsi}","حديث قدسي كل يوم بدرجته ومصدره"],"library":["المكتبة","{books} كتابًا ينقل منها التطبيق"],"widgets":["الودجت","مسار الشمس، والأذكار بأقسامها، وشاشة القفل"],"look":["{look}","اختر شكل رئيسيتك، أو «{builder}»"]},"d":{"madinah":"المسجد النبوي","andalus":"الأندلس","roshan":"الروشن","oasis":"الواحة","nastaliq":"النستعليق","manuscript":"المخطوطة","tadhhib":"تذهيب","goldleaf":"ورق الذهب","iznik":"إزنيق","zellige":"الزليج","mamluk":"النجمة المملوكية","kufic":"الكوفي","mihrab":"المحراب","tashjir":"تشجير","geometry":"الهندسة","night":"الليل","marble":"الرخام","ruqaa":"الرقعة","paper":"الورق","desert":"الصحراء","dawn":"الفجر","simple":"البسيط"},"live_h":"شارك العلم","live_s":"انشرها","live_save":"احفظ الكل","live_share":"شارك","live_pick":"اختر تصميمك","lang_search":"ابحث عن لغتك","lang_ai":"ترجمة آلية","ai_note":"هذه الصفحة مترجمة آليًا إلى لغتك.","lang_full":"كاملة","web":"افتحه على الويب","web_small":"بلا تحميل، على أي جوال","as_for":"للآيفون","web_ad_h":"بلا تحميل؟ افتحه من المتصفح","web_times":"المواقيت والقبلة والمساجد","web_ad_tail":"كلها تعمل من المتصفح بلغتك، وتقدر تضيفه لشاشة جوالك مثل أي تطبيق.","web_ad_not":"ويبقى للتطبيق المحمّل وحده: الأذان بأصوات المؤذنين، وتذكير الأذكار والصيام، والودجت على الشاشة الرئيسية وشاشة القفل.","app":{"listen":"استمع","stop":"أوقف","opening":"مطلع الأذان","fajr":"الصلاة خير من النوم","mosques":{"makkah":"المسجد الحرام","madinah":"المسجد النبوي"},"permission":"وتسجيلات مؤذني الحرمين الشريفين، تُستعمل بإذن:","names":{"doha":"الدوحة","daghriri":"حمد دغريري","khoj":"توفيق خوج","afifi":"أحمد عفيفي","surayhi":"عبدالمجيد السريحي","hakim":"محمد ماجد حكيم"},"qudsi":"الحديث القدسي لليوم","look":"مظهر يومك","builder":"صمّم صفحتك","d":{"manuscript":"المخطوطة","paper":"الورق","geometry":"الهندسة","tadhhib":"تذهيب","goldleaf":"ورق الذهب","tashjir":"تشجير","mamluk":"النجمة المملوكية","zellige":"زليج","iznik2":"إزنيق","iznik":"إزنيق الكلاسيكي","kufic":"كوفي","roshan":"الروشان","ruqaa":"الرقعة","night":"الليل","mihrab":"المحراب","marble":"الرخام","desert":"الصحراء","simple":"البسيط","dawn":"الفجر","oasis":"الواحة","nastaliq":"النستعليق","andalus":"الأندلس","madinah":"المسجد النبوي"}},"listen_h":"استمع إلى الأذان","listen_p":"أصوات الأذان في التطبيق: {muezzins} مؤذنين، لكلٍّ منهم مطلع الأذان، وفي الفجر «الصلاة خير من النوم». اضغط لتسمع مقطعًا قصيرًا.","listen_credit":"تسجيل الدوحة في الملك العام، وتسجيلات مؤذني الحرمين الشريفين تُستعمل بإذن.","view_open":"اعرض الكرت بملء الشاشة","view_close":"إغلاق","view_prev":"السابق"}, en: {"dir":"ltr","name":"English","title":"Muslim · Learn and explore Islam in your language","nav_tour":"App tour","nav_feat":"Features","nav_share":"Share knowledge","nav_src":"Sources","nav_get":"Get the app","h1":"Learn and explore Islam in your language.\nEvery text from its source.","lead":"Ask and get answers from the texts, read the Quran, learn the prayer step by step, and come to know the Names of Allah. All in your language, in one calm app.","as_small":"Download on the","play":"Play Store","play_state":"In testing","p1":"No ads","p2":"No account, no tracking","p3":"Completely free","hint_start":"Tap “Start”","start_tour":"Take the tour","hint_tap":"Tap the screen to continue","next":"Next","again":"Start over","feat_h":"Your whole day in one place","feat_p":"Tap any feature to see it working in the tour.","see":"See it in the tour","step":"Step {n} of {t}","share_h":"Share knowledge","share_p":"An ayah, a hadith, a Name of Allah or a saying of the Salaf, on cards in the design you choose. Save them as images and share them anywhere.","designs":"{n} designs, each with its own script and colours","wa":"Share the reward on WhatsApp","wa_text":"The “Muslim” app: Quran, adhkar, hadith and the Names of Allah, in your language and every text from its source. Free, with no ads.","src_h":"Every text from its source","src_p":"We never write an ayah or a hadith from memory. Every text comes from its published source, with its link, so you can check it yourself.","vow_h":"Calm, trustworthy, and yours","vow_p":"Made to serve you, not to keep you busy.","lang_h":"The app speaks your language","lang_p":"The interface, explanations and tafsir in your language, with its own script and numerals. The ayah stays in its Arabic text, with its meaning beside it.","get_h":"Get “Muslim”","get_p":"Free, no ads, no account. Scan the code with your phone camera, or tap the button.","qr":"Scan the code","f_priv":"Privacy","f_sup":"Support","lang_choose":"Site language","sources":["King Fahd Glorious Quran Printing Complex","King Saud University Electronic Mushaf","QuranEnc: Translated Quran Encyclopedia","HadeethEnc: Translated Hadith Encyclopedia","IslamHouse","Al-Maktaba Al-Shamela"],"vows":{"ad":["No ads","Nothing interrupts you, and your attention is not for sale."],"acc":["No account","Open the app and begin. No email, no password."],"dev":["Your data stays on your phone","Your goals and memorisation stay on your device and never reach us."],"sch":["Not a mufti","A knowledge assistant bound to its sources, pointing you to scholars when a fatwa is needed."]},"ch":{"start":"Start","ask":"Ask","prayer":"Prayer","quran":"Quran","names":"He is Allah","adhkar":"Adhkar","day":"Your day","new":"New to Islam","share":"Share","lang":"Languages","get":"Get it"},"steps":{"start":["Opens in your language","The first screen is a calm painting with your language at the top. Choose it and tap “Start”. The app remembers your choice.","No sign-up, no account. You begin right away."],"home":["Your day on one page","“The sky in the mihrab” follows your hour, with the sun’s path through the prayer times and the qibla. Below it, the next prayer with when it ends and its source, the qudsi hadith of the day, and the day’s texts.","Everything is one tap from home."],"ask":["Ask, and the answer comes from the texts","Type your question or say it, in your language. The answer comes from the Quran and Sunnah with the text, its source and link, and the hadith grade.","An answer you can check yourself, never words without a source."],"lesson":["Teach me the prayer","A step-by-step lesson with a faceless figure on a prayer mat: standing, bowing, prostrating. Each step shows what to say and its evidence.","Learn the whole prayer while you watch it."],"wudu":["Teach me ablution","Wudu in order, step after step, each with its evidence from the Quran and Sunnah. Go at your own pace.","Know what to do, and why."],"times":["Adhan and prayer times","Prayer times for your city by your country’s method, the full adhan in a muezzin’s voice, and each prayer’s sunnah rak‘ahs beneath it.","Never miss a prayer, and know its sunnah in one place."],"mushaf":["The Mushaf","The Madinah Mushaf pages as printed. Tap any word to see its tajweed rules in colour, with tafsir and meaning in your language.","Read and learn tajweed on the same page."],"names":["He is Allah","Ninety-nine Names of Allah, gathered by Shaykh Ibn ‘Uthaymin from the Quran and Sunnah, each with its evidence and explanation.","Come to know your Lord by a new Name each day."],"adhkar":["Adhkar","Morning and evening adhkar with their text, grade and source, and a dhikr for every moment. Under each one, its pronunciation and its meaning in your language.","Remember Allah with what is authentic, and understand what you say."],"mawaqif":["A dhikr for every moment","Travel, rain, food, the mosque, visiting the sick… the dhikr for each moment in one tap.","The right dhikr, right when you need it."],"calendar":["Calendar and your day","The Umm al-Qura calendar with the days it is recommended to fast and a reminder before them with its evidence, and your five prayers, hifz plan and khatma, kept on your phone only.","Never miss the virtuous days, and stay steady without pressure."],"goals":["Your day and your hifz","Your five prayers, a Quran memorisation and review plan, and your khatma. Goals you choose, kept on your phone only.","Steady worship, with no pressure and no comparison."],"path":["New to Islam?","A ten-step path in your language: Islam, who Allah is, the pillars of faith and Islam, purification, prayer… each step a question with its answer.","A clear beginning for anyone discovering Islam."],"cards":["Share knowledge","Pick a saying, an ayah or a hadith, then pick its design. The cards transform in front of you; save them all or share them.","Spread good in a form worthy of it."],"lang":["In your language","Choose your language from the list and the whole app changes: interface, explanations, tafsir and numerals. Each language shows what is available for it.","No language barrier between you and your faith."],"end":["Start your day with “Muslim”","This was a quick tour. The app has more: tasbih, qibla, nearby mosques and books of creed, all in {langs} languages.","Free, no ads, no account."],"muezzins":["The adhan in the voice you choose","{muezzins} muezzins: Doha, and the muezzins of al-Masjid al-Haram and the Prophet’s Mosque. Each prayer its own sound, the full adhan or its opening, and at Fajr “⁨الصلاة خير من النوم⁩”.","Listen to each muezzin before you choose."],"library":["The library","{books} books the app quotes, each with its title, author and link; those whose text we hold open inside the app.","You know where every text comes from."],"widgets":["Widgets on your screen","The sun’s path with the prayer times, the next prayer, adhkar by section, the qudsi hadith and the ayah of the day, on the Lock Screen too.","Your day on the Home Screen, without opening the app."],"look":["{look}","Pick a look for your home, or “{builder}”: arrange its sections and hide what you don’t need.","Your page, the way you like it."]},"feats":{"ask":["Ask","Your question, answered with sources"],"lesson":["Teach me the prayer","A 3D lesson, step by step"],"wudu":["Teach me ablution","Every step with its evidence"],"times":["Adhan and times","Each time, when it ends, and its source"],"mushaf":["The Mushaf","Madinah Mushaf pages and tajweed"],"names":["He is Allah","The Names with evidence and meaning"],"adhkar":["Adhkar","With text, grade and source"],"mawaqif":["A dhikr for every moment","Travel, rain, food and more"],"calendar":["Hijri calendar","Recommended fasts with evidence"],"goals":["Your day and hifz","Prayers, memorisation, khatma"],"path":["New to Islam","Ten steps in your language"],"cards":["Share knowledge","Beautiful cards to spread"],"muezzins":["The muezzins","{muezzins} voices, and at Fajr “⁨الصلاة خير من النوم⁩”"],"meaning":["Pronunciation and meaning","Under every dhikr, in your language"],"qudsi":["{qudsi}","A hadith qudsi each day, with its grade and source"],"library":["The library","{books} books the app quotes"],"widgets":["Widgets","The sun’s path, adhkar by section, the Lock Screen"],"look":["{look}","Pick your home’s look, or “{builder}”"]},"d":{"madinah":"The Prophet’s Mosque","andalus":"Andalus","roshan":"Roshan","oasis":"Oasis","nastaliq":"Nastaliq","manuscript":"Manuscript","tadhhib":"Tadhhib","goldleaf":"Gold leaf","iznik":"Iznik","zellige":"Zellige","mamluk":"Mamluk star","kufic":"Kufic","mihrab":"Mihrab","tashjir":"Tashjir","geometry":"Geometry","night":"Night","marble":"Marble","ruqaa":"Ruq‘a","paper":"Paper","desert":"Desert","dawn":"Dawn","simple":"Simple"},"live_h":"Share knowledge","live_s":"Spread it","live_save":"Save all","live_share":"Share","live_pick":"Choose your design","lang_search":"Search for your language","lang_ai":"Machine translation","ai_note":"This page is machine-translated into your language.","lang_full":"Complete","fallback_note":"This page isn’t available in your language yet, so it is shown in English.","web":"Open on the web","web_small":"No download, any phone","as_for":"For iPhone","web_ad_h":"No download? Open it in your browser","web_times":"Prayer times, qibla and mosques","web_ad_tail":"All of it works in your browser, in your language, and you can add it to your home screen like any app.","web_ad_not":"Only in the installed app: the adhan in the muezzins’ voices, adhkar and fasting reminders, and widgets on the Home Screen and Lock Screen.","app":{"listen":"Listen","stop":"Stop","opening":"Opening of the adhan","fajr":"Fajr: ⁨الصلاة خير من النوم⁩","mosques":{"makkah":"Al-Masjid al-Haram","madinah":"The Prophet's Mosque"},"permission":"The recordings of the muezzins of the Two Holy Mosques, used with permission:","names":{"doha":"Doha","daghriri":"Hamd Daghreeree","khoj":"Towfeeq Khoj","afifi":"Ahmed Afifi","surayhi":"Abdulmajid Al-Suraihi","hakim":"Muhammad Majid Hakim"},"qudsi":"Qudsi hadith of the day","look":"Your day’s look","builder":"Design your page","d":{"manuscript":"Manuscript","paper":"Paper","geometry":"Geometry","tadhhib":"Illumination","goldleaf":"Gold leaf","tashjir":"Floral Gilding","mamluk":"Mamluk Star","zellige":"Zellige","iznik2":"Iznik","iznik":"Iznik · Classic","kufic":"Kufic","roshan":"Roshan","ruqaa":"Ruqʿa","night":"Night","mihrab":"Mihrab","marble":"Marble","desert":"Desert","simple":"Simple","dawn":"Dawn","oasis":"Oasis","nastaliq":"Nastaliq","andalus":"Andalus","madinah":"The Prophet's Mosque"}},"listen_h":"Listen to the adhan","listen_p":"The adhan voices in the app: {muezzins} muezzins, each with the opening of the adhan and, at Fajr, “⁨الصلاة خير من النوم⁩”. Tap to hear a short clip.","listen_credit":"The Doha recording is in the public domain; the recordings of the muezzins of the Two Holy Mosques are used with permission.","view_open":"View the card full screen","view_close":"Close","view_prev":"Previous"}};
var FULL = ["ar", "en", "ur", "id", "ms", "tr", "fr", "es", "bn", "hi", "fa", "ru", "zh", "sw", "ha", "de", "ps", "uz", "bs", "so", "am", "yo", "tl", "ta", "ml", "ku", "th", "vi", "ja", "pt", "it", "az"];          /* languages with a complete, reviewed site translation */
var AI_URL = window.MUSLIM_I18N_AI || '/i18n/ai/';   /* machine-translated copies, generated once per language */
var SRC_URLS = ['qurancomplex.gov.sa', 'quran.ksu.edu.sa', 'quranenc.com', 'hadeethenc.com', 'islamhouse.com', 'shamela.ws'];
/* the 18 features (add-on 0072-add277 §1.2, Talal 3 Dec: 18 cards), each with the tour step that shows it */
var FEAT_ORDER = ['ask', 'lesson', 'wudu', 'times', 'muezzins', 'mushaf', 'names', 'adhkar', 'meaning', 'mawaqif', 'qudsi', 'library', 'widgets', 'look', 'calendar', 'goals', 'path', 'cards'];
var FEAT_STEP = {times: 'home@times', meaning: 'adhkar', mawaqif: 'adhkar', qudsi: 'home@qudsi', goals: 'calendar'};
var VOW_ORDER = ['ad', 'acc', 'dev', 'sch'];
/* code, native name, English name, script */
var WORLD = [
 ['ar','العربية','Arabic','arab'],['en','English','English','latn'],['ur','اردو','Urdu','urdu'],['id','Bahasa Indonesia','Indonesian','latn'],
 ['ms','Bahasa Melayu','Malay','latn'],['tr','Türkçe','Turkish','latn'],['fr','Français','French','latn'],['es','Español','Spanish','latn'],
 ['bn','বাংলা','Bengali','beng'],['hi','हिन्दी','Hindi','deva'],['fa','فارسی','Persian','arab'],['ru','Русский','Russian','latn'],
 ['zh','中文','Chinese','hans'],['sw','Kiswahili','Swahili','latn'],['ha','Hausa','Hausa','latn'],['de','Deutsch','German','latn'],
 ['ps','پښتو','Pashto','arab'],['uz','Ўзбекча','Uzbek','latn'],['bs','Bosanski','Bosnian','latn'],['so','Soomaali','Somali','latn'],
 ['am','አማርኛ','Amharic','ethi'],['yo','Yorùbá','Yoruba','latn'],['tl','Filipino','Filipino','latn'],['ta','தமிழ்','Tamil','taml'],
 ['ml','മലയാളം','Malayalam','mlym'],['ku','کوردی','Kurdish (Sorani)','arab'],['th','ไทย','Thai','thai'],['vi','Tiếng Việt','Vietnamese','latn'],
 ['ja','日本語','Japanese','jpan'],['pt','Português','Portuguese','latn'],['it','Italiano','Italian','latn'],['az','Azərbaycanca','Azerbaijani','latn'],
 ['sq','Shqip','Albanian','latn'],['kk','Қазақ тілі','Kazakh','latn'],['ky','Кыргызча','Kyrgyz','latn'],['tg','Тоҷикӣ','Tajik','latn'],
 ['tk','Türkmençe','Turkmen','latn'],['ug','ئۇيغۇرچە','Uyghur','arab'],['tt','Татарча','Tatar','latn'],['ba','Башҡортса','Bashkir','latn'],
 ['ce','Нохчийн','Chechen','latn'],['sd','سنڌي','Sindhi','arab'],['ks','كٲشُر','Kashmiri','arab'],['pa','ਪੰਜਾਬੀ','Punjabi','guru'],['pnb','پنجابی','Punjabi (Shahmukhi)','urdu'],
 ['gu','ગુજરાતી','Gujarati','gujr'],['mr','मराठी','Marathi','deva'],['ne','नेपाली','Nepali','deva'],['te','తెలుగు','Telugu','telu'],
 ['kn','ಕನ್ನಡ','Kannada','knda'],['or','ଓଡ଼ିଆ','Odia','orya'],['as','অসমীয়া','Assamese','beng'],['si','සිංහල','Sinhala','sinh'],
 ['dv','ދިވެހި','Dhivehi','thaa'],['my','မြန်မာ','Burmese','mymr'],['km','ខ្មែរ','Khmer','khmr'],['lo','ລາວ','Lao','laoo'],
 ['ko','한국어','Korean','kore'],['mn','Монгол','Mongolian','latn'],['jv','Basa Jawa','Javanese','latn'],['su','Basa Sunda','Sundanese','latn'],
 ['ceb','Cebuano','Cebuano','latn'],['mi','Māori','Maori','latn'],['sm','Gagana Samoa','Samoan','latn'],['ht','Kreyòl ayisyen','Haitian Creole','latn'],
 ['nl','Nederlands','Dutch','latn'],['pl','Polski','Polish','latn'],['uk','Українська','Ukrainian','latn'],['be','Беларуская','Belarusian','latn'],
 ['ro','Română','Romanian','latn'],['cs','Čeština','Czech','latn'],['sk','Slovenčina','Slovak','latn'],['hu','Magyar','Hungarian','latn'],
 ['el','Ελληνικά','Greek','latn'],['bg','Български','Bulgarian','latn'],['sr','Српски','Serbian','latn'],['hr','Hrvatski','Croatian','latn'],
 ['sl','Slovenščina','Slovenian','latn'],['mk','Македонски','Macedonian','latn'],['sv','Svenska','Swedish','latn'],['no','Norsk','Norwegian','latn'],
 ['da','Dansk','Danish','latn'],['fi','Suomi','Finnish','latn'],['et','Eesti','Estonian','latn'],['lv','Latviešu','Latvian','latn'],
 ['lt','Lietuvių','Lithuanian','latn'],['is','Íslenska','Icelandic','latn'],['ga','Gaeilge','Irish','latn'],['cy','Cymraeg','Welsh','latn'],
 ['gd','Gàidhlig','Scottish Gaelic','latn'],['mt','Malti','Maltese','latn'],['lb','Lëtzebuergesch','Luxembourgish','latn'],['ca','Català','Catalan','latn'],
 ['eu','Euskara','Basque','latn'],['gl','Galego','Galician','latn'],['he','עברית','Hebrew','hebr'],['yi','ייִדיש','Yiddish','hebr'],
 ['ka','ქართული','Georgian','geor'],['hy','Հայերեն','Armenian','armn'],['af','Afrikaans','Afrikaans','latn'],['zu','isiZulu','Zulu','latn'],
 ['xh','isiXhosa','Xhosa','latn'],['ig','Igbo','Igbo','latn'],['ff','Fulfulde','Fula','latn'],['wo','Wolof','Wolof','latn'],
 ['bm','Bamanankan','Bambara','latn'],['ak','Akan','Akan','latn'],['ee','Eʋegbe','Ewe','latn'],['ln','Lingála','Lingala','latn'],
 ['rw','Kinyarwanda','Kinyarwanda','latn'],['rn','Ikirundi','Kirundi','latn'],['lg','Luganda','Luganda','latn'],['mg','Malagasy','Malagasy','latn'],
 ['om','Afaan Oromoo','Oromo','latn'],['ti','ትግርኛ','Tigrinya','ethi'],['ny','Chichewa','Chichewa','latn'],['sn','chiShona','Shona','latn'],
 ['st','Sesotho','Sesotho','latn'],['tn','Setswana','Setswana','latn'],['kab','Taqbaylit','Kabyle','latn'],['zgh','ⵜⴰⵎⴰⵣⵉⵖⵜ','Tamazight','tfng'],
 ['kmr','Kurmancî','Kurdish (Kurmanji)','latn'],['bo','བོད་ཡིག','Tibetan','tibt'],['eo','Esperanto','Esperanto','latn']
];
var RTL = {ar:1, ur:1, fa:1, ps:1, ku:1, ug:1, sd:1, ks:1, pnb:1, dv:1, he:1, yi:1};
var ALIAS = {fil:'tl', ckb:'ku', iw:'he', nb:'no', nn:'no', in:'id', ji:'yi', jw:'jv', mo:'ro', sh:'bs', tw:'ak', prs:'fa', yue:'zh', wuu:'zh',
  'zh-tw':'zh', 'zh-hk':'zh', 'zh-hant':'zh', 'pa-arab':'pnb', 'pa-pk':'pnb', kr:'ha', tzm:'zgh', shi:'zgh', rif:'zgh', ber:'zgh'};
/* no copy yet for a language: show the language its readers most often also read, before falling back to English */
var NEAR = {jv:'id', su:'id', ceb:'tl', sd:'ur', ks:'ur', pnb:'ur', wo:'fr', ff:'fr', bm:'fr', kab:'fr', ln:'fr', rn:'fr', mg:'fr', ht:'fr',
  zgh:'ar', tt:'ru', ba:'ru', ce:'ru', kk:'ru', ky:'ru', tg:'ru', tk:'ru', ca:'es', gl:'es', eu:'es', lb:'de', sr:'bs', hr:'bs',
  ne:'hi', mr:'hi', gu:'hi', pa:'hi', as:'bn'};
var NEAR_NOTE = {
  ar:'هذه الصفحة غير متوفرة بلغتك ({l}) بعد، فنعرضها بالعربية. ويمكنك تغيير اللغة من القائمة.',
  fr:'Cette page n’est pas encore disponible dans votre langue ({l}) ; elle s’affiche en français. Vous pouvez changer de langue dans le menu.',
  id:'Halaman ini belum tersedia dalam bahasamu ({l}), jadi ditampilkan dalam bahasa Indonesia. Kamu bisa mengganti bahasa dari menu.',
  tl:'Wala pa ang pahinang ito sa iyong wika ({l}), kaya ipinapakita ito sa Filipino. Maaari mong palitan ang wika sa menu.',
  ur:'یہ صفحہ ابھی آپ کی زبان ({l}) میں دستیاب نہیں، اس لیے اردو میں دکھایا جا رہا ہے۔ آپ مینو سے زبان بدل سکتے ہیں۔',
  ru:'Эта страница пока недоступна на вашем языке ({l}), поэтому показана на русском. Язык можно сменить в меню.',
  es:'Esta página aún no está disponible en tu idioma ({l}), así que se muestra en español. Puedes cambiar el idioma en el menú.',
  de:'Diese Seite ist in deiner Sprache ({l}) noch nicht verfügbar und wird daher auf Deutsch angezeigt. Du kannst die Sprache im Menü ändern.',
  bs:'Ova stranica još nije dostupna na tvom jeziku ({l}), pa je prikazana na bosanskom. Jezik možeš promijeniti u meniju.',
  hi:'यह पेज अभी आपकी भाषा ({l}) में उपलब्ध नहीं है, इसलिए हिंदी में दिखाया जा रहा है। आप मेनू से भाषा बदल सकते हैं।',
  bn:'এই পৃষ্ঠাটি এখনও আপনার ভাষায় ({l}) পাওয়া যায় না, তাই বাংলায় দেখানো হচ্ছে। মেনু থেকে ভাষা বদলাতে পারেন।'
};
var DIGITS = {ar:'٠١٢٣٤٥٦٧٨٩', fa:'۰۱۲۳۴۵۶۷۸۹', ur:'۰۱۲۳۴۵۶۷۸۹', ps:'۰۱۲۳۴۵۶۷۸۹', ku:'٠١٢٣٤٥٦٧٨٩', bn:'০১২৩৪৫৬৭৮৯'};
/* Google Noto families per script: [sans, serif] */
var FONTS = {
 latn:['Noto Sans','Noto Serif'], beng:['Noto Sans Bengali','Noto Serif Bengali'], deva:['Noto Sans Devanagari','Noto Serif Devanagari'],
 taml:['Noto Sans Tamil','Noto Serif Tamil'], mlym:['Noto Sans Malayalam','Noto Serif Malayalam'], thai:['Noto Sans Thai','Noto Serif Thai'],
 ethi:['Noto Sans Ethiopic','Noto Serif Ethiopic'], hans:['Noto Sans SC','Noto Serif SC'], jpan:['Noto Sans JP','Noto Serif JP'], kore:['Noto Sans KR','Noto Serif KR'],
 urdu:['Noto Nastaliq Urdu','Noto Nastaliq Urdu'], telu:['Noto Sans Telugu','Noto Serif Telugu'], knda:['Noto Sans Kannada','Noto Serif Kannada'],
 gujr:['Noto Sans Gujarati','Noto Serif Gujarati'], guru:['Noto Sans Gurmukhi','Noto Serif Gurmukhi'], orya:['Noto Sans Oriya','Noto Serif Oriya'],
 sinh:['Noto Sans Sinhala','Noto Serif Sinhala'], mymr:['Noto Sans Myanmar','Noto Serif Myanmar'], khmr:['Noto Sans Khmer','Noto Serif Khmer'],
 laoo:['Noto Sans Lao','Noto Serif Lao'], hebr:['Noto Sans Hebrew','Noto Serif Hebrew'], geor:['Noto Sans Georgian','Noto Serif Georgian'],
 armn:['Noto Sans Armenian','Noto Serif Armenian'], thaa:['Noto Sans Thaana','Noto Sans Thaana'], tfng:['Noto Sans Tifinagh','Noto Sans Tifinagh'],
 tibt:['Noto Serif Tibetan','Noto Serif Tibetan']
};
function world(code) { for (var i = 0; i < WORLD.length; i++) if (WORLD[i][0] === code) return WORLD[i]; return null; }
function isFull(code) { return FULL.indexOf(code) >= 0; }
function matchLang(tag) {
  if (!tag) return null; tag = tag.toLowerCase();
  if (/^ku(-|$)/.test(tag)) return /-(arab|iq|ir)\b/.test(tag) ? 'ku' : 'kmr';   /* bare 'ku' on devices is Kurmanji; Sorani is 'ckb' */
  if (ALIAS[tag]) return ALIAS[tag];
  if (world(tag)) return tag;
  var base = tag.split('-')[0];
  if (ALIAS[base]) return ALIAS[base];
  return world(base) ? base : null;
}
var DESIGNS = FACTS.designs;   /* the app's designs in its picker's order (web/src/v2/cards/model.ts STYLES) */


/* tour (17 steps, Talal 3 Dec: about 16, by merging): from = the home's place tapped to open it; scr = screen image;
   own = the picture carries its own status bar (a simulator's); gallery = real pictures shown in turn */
var STEPS = [
  {id:'start', ch:'start', scr:'welcome', full:true},
  {id:'home', ch:'start', scr:'home', nav:true},
  {id:'ask', ch:'ask', from:'ask', scr:'ask'},
  {id:'lesson', ch:'prayer', from:'lesson', scr:'lesson'},
  {id:'wudu', ch:'prayer', from:'wudu', scr:'wudu'},
  {id:'muezzins', ch:'prayer', from:'muezzins', scr:'muezzins'},
  {id:'mushaf', ch:'quran', from:'quran', scr:'mushaf'},
  {id:'names', ch:'names', from:'names', scr:'names'},
  {id:'adhkar', ch:'adhkar', from:'adhkar', scr:'adhkar'},
  {id:'library', ch:'day', from:'library', scr:'library'},
  {id:'widgets', ch:'day', gallery:['widgets-1', 'widgets-2', 'widgets-3'], full:true, own:true},
  {id:'look', ch:'day', from:'look', scr:'look'},
  {id:'calendar', ch:'day', from:'calendar', scr:'calendar'},
  {id:'path', ch:'new', from:'path', scr:'path'},
  {id:'cards', ch:'share', from:'cards', live:true},
  {id:'lang', ch:'lang', from:'lang', scr:'lang'},
  {id:'end', ch:'get', scr:'home', nav:true}
];
var VIEW = 932 - 54;

var L = 'ar', saved = null, aiShown = false, SHOW = {};
function TL() { return SHOW[L] || L; }   /* the language whose text is on the page */
try { saved = localStorage.getItem('muslim-site-lang'); } catch (e) {}
/* the page's own language: /fr/ is French (add-on 0072-add277 ج11, its preview in French), / follows the visitor */
var PATH_LANG = (location.pathname.match(/^\/([a-z]{2,3})\/(?:index\.html)?$/) || [])[1];
function detect() {
  if (PATH_LANG && isFull(PATH_LANG)) return PATH_LANG;
  var q = (location.search.match(/[?&]lang=([A-Za-z-]+)/) || [])[1], m0 = q && matchLang(q);
  if (m0) return m0;   /* a link that names its language (the old /en/ page, shared links) */
  if (saved && world(saved)) return saved;
  var tags = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ar']);
  for (var i = 0; i < tags.length; i++) { var m = matchLang(tags[i]); if (m) return m; }
  return 'en';   /* a device language we do not know: English reaches more readers than Arabic */
}
var cur = -1, busy = false, timer = null, playing = false, liveTimer = null, scrollAnim = null;
var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

function $(id) { return document.getElementById(id); }
function t(k) { var d = T[L] || T.en; return d[k] !== undefined ? d[k] : T.en[k]; }
/* the app's own words in this language (i18n/<code>.json «app», from its code: the muezzins' names, «استمع», the
   design names, «مظهر يومك»…), and the numbers from facts.js, put in a text where it has {books}, {look}… */
function aw() { var a = t('app') || {}, e = T.en.app || {}; return function (k) { return a[k] !== undefined ? a[k] : e[k]; }; }
function fmt(s) {
  if (typeof s !== 'string') return s;
  var w = aw();
  return s.replace(/\{(books|muezzins|designs|langs|look|builder|qudsi)\}/g, function (m, k) {
    if (k === 'books') return num(FACTS.books);
    if (k === 'muezzins') return num(FACTS.muezzins.length);
    if (k === 'designs') return num(FACTS.designs.length);
    if (k === 'langs') return num(FACTS.langs.length);
    return w(k) || m;
  });
}
function tf(k) { var v = t(k); return Array.isArray(v) ? v.map(fmt) : fmt(v); }
function num(n) { var g = DIGITS[TL()]; return g ? String(n).replace(/\d/g, function (d) { return g[d]; }) : String(n); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
var IC = {
  ask: '<path d="M4 5.5h16v10.5H10.5L6 19.5V16H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  lesson: '<path d="M6 21V9.5a6 6 0 0 1 12 0V21z"/><path d="M9.5 21v-8.5a2.5 2.5 0 0 1 5 0V21M4 21h16"/>',
  wudu: '<path d="M12 3c3.6 4.6 6 7.7 6 10.6a6 6 0 0 1-12 0C6 10.7 8.4 7.6 12 3z"/><path d="M9.3 14.2a2.8 2.8 0 0 0 2.7 2.7"/>',
  times: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.2l2.6 1.8M9.5 3h5"/>',
  mushaf: '<path d="M3 6.2c3-1.4 6-1.4 9 .8 3-2.2 6-2.2 9-.8v12.6c-3-1.4-6-1.4-9 .8-3-2.2-6-2.2-9-.8z"/><path d="M12 7v12.6"/>',
  names: '<rect x="6.2" y="6.2" width="11.6" height="11.6"/><rect x="6.2" y="6.2" width="11.6" height="11.6" transform="rotate(45 12 12)"/><circle cx="12" cy="12" r="1.7"/>',
  adhkar: '<circle cx="12" cy="10" r="6.3" stroke-dasharray=".1 3.3" stroke-width="2.8"/><path d="M12 16.3v4.5M10.3 21h3.4"/>',
  mawaqif: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3.3M12 18.2v3.3M2.5 12h3.3M18.2 12h3.3M5.3 5.3l2.3 2.3M16.4 16.4l2.3 2.3M5.3 18.7l2.3-2.3M16.4 7.6l2.3-2.3"/>',
  calendar: '<path d="M15.8 3.4a8.6 8.6 0 1 0 4.9 13.8 7.1 7.1 0 0 1-4.9-13.8z"/>',
  goals: '<circle cx="12" cy="12" r="8.6"/><path d="M8.3 12.4l2.5 2.5 5-5.2"/>',
  path: '<path d="M4 19.5h4.5v-4.5H13v-4.5h4.5V6H20"/><circle cx="20" cy="4.5" r="1.3"/>',
  cards: '<rect x="7.5" y="5" width="9" height="12.5" rx="1.2"/><path d="M6 7.6l-2.3.9 3.6 9.4 3.5-1.3M18 7.6l2.3.9-3.6 9.4-3.5-1.3"/>',
  /* the six of add277 that had an empty circle (add-on 0072-add281 §2), in the same thin line: a minaret for the
     muezzins, a word with its sound for the pronunciation and meaning, the mosque lamp for the qudsi hadith of the day,
     books for the library, the home screen's tiles for the widgets, a palette for «مظهر يومك» */
  muezzins: '<path d="M12 2.6v2.2M9.4 8.4a2.6 2.6 0 0 1 5.2 0M8.2 8.4h7.6M9.2 8.4V21M14.8 8.4V21M7.9 12.8h8.2M5.5 21h13"/>',
  meaning: '<path d="M3.5 5.5h11v8.5H8.6l-3.1 2.8V14h-2z"/><path d="M6.5 8.8h5M6.5 11.3h3.2M17.6 7.6a4.2 4.2 0 0 1 0 6.3M19.8 5.6a7 7 0 0 1 0 10.3"/>',
  qudsi: '<path d="M12 2.4v3.2M10 5.6h4M10.4 5.6l-.8 2.6M13.6 5.6l.8 2.6"/><path d="M9.6 8.2c-3.3 1.3-4.6 4-3.9 6.8.6 2.4 3 3.9 6.3 3.9s5.7-1.5 6.3-3.9c.7-2.8-.6-5.5-3.9-6.8z"/><path d="M12 11.2c1 1.1 1 2.5 0 3.4-1-.9-1-2.3 0-3.4zM10.2 21.2h3.6"/>',
  library: '<path d="M4.5 4.5h3.2v15H4.5zM9.2 4.5h3.2v15H9.2z"/><path d="M14.2 6.1l3.1-.8 3.6 13.8-3.1.8z"/><path d="M4.5 7.5h3.2M9.2 7.5h3.2M4.5 16.5h3.2M9.2 16.5h3.2"/>',
  widgets: '<rect x="4" y="4" width="7" height="7" rx="1.8"/><rect x="13" y="4" width="7" height="7" rx="1.8"/><rect x="4" y="13" width="16" height="7" rx="1.8"/>',
  look: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 1.8-.9 1.4-1.9-.5-1.1.2-2.3 1.5-2.3h2.2a3.4 3.4 0 0 0 3.4-3.4c0-5.3-3.8-9.4-8.5-9.4z"/><circle cx="7.8" cy="11.2" r="1"/><circle cx="10.6" cy="7.6" r="1"/><circle cx="15" cy="7.8" r="1"/>'
};
function icon(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + IC[k] + '</svg>'; }
var STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><use href="#khatam"/></svg>';
/* screens: the visitor's language when the app has it, otherwise English */
function sl(name) { var s = TL(); if (META[s + '-' + name]) return s; var fb = RTL[s] ? 'ar' : 'en'; return META[fb + '-' + name] ? fb : 'ar'; }
function img(name) { return '/img/s/' + sl(name) + '-' + name + '.webp'; }
function meta(name) { return META[sl(name) + '-' + name] || {h: 932, top: '#ffffff'}; }
function box(key) { var b = BOX[sl(key === 'start' ? 'welcome' : 'home')]; return b && b[key]; }
function wait(ms) { return new Promise(function (r) { setTimeout(r, reduce ? Math.min(ms, 60) : ms); }); }

/* the screens of a step and of the two after it, fetched as the tour comes near them, not all on the first load */
var warmed = {};
function warm(name) { var u = img(name); if (warmed[u]) return; warmed[u] = 1; var i = new Image(); i.decoding = 'async'; i.src = u; }
function shotsOf(s) { return s.gallery ? s.gallery : s.scr ? [s.scr] : []; }
function preload(from) {
  from = Math.max(0, from || 0);
  for (var k = from; k < Math.min(STEPS.length, from + 3); k++) shotsOf(STEPS[k]).forEach(warm);
  if (from <= 1) warm('nav');
}

/* ---------- phone rendering ---------- */
var page = $('page'), sbar = $('sbar'), tap = $('tap'), finger = $('finger'), hint = $('hint');

function makeLayer(step) {
  var d = document.createElement('div'); d.className = 'layer';
  d.setAttribute('data-step', step.id);
  if (step.live) { d.appendChild(liveScreen()); d._h = VIEW; d.setAttribute('data-scr', 'live'); return d; }
  if (step.gallery) { d.appendChild(galleryEl(step.gallery)); d._h = 932; d._gal = true; d.setAttribute('data-scr', step.gallery.join(' ')); return d; }
  d.setAttribute('data-scr', sl(step.scr) + '-' + step.scr);
  var m = meta(step.scr), im = document.createElement('img');
  im.className = 'shot'; im.src = img(step.scr); im.alt = ''; im.draggable = false;
  im.style.height = m.h + 'px';
  d.appendChild(im); d._img = im; d._h = m.h; d._top = m.top; d._scr = step.scr;
  if (step.nav) { var n = document.createElement('img'); n.className = 'nav-ov'; n.src = img('nav'); n.alt = ''; d.appendChild(n); }
  return d;
}
function setScroll(layer, y, ms) {
  if (!layer._img) return;
  var max = Math.max(0, layer._h - (layer._full ? 932 : VIEW));
  y = Math.max(0, Math.min(max, y)); layer._y = y;
  layer._img.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(.45,.05,.35,1)' : 'none';
  layer._img.style.transform = 'translateY(' + (-y) + 'px)';
}
function setFrame(step, layer) {
  page.classList.toggle('full', !!step.full);
  sbar.classList.toggle('own', !!step.own);   /* a simulator's picture: its own status bar, so none drawn over it */
  layer._full = !!step.full;
  sbar.style.background = step.full ? 'transparent' : (step.live ? '#F6F4EF' : (layer._top || '#fff'));
  var dark = step.scr === 'mushaf';
  sbar.classList.toggle('dark', dark || step.full);
}
function swap(step, dir) {
  var old = page.querySelector('.layer');
  var lay = makeLayer(step);
  setFrame(step, lay);
  page.appendChild(lay);
  stopLive(); stopGal();
  if (!old || reduce || dir === 0) { if (old) old.remove(); if (step.live) startLive(); if (lay._gal) startGal(lay); return Promise.resolve(lay); }
  var rtl = document.documentElement.dir === 'rtl', sign = (dir > 0 ? 1 : -1) * (rtl ? -1 : 1);
  lay.style.transform = 'translateX(' + (sign * 100) + '%)';
  lay.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)';
  old.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1), opacity .5s';
  requestAnimationFrame(function () { requestAnimationFrame(function () {
    lay.style.transform = 'none'; old.style.transform = 'translateX(' + (-sign * 30) + '%)'; old.style.opacity = '.4';
  }); });
  return wait(520).then(function () { old.remove(); lay.style.transition = ''; if (step.live) startLive(); if (lay._gal) startGal(lay); return lay; });
}
/* a box's 5th value 1: a bar fixed to the screen (the app's tab bar), not moved by the page's scroll */
function showTap(box, layer, press) {
  var y0 = box[4] ? 0 : layer && layer._y || 0, off = layer && layer._full ? 0 : 54;
  var pad = 4;
  tap.style.left = (box[0] - pad) + 'px'; tap.style.top = (box[1] - y0 + off - pad) + 'px';
  tap.style.width = (box[2] + pad * 2) + 'px'; tap.style.height = (box[3] + pad * 2) + 'px';
  tap.className = 'tap on' + (press ? ' press' : '');
}
function hideTap() { tap.className = 'tap'; finger.style.opacity = 0; }
function fingerTo(box, layer) {
  var y0 = box[4] ? 0 : layer._y || 0, off = layer._full ? 0 : 54;
  finger.style.left = (box[0] + box[2] / 2 - 19) + 'px'; finger.style.top = (box[1] + box[3] / 2 - y0 + off - 19) + 'px';
  finger.style.opacity = 1;
}
function tourScroll(layer, step) {
  if (!layer._img || reduce || step.id === 'end') return 0;
  var extra = layer._h - (layer._full ? 932 : VIEW);
  if (extra < 40) return 0;
  var target = step.id === 'home' ? Math.min(extra, 720) : extra;
  var ms = Math.min(7000, Math.max(2200, target * 6));
  clearTimeout(scrollAnim);
  scrollAnim = setTimeout(function () { if (page.contains(layer)) setScroll(layer, target, ms); }, 900);
  return ms + 900;
}

/* ---------- live share screen ---------- */
var liveIdx = 0;
/* a card of the set: 540 × 720, and 1080 × 1440 for sharp screens (srcset), from the app's own drawing */
function cardSrc(d, n, big) { return '/img/cards/' + d + '-' + n + (big ? '@2x' : '') + '.webp'; }
var CARD_SIZES = '(max-width:700px) 230px, 330px';
/* no lazy loading here: a card turned edge-on (the turn) or in 3D is never «in view» to an iPhone's lazy loader, which
   left the front card dark (add-on 0072-add281 §3); the fan is drawn only once its section is near, its pictures
   fetched and decoded before a turn shows them */
function fanHTML(d) {
  return [3, 2, 1].map(function (n) {
    var set = FACTS.cards2x ? ' srcset="' + cardSrc(d, n) + ' 540w, ' + cardSrc(d, n, true) + ' 1080w" sizes="' + CARD_SIZES + '"' : '';
    return '<div class="c"><img src="' + cardSrc(d, n) + '"' + set + ' alt="" width="540" height="720" decoding="async"></div>';
  }).join('');
}
var cardsDone = {};
function cardsReady(d) {
  if (cardsDone[d]) return cardsDone[d];
  var all = [1, 2, 3].map(function (n) {
    var im = new Image();
    if (FACTS.cards2x) { im.sizes = CARD_SIZES; im.srcset = cardSrc(d, n) + ' 540w, ' + cardSrc(d, n, true) + ' 1080w'; }
    im.src = cardSrc(d, n);
    return im.decode ? im.decode().catch(function () {}) : new Promise(function (r) { im.onload = im.onerror = r; });
  });
  var wait = new Promise(function (r) { setTimeout(r, 2500); });   /* a slow network: turn anyway after 2.5 s */
  return (cardsDone[d] = Promise.race([Promise.all(all), wait]));
}
/* the strip's small fans: 120 × 160 pictures for a 42 px card (ج4), fetched when the strip comes near */
function miniHTML(d) {
  var src = function (n) { return FACTS.thumbs ? '/img/cards/t/' + d + '-' + n + '.webp' : cardSrc(d, n); };
  return '<span class="mini">' + [2, 3, 1].map(function (n) { return '<img src="' + src(n) + '" alt="" width="120" height="160" loading="lazy" decoding="async">'; }).join('') + '</span>';
}
/* a design's name as the app gives it in this language (styleName: «إزنيق»، «إزنيق الكلاسيكي»…) */
function dname(d) { var n = aw()('d'); return (n && n[d]) || (t('d') || {})[d] || d; }
function liveScreen() {
  var w = document.createElement('div'); w.className = 'live';
  w.innerHTML = '<div class="lh"><span class="x">✕</span><h4>' + esc(t('live_h')) + '<small>' + esc(t('live_s')) + '</small></h4></div>' +
    '<div class="fan lfan" id="liveFan">' + fanHTML(DESIGNS[liveIdx]) + '</div>' +
    '<div class="lbtns"><span>' + esc(t('live_save')) + '</span><span>' + esc(t('live_share')) + '</span></div>' +
    '<div class="lt">' + esc(t('live_pick')) + '</div><div class="lstrip" id="liveStrip">' +
    DESIGNS.map(function (d, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i === liveIdx) + '">' + miniHTML(d) + '</button>'; }).join('') + '</div>';
  w.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-i]'); if (!b) return;
    e.stopPropagation(); stopLive(); liveSet(+b.getAttribute('data-i'));
  });
  return w;
}
function liveSet(i) {
  liveIdx = i;
  var fan = $('liveFan'), strip = $('liveStrip'); if (!fan) return;
  cardsReady(DESIGNS[i]).then(function () {
    if (liveIdx !== i || !$('liveFan')) return;
    fan.classList.add('flip');
    setTimeout(function () { fan.innerHTML = fanHTML(DESIGNS[i]); fan.offsetWidth; fan.classList.remove('flip'); }, 260);
  });
  strip.querySelectorAll('button').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
  var b = strip.children[i]; if (b) strip.scrollLeft = b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2;
}
var LIVE_MS = 5000, GAL_MS = 4500;   /* a design, a widget: long enough to be seen (add-on 0072-add281 §6) */
function startLive() { stopLive(); if (reduce) return; liveTimer = setInterval(function () { liveSet((liveIdx + 1) % DESIGNS.length); }, LIVE_MS); }
function stopLive() { clearInterval(liveTimer); liveTimer = null; }

/* real pictures shown in turn (the widgets on the home screen, from the simulator), each whole, cross-faded */
var galTimer = null;
function galleryEl(names) {
  var g = document.createElement('div'); g.className = 'gal';
  names.forEach(function (n, k) { var im = document.createElement('img'); im.className = 'shot' + (k ? '' : ' on'); im.src = img(n); im.alt = ''; im.draggable = false; g.appendChild(im); });
  return g;
}
function startGal(layer) {
  stopGal(); if (reduce) return;
  var ims = layer.querySelectorAll('.gal img'), k = 0;
  galTimer = setInterval(function () { ims[k].classList.remove('on'); k = (k + 1) % ims.length; ims[k].classList.add('on'); }, GAL_MS);
}
function stopGal() { clearInterval(galTimer); galTimer = null; }

/* ---------- tour control ---------- */
function homeLayer() { var l = page.querySelector('.layer'); return l; }
/* anchor: a place of the home page to stop at (the next prayer's card, the qudsi hadith of the day), for the features
   that live on the home page itself */
var anchor = null;
async function go(i, dir, at) {
  if (busy || i < 0 || i >= STEPS.length) return;
  anchor = at && box(at) ? at : null;
  busy = true; clearTimeout(timer); clearTimeout(scrollAnim); hideTap();
  var step = STEPS[i], prevStep = STEPS[cur];
  if (dir === undefined) dir = i > cur ? 1 : -1;
  try {
    if (dir > 0 && prevStep && prevStep.id === 'start' && step.id === 'home') {
      var wl = homeLayer(), sb = box('start');
      if (sb) { fingerTo(sb, wl); await wait(450); showTap(sb, wl, true); await wait(380); hideTap(); }
      await swap(step, 1);
    } else if (dir > 0 && step.from && cur >= 0 && box(step.from)) {
      var hl = homeLayer();
      if (!hl || hl._scr !== 'home') { hl = await swap({id: 'home', scr: 'home', nav: true}, -1); }
      var b = box(step.from);
      var want = b[4] ? hl._y || 0 : b[1] + b[3] / 2 - VIEW * 0.45;
      var moved = Math.abs((hl._y || 0) - Math.max(0, want)) > 20;
      setScroll(hl, want, moved ? 650 : 0); if (moved) await wait(700);
      fingerTo(b, hl); await wait(480); showTap(b, hl, true); await wait(380); hideTap();
      await swap(step, 1);
    } else {
      await swap(step, cur < 0 ? 0 : dir);
    }
  } catch (e) {}
  cur = i;
  document.body.classList.toggle('touring', i > 0);
  var lay = homeLayer();
  if (lay && lay._img) setScroll(lay, anchor ? box(anchor)[1] - 70 : 0, anchor && !reduce ? 700 : 0);
  var sm = anchor ? 0 : tourScroll(lay, step);
  preload(i + 1);
  renderPanel();
  hint.textContent = step.id === 'start' ? t('hint_start') : t('hint_tap');
  hint.classList.toggle('off', !(step.id === 'start' || i === 1));
  if (step.id === 'start' && box('start')) { showTap(box('start'), lay, false); }
  busy = false;
  if (playing) schedule(Math.max(6500, sm + 2600));
}
function schedule(ms) {
  clearTimeout(timer);
  var p = $('prog').querySelector('.cur'); if (p) p.style.setProperty('--d', ms + 'ms');
  timer = setTimeout(function () { if (cur < STEPS.length - 1) go(cur + 1, 1); else setPlay(false); }, ms);
}
function next() { if (cur >= STEPS.length - 1) { go(0, -1); return; } go(cur + 1, 1); }
function prev() { go(cur - 1, -1); }
function setPlay(on) {
  playing = on; $('play').setAttribute('aria-pressed', on);
  $('playIc').innerHTML = on ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>' : '<path d="M8 5v14l11-7z"/>';
  $('prog').classList.toggle('paused', !on);
  if (on) schedule(6500); else clearTimeout(timer);
}
function stepText(step) {
  var c = (t('steps')[step.id] || T.en.steps[step.id]).map(fmt);
  if (anchor) { var f = (t('feats')[anchor] || T.en.feats[anchor]).map(fmt); c = [f[0], f[1], c[2]]; }
  return c;
}
function renderPanel() {
  var step = STEPS[cur], c = stepText(step), line = t('step').replace('{n}', num(cur + 1)).replace('{t}', num(STEPS.length));
  $('stepLine').textContent = line;
  $('pTitle').textContent = c[0]; $('pText').textContent = c[1]; $('pGain').querySelector('span').textContent = c[2];
  $('mStepN').textContent = line; $('mStepT').textContent = c[0];   /* on a phone, the step's title above the phone */
  $('nextLbl').textContent = cur === STEPS.length - 1 ? t('again') : t('next');
  $('prev').disabled = cur === 0; $('prev').style.opacity = cur === 0 ? .4 : 1;
  $('prog').innerHTML = STEPS.map(function (s, k) { return '<i class="' + (k < cur ? 'done' : k === cur ? 'cur' : '') + '"></i>'; }).join('');
  $('prog').classList.toggle('paused', !playing);
  var chs = [], seen = {};
  STEPS.forEach(function (s, k) { if (!seen[s.ch]) { seen[s.ch] = 1; chs.push([s.ch, k]); } });
  $('chaps').innerHTML = chs.map(function (x) { return '<button type="button" data-k="' + x[1] + '" aria-current="' + (x[0] === step.ch) + '">' + esc(t('ch')[x[0]]) + '</button>'; }).join('');
  inkSoon();
}

/* ---------- static sections ---------- */
var VOW_IC = {
  ad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 20L20 4"/></svg>',
  acc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  dev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10 6h4M9 15l2 2 4-4"/></svg>',
  sch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5.5C6 4.5 9 4.5 12 6c3-1.5 6-1.5 8-.5v13c-2-1-5-1-8 .5-3-1.5-6-1.5-8-.5z"/><path d="M12 6v13.5"/></svg>'
};
var design = 0;
/* Each script's regular face named on each system (iPhone and Mac, then Android's Noto, then Windows), before any
   system-ui: a phone's UI font follows its own settings, and on Talal's iPhone it drew বাংলা, Русский, Ўзбекча, தமிழ்,
   中文, 日本語 and हिन्दी heavier than the rest (add-on 0072-add281 §5). Named only: nothing is fetched. */
var SYS = {
  cyrl: "'Helvetica Neue',Helvetica,'Noto Sans',Roboto,'Segoe UI',Arial", grek: "'Helvetica Neue',Helvetica,'Noto Sans',Roboto,'Segoe UI',Arial",
  beng: "'Kohinoor Bangla','Bangla Sangam MN','Noto Sans Bengali','Nirmala UI'", deva: "'Kohinoor Devanagari','Devanagari Sangam MN','Noto Sans Devanagari','Nirmala UI'",
  taml: "'Tamil Sangam MN','Noto Sans Tamil','Nirmala UI'", mlym: "'Malayalam Sangam MN','Noto Sans Malayalam','Nirmala UI'",
  telu: "'Kohinoor Telugu','Telugu Sangam MN','Noto Sans Telugu','Nirmala UI'", knda: "'Kannada Sangam MN','Noto Sans Kannada','Nirmala UI'",
  gujr: "'Kohinoor Gujarati','Gujarati Sangam MN','Noto Sans Gujarati','Nirmala UI'", guru: "'Gurmukhi Sangam MN','Mukta Mahee','Noto Sans Gurmukhi','Nirmala UI'",
  orya: "'Oriya Sangam MN','Noto Sans Oriya','Nirmala UI'", sinh: "'Sinhala Sangam MN','Noto Sans Sinhala','Nirmala UI'",
  thai: "Thonburi,'Noto Sans Thai','Leelawadee UI'", laoo: "'Lao Sangam MN','Noto Sans Lao','Leelawadee UI'", khmr: "'Khmer Sangam MN','Noto Sans Khmer','Leelawadee UI'",
  mymr: "'Myanmar Sangam MN','Noto Sans Myanmar','Myanmar Text'", ethi: "Kefa,'Noto Sans Ethiopic',Ebrima,Nyala", geor: "'Helvetica Neue','Noto Sans Georgian','Segoe UI'",
  armn: "'Helvetica Neue','Noto Sans Armenian','Segoe UI'", hebr: "'Arial Hebrew','Noto Sans Hebrew',Arial", thaa: "'Noto Sans Thaana','MV Boli'",
  tibt: "Kailasa,'Noto Serif Tibetan','Microsoft Himalaya'", tfng: "'Noto Sans Tifinagh','Ebrima'",
  hans: "'PingFang SC','Hiragino Sans GB','Noto Sans SC','Microsoft YaHei'", jpan: "'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic',Meiryo",
  kore: "'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic'"
};
var SCRIPT_RE = [['cyrl', /[\u0400-\u052F]/], ['grek', /[\u0370-\u03FF]/], ['beng', /[\u0980-\u09FF]/], ['deva', /[\u0900-\u097F]/], ['guru', /[\u0A00-\u0A7F]/],
  ['gujr', /[\u0A80-\u0AFF]/], ['orya', /[\u0B00-\u0B7F]/], ['taml', /[\u0B80-\u0BFF]/], ['telu', /[\u0C00-\u0C7F]/], ['knda', /[\u0C80-\u0CFF]/],
  ['mlym', /[\u0D00-\u0D7F]/], ['sinh', /[\u0D80-\u0DFF]/], ['thai', /[\u0E00-\u0E7F]/], ['laoo', /[\u0E80-\u0EFF]/], ['tibt', /[\u0F00-\u0FFF]/],
  ['mymr', /[\u1000-\u109F]/], ['geor', /[\u10A0-\u10FF]/], ['ethi', /[\u1200-\u139F]/], ['khmr', /[\u1780-\u17FF]/], ['tfng', /[\u2D30-\u2D7F]/],
  ['armn', /[\u0530-\u058F]/], ['hebr', /[\u0590-\u05FF]/], ['thaa', /[\u0780-\u07BF]/], ['kore', /[\uAC00-\uD7AF\u1100-\u11FF]/], ['jpan', /[\u3040-\u30FF]/], ['hans', /[\u4E00-\u9FFF]/]];
/** the script a text is written in, when the site's fonts (Plex, Amiri: Arabic and Latin) do not carry it */
function scriptOf(code, text) {
  if (code === 'ja') return 'jpan';
  if (code === 'zh') return 'hans';
  for (var i = 0; i < SCRIPT_RE.length; i++) if (SCRIPT_RE[i][1].test(text)) return SCRIPT_RE[i][0];
  return '';
}
/** a language's own name in the one weight of the rest: Plex where it has the letters, else its script's named face */
function nameFace(el, code) { var sc = scriptOf(code, el.textContent); el.style.fontFamily = sc ? 'Plex,' + SYS[sc] + ',sans-serif' : ''; }
function applyFonts() {
  var s = TL(), root = document.documentElement.style;
  var sc = s === 'ar' || s === 'en' ? '' : scriptOf(s, String(t('h1')) + String(t('lead')));
  if (!sc) { root.removeProperty('--serif'); root.removeProperty('--sans'); return; }
  var f = FONTS[sc] || FONTS.latn;   /* named only: the phone's own copy is used if it has one; nothing is fetched */
  var lat = sc === 'cyrl' || sc === 'grek';   /* Plex and Amiri keep the Latin letters; the named faces the rest */
  root.setProperty('--serif', lat ? "Amiri,AmiriL,'Noto Serif',serif" : "'" + f[1] + "'," + "Amiri,AmiriL,serif");
  root.setProperty('--sans', (lat ? 'Plex,' : "'" + f[0] + "',Plex,") + SYS[sc] + ',sans-serif');
}
function renderDialog(q) {
  q = (q || '').trim().toLowerCase();
  var list = WORLD.filter(function (w) { return !q || (w[1] + ' ' + w[2] + ' ' + w[0]).toLowerCase().indexOf(q) >= 0; });
  list.sort(function (a, b) { return (isFull(b[0]) - isFull(a[0])); });
  $('dlgL').innerHTML = list.map(function (w) {
    return '<button type="button" data-l="' + w[0] + '" aria-current="' + (w[0] === L) + '"><span dir="auto" lang="' + w[0] + '">' + esc(w[1]) + '</span><small>' + esc(w[2]) + (isFull(w[0]) ? '' : ' · ' + esc(t('lang_ai'))) + '</small></button>';
  }).join('') || '<p class="dlg-empty">—</p>';
  [].forEach.call($('dlgL').querySelectorAll('span[lang]'), function (el) { nameFace(el, el.getAttribute('lang')); });
}
function renderStatic() {
  var s = TL(), fb = s !== L, dir = RTL[s] ? 'rtl' : 'ltr';
  document.title = t('title');
  document.documentElement.lang = s; document.documentElement.dir = dir;
  applyFonts();
  document.querySelectorAll('[data-t]').forEach(function (el) { var v = tf(el.getAttribute('data-t')); if (typeof v === 'string') el.textContent = v; });
  document.querySelectorAll('[data-ta]').forEach(function (el) { var v = tf(el.getAttribute('data-ta')); if (typeof v === 'string') el.setAttribute('aria-label', v); });
  $('langName').textContent = (world(L) || world('en'))[1]; nameFace($('langName'), L);
  var F = t('feats');
  $('feats').innerHTML = FEAT_ORDER.map(function (k) {
    var f = (F[k] || T.en.feats[k]).map(fmt);
    return '<button class="entry" type="button" data-f="' + k + '" data-step="' + (FEAT_STEP[k] || k) + '"><span class="ic">' + icon(k) + '</span><b>' + esc(f[0]) + '</b><span>' + esc(f[1]) + '</span><em>' + esc(t('see')) + '</em></button>';
  }).join('');
  renderListen();
  $('vowline').innerHTML = ['p1', 'p2', 'p3'].map(function (k) { return '<li>' + STAR + esc(t(k)) + '</li>'; }).join('');
  var S = t('sources');
  $('ledger').innerHTML = SRC_URLS.map(function (u, i) { return '<li>' + STAR + '<div><b>' + esc(S[i]) + '</b><a href="https://' + u + '" rel="noopener noreferrer">' + u + '</a></div></li>'; }).join('');
  var V = t('vows');
  $('vowList').innerHTML = VOW_ORDER.map(function (k) { return '<li>' + VOW_IC[k] + '<div><b>' + esc(V[k][0]) + '</b><span>' + esc(V[k][1]) + '</span></div></li>'; }).join('');
  $('chipsL').innerHTML = FULL.map(function (c) { return '<span' + (c === L ? ' class="cur"' : '') + ' dir="auto" lang="' + c + '">' + esc(world(c)[1]) + '</span>'; }).join('');
  [].forEach.call($('chipsL').children, function (el) { nameFace(el, el.getAttribute('lang')); });
  $('pick').innerHTML = DESIGNS.map(function (d, i) { return '<button type="button" data-d="' + i + '" aria-pressed="' + (i === design) + '">' + miniHTML(d, true) + '<span>' + esc(dname(d)) + '</span></button>'; }).join('');
  $('getArt').src = img('welcome');
  $('dCount').textContent = t('designs').replace('{n}', num(DESIGNS.length));
  $('bigFan').setAttribute('aria-label', tf('view_open'));
  setDesign(design, true);
  $('waBtn').href = 'https://wa.me/?text=' + encodeURIComponent(t('wa_text') + '\n' + SITE_URL);
  var wl = isFull(TL()) ? WEB_URL + '?lang=' + TL() : WEB_URL;   /* the app opens in the page's language when it has it */
  document.querySelectorAll('[data-web]').forEach(function (a) { a.href = wl; });
  var FT = t('feats');
  $('webFeats').innerHTML = ['ask', 'mushaf', 'lesson', 'wudu', 'adhkar', 'names', 'times', 'calendar', 'cards', 'path'].map(function (k) {
    var label = k === 'times' ? t('web_times') : (FT[k] || T.en.feats[k])[0];   /* the web has no adhan voice, so its own label */
    return '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>' + esc(label) + '</li>';
  }).join('');
  $('aiNote').hidden = isFull(L);
  $('aiNote').textContent = !fb ? t('ai_note') : s === 'en' ? T.en.fallback_note : NEAR_NOTE[s].replace('{l}', (world(L) || world('en'))[1]);
  $('aiNote').dir = dir;
  $('dlgQ').placeholder = t('lang_search');
  renderDialog($('dlgQ').value);
  inkSoon();
}
var bigTimer = null, fanNear = !('IntersectionObserver' in window), fanSeq = 0;
function setDesign(i, instant) {
  design = i;
  var fan = $('bigFan'), my = ++fanSeq;
  var put = function () { if (my !== fanSeq) return; if (fanNear) fan.innerHTML = fanHTML(DESIGNS[i]); $('dName').textContent = dname(DESIGNS[i]); };
  if (instant || !fanNear) put();
  else cardsReady(DESIGNS[i]).then(function () {
    if (my !== fanSeq) return;
    if (reduce) { put(); return; }
    fan.classList.add('flip'); setTimeout(function () { put(); fan.offsetWidth; fan.classList.remove('flip'); }, 280);
  });
  var st = $('pick'), sel = st.children[i];
  st.querySelectorAll('button').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
  if (sel && !instant) { var to = sel.offsetLeft - (st.clientWidth - sel.offsetWidth) / 2; st.scrollTo({left: to, behavior: reduce ? 'auto' : 'smooth'}); }
}

function load(code) {
  if (T[code]) return Promise.resolve(code);
  var url = isFull(code) ? '/i18n/' + code + '.json' : AI_URL + code + '.json';
  return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (d) { T[code] = d; return code; })
    .catch(function () { return null; });
}
function setLang(l, remember) {
  if (remember) { try { localStorage.setItem('muslim-site-lang', l); } catch (e) {} }
  return load(l).then(function (ok) {
    if (ok || !NEAR[l]) return ok;
    var n = NEAR[l];
    return load(n).then(function (k) { if (k) { T[l] = T[n]; SHOW[l] = n; } return k; });
  }).then(function (ok) {
    L = l;
    if (!ok) { T[l] = T.en; SHOW[l] = 'en'; }   /* no copy for this language yet: the visitor's language stays selected */
    renderStatic(); preload();
    var c = cur; cur = -1; page.innerHTML = ''; busy = false; go(Math.max(0, c), 0);
  });
}

/* ---------- «استمع»: the muezzins of the app, two short clips each (add-on 0072-add277 §1.4) ---------- */
/* The app's own files, byte for byte (facts.js lists them from web/public/sounds/manifest.json): the adhan's opening
   and Fajr's «الصلاة خير من النوم». One at a time, never on its own, nothing fetched before the press. */
var AUDIO_TYPE = {m4a: 'audio/mp4', ogg: 'audio/ogg', caf: 'audio/x-caf'};
var clip = null, clipBtn = null;
var PLAY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>';
var STOP_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>';
/* the medallion's letter, as the app takes it: the name's first letter, «ال» left out (AdhanSettings.tsx) */
function initial(name) { return Array.from(String(name).trim().replace(/^ال/, ''))[0] || ''; }
function renderListen() {
  stopClip();
  var w = aw(), names = w('names') || {}, mos = w('mosques') || {};
  $('muezzins').innerHTML = FACTS.muezzins.map(function (m, i) {
    var name = names[m.key] || m.key, sub = m.mosque ? mos[m.mosque] || '' : '';
    var btn = function (k) {
      var label = w(k === 'fajr' ? 'fajr' : 'opening');
      return '<button type="button" class="clip" data-m="' + i + '" data-k="' + k + '" aria-pressed="false" aria-label="' + esc(w('listen') + ': ' + name + ' · ' + label) + '"><i>' + PLAY_SVG + '</i><span dir="auto">' + esc(label) + '</span></button>';
    };
    return '<li><span class="med" aria-hidden="true"><canvas width="1" height="1" data-l="' + esc(initial(name)) + '"></canvas></span>' +
      '<div class="mz"><b>' + esc(name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' +
      '<div class="clips">' + btn('opening') + btn('fajr') + '</div></li>';
  }).join('');
  $('listenCredit').textContent = tf('listen_credit');
  drawMeds();
}
/* The letter drawn where its ink is centred in the ring, up and down and side to side (CLAUDE.md §8, Talal 3 Dec
   09:43): the glyph's measured ink, not its line box, so an Arabic letter's low tail or a Latin capital sit alike. */
function drawMeds() {
  document.querySelectorAll('.med canvas').forEach(function (c) {
    var box = c.parentNode.getBoundingClientRect(), size = Math.round(box.width) || 72, dpr = Math.min(3, window.devicePixelRatio || 1);
    var cs = getComputedStyle(c.parentNode), px = parseFloat(cs.fontSize) || 30;
    c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
    var x = c.getContext('2d'); if (!x) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, size, size);
    x.font = cs.fontWeight + ' ' + px + 'px ' + cs.fontFamily; x.fillStyle = cs.color; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.direction = 'ltr';
    var l = c.getAttribute('data-l'), m = x.measureText(l);
    var inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    x.fillText(l, (size - inkW) / 2 + m.actualBoundingBoxLeft, (size - inkH) / 2 + m.actualBoundingBoxAscent);
  });
}
function stopClip() {
  if (clip) { clip.pause(); clip.removeAttribute('src'); clip.load(); clip = null; }
  if (clipBtn) { clipBtn.setAttribute('aria-pressed', 'false'); clipBtn.classList.remove('on'); clipBtn.querySelector('i').innerHTML = PLAY_SVG; inkFix(clipBtn.parentNode); clipBtn = null; }
}
function playClip(btn) {
  var same = btn === clipBtn; stopClip(); if (same) return;
  var m = FACTS.muezzins[+btn.getAttribute('data-m')], files = m && m[btn.getAttribute('data-k')];
  if (!files) return;
  var a = new Audio(), src = files.filter(function (f) { return a.canPlayType(AUDIO_TYPE[f.split('.').pop()] || '') !== ''; })[0];
  if (!src) return;
  a.preload = 'auto'; a.src = src;
  a.addEventListener('ended', function () { if (clip === a) stopClip(); });
  a.addEventListener('error', function () { if (clip === a) stopClip(); });
  clip = a; clipBtn = btn;
  btn.setAttribute('aria-pressed', 'true'); btn.classList.add('on'); btn.querySelector('i').innerHTML = STOP_SVG; inkFix(btn.parentNode);
  var p = a.play(); if (p && p.catch) p.catch(function () { if (clip === a) stopClip(); });
}

/* ---------- a card in full screen (add-on 0072-add276 on the site): opened from the fan with its own flip ---------- */
var vwAt = 0, autoFan = true;
function vwShow() {
  var d = DESIGNS[design], n = vwAt + 1, im = $('vwImg');
  im.src = cardSrc(d, n, !!FACTS.cards2x); im.alt = dname(d) + ' · ' + num(n) + '/' + num(3);
  $('vwN').textContent = num(n) + ' / ' + num(3);
  $('vwPrev').disabled = vwAt === 0; $('vwNext').disabled = vwAt === 2;
}
function openViewer() {
  clearInterval(bigTimer); bigTimer = null;
  vwAt = 0; vwShow();
  $('vwX').setAttribute('aria-label', tf('view_close')); $('vwPrev').setAttribute('aria-label', tf('view_prev')); $('vwNext').setAttribute('aria-label', tf('next'));
  var dl = $('viewer'); if (dl.showModal) dl.showModal(); else dl.setAttribute('open', '');
}
function closeViewer() { var dl = $('viewer'); if (dl.open) dl.close(); }
function vwGo(k) { if (k < 0 || k > 2 || k === vwAt) return; vwAt = k; vwShow(); }

/* ---------- every text and icon centred in its frame by its real ink (CLAUDE.md §8, Talal 3 Dec 09:43) ----------
   A font's line box is not its letters: Arabic ink sits low in it, a Latin capital high, a «q» lower than a «k», and an
   icon's drawing is rarely the middle of its 24 × 24 box. So each control's content is moved, as one, by the distance
   between the middle of its ink and the middle of its frame: the letters' ink from the font itself (canvas measureText,
   the glyphs' real bounds), the icons' from their drawing (getBBox). Nothing else in the control moves. */
var INK_FRAMES = '.lbtn,.store,.tourbtn i,.ctrl .nx,.ctrl .pv,.ctrl .pl,.chaps button,.wa,.entry .ic,.clip,.clip i,.hint,.ainote,.playrow,.playrow .tag,.mark,nav.top a,.foot a,.ledger a,.vw-b,.vw-x,#dlgX';
var inkCx = null;
function inkOfText(node) {
  var el = node.parentElement, cs = getComputedStyle(el), r = document.createRange(); r.selectNodeContents(node);
  var rects = r.getClientRects(); if (!rects.length) return null;
  inkCx = inkCx || document.createElement('canvas').getContext('2d');
  inkCx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; inkCx.direction = 'ltr'; inkCx.textAlign = 'left';
  var m = inkCx.measureText(node.textContent.trim()), b = r.getBoundingClientRect();
  if (!m.width) return null;
  /* the first line's baseline and the last's, read from the page itself: an empty inline-block sits with its bottom on
     the baseline. (Guessed from the line box and the font's ascent, it came out a pixel off on Safari, whose line box
     is built from other metrics than its canvas reports; add-on 0072-add281 §6.) */
  var rs = [].slice.call(rects).sort(function (p, q) { return p.top - q.top; });
  var one = rs.length === 1 || Math.abs(rs[0].top - rs[rs.length - 1].top) < 2;
  return {l: one ? b.left - m.actualBoundingBoxLeft : b.left, r: one ? b.left + m.actualBoundingBoxRight : b.right,
    t: baseline(node, false) - m.actualBoundingBoxAscent, b: baseline(node, true) + m.actualBoundingBoxDescent};
}
function baseline(node, after) {
  var k = document.createElement('span'), st = k.style;
  st.display = 'inline-block'; st.width = '0'; st.height = '0'; st.verticalAlign = 'baseline';
  node.parentNode.insertBefore(k, after ? node.nextSibling : node);
  var y = k.getBoundingClientRect().bottom; k.remove(); return y;
}
/* An icon's ink: its drawing's bounds in its own units (getBBox), placed by its viewBox in its box on the page
   (getBoundingClientRect, which every engine gets right). Not getScreenCTM: an iPhone's answer for a mirrored icon
   put the arrow of «السابق» against its button's side (add-on 0072-add281 §1). */
function inkOfSvg(svg) {
  var bb; try { bb = svg.getBBox(); } catch (e) { return null; }
  if (!bb || (!bb.width && !bb.height)) return null;
  var R = svg.getBoundingClientRect(); if (!R.width || !R.height) return null;
  var vb = svg.viewBox && svg.viewBox.baseVal, vx = 0, vy = 0, vw = R.width, vh = R.height;
  if (vb && vb.width && vb.height) { vx = vb.x; vy = vb.y; vw = vb.width; vh = vb.height; }
  var k = Math.min(R.width / vw, R.height / vh), ox = R.left + (R.width - vw * k) / 2, oy = R.top + (R.height - vh * k) / 2;
  var l = ox + (bb.x - vx) * k, r = l + bb.width * k, t = oy + (bb.y - vy) * k, b = t + bb.height * k;
  var tf = getComputedStyle(svg).transform;
  if (tf && tf !== 'none' && typeof DOMMatrixReadOnly === 'function') {   /* a mirrored icon: its ink mirrored in its box */
    var m = new DOMMatrixReadOnly(tf);
    if (m.a < 0) { var l2 = R.left + R.right - r; r = R.left + R.right - l; l = l2; }
    if (m.d < 0) { var t2 = R.top + R.bottom - b; b = R.top + R.bottom - t; t = t2; }
  }
  return {l: l, r: r, t: t, b: b};
}
function inkFix(root) {
  /* the inner frames first (an icon's circle inside a button), so the outer one measures them where they end */
  [].slice.call((root || document).querySelectorAll(INK_FRAMES)).reverse().forEach(function (f) {
    if (f.closest('.screen')) return;
    /* the text straight in the frame gets its own box, so it can move */
    [].slice.call(f.childNodes).forEach(function (n) {
      if (n.nodeType === 3 && n.textContent.trim()) { var s = document.createElement('span'); s.className = 'ink-t'; f.insertBefore(s, n); s.appendChild(n); }
    });
    var kids = [].slice.call(f.children);
    kids.forEach(function (k) { k.style.transform = ''; k._t0 = getComputedStyle(k).transform; });
    var F = f.getBoundingClientRect(); if (F.width < 4 || F.height < 4) return;
    var U = null, add = function (q) { if (!q) return; U = U ? {l: Math.min(U.l, q.l), r: Math.max(U.r, q.r), t: Math.min(U.t, q.t), b: Math.max(U.b, q.b)} : q; };
    var w = document.createTreeWalker(f, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (var n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) { if (n.textContent.trim() && n.parentElement.closest('svg') === null) add(inkOfText(n)); }
      else if (n.tagName && n.tagName.toLowerCase() === 'svg') add(inkOfSvg(n));
      else if (n.tagName === 'CANVAS' || n.tagName === 'IMG') { var q = n.getBoundingClientRect(); add({l: q.left, r: q.right, t: q.top, b: q.bottom}); }
    }
    if (!U) return;
    var dx = (F.left + F.right) / 2 - (U.l + U.r) / 2, dy = (F.top + F.bottom) / 2 - (U.t + U.b) / 2;
    if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) return;
    /* the move goes before the kid's own transform (the mirrored arrows of a right-to-left page) */
    kids.forEach(function (k) { k.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)' + (k._t0 && k._t0 !== 'none' ? ' ' + k._t0 : ''); });
  });
}
var inkT = null;
function inkSoon() { clearTimeout(inkT); inkT = setTimeout(function () { inkFix(); }, 60); }

/* ---------- the Play Store: «قيد الاختبار» until its link is set in site/src/site-config.json (the one switch) ---------- */
function playOn() {
  if (!FACTS.play) return;
  var pill = $('playPill'), a = document.createElement('a');
  a.className = 'store'; a.href = FACTS.play; a.rel = 'noopener noreferrer'; a.innerHTML = pill.innerHTML;
  a.querySelector('[data-t="play_state"]').setAttribute('data-t', 'as_small');
  pill.parentNode.replaceChild(a, pill);
  var way = document.createElement('a');
  way.className = 'way'; way.href = FACTS.play; way.rel = 'noopener noreferrer';
  way.innerHTML = '<span class="wayhd">' + $('playRow').querySelector('svg').outerHTML + '<span><b data-t="play">Play Store</b><small data-t="as_small"></small></span></span>' +
    '<img class="qr" src="/img/qr-play.svg" alt="" width="140" height="140"><em data-t="qr"></em>';
  $('ways').appendChild(way); $('ways').classList.add('three');
  $('playRow').hidden = true;
}

/* ---------- what is off the screen does not move (ج8): the shamsa, the fan, the widgets ---------- */
var fanSeen = true;
if ('IntersectionObserver' in window) {
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      e.target.classList.toggle('offscreen', !e.isIntersecting);
      if (e.target.id === 'share') fanSeen = e.isIntersecting;
    });
  });
  io.observe(document.querySelector('.stage')); io.observe($('share'));
  new IntersectionObserver(function (es, o) {
    if (!es.some(function (e) { return e.isIntersecting; })) return;
    o.disconnect(); fanNear = true;
    cardsReady(DESIGNS[design]).then(function () { if (!$('bigFan').children.length) setDesign(design, true); });
  }, {rootMargin: '900px 0px'}).observe($('share'));
}

/* ---------- events ---------- */
$('screen').addEventListener('click', function () { if (playing) setPlay(false); next(); });
$('screen').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
$('startTour').addEventListener('click', function () { next(); if (innerWidth <= 880) $('phone').scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'center'}); });
$('next').addEventListener('click', function () { if (cur === STEPS.length - 1) { go(0, -1); return; } next(); });
$('prev').addEventListener('click', function () { if (playing) setPlay(false); prev(); });
$('play').addEventListener('click', function () { setPlay(!playing); });
$('chaps').addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (b) { if (playing) setPlay(false); go(+b.getAttribute('data-k')); } });
$('feats').addEventListener('click', function (e) {
  var b = e.target.closest('[data-step]'); if (!b) return;
  var to = b.getAttribute('data-step').split('@'), at = to[1];
  var k = STEPS.findIndex(function (s) { return s.id === to[0]; });
  var mobile = innerWidth <= 920;
  if (mobile) $('phone').scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'center'});
  else scrollTo({top: 0, behavior: reduce ? 'auto' : 'smooth'});
  if (playing) setPlay(false);
  setTimeout(function () { if (cur !== k || at || anchor) go(k, STEPS[k].from ? 1 : cur === k ? 0 : undefined, at); }, reduce ? 0 : 750);
});
$('muezzins').addEventListener('click', function (e) { var b = e.target.closest('button.clip'); if (b) playClip(b); });
/* the fan: a tap opens the card, a swipe sideways turns the design; any touch in the section stops the turning for good
   (add-on 0072-add281 §3) */
var fanSwiped = false;
(function () {
  var x0 = null, y0 = null, fan = $('bigFan');
  fan.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; fanSwiped = false; });
  fan.addEventListener('pointercancel', function () { x0 = y0 = null; });
  fan.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0, r = document.documentElement.dir === 'rtl'; x0 = y0 = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    fanSwiped = true;
    setDesign((design + ((dx < 0) !== r ? 1 : -1) + DESIGNS.length) % DESIGNS.length);
  });
})();
function stopFan() { autoFan = false; clearInterval(bigTimer); bigTimer = null; }
['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(function (ev) { $('share').addEventListener(ev, stopFan, {passive: true}); });
$('bigFan').addEventListener('click', function () { if (fanSwiped) { fanSwiped = false; return; } openViewer(); });
$('bigFan').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openViewer(); } });
$('vwX').addEventListener('click', closeViewer);
$('vwPrev').addEventListener('click', function () { vwGo(vwAt - 1); });
$('vwNext').addEventListener('click', function () { vwGo(vwAt + 1); });
$('viewer').addEventListener('click', function (e) { if (e.target === $('viewer')) closeViewer(); });
$('viewer').addEventListener('keydown', function (e) {
  var r = document.documentElement.dir === 'rtl';
  if (e.key === 'ArrowLeft') vwGo(vwAt + (r ? 1 : -1)); else if (e.key === 'ArrowRight') vwGo(vwAt + (r ? -1 : 1));
});
$('viewer').addEventListener('close', function () { if (autoFan && !bigTimer && !reduce) bigTimer = setInterval(turnFan, FAN_MS); });
(function () {   /* a swipe: down closes, sideways turns the card */
  var x0 = null, y0 = null, st = $('vwStage');
  st.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
  st.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0, r = document.documentElement.dir === 'rtl'; x0 = y0 = null;
    if (dy > 80 && Math.abs(dy) > Math.abs(dx)) closeViewer();
    else if (Math.abs(dx) > 60) vwGo(vwAt + ((dx < 0) !== r ? 1 : -1));
  });
})();
$('pick').addEventListener('click', function (e) { var b = e.target.closest('button[data-d]'); if (b) { stopFan(); setDesign(+b.getAttribute('data-d')); } });
$('langBtn').addEventListener('click', function () { var d = $('langDlg'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); });
$('dlgX').addEventListener('click', function () { $('langDlg').close(); });
$('dlgL').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-l]'); if (!b) return; $('langDlg').close();
  var l = b.getAttribute('data-l'); if (l === L) return;
  setLang(l, true);
  /* the language's own page, the link to share (its preview in its language): /fr/, or / for Arabic */
  if (isFull(l) && history.replaceState) { try { history.replaceState(null, '', (l === 'ar' ? '/' : '/' + l + '/') + location.hash); } catch (er) {} }
});
$('dlgQ').addEventListener('input', function () { renderDialog(this.value); });
document.addEventListener('keydown', function (e) {
  if (e.target.closest && e.target.closest('input,textarea,dialog')) return;
  var r = document.documentElement.dir === 'rtl';
  if (e.key === 'ArrowLeft') { r ? next() : prev(); } else if (e.key === 'ArrowRight') { r ? prev() : next(); }
});

/* share fan turns on its own, slowly (6 s a design), until the visitor touches the section; it rests while out of
   sight or in another tab, and never with «reduce motion» (add-on 0072-add281 §3) */
var FAN_MS = 6000;
function turnFan() { if (fanSeen && !document.hidden && !$('viewer').open) setDesign((design + 1) % DESIGNS.length); }
if (!reduce) bigTimer = setInterval(turnFan, FAN_MS);
document.addEventListener('visibilitychange', function () { if (document.hidden) stopClip(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { drawMeds(); inkFix(); });
addEventListener('resize', function () { clearTimeout(window.__medT); window.__medT = setTimeout(function () { drawMeds(); inkFix(); }, 150); });
$('viewer').addEventListener('click', inkSoon); $('langBtn').addEventListener('click', inkSoon);
playOn();

var hdr = $('hdr');
function onScroll() { hdr.classList.toggle('solid', scrollY > 30); }
addEventListener('scroll', onScroll, {passive: true}); onScroll();
var first = detect();
if (first === 'ar' || first === 'en') { L = first; renderStatic(); preload(); go(0, 0); }
else { L = 'ar'; setLang(first, false); }
})();
