(function () {
'use strict';
var BOX = {"ar":{"ask":[35,246,113,44],"lesson":[320,725,94,92],"wudu":[219,725,94,92],"names":[118,725,94,92],"adhkar":[320,825,94,92],"quran":[219,825,94,92],"times":[16,825,94,92],"calendar":[320,925,94,92],"goals":[118,925,94,92],"mawaqif":[16,1043,398,73],"path":[221,1419,193,208],"cards":[112,1348,119,44],"lang":[169,12,90,44],"start":[183,839,44,44]},"en":{"ask":[278,246,117,44],"lesson":[16,725,94,105],"wudu":[118,725,94,105],"names":[219,725,94,105],"adhkar":[16,838,94,92],"quran":[118,838,94,92],"times":[320,838,94,92],"calendar":[16,938,94,92],"goals":[219,938,94,92],"mawaqif":[16,1056,398,73],"path":[16,1543,193,208],"cards":[177,1471,170,44],"lang":[162,12,103,44],"start":[169,839,72,44]},"fr":{"ask":[265,296,130,44],"lesson":[16,775,94,105],"wudu":[118,775,94,105],"names":[219,775,94,105],"adhkar":[16,888,94,92],"quran":[118,888,94,92],"times":[321,888,94,92],"calendar":[16,988,94,92],"goals":[219,988,94,92],"asktile":[321,988,94,92],"mawaqif":[16,1106,398,73],"path":[16,1593,193,208],"cards":[185,1521,173,44],"lang":[158,12,111,44],"start":[138,839,135,44]},"ur":{"ask":[35,246,131,44],"lesson":[321,725,94,105],"wudu":[219,725,94,105],"names":[118,725,94,105],"adhkar":[321,838,94,92],"quran":[219,838,94,92],"times":[16,838,94,92],"calendar":[321,938,94,92],"goals":[118,938,94,92],"asktile":[16,938,94,92],"mawaqif":[16,1056,398,73],"path":[221,1495,193,208],"cards":[103,1423,114,44],"lang":[177,12,75,44],"start":[151,839,107,44]},"id":{"ask":[231,267,164,44],"lesson":[16,746,94,105],"wudu":[118,746,94,105],"names":[219,746,94,105],"adhkar":[16,859,94,92],"quran":[118,859,94,92],"times":[321,859,94,92],"calendar":[16,959,94,92],"goals":[219,959,94,92],"asktile":[321,959,94,92],"mawaqif":[16,1077,398,73],"path":[16,1564,193,208],"cards":[199,1492,142,44],"lang":[153,12,122,44],"start":[167,839,77,44]},"ms":{"ask":[231,275,164,44],"lesson":[16,754,94,105],"wudu":[118,754,94,105],"names":[219,754,94,105],"adhkar":[16,867,94,92],"quran":[118,867,94,92],"times":[321,867,94,92],"calendar":[16,967,94,105],"goals":[219,967,94,105],"asktile":[321,967,94,105],"mawaqif":[16,1098,398,73],"path":[16,1585,193,208],"cards":[199,1513,134,44],"lang":[163,12,102,44],"start":[170,839,70,44]},"tr":{"ask":[271,246,124,44],"lesson":[16,725,94,105],"wudu":[118,725,94,105],"names":[219,725,94,105],"adhkar":[16,838,94,105],"quran":[118,838,94,105],"times":[321,838,94,105],"calendar":[16,951,94,92],"goals":[219,951,94,92],"asktile":[321,951,94,92],"mawaqif":[16,1069,398,73],"path":[16,1529,193,208],"cards":[201,1457,129,44],"lang":[164,12,99,44],"start":[168,839,75,44]},"es":{"ask":[268,275,127,44],"lesson":[16,754,94,105],"wudu":[118,754,94,105],"names":[219,754,94,105],"adhkar":[16,867,94,92],"quran":[118,867,94,92],"times":[321,867,94,92],"calendar":[16,967,94,92],"goals":[219,967,94,92],"asktile":[321,967,94,92],"mawaqif":[16,1085,398,73],"path":[16,1572,193,208],"cards":[162,1500,228,44],"lang":[160,12,108,44],"start":[146,839,117,44]},"bn":{"ask":[220,275,175,44],"lesson":[16,754,94,105],"wudu":[118,754,94,105],"names":[219,754,94,105],"adhkar":[16,867,94,92],"quran":[118,867,94,92],"times":[321,867,94,92],"calendar":[16,967,94,92],"goals":[219,967,94,92],"asktile":[321,967,94,92],"mawaqif":[16,1085,398,73],"path":[16,1545,193,208],"cards":[200,1473,157,44],"lang":[170,12,87,44],"start":[161,839,87,44]},"hi":{"ask":[287,246,108,44],"lesson":[16,725,94,105],"wudu":[118,725,94,105],"names":[219,725,94,105],"adhkar":[16,838,94,92],"quran":[118,838,94,92],"times":[321,838,94,92],"calendar":[16,938,94,92],"goals":[219,938,94,92],"asktile":[321,938,94,92],"mawaqif":[16,1056,398,73],"path":[16,1613,193,208],"cards":[202,1541,133,44],"lang":[173,12,81,44],"start":[163,839,84,44]},"fa":{"ask":[35,246,132,44],"lesson":[321,725,94,105],"wudu":[219,725,94,105],"names":[118,725,94,105],"adhkar":[321,838,94,92],"quran":[219,838,94,92],"times":[16,838,94,92],"calendar":[321,938,94,92],"goals":[118,938,94,92],"asktile":[16,938,94,92],"mawaqif":[16,1056,398,73],"path":[221,1558,193,208],"cards":[51,1487,201,44],"lang":[170,12,88,44],"start":[183,839,44,44]},"ru":{"ask":[210,275,185,44],"lesson":[16,754,94,105],"wudu":[118,754,94,105],"names":[219,754,94,105],"adhkar":[16,867,94,105],"quran":[118,867,94,105],"times":[321,867,94,105],"calendar":[16,980,94,92],"goals":[219,980,94,92],"asktile":[321,980,94,92],"mawaqif":[16,1098,398,94],"path":[16,1669,193,208],"cards":[183,1597,206,44],"lang":[157,12,115,44],"start":[157,839,95,44]},"zh":{"ask":[276,246,119,44],"lesson":[16,725,94,92],"wudu":[118,725,94,92],"names":[219,725,94,92],"adhkar":[16,825,94,92],"quran":[118,825,94,92],"times":[321,825,94,92],"calendar":[16,925,94,92],"goals":[219,925,94,92],"asktile":[321,925,94,92],"mawaqif":[16,1043,398,73],"path":[16,1503,193,208],"cards":[201,1431,114,44],"lang":[173,12,83,44],"start":[174,839,62,44]},"sw":{"ask":[267,267,128,44],"lesson":[16,746,94,123],"wudu":[118,746,94,123],"names":[219,746,94,123],"adhkar":[16,877,94,105],"quran":[118,877,94,105],"times":[321,877,94,105],"calendar":[16,990,94,105],"goals":[219,990,94,105],"asktile":[321,990,94,105],"mawaqif":[16,1121,398,73],"path":[16,1580,193,208],"cards":[195,1509,140,44],"lang":[156,12,115,44],"start":[169,839,72,44]},"ha":{"ask":[232,275,163,44],"lesson":[16,754,94,105],"wudu":[118,754,94,105],"names":[219,754,94,105],"adhkar":[16,867,94,105],"quran":[118,867,94,105],"times":[321,867,94,105],"calendar":[16,980,94,92],"goals":[219,980,94,92],"asktile":[321,980,94,92],"mawaqif":[16,1098,398,73],"lang":[166,12,96,44],"start":[173,839,64,44]},"de":{"ask":[255,267,140,44],"lesson":[16,746,94,105],"wudu":[118,746,94,105],"names":[219,746,94,105],"adhkar":[16,859,94,92],"quran":[118,859,94,92],"times":[321,859,94,92],"calendar":[16,959,94,92],"goals":[219,959,94,92],"asktile":[321,959,94,92],"mawaqif":[16,1077,398,73],"path":[16,1564,193,208],"cards":[178,1492,171,44],"lang":[159,12,110,44],"start":[155,839,101,44]},"ps":{"ask":[35,246,160,44],"lesson":[321,725,94,92],"wudu":[219,725,94,92],"names":[118,725,94,92],"adhkar":[321,825,94,92],"quran":[219,825,94,92],"times":[16,825,94,92],"calendar":[321,925,94,92],"goals":[118,925,94,92],"asktile":[16,925,94,92],"mawaqif":[16,1043,398,73],"lang":[173,12,81,44],"start":[183,839,44,44]},"uz":{"ask":[237,275,158,44],"lesson":[16,754,94,123],"wudu":[118,754,94,123],"names":[219,754,94,123],"adhkar":[16,885,94,105],"quran":[118,885,94,105],"times":[321,885,94,105],"calendar":[16,998,94,105],"goals":[219,998,94,105],"asktile":[321,998,94,105],"mawaqif":[16,1129,398,73],"path":[16,1588,193,208],"cards":[189,1517,168,44],"lang":[164,12,100,44],"start":[150,839,111,44]},"bs":{"ask":[256,246,139,44],"lesson":[16,725,94,105],"wudu":[118,725,94,105],"names":[219,725,94,105],"adhkar":[16,838,94,105],"quran":[118,838,94,105],"times":[321,838,94,105],"calendar":[16,951,94,92],"goals":[219,951,94,92],"asktile":[321,951,94,92],"mawaqif":[16,1069,398,73],"path":[16,1529,193,208],"cards":[191,1457,153,44],"lang":[156,12,115,44],"start":[167,839,76,44]},"so":{"ask":[244,275,151,44],"lesson":[16,754,94,105],"wudu":[118,754,94,105],"names":[219,754,94,105],"adhkar":[16,867,94,105],"quran":[118,867,94,105],"times":[321,867,94,105],"calendar":[16,980,94,92],"goals":[219,980,94,92],"asktile":[321,980,94,92],"mawaqif":[16,1098,398,73],"lang":[156,12,117,44],"start":[166,839,79,44]},"am":{"ask":[264,246,131,44],"lesson":[16,725,94,105],"wudu":[118,725,94,105],"names":[219,725,94,105],"adhkar":[16,838,94,92],"quran":[118,838,94,92],"times":[321,838,94,92],"calendar":[16,938,94,92],"goals":[219,938,94,92],"asktile":[321,938,94,92],"mawaqif":[16,1056,398,73],"lang":[167,12,94,44],"start":[172,839,67,44]},"yo":{"ask":[260,275,135,44],"lesson":[16,754,94,105],"wudu":[118,754,94,105],"names":[219,754,94,105],"adhkar":[16,867,94,105],"quran":[118,867,94,105],"times":[321,867,94,105],"calendar":[16,980,94,105],"goals":[219,980,94,105],"asktile":[321,980,94,105],"mawaqif":[16,1111,398,73],"lang":[149,12,131,44],"start":[174,839,61,44]},"tl":{"ask":[209,296,186,44],"lesson":[16,775,94,105],"wudu":[118,775,94,105],"names":[219,775,94,105],"adhkar":[16,888,94,105],"quran":[118,888,94,105],"times":[321,888,94,105],"calendar":[16,1001,94,105],"goals":[219,1001,94,105],"asktile":[321,1001,94,105],"mawaqif":[16,1132,398,73],"path":[16,1619,193,208],"cards":[167,1547,202,44],"lang":[162,12,104,44],"start":[138,839,135,44]},"ta":{"ask":[206,296,189,44],"lesson":[16,775,94,123],"wudu":[118,775,94,123],"names":[219,775,94,123],"adhkar":[16,906,94,105],"quran":[118,906,94,105],"times":[321,906,94,105],"calendar":[16,1019,94,105],"goals":[219,1019,94,105],"asktile":[321,1019,94,105],"mawaqif":[16,1150,398,73],"lang":[171,12,87,44],"start":[149,839,112,44]},"ml":{"ask":[204,296,191,44],"lesson":[16,775,94,123],"wudu":[118,775,94,123],"names":[219,775,94,123],"adhkar":[16,906,94,105],"quran":[118,906,94,105],"times":[321,906,94,105],"calendar":[16,1019,94,105],"goals":[219,1019,94,105],"asktile":[321,1019,94,105],"mawaqif":[16,1150,398,73],"lang":[156,12,115,44],"start":[150,839,110,44]},"ku":{"ask":[35,246,128,44],"lesson":[321,725,94,92],"wudu":[219,725,94,92],"names":[118,725,94,92],"adhkar":[321,825,94,92],"quran":[219,825,94,92],"times":[16,825,94,92],"calendar":[321,925,94,92],"goals":[118,925,94,92],"asktile":[16,925,94,92],"mawaqif":[16,1043,398,73],"lang":[170,12,88,44],"start":[151,839,108,44]},"th":{"ask":[285,246,110,44],"lesson":[16,725,94,105],"wudu":[118,725,94,105],"names":[219,725,94,105],"adhkar":[16,838,94,92],"quran":[118,838,94,92],"times":[321,838,94,92],"calendar":[16,938,94,105],"goals":[219,938,94,105],"asktile":[321,938,94,105],"mawaqif":[16,1069,398,94],"path":[16,1550,193,208],"cards":[185,1478,143,44],"lang":[174,12,79,44],"start":[180,839,51,44]},"vi":{"ask":[276,246,119,44],"lesson":[16,725,94,105],"wudu":[118,725,94,105],"names":[219,725,94,105],"adhkar":[16,838,94,92],"quran":[118,838,94,92],"times":[321,838,94,92],"calendar":[16,938,94,105],"goals":[219,938,94,105],"asktile":[321,938,94,105],"mawaqif":[16,1069,398,73],"path":[16,1556,193,208],"cards":[182,1485,170,44],"lang":[153,12,122,44],"start":[155,839,100,44]},"ja":{"ask":[246,296,149,44],"lesson":[16,775,94,105],"wudu":[118,775,94,105],"names":[219,775,94,105],"adhkar":[16,888,94,92],"quran":[118,888,94,92],"times":[321,888,94,92],"calendar":[16,988,94,92],"goals":[219,988,94,92],"asktile":[321,988,94,92],"mawaqif":[16,1106,398,73],"path":[16,1683,193,208],"cards":[172,1612,171,44],"lang":[165,12,98,44],"start":[147,839,116,44]},"pt":{"ask":[228,296,167,44],"lesson":[16,801,94,105],"wudu":[118,801,94,105],"names":[219,801,94,105],"adhkar":[16,914,94,105],"quran":[118,914,94,105],"times":[321,914,94,105],"calendar":[16,1027,94,92],"goals":[219,1027,94,92],"asktile":[321,1027,94,92],"mawaqif":[16,1145,398,73],"path":[16,1739,193,208],"cards":[98,1668,234,44],"lang":[153,12,123,44],"start":[146,839,117,44]},"it":{"ask":[267,267,128,44],"lesson":[16,746,94,105],"wudu":[118,746,94,105],"names":[219,746,94,105],"adhkar":[16,859,94,105],"quran":[118,859,94,105],"times":[321,859,94,105],"calendar":[16,972,94,105],"goals":[219,972,94,105],"asktile":[321,972,94,105],"mawaqif":[16,1104,398,73],"path":[16,1681,193,208],"cards":[167,1609,213,44],"lang":[161,12,107,44],"start":[165,839,80,44]},"az":{"ask":[269,246,126,44],"lesson":[16,725,94,105],"wudu":[118,725,94,105],"names":[219,725,94,105],"adhkar":[16,838,94,105],"quran":[118,838,94,105],"times":[321,838,94,105],"calendar":[16,951,94,92],"goals":[219,951,94,92],"asktile":[321,951,94,92],"mawaqif":[16,1069,398,73],"path":[16,1592,193,208],"cards":[199,1521,133,44],"lang":[147,12,134,44],"start":[168,839,75,44]}};
var META = {"ar-ask":{"h":852,"top":"#c5daee"},"ar-lesson":{"h":852,"top":"#c5daee"},"ar-mushaf":{"h":852,"top":"#4f5457"},"ar-adhkar":{"h":852,"top":"#c6daee"},"ar-welcome":{"h":932,"top":"#c29c5c"},"ar-home":{"h":1886,"top":"#9bb6e4"},"ar-wudu":{"h":1150,"top":"#a0c1e8"},"ar-names":{"h":1500,"top":"#a0c1e8"},"ar-path":{"h":1300,"top":"#626f86"},"ar-lang":{"h":1300,"top":"#a0c1e8"},"ar-adhkar2":{"h":1086,"top":"#a0c1e8"},"ar-calendar":{"h":932,"top":"#a0c1e8"},"ar-goals":{"h":932,"top":"#a0c1e8"},"ar-times":{"h":1200,"top":"#a0c1e8"},"ar-nav":{"h":110,"top":"#f1efea"},"en-ask":{"h":852,"top":"#c6daee"},"en-lesson":{"h":852,"top":"#c5daee"},"en-mushaf":{"h":852,"top":"#4f5455"},"en-adhkar":{"h":852,"top":"#c6daee"},"en-welcome":{"h":932,"top":"#c29c5c"},"en-home":{"h":2010,"top":"#9bb6e4"},"en-wudu":{"h":1150,"top":"#a0c1e8"},"en-names":{"h":1500,"top":"#a0c1e8"},"en-path":{"h":1300,"top":"#626f86"},"en-lang":{"h":1300,"top":"#a0c1e8"},"en-adhkar2":{"h":1136,"top":"#a0c1e8"},"en-calendar":{"h":932,"top":"#a0c1e8"},"en-goals":{"h":932,"top":"#a0c1e8"},"en-times":{"h":1200,"top":"#a0c1e8"},"en-nav":{"h":110,"top":"#edebe6"},"fr-welcome":{"h":932,"top":"#c29c5c"},"fr-home":{"h":2080,"top":"#9bb6e4"},"fr-lesson":{"h":1200,"top":"#a0c1e8"},"fr-wudu":{"h":1150,"top":"#a0c1e8"},"fr-names":{"h":1500,"top":"#a0c1e8"},"fr-path":{"h":1300,"top":"#626f86"},"fr-lang":{"h":1300,"top":"#a0c1e8"},"fr-adhkar2":{"h":1150,"top":"#a0c1e8"},"fr-calendar":{"h":932,"top":"#a0c1e8"},"fr-goals":{"h":932,"top":"#a0c1e8"},"fr-times":{"h":1200,"top":"#a0c1e8"},"fr-nav":{"h":110,"top":"#eae7e2"},"ur-welcome":{"h":932,"top":"#c29c5c"},"ur-home":{"h":1962,"top":"#9bb6e4"},"ur-lesson":{"h":1200,"top":"#a0c1e8"},"ur-wudu":{"h":1150,"top":"#a0c1e8"},"ur-names":{"h":1500,"top":"#a0c1e8"},"ur-path":{"h":1300,"top":"#626f86"},"ur-lang":{"h":1300,"top":"#a0c1e8"},"ur-adhkar2":{"h":1086,"top":"#a0c1e8"},"ur-calendar":{"h":932,"top":"#a0c1e8"},"ur-goals":{"h":932,"top":"#a0c1e8"},"ur-times":{"h":1200,"top":"#a0c1e8"},"ur-nav":{"h":110,"top":"#edebe6"},"id-welcome":{"h":932,"top":"#c29c5c"},"id-home":{"h":2031,"top":"#9bb6e4"},"id-lesson":{"h":1200,"top":"#a0c1e8"},"id-wudu":{"h":1150,"top":"#a0c1e8"},"id-names":{"h":1500,"top":"#a0c1e8"},"id-path":{"h":1300,"top":"#626f86"},"id-lang":{"h":1300,"top":"#a0c1e8"},"id-adhkar2":{"h":1150,"top":"#a0c1e8"},"id-calendar":{"h":932,"top":"#a0c1e8"},"id-goals":{"h":932,"top":"#a0c1e8"},"id-times":{"h":1200,"top":"#a0c1e8"},"id-nav":{"h":110,"top":"#eae7e2"},"ms-welcome":{"h":932,"top":"#c29c5c"},"ms-home":{"h":2072,"top":"#9bb6e4"},"ms-lesson":{"h":1200,"top":"#a0c1e8"},"ms-wudu":{"h":1150,"top":"#a0c1e8"},"ms-names":{"h":1500,"top":"#a0c1e8"},"ms-path":{"h":1300,"top":"#626f86"},"ms-lang":{"h":1300,"top":"#a0c1e8"},"ms-adhkar2":{"h":1150,"top":"#a0c1e8"},"ms-calendar":{"h":932,"top":"#a0c1e8"},"ms-goals":{"h":932,"top":"#a0c1e8"},"ms-times":{"h":1200,"top":"#a0c1e8"},"ms-nav":{"h":110,"top":"#eae7e2"},"tr-welcome":{"h":932,"top":"#c29c5c"},"tr-home":{"h":1996,"top":"#9bb6e4"},"tr-lesson":{"h":1200,"top":"#a0c1e8"},"tr-wudu":{"h":1150,"top":"#a0c1e8"},"tr-names":{"h":1500,"top":"#a0c1e8"},"tr-path":{"h":1300,"top":"#626f86"},"tr-lang":{"h":1300,"top":"#a0c1e8"},"tr-adhkar2":{"h":1100,"top":"#a0c1e8"},"tr-calendar":{"h":932,"top":"#a0c1e8"},"tr-goals":{"h":932,"top":"#a0c1e8"},"tr-times":{"h":1200,"top":"#a0c1e8"},"tr-nav":{"h":110,"top":"#edebe6"},"es-welcome":{"h":932,"top":"#c29c5c"},"es-home":{"h":2059,"top":"#9bb6e4"},"es-lesson":{"h":1200,"top":"#a0c1e8"},"es-wudu":{"h":1150,"top":"#a0c1e8"},"es-names":{"h":1500,"top":"#a0c1e8"},"es-path":{"h":1300,"top":"#626f86"},"es-lang":{"h":1300,"top":"#a0c1e8"},"es-adhkar2":{"h":1136,"top":"#a0c1e8"},"es-calendar":{"h":932,"top":"#a0c1e8"},"es-goals":{"h":932,"top":"#a0c1e8"},"es-times":{"h":1200,"top":"#a0c1e8"},"es-nav":{"h":110,"top":"#eae7e2"},"bn-welcome":{"h":932,"top":"#c29c5c"},"bn-home":{"h":2011,"top":"#9bb6e4"},"bn-lesson":{"h":1200,"top":"#a0c1e8"},"bn-wudu":{"h":1150,"top":"#a0c1e8"},"bn-names":{"h":1500,"top":"#a0c1e8"},"bn-path":{"h":1300,"top":"#626f86"},"bn-lang":{"h":1300,"top":"#a0c1e8"},"bn-adhkar2":{"h":1086,"top":"#a0c1e8"},"bn-calendar":{"h":932,"top":"#a0c1e8"},"bn-goals":{"h":932,"top":"#a0c1e8"},"bn-times":{"h":1200,"top":"#a0c1e8"},"bn-nav":{"h":110,"top":"#eae7e2"},"hi-welcome":{"h":932,"top":"#c29c5c"},"hi-home":{"h":2079,"top":"#9bb6e4"},"hi-lesson":{"h":1200,"top":"#a0c1e8"},"hi-wudu":{"h":1150,"top":"#a0c1e8"},"hi-names":{"h":1500,"top":"#a0c1e8"},"hi-path":{"h":1300,"top":"#626f86"},"hi-lang":{"h":1300,"top":"#a0c1e8"},"hi-adhkar2":{"h":1086,"top":"#a0c1e8"},"hi-calendar":{"h":932,"top":"#a0c1e8"},"hi-goals":{"h":932,"top":"#a0c1e8"},"hi-times":{"h":1200,"top":"#a0c1e8"},"hi-nav":{"h":110,"top":"#edebe6"},"fa-welcome":{"h":932,"top":"#c29c5c"},"fa-home":{"h":2025,"top":"#9bb6e4"},"fa-lesson":{"h":1200,"top":"#a0c1e8"},"fa-wudu":{"h":1150,"top":"#a0c1e8"},"fa-names":{"h":1500,"top":"#a0c1e8"},"fa-path":{"h":1300,"top":"#626f86"},"fa-lang":{"h":1300,"top":"#a0c1e8"},"fa-adhkar2":{"h":1086,"top":"#a0c1e8"},"fa-calendar":{"h":932,"top":"#a0c1e8"},"fa-goals":{"h":932,"top":"#a0c1e8"},"fa-times":{"h":1200,"top":"#a0c1e8"},"fa-nav":{"h":110,"top":"#edebe6"},"ru-welcome":{"h":932,"top":"#c29c5c"},"ru-home":{"h":2156,"top":"#9bb6e4"},"ru-lesson":{"h":1200,"top":"#a0c1e8"},"ru-wudu":{"h":1150,"top":"#a0c1e8"},"ru-names":{"h":1500,"top":"#a0c1e8"},"ru-path":{"h":1300,"top":"#626f86"},"ru-lang":{"h":1300,"top":"#a0c1e8"},"ru-adhkar2":{"h":1150,"top":"#a0c1e8"},"ru-calendar":{"h":932,"top":"#a0c1e8"},"ru-goals":{"h":932,"top":"#a0c1e8"},"ru-times":{"h":1200,"top":"#a0c1e8"},"ru-nav":{"h":110,"top":"#eae7e2"},"zh-welcome":{"h":932,"top":"#c29c5c"},"zh-home":{"h":1969,"top":"#9bb6e4"},"zh-lesson":{"h":1200,"top":"#a0c1e8"},"zh-wudu":{"h":1150,"top":"#a0c1e8"},"zh-names":{"h":1500,"top":"#a0c1e8"},"zh-path":{"h":1300,"top":"#626f86"},"zh-lang":{"h":1300,"top":"#a0c1e8"},"zh-adhkar2":{"h":1086,"top":"#a0c1e8"},"zh-calendar":{"h":932,"top":"#a0c1e8"},"zh-goals":{"h":932,"top":"#a0c1e8"},"zh-times":{"h":1200,"top":"#a0c1e8"},"zh-nav":{"h":110,"top":"#f1efea"},"sw-welcome":{"h":932,"top":"#c29c5c"},"sw-home":{"h":2068,"top":"#9bb6e4"},"sw-lesson":{"h":1200,"top":"#a0c1e8"},"sw-wudu":{"h":1150,"top":"#a0c1e8"},"sw-names":{"h":1500,"top":"#a0c1e8"},"sw-path":{"h":1300,"top":"#626f86"},"sw-lang":{"h":1300,"top":"#a0c1e8"},"sw-adhkar2":{"h":1136,"top":"#a0c1e8"},"sw-calendar":{"h":932,"top":"#a0c1e8"},"sw-goals":{"h":932,"top":"#a0c1e8"},"sw-times":{"h":1200,"top":"#a0c1e8"},"sw-nav":{"h":110,"top":"#eae7e2"},"ha-welcome":{"h":932,"top":"#c29c5c"},"ha-home":{"h":1673,"top":"#9bb6e4"},"ha-lesson":{"h":1200,"top":"#a0c1e8"},"ha-wudu":{"h":1150,"top":"#a0c1e8"},"ha-names":{"h":1500,"top":"#a0c1e8"},"ha-lang":{"h":1300,"top":"#a0c1e8"},"ha-adhkar2":{"h":1086,"top":"#a0c1e8"},"ha-calendar":{"h":932,"top":"#a0c1e8"},"ha-goals":{"h":932,"top":"#a0c1e8"},"ha-times":{"h":1200,"top":"#a0c1e8"},"ha-nav":{"h":110,"top":"#eae7e2"},"de-welcome":{"h":932,"top":"#c29c5c"},"de-home":{"h":2031,"top":"#9bb6e4"},"de-lesson":{"h":1200,"top":"#a0c1e8"},"de-wudu":{"h":1150,"top":"#a0c1e8"},"de-names":{"h":1500,"top":"#a0c1e8"},"de-path":{"h":1300,"top":"#626f86"},"de-lang":{"h":1300,"top":"#a0c1e8"},"de-adhkar2":{"h":1150,"top":"#a0c1e8"},"de-calendar":{"h":932,"top":"#a0c1e8"},"de-goals":{"h":932,"top":"#a0c1e8"},"de-times":{"h":1200,"top":"#a0c1e8"},"de-nav":{"h":110,"top":"#eae7e2"},"ps-welcome":{"h":932,"top":"#c29c5c"},"ps-home":{"h":1597,"top":"#9bb6e4"},"ps-lesson":{"h":1200,"top":"#a0c1e8"},"ps-wudu":{"h":1150,"top":"#a0c1e8"},"ps-names":{"h":1500,"top":"#a0c1e8"},"ps-lang":{"h":1300,"top":"#a0c1e8"},"ps-adhkar2":{"h":1086,"top":"#a0c1e8"},"ps-calendar":{"h":932,"top":"#a0c1e8"},"ps-goals":{"h":932,"top":"#a0c1e8"},"ps-times":{"h":1200,"top":"#a0c1e8"},"ps-nav":{"h":110,"top":"#f1efea"},"uz-welcome":{"h":932,"top":"#c29c5c"},"uz-home":{"h":2076,"top":"#9bb6e4"},"uz-lesson":{"h":1200,"top":"#a0c1e8"},"uz-wudu":{"h":1150,"top":"#a0c1e8"},"uz-names":{"h":1500,"top":"#a0c1e8"},"uz-path":{"h":1300,"top":"#626f86"},"uz-lang":{"h":1300,"top":"#a0c1e8"},"uz-adhkar2":{"h":1178,"top":"#a0c1e8"},"uz-calendar":{"h":932,"top":"#a0c1e8"},"uz-goals":{"h":932,"top":"#a0c1e8"},"uz-times":{"h":1200,"top":"#a0c1e8"},"uz-nav":{"h":110,"top":"#eae7e2"},"bs-welcome":{"h":932,"top":"#c29c5c"},"bs-home":{"h":2016,"top":"#9bb6e4"},"bs-lesson":{"h":1200,"top":"#a0c1e8"},"bs-wudu":{"h":1150,"top":"#a0c1e8"},"bs-names":{"h":1500,"top":"#a0c1e8"},"bs-path":{"h":1300,"top":"#626f86"},"bs-lang":{"h":1300,"top":"#a0c1e8"},"bs-adhkar2":{"h":1150,"top":"#a0c1e8"},"bs-calendar":{"h":932,"top":"#a0c1e8"},"bs-goals":{"h":932,"top":"#a0c1e8"},"bs-times":{"h":1200,"top":"#a0c1e8"},"bs-nav":{"h":110,"top":"#edebe6"},"so-welcome":{"h":932,"top":"#c29c5c"},"so-home":{"h":1652,"top":"#9bb6e4"},"so-lesson":{"h":1200,"top":"#a0c1e8"},"so-wudu":{"h":1150,"top":"#a0c1e8"},"so-names":{"h":1500,"top":"#a0c1e8"},"so-lang":{"h":1300,"top":"#a0c1e8"},"so-adhkar2":{"h":1136,"top":"#a0c1e8"},"so-calendar":{"h":932,"top":"#a0c1e8"},"so-goals":{"h":932,"top":"#a0c1e8"},"so-times":{"h":1200,"top":"#a0c1e8"},"so-nav":{"h":110,"top":"#eae7e2"},"am-welcome":{"h":932,"top":"#c29c5c"},"am-home":{"h":1610,"top":"#9bb6e4"},"am-lesson":{"h":1200,"top":"#a0c1e8"},"am-wudu":{"h":1150,"top":"#a0c1e8"},"am-names":{"h":1500,"top":"#a0c1e8"},"am-lang":{"h":1300,"top":"#a0c1e8"},"am-adhkar2":{"h":1086,"top":"#a0c1e8"},"am-calendar":{"h":932,"top":"#a0c1e8"},"am-goals":{"h":932,"top":"#a0c1e8"},"am-times":{"h":1200,"top":"#a0c1e8"},"am-nav":{"h":110,"top":"#edebe6"},"yo-welcome":{"h":932,"top":"#c29c5c"},"yo-home":{"h":1686,"top":"#9bb6e4"},"yo-lesson":{"h":1200,"top":"#a0c1e8"},"yo-wudu":{"h":1150,"top":"#a0c1e8"},"yo-names":{"h":1500,"top":"#a0c1e8"},"yo-lang":{"h":1300,"top":"#a0c1e8"},"yo-adhkar2":{"h":1150,"top":"#a0c1e8"},"yo-calendar":{"h":932,"top":"#a0c1e8"},"yo-goals":{"h":932,"top":"#a0c1e8"},"yo-times":{"h":1200,"top":"#a0c1e8"},"yo-nav":{"h":110,"top":"#eae7e2"},"tl-welcome":{"h":932,"top":"#c29c5c"},"tl-home":{"h":2106,"top":"#9bb6e4"},"tl-lesson":{"h":1200,"top":"#a0c1e8"},"tl-wudu":{"h":1150,"top":"#a0c1e8"},"tl-names":{"h":1500,"top":"#a0c1e8"},"tl-path":{"h":1300,"top":"#626f86"},"tl-lang":{"h":1300,"top":"#a0c1e8"},"tl-adhkar2":{"h":1178,"top":"#a0c1e8"},"tl-calendar":{"h":932,"top":"#a0c1e8"},"tl-goals":{"h":932,"top":"#a0c1e8"},"tl-times":{"h":1200,"top":"#a0c1e8"},"tl-nav":{"h":110,"top":"#eae7e2"},"ta-welcome":{"h":932,"top":"#c29c5c"},"ta-home":{"h":1724,"top":"#9bb6e4"},"ta-lesson":{"h":1200,"top":"#a0c1e8"},"ta-wudu":{"h":1150,"top":"#a0c1e8"},"ta-names":{"h":1500,"top":"#a0c1e8"},"ta-lang":{"h":1300,"top":"#a0c1e8"},"ta-adhkar2":{"h":1136,"top":"#a0c1e8"},"ta-calendar":{"h":932,"top":"#a0c1e8"},"ta-goals":{"h":932,"top":"#a0c1e8"},"ta-times":{"h":1200,"top":"#a0c1e8"},"ta-nav":{"h":110,"top":"#eae7e2"},"ml-welcome":{"h":932,"top":"#c29c5c"},"ml-home":{"h":1724,"top":"#9bb6e4"},"ml-lesson":{"h":1200,"top":"#a0c1e8"},"ml-wudu":{"h":1150,"top":"#a0c1e8"},"ml-names":{"h":1500,"top":"#a0c1e8"},"ml-lang":{"h":1300,"top":"#a0c1e8"},"ml-adhkar2":{"h":1178,"top":"#a0c1e8"},"ml-calendar":{"h":932,"top":"#a0c1e8"},"ml-goals":{"h":932,"top":"#a0c1e8"},"ml-times":{"h":1200,"top":"#a0c1e8"},"ml-nav":{"h":110,"top":"#eae7e2"},"ku-welcome":{"h":932,"top":"#c29c5c"},"ku-home":{"h":1597,"top":"#9bb6e4"},"ku-lesson":{"h":1200,"top":"#a0c1e8"},"ku-wudu":{"h":1150,"top":"#a0c1e8"},"ku-names":{"h":1500,"top":"#a0c1e8"},"ku-lang":{"h":1300,"top":"#a0c1e8"},"ku-adhkar2":{"h":1086,"top":"#a0c1e8"},"ku-calendar":{"h":932,"top":"#a0c1e8"},"ku-goals":{"h":932,"top":"#a0c1e8"},"ku-times":{"h":1200,"top":"#a0c1e8"},"ku-nav":{"h":110,"top":"#f1efea"},"th-welcome":{"h":932,"top":"#c29c5c"},"th-home":{"h":2016,"top":"#9bb6e4"},"th-lesson":{"h":1200,"top":"#a0c1e8"},"th-wudu":{"h":1150,"top":"#a0c1e8"},"th-names":{"h":1500,"top":"#a0c1e8"},"th-path":{"h":1300,"top":"#626f86"},"th-lang":{"h":1300,"top":"#a0c1e8"},"th-adhkar2":{"h":1150,"top":"#a0c1e8"},"th-calendar":{"h":932,"top":"#a0c1e8"},"th-goals":{"h":932,"top":"#a0c1e8"},"th-times":{"h":1200,"top":"#a0c1e8"},"th-nav":{"h":110,"top":"#edebe6"},"vi-welcome":{"h":932,"top":"#c29c5c"},"vi-home":{"h":2023,"top":"#9bb6e4"},"vi-lesson":{"h":1200,"top":"#a0c1e8"},"vi-wudu":{"h":1150,"top":"#a0c1e8"},"vi-names":{"h":1500,"top":"#a0c1e8"},"vi-path":{"h":1300,"top":"#626f86"},"vi-lang":{"h":1300,"top":"#a0c1e8"},"vi-adhkar2":{"h":1136,"top":"#a0c1e8"},"vi-calendar":{"h":932,"top":"#a0c1e8"},"vi-goals":{"h":932,"top":"#a0c1e8"},"vi-times":{"h":1200,"top":"#a0c1e8"},"vi-nav":{"h":110,"top":"#edebe6"},"ja-welcome":{"h":932,"top":"#c29c5c"},"ja-home":{"h":2171,"top":"#9bb6e4"},"ja-lesson":{"h":1200,"top":"#a0c1e8"},"ja-wudu":{"h":1150,"top":"#a0c1e8"},"ja-names":{"h":1500,"top":"#a0c1e8"},"ja-path":{"h":1300,"top":"#626f86"},"ja-lang":{"h":1300,"top":"#a0c1e8"},"ja-adhkar2":{"h":1086,"top":"#a0c1e8"},"ja-calendar":{"h":932,"top":"#a0c1e8"},"ja-goals":{"h":932,"top":"#a0c1e8"},"ja-times":{"h":1200,"top":"#a0c1e8"},"ja-nav":{"h":110,"top":"#eae7e2"},"pt-welcome":{"h":932,"top":"#c29c5c"},"pt-home":{"h":2226,"top":"#9bb6e4"},"pt-lesson":{"h":1200,"top":"#a0c1e8"},"pt-wudu":{"h":1150,"top":"#a0c1e8"},"pt-names":{"h":1500,"top":"#a0c1e8"},"pt-path":{"h":1300,"top":"#626f86"},"pt-lang":{"h":1300,"top":"#a0c1e8"},"pt-adhkar2":{"h":1136,"top":"#a0c1e8"},"pt-calendar":{"h":932,"top":"#a0c1e8"},"pt-goals":{"h":932,"top":"#a0c1e8"},"pt-times":{"h":1200,"top":"#a0c1e8"},"pt-nav":{"h":110,"top":"#efede8"},"it-welcome":{"h":932,"top":"#c29c5c"},"it-home":{"h":2168,"top":"#9bb6e4"},"it-lesson":{"h":1200,"top":"#a0c1e8"},"it-wudu":{"h":1150,"top":"#a0c1e8"},"it-names":{"h":1500,"top":"#a0c1e8"},"it-path":{"h":1300,"top":"#626f86"},"it-lang":{"h":1300,"top":"#a0c1e8"},"it-adhkar2":{"h":1150,"top":"#a0c1e8"},"it-calendar":{"h":932,"top":"#a0c1e8"},"it-goals":{"h":932,"top":"#a0c1e8"},"it-times":{"h":1200,"top":"#a0c1e8"},"it-nav":{"h":110,"top":"#eae7e2"},"az-welcome":{"h":932,"top":"#c29c5c"},"az-home":{"h":2059,"top":"#9bb6e4"},"az-lesson":{"h":1200,"top":"#a0c1e8"},"az-wudu":{"h":1150,"top":"#a0c1e8"},"az-names":{"h":1500,"top":"#a0c1e8"},"az-path":{"h":1300,"top":"#626f86"},"az-lang":{"h":1300,"top":"#a0c1e8"},"az-adhkar2":{"h":1086,"top":"#a0c1e8"},"az-calendar":{"h":932,"top":"#a0c1e8"},"az-goals":{"h":932,"top":"#a0c1e8"},"az-times":{"h":1200,"top":"#a0c1e8"},"az-nav":{"h":110,"top":"#edebe6"}};
var SITE_URL = 'https://i-muslim-site.alkhammashtalal.workers.dev/';   /* shared links and the QR open this page: every phone finds its button here */
var WEB_URL = 'https://i-muslim-next.alkhammashtalal.workers.dev/';    /* the app itself in the browser, for phones that cannot install it */

/* ---------- copy: ar + en inline, every other language loaded from i18n/<code>.json ---------- */
var T = {ar: {"dir":"rtl","name":"العربية","title":"مسلم · تعلّم وتثقّف في الإسلام بلغتك","nav_tour":"جولة في التطبيق","nav_feat":"المزايا","nav_share":"شارك العلم","nav_src":"المصادر","nav_get":"حمّل التطبيق","h1":"تعلّم وتثقّف في الإسلام بلغتك،\nوكل نص بمصدره","lead":"اسأل وخذ الجواب من النصوص، واقرأ المصحف، وتعلّم الصلاة خطوة بخطوة، واعرف أسماء الله الحسنى. كل ذلك بلغتك، في تطبيق واحد هادئ.","as_small":"حمّله من","play":"بلاي ستور","play_state":"قيد الاختبار","p1":"بلا إعلانات","p2":"بلا حساب ولا تتبّع","p3":"مجاني بالكامل","hint_start":"اضغط «ابدأ»","start_tour":"ابدأ الجولة","hint_tap":"اضغط الشاشة للمتابعة","next":"التالي","again":"من البداية","feat_h":"كل يومك في مكان واحد","feat_p":"اضغط أي ميزة لتراها تعمل في الجولة.","see":"شاهدها في الجولة","step":"الخطوة {n} من {t}","share_h":"شارك العلم","share_p":"آية، أو حديث، أو اسم من أسماء الله، أو قول من أقوال السلف، في بطاقات تختار تصميمها. احفظها صورًا وانشرها حيث تحب.","designs":"{n} تصميمًا، ولكل تصميم خطه وألوانه","wa":"شاركهم الأجر عبر واتساب","wa_text":"تطبيق «مسلم»: القرآن والأذكار والحديث وأسماء الله الحسنى، بلغتك وكل نص بمصدره. مجاني وبلا إعلانات.","src_h":"كل نص بمصدره","src_p":"لا نكتب آية ولا حديثًا من الذاكرة. كل نص من مصدره المنشور، ومعه رابطه، لتتحقق بنفسك.","vow_h":"هادئ، وأمين، ولك وحدك","vow_p":"التطبيق صُنع ليخدمك، لا ليشغلك.","lang_h":"التطبيق يتكلم لغتك","lang_p":"الواجهة والشرح والتفسير بلغتك، بخطها وأرقامها. والآية تبقى بنصها العربي ومعها معناها.","get_h":"حمّل «مسلم»","get_p":"مجاني، بلا إعلانات، بلا حساب. امسح الرمز بكاميرا جوالك أو اضغط الزر.","qr":"امسح الرمز","f_priv":"الخصوصية","f_sup":"الدعم","lang_choose":"لغة الموقع","sources":["مجمع الملك فهد لطباعة المصحف الشريف","المصحف الإلكتروني بجامعة الملك سعود","موسوعة القرآن الكريم المترجمة","موسوعة الأحاديث النبوية المترجمة","دار الإسلام","المكتبة الشاملة"],"vows":{"ad":["بلا إعلانات","لا يقاطعك إعلان، ولا يُباع انتباهك."],"acc":["بلا حساب","تفتح التطبيق وتبدأ. لا بريد ولا كلمة مرور."],"dev":["بياناتك على جهازك","أهدافك وحفظك على جهازك، ولا تصلنا."],"sch":["ليس مفتيًا","مساعد معرفي مقيّد بالمصادر، ويحيلك إلى أهل العلم فيما يحتاج إلى فتوى."]},"ch":{"start":"البداية","ask":"اسأل","prayer":"الصلاة","quran":"القرآن","names":"هو الله","adhkar":"الأذكار","day":"يومك وحفظك","new":"جديد على الإسلام","share":"شارك العلم","lang":"بلغتك","get":"حمّل"},"steps":{"start":["يفتح بلغتك","أول شاشة لوحة هادئة، وزر لغتك في أعلاها. اختر لغتك واضغط «ابدأ»، ويتذكّر التطبيق اختيارك.","لا تسجيل ولا حساب. تبدأ مباشرة."],"home":["يومك في صفحة واحدة","سماء تتبع وقت يومك، وبطاقة التاريخ الهجري، وسؤال تبدأ به، واختصارات لكل ما تحتاجه. رتّبها كما تحب.","كل شيء على بُعد لمسة من الصفحة الرئيسية."],"ask":["اسأل، والجواب من النصوص","اكتب سؤالك أو قله بصوتك وبلغتك. يأتيك الجواب من القرآن والسنة بنصه ومصدره ورابطه، مع درجة الحديث.","جواب تتحقق منه بنفسك، لا كلام بلا مصدر."],"lesson":["علّمني الصلاة","درس خطوة بخطوة مع مجسّم بلا ملامح على سجادته: القيام، والركوع، والسجود. ولكل خطوة ما تقوله ودليلها.","تتعلّم الصلاة كاملة وأنت تراها أمامك."],"wudu":["علّمني الوضوء","الوضوء بترتيبه، خطوة بعد خطوة، ولكل خطوة دليلها من القرآن والسنة. تمضي فيه على مهلك.","تعرف ماذا تفعل، ولماذا تفعله."],"times":["الأذان والمواقيت","مواقيت مدينتك بطريقة بلدك، والأذان كاملًا بصوت مؤذن، وتحت كل صلاة سننها وعدد ركعاتها.","لا تفوتك صلاة، وتعرف سننها في مكان واحد."],"mushaf":["المصحف","صفحات مصحف المدينة كما طُبعت، واضغط أي كلمة لترى أحكام تجويدها ملوّنة، والتفسير والمعنى بلغتك.","تقرأ وتتعلّم التجويد في الصفحة نفسها."],"names":["هو الله","تسعة وتسعون اسمًا من أسماء الله الحسنى، جمعها الشيخ ابن عثيمين بالتتبّع من القرآن والسنة، ولكل اسم دليله وشرحه.","تعرف ربك باسم جديد كل يوم."],"adhkar":["الأذكار","أذكار الصباح والمساء بنصها، ومعها درجة الحديث ومن رواه، والحديث كاملًا لمن أراد.","تذكر الله بما ثبت، وتعرف دليله."],"mawaqif":["ذكر لكل موقف","السفر، والمطر، والطعام، والمسجد، وعيادة المريض… ذكر كل موقف بضغطة واحدة.","تجد الذكر المناسب في لحظته."],"calendar":["التقويم الهجري","تقويم أم القرى، وعليه الأيام التي يُستحب صيامها، وتذكير هادئ قبلها مع دليلها.","لا تفوتك الأيام الفاضلة."],"goals":["يومك وحفظك","صلواتك الخمس، وخطة حفظ القرآن ومراجعته، وختمتك. أهداف تختارها أنت، وتبقى على جهازك فقط.","عبادة منتظمة بلا ضغط ولا مقارنة."],"path":["جديد على الإسلام؟","مسار من عشر خطوات بلغتك: الإسلام، ومن هو الله، وأركان الإيمان والإسلام، والطهارة، والصلاة… خطوة بسؤالها وجوابها.","بداية واضحة لمن يتعرّف على الإسلام."],"cards":["شارك العلم","اختر قولًا أو آية أو حديثًا، ثم اختر تصميمه. تتحول البطاقات أمامك، فتحفظها كلها أو تشاركها.","تنشر الخير بصورة تليق به."],"lang":["بلغتك","اختر لغتك من القائمة، فيتحول التطبيق كله: الواجهة، والشرح، والتفسير، والأرقام. وكل لغة يظهر عندها ما يتوفر لها.","لا حاجز لغة بينك وبين دينك."],"end":["ابدأ يومك مع «مسلم»","هذه جولة سريعة، وفي التطبيق أكثر: المسبحة، والقبلة، والمساجد القريبة، والمكتبة، وكتب العقيدة.","مجاني، بلا إعلانات، بلا حساب."]},"feats":{"ask":["اسأل","سؤالك بلغتك، والجواب بمصدره"],"lesson":["علّمني الصلاة","درس ثلاثي الأبعاد خطوة بخطوة"],"wudu":["علّمني الوضوء","كل خطوة بدليلها"],"times":["الأذان والمواقيت","الأذان كاملًا وسنن كل صلاة"],"mushaf":["المصحف","صفحات مصحف المدينة والتجويد"],"names":["هو الله","الأسماء الحسنى بأدلتها وشرحها"],"adhkar":["الأذكار","بنصها ودرجتها ومصدرها"],"mawaqif":["ذكر لكل موقف","السفر والمطر والطعام وغيرها"],"calendar":["التقويم الهجري","أيام الصيام المستحبة بدليلها"],"goals":["يومك وحفظك","صلواتك وحفظك وختمتك"],"path":["جديد على الإسلام","عشر خطوات بلغتك"],"cards":["شارك العلم","بطاقات جميلة تنشرها"]},"d":{"madinah":"المسجد النبوي","andalus":"الأندلس","roshan":"الروشان","oasis":"الواحة","nastaliq":"النستعليق","manuscript":"المخطوطة","tadhhib":"تذهيب","goldleaf":"ورق الذهب","iznik":"إزنيق","zellige":"الزليج","mamluk":"النجمة المملوكية","kufic":"الكوفي","mihrab":"المحراب","tashjir":"تشجير","geometry":"الهندسة","night":"الليل","marble":"الرخام","ruqaa":"الرقعة","paper":"الورق","desert":"الصحراء","dawn":"الفجر","simple":"البسيط"},"live_h":"شارك العلم","live_s":"انشرها","live_save":"احفظ الكل","live_share":"شارك","live_pick":"اختر تصميمك","lang_search":"ابحث عن لغتك","lang_ai":"ترجمة آلية","ai_note":"هذه الصفحة مترجمة آليًا إلى لغتك.","lang_full":"كاملة","web":"افتحه على الويب","web_small":"بلا تحميل، على أي جوال","as_for":"للآيفون","web_ad_h":"بلا تحميل؟ افتحه من المتصفح","web_times":"المواقيت والقبلة والمساجد","web_ad_tail":"كلها تعمل من المتصفح بلغتك، ويمكنك إضافته لشاشة جوالك مثل أي تطبيق.","web_ad_not":"ويبقى للتطبيق المحمّل وحده: الأذان بصوت المؤذن، وتذكير الأذكار والصيام، وويدجت الشاشة الرئيسية."}, en: {"dir":"ltr","name":"English","title":"Muslim · Learn and explore Islam in your language","nav_tour":"App tour","nav_feat":"Features","nav_share":"Share knowledge","nav_src":"Sources","nav_get":"Get the app","h1":"Learn and explore Islam in your language.\nEvery text from its source.","lead":"Ask and get answers from the texts, read the Quran, learn the prayer step by step, and come to know the Names of Allah. All in your language, in one calm app.","as_small":"Download on the","play":"Play Store","play_state":"In testing","p1":"No ads","p2":"No account, no tracking","p3":"Completely free","hint_start":"Tap “Start”","start_tour":"Take the tour","hint_tap":"Tap the screen to continue","next":"Next","again":"Start over","feat_h":"Your whole day in one place","feat_p":"Tap any feature to see it working in the tour.","see":"See it in the tour","step":"Step {n} of {t}","share_h":"Share knowledge","share_p":"An ayah, a hadith, a Name of Allah or a saying of the Salaf, on cards in the design you choose. Save them as images and share them anywhere.","designs":"{n} designs, each with its own script and colours","wa":"Share the reward on WhatsApp","wa_text":"The “Muslim” app: Quran, adhkar, hadith and the Names of Allah, in your language and every text from its source. Free, with no ads.","src_h":"Every text from its source","src_p":"We never write an ayah or a hadith from memory. Every text comes from its published source, with its link, so you can check it yourself.","vow_h":"Calm, trustworthy, and yours","vow_p":"Made to serve you, not to keep you busy.","lang_h":"The app speaks your language","lang_p":"The interface, explanations and tafsir in your language, with its own script and numerals. The ayah stays in its Arabic text, with its meaning beside it.","get_h":"Get “Muslim”","get_p":"Free, no ads, no account. Scan the code with your phone camera, or tap the button.","qr":"Scan the code","f_priv":"Privacy","f_sup":"Support","lang_choose":"Site language","sources":["King Fahd Glorious Quran Printing Complex","King Saud University Electronic Mushaf","QuranEnc: Translated Quran Encyclopedia","HadeethEnc: Translated Hadith Encyclopedia","IslamHouse","Al-Maktaba Al-Shamela"],"vows":{"ad":["No ads","Nothing interrupts you, and your attention is not for sale."],"acc":["No account","Open the app and begin. No email, no password."],"dev":["Your data stays on your phone","Your goals and memorisation stay on your device and never reach us."],"sch":["Not a mufti","A knowledge assistant bound to its sources, pointing you to scholars when a fatwa is needed."]},"ch":{"start":"Start","ask":"Ask","prayer":"Prayer","quran":"Quran","names":"He is Allah","adhkar":"Adhkar","day":"Your day","new":"New to Islam","share":"Share","lang":"Languages","get":"Get it"},"steps":{"start":["Opens in your language","The first screen is a calm painting with your language at the top. Choose it and tap “Start”. The app remembers your choice.","No sign-up, no account. You begin right away."],"home":["Your day on one page","A sky that follows your time of day, the Hijri date card, a question to start with, and shortcuts to everything. Arrange them as you like.","Everything is one tap from home."],"ask":["Ask, and the answer comes from the texts","Type your question or say it, in your language. The answer comes from the Quran and Sunnah with the text, its source and link, and the hadith grade.","An answer you can check yourself, never words without a source."],"lesson":["Teach me the prayer","A step-by-step lesson with a faceless figure on a prayer mat: standing, bowing, prostrating. Each step shows what to say and its evidence.","Learn the whole prayer while you watch it."],"wudu":["Teach me ablution","Wudu in order, step after step, each with its evidence from the Quran and Sunnah. Go at your own pace.","Know what to do, and why."],"times":["Adhan and prayer times","Prayer times for your city by your country’s method, the full adhan in a muezzin’s voice, and each prayer’s sunnah rak‘ahs beneath it.","Never miss a prayer, and know its sunnah in one place."],"mushaf":["The Mushaf","The Madinah Mushaf pages as printed. Tap any word to see its tajweed rules in colour, with tafsir and meaning in your language.","Read and learn tajweed on the same page."],"names":["He is Allah","Ninety-nine Names of Allah, gathered by Shaykh Ibn ‘Uthaymin from the Quran and Sunnah, each with its evidence and explanation.","Come to know your Lord by a new Name each day."],"adhkar":["Adhkar","Morning and evening adhkar with their text, the hadith grade and who narrated it, and the full hadith for those who want it.","Remember Allah with what is authentic, and know its evidence."],"mawaqif":["A dhikr for every moment","Travel, rain, food, the mosque, visiting the sick… the dhikr for each moment in one tap.","The right dhikr, right when you need it."],"calendar":["Hijri calendar","The Umm al-Qura calendar, marked with the days it is recommended to fast, and a gentle reminder the day before, with its evidence.","Never miss the virtuous days."],"goals":["Your day and your hifz","Your five prayers, a Quran memorisation and review plan, and your khatma. Goals you choose, kept on your phone only.","Steady worship, with no pressure and no comparison."],"path":["New to Islam?","A ten-step path in your language: Islam, who Allah is, the pillars of faith and Islam, purification, prayer… each step a question with its answer.","A clear beginning for anyone discovering Islam."],"cards":["Share knowledge","Pick a saying, an ayah or a hadith, then pick its design. The cards transform in front of you; save them all or share them.","Spread good in a form worthy of it."],"lang":["In your language","Choose your language from the list and the whole app changes: interface, explanations, tafsir and numerals. Each language shows what is available for it.","No language barrier between you and your faith."],"end":["Start your day with “Muslim”","This was a quick tour. The app has more: tasbih, qibla, nearby mosques, the library and books of creed.","Free, no ads, no account."]},"feats":{"ask":["Ask","Your question, answered with sources"],"lesson":["Teach me the prayer","A 3D lesson, step by step"],"wudu":["Teach me ablution","Every step with its evidence"],"times":["Adhan and times","Full adhan and each prayer’s sunnah"],"mushaf":["The Mushaf","Madinah Mushaf pages and tajweed"],"names":["He is Allah","The Names with evidence and meaning"],"adhkar":["Adhkar","With text, grade and source"],"mawaqif":["A dhikr for every moment","Travel, rain, food and more"],"calendar":["Hijri calendar","Recommended fasts with evidence"],"goals":["Your day and hifz","Prayers, memorisation, khatma"],"path":["New to Islam","Ten steps in your language"],"cards":["Share knowledge","Beautiful cards to spread"]},"d":{"madinah":"The Prophet’s Mosque","andalus":"Andalus","roshan":"Roshan","oasis":"Oasis","nastaliq":"Nastaliq","manuscript":"Manuscript","tadhhib":"Tadhhib","goldleaf":"Gold leaf","iznik":"Iznik","zellige":"Zellige","mamluk":"Mamluk star","kufic":"Kufic","mihrab":"Mihrab","tashjir":"Tashjir","geometry":"Geometry","night":"Night","marble":"Marble","ruqaa":"Ruq‘a","paper":"Paper","desert":"Desert","dawn":"Dawn","simple":"Simple"},"live_h":"Share knowledge","live_s":"Spread it","live_save":"Save all","live_share":"Share","live_pick":"Choose your design","lang_search":"Search for your language","lang_ai":"Machine translation","ai_note":"This page is machine-translated into your language.","lang_full":"Complete","fallback_note":"This page isn’t available in your language yet, so it is shown in English.","web":"Open on the web","web_small":"No download, any phone","as_for":"For iPhone","web_ad_h":"No download? Open it in your browser","web_times":"Prayer times, qibla and mosques","web_ad_tail":"All of it works in your browser, in your language, and you can add it to your home screen like any app.","web_ad_not":"Only in the installed app: the adhan in the muezzin’s voice, adhkar and fasting reminders, and home-screen widgets."}};
var FULL = ["ar", "en", "ur", "id", "ms", "tr", "fr", "es", "bn", "hi", "fa", "ru", "zh", "sw", "ha", "de", "ps", "uz", "bs", "so", "am", "yo", "tl", "ta", "ml", "ku", "th", "vi", "ja", "pt", "it", "az"];          /* languages with a complete, reviewed site translation */
var AI_URL = window.MUSLIM_I18N_AI || 'i18n/ai/';   /* machine-translated copies, generated once per language */
var SRC_URLS = ['qurancomplex.gov.sa', 'quran.ksu.edu.sa', 'quranenc.com', 'hadeethenc.com', 'islamhouse.com', 'shamela.ws'];
var FEAT_ORDER = ['ask', 'lesson', 'wudu', 'times', 'mushaf', 'names', 'adhkar', 'mawaqif', 'calendar', 'goals', 'path', 'cards'];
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
var DESIGNS = ['madinah','andalus','roshan','oasis','nastaliq','manuscript','tadhhib','goldleaf','iznik','zellige','mamluk','kufic','mihrab','tashjir','geometry','night','marble','ruqaa','paper','desert','dawn','simple'];


/* tour: from = home shortcut tapped to open it; scr = screen image */
var STEPS = [
  {id:'start', ch:'start', scr:'welcome', full:true},
  {id:'home', ch:'start', scr:'home', nav:true},
  {id:'ask', ch:'ask', from:'ask', scr:'ask'},
  {id:'lesson', ch:'prayer', from:'lesson', scr:'lesson'},
  {id:'wudu', ch:'prayer', from:'wudu', scr:'wudu'},
  {id:'times', ch:'prayer', from:'times', scr:'times'},
  {id:'mushaf', ch:'quran', from:'quran', scr:'mushaf'},
  {id:'names', ch:'names', from:'names', scr:'names'},
  {id:'adhkar', ch:'adhkar', from:'adhkar', scr:'adhkar'},
  {id:'mawaqif', ch:'adhkar', from:'mawaqif', scr:'adhkar2'},
  {id:'calendar', ch:'day', from:'calendar', scr:'calendar'},
  {id:'goals', ch:'day', from:'goals', scr:'goals'},
  {id:'path', ch:'new', from:'path', scr:'path'},
  {id:'cards', ch:'share', from:'cards', live:true},
  {id:'lang', ch:'lang', from:'lang', scr:'lang'},
  {id:'end', ch:'get', scr:'home', nav:true}
];
var VIEW = 932 - 54;

var L = 'ar', saved = null, aiShown = false, SHOW = {};
function TL() { return SHOW[L] || L; }   /* the language whose text is on the page */
try { saved = localStorage.getItem('muslim-site-lang'); } catch (e) {}
function detect() {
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
  cards: '<rect x="7.5" y="5" width="9" height="12.5" rx="1.2"/><path d="M6 7.6l-2.3.9 3.6 9.4 3.5-1.3M18 7.6l2.3.9-3.6 9.4-3.5-1.3"/>'
};
function icon(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + IC[k] + '</svg>'; }
var STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><use href="#khatam"/></svg>';
/* screens: the visitor's language when the app has it, otherwise English */
function sl(name) { var s = TL(); if (META[s + '-' + name]) return s; var fb = RTL[s] ? 'ar' : 'en'; return META[fb + '-' + name] ? fb : 'ar'; }
function img(name) { return 'img/s/' + sl(name) + '-' + name + '.webp'; }
function meta(name) { return META[sl(name) + '-' + name] || {h: 932, top: '#ffffff'}; }
function box(key) { var b = BOX[sl(key === 'start' ? 'welcome' : 'home')]; return b && b[key]; }
function wait(ms) { return new Promise(function (r) { setTimeout(r, reduce ? Math.min(ms, 60) : ms); }); }

/* preload screens for the current language */
function preload() {
  STEPS.forEach(function (s) { if (s.scr) { var i = new Image(); i.src = img(s.scr); } });
  var n = new Image(); n.src = img('nav');
}

/* ---------- phone rendering ---------- */
var page = $('page'), sbar = $('sbar'), tap = $('tap'), finger = $('finger'), hint = $('hint');

function makeLayer(step) {
  var d = document.createElement('div'); d.className = 'layer';
  if (step.live) { d.appendChild(liveScreen()); d._h = VIEW; return d; }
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
  stopLive();
  if (!old || reduce || dir === 0) { if (old) old.remove(); if (step.live) startLive(); return Promise.resolve(lay); }
  var rtl = document.documentElement.dir === 'rtl', sign = (dir > 0 ? 1 : -1) * (rtl ? -1 : 1);
  lay.style.transform = 'translateX(' + (sign * 100) + '%)';
  lay.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)';
  old.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1), opacity .5s';
  requestAnimationFrame(function () { requestAnimationFrame(function () {
    lay.style.transform = 'none'; old.style.transform = 'translateX(' + (-sign * 30) + '%)'; old.style.opacity = '.4';
  }); });
  return wait(520).then(function () { old.remove(); lay.style.transition = ''; if (step.live) startLive(); return lay; });
}
function showTap(box, layer, press) {
  var y0 = layer && layer._y || 0, off = layer && layer._full ? 0 : 54;
  var pad = 4;
  tap.style.left = (box[0] - pad) + 'px'; tap.style.top = (box[1] - y0 + off - pad) + 'px';
  tap.style.width = (box[2] + pad * 2) + 'px'; tap.style.height = (box[3] + pad * 2) + 'px';
  tap.className = 'tap on' + (press ? ' press' : '');
}
function hideTap() { tap.className = 'tap'; finger.style.opacity = 0; }
function fingerTo(box, layer) {
  var y0 = layer._y || 0, off = layer._full ? 0 : 54;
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
function fanHTML(d) {
  return [3, 2, 1].map(function (n) { return '<div class="c"><img src="img/cards/' + d + '-' + n + '.webp" alt="" loading="lazy"></div>'; }).join('');
}
function miniHTML(d) {
  return '<span class="mini"><img src="img/cards/' + d + '-2.webp" alt=""><img src="img/cards/' + d + '-3.webp" alt=""><img src="img/cards/' + d + '-1.webp" alt=""></span>';
}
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
  fan.classList.add('flip');
  setTimeout(function () { fan.innerHTML = fanHTML(DESIGNS[i]); fan.offsetWidth; fan.classList.remove('flip'); }, 260);
  strip.querySelectorAll('button').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
  var b = strip.children[i]; if (b) strip.scrollLeft = b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2;
}
function startLive() { stopLive(); if (reduce) return; liveTimer = setInterval(function () { liveSet((liveIdx + 1) % DESIGNS.length); }, 1700); }
function stopLive() { clearInterval(liveTimer); liveTimer = null; }

/* ---------- tour control ---------- */
function homeLayer() { var l = page.querySelector('.layer'); return l; }
async function go(i, dir) {
  if (busy || i < 0 || i >= STEPS.length) return;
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
      var want = b[1] + b[3] / 2 - VIEW * 0.45;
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
  if (lay && lay._img) setScroll(lay, 0, 0);
  var sm = tourScroll(lay, step);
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
function renderPanel() {
  var step = STEPS[cur], c = t('steps')[step.id];
  $('stepLine').textContent = t('step').replace('{n}', num(cur + 1)).replace('{t}', num(STEPS.length));
  $('pTitle').textContent = c[0]; $('pText').textContent = c[1]; $('pGain').querySelector('span').textContent = c[2];
  $('nextLbl').textContent = cur === STEPS.length - 1 ? t('again') : t('next');
  $('prev').disabled = cur === 0; $('prev').style.opacity = cur === 0 ? .4 : 1;
  $('prog').innerHTML = STEPS.map(function (s, k) { return '<i class="' + (k < cur ? 'done' : k === cur ? 'cur' : '') + '"></i>'; }).join('');
  $('prog').classList.toggle('paused', !playing);
  var chs = [], seen = {};
  STEPS.forEach(function (s, k) { if (!seen[s.ch]) { seen[s.ch] = 1; chs.push([s.ch, k]); } });
  $('chaps').innerHTML = chs.map(function (x) { return '<button type="button" data-k="' + x[1] + '" aria-current="' + (x[0] === step.ch) + '">' + esc(t('ch')[x[0]]) + '</button>'; }).join('');
}

/* ---------- static sections ---------- */
var VOW_IC = {
  ad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 20L20 4"/></svg>',
  acc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  dev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10 6h4M9 15l2 2 4-4"/></svg>',
  sch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5.5C6 4.5 9 4.5 12 6c3-1.5 6-1.5 8-.5v13c-2-1-5-1-8 .5-3-1.5-6-1.5-8-.5z"/><path d="M12 6v13.5"/></svg>'
};
var design = 0;
function applyFonts() {
  var s = TL(), w = world(s) || world('en'), sc = w[3], root = document.documentElement.style;
  if (s === 'ar' || s === 'en' || sc === 'arab' || sc === 'latn') { root.removeProperty('--serif'); root.removeProperty('--sans'); return; }
  var f = FONTS[sc] || FONTS.latn;   /* named only: the phone's own copy is used if it has one; nothing is fetched */
  root.setProperty('--serif', "'" + f[1] + "'," + "Amiri,AmiriL,serif");
  root.setProperty('--sans', "'" + f[0] + "',Plex,system-ui,sans-serif");
}
function renderDialog(q) {
  q = (q || '').trim().toLowerCase();
  var list = WORLD.filter(function (w) { return !q || (w[1] + ' ' + w[2] + ' ' + w[0]).toLowerCase().indexOf(q) >= 0; });
  list.sort(function (a, b) { return (isFull(b[0]) - isFull(a[0])); });
  $('dlgL').innerHTML = list.map(function (w) {
    return '<button type="button" data-l="' + w[0] + '" aria-current="' + (w[0] === L) + '"><span dir="auto">' + esc(w[1]) + '</span><small>' + esc(w[2]) + (isFull(w[0]) ? '' : ' · ' + esc(t('lang_ai'))) + '</small></button>';
  }).join('') || '<p class="dlg-empty">—</p>';
}
function renderStatic() {
  var s = TL(), fb = s !== L, dir = RTL[s] ? 'rtl' : 'ltr';
  document.title = t('title');
  document.documentElement.lang = s; document.documentElement.dir = dir;
  applyFonts();
  document.querySelectorAll('[data-t]').forEach(function (el) { var v = t(el.getAttribute('data-t')); if (typeof v === 'string') el.textContent = v; });
  $('langName').textContent = (world(L) || world('en'))[1];
  var F = t('feats');
  $('feats').innerHTML = FEAT_ORDER.map(function (k) {
    var f = F[k] || T.en.feats[k];
    return '<button class="entry" type="button" data-step="' + k + '"><span class="ic">' + icon(k) + '</span><b>' + esc(f[0]) + '</b><span>' + esc(f[1]) + '</span><em>' + esc(t('see')) + '</em></button>';
  }).join('');
  $('vowline').innerHTML = ['p1', 'p2', 'p3'].map(function (k) { return '<li>' + STAR + esc(t(k)) + '</li>'; }).join('');
  var S = t('sources');
  $('ledger').innerHTML = SRC_URLS.map(function (u, i) { return '<li>' + STAR + '<div><b>' + esc(S[i]) + '</b><a href="https://' + u + '" rel="noopener">' + u + '</a></div></li>'; }).join('');
  var V = t('vows');
  $('vowList').innerHTML = VOW_ORDER.map(function (k) { return '<li>' + VOW_IC[k] + '<div><b>' + esc(V[k][0]) + '</b><span>' + esc(V[k][1]) + '</span></div></li>'; }).join('');
  $('chipsL').innerHTML = FULL.map(function (c) { return '<span' + (c === L ? ' class="cur"' : '') + ' dir="auto" lang="' + c + '">' + esc(world(c)[1]) + '</span>'; }).join('');
  $('pick').innerHTML = DESIGNS.map(function (d, i) { return '<button type="button" data-d="' + i + '" aria-pressed="' + (i === design) + '">' + miniHTML(d) + '<span>' + esc(t('d')[d]) + '</span></button>'; }).join('');
  $('getArt').src = img('welcome');
  $('dCount').textContent = t('designs').replace('{n}', num(DESIGNS.length));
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
}
var bigTimer = null;
function setDesign(i, instant) {
  design = i;
  var fan = $('bigFan');
  var put = function () { fan.innerHTML = fanHTML(DESIGNS[i]); $('dName').textContent = t('d')[DESIGNS[i]]; };
  if (instant) put(); else { fan.classList.add('flip'); setTimeout(function () { put(); fan.offsetWidth; fan.classList.remove('flip'); }, 280); }
  var st = $('pick'), sel = st.children[i];
  st.querySelectorAll('button').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
  if (sel && !instant) { var to = sel.offsetLeft - (st.clientWidth - sel.offsetWidth) / 2; st.scrollTo({left: to, behavior: reduce ? 'auto' : 'smooth'}); }
}

function load(code) {
  if (T[code]) return Promise.resolve(code);
  var url = isFull(code) ? 'i18n/' + code + '.json' : AI_URL + code + '.json';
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
  var k = STEPS.findIndex(function (s) { return s.id === b.getAttribute('data-step'); });
  var mobile = innerWidth <= 920;
  if (mobile) $('phone').scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'center'});
  else scrollTo({top: 0, behavior: reduce ? 'auto' : 'smooth'});
  if (playing) setPlay(false);
  setTimeout(function () { if (cur !== k) go(k, STEPS[k].from ? 1 : undefined); }, reduce ? 0 : 750);
});
$('pick').addEventListener('click', function (e) { var b = e.target.closest('button[data-d]'); if (b) { clearInterval(bigTimer); setDesign(+b.getAttribute('data-d')); } });
$('langBtn').addEventListener('click', function () { var d = $('langDlg'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); });
$('dlgX').addEventListener('click', function () { $('langDlg').close(); });
$('dlgL').addEventListener('click', function (e) { var b = e.target.closest('button[data-l]'); if (!b) return; $('langDlg').close(); if (b.getAttribute('data-l') !== L) setLang(b.getAttribute('data-l'), true); });
$('dlgQ').addEventListener('input', function () { renderDialog(this.value); });
document.addEventListener('keydown', function (e) {
  if (e.target.closest && e.target.closest('input,textarea,dialog')) return;
  var r = document.documentElement.dir === 'rtl';
  if (e.key === 'ArrowLeft') { r ? next() : prev(); } else if (e.key === 'ArrowRight') { r ? prev() : next(); }
});

/* share fan rotates on its own until the visitor picks one */
if (!reduce) bigTimer = setInterval(function () { setDesign((design + 1) % DESIGNS.length); }, 3200);

var hdr = $('hdr');
function onScroll() { hdr.classList.toggle('solid', scrollY > 30); }
addEventListener('scroll', onScroll, {passive: true}); onScroll();
var first = detect();
if (first === 'ar' || first === 'en') { L = first; renderStatic(); preload(); go(0, 0); }
else { L = 'ar'; setLang(first, false); }
})();
