// Made by web/scripts/android-date-names.mjs --langs ha,so,bs --cals islamic-umalqura from CLDR 48.0 (ICU 78.3, Node 24.21.0):
// the islamic-umalqura dates of the languages the FormatJS polyfill writes where the engine lacks them (add-on
// 0072-add159), which FormatJS cannot write (it has the Gregorian calendar only): month and weekday names, the era and
// each date the app writes as tokens, in the shape of web/src/native/android/date-names.ts. Read by intl-polyfill-load.ts.
import type { DateData } from '../native/android/date-names'

export const HIJRI_CLDR: Record<string, DateData> = {
 "ha": {
  "months": {
   "islamic-umalqura": {
    "long": [
     "Muharram",
     "Safar",
     "Rabiʻ I",
     "Rabiʻ II",
     "Jumada I",
     "Jumada II",
     "Rajab",
     "Shaʼaban",
     "Ramadan",
     "Shawwal",
     "Dhuʻl-Qiʻdah",
     "Dhuʻl-Hijjah"
    ],
    "short": [
     "Muh.",
     "Saf.",
     "Rab. I",
     "Rab. II",
     "Jum. I",
     "Jum. II",
     "Raj.",
     "Sha.",
     "Ram.",
     "Shaw.",
     "Dhuʻl-Q.",
     "Dhuʻl-H."
    ]
   }
  },
  "weekday": {
   "islamic-umalqura": {
    "long": [
     "Lahadi",
     "Litinin",
     "Talata",
     "Laraba",
     "Alhamis",
     "Jummaʼa",
     "Asabar"
    ],
    "short": [
     "Lah",
     "Lit",
     "Tal",
     "Lar",
     "Alh",
     "Jum",
     "Asa"
    ],
    "narrow": [
     "L",
     "L",
     "T",
     "L",
     "A",
     "J",
     "A"
    ]
   }
  },
  "period": [
   "",
   ""
  ],
  "era": {
   "islamic-umalqura": "AH"
  },
  "tpl": {
   "islamic-umalqura|weekday:long": [
    "Wl"
   ],
   "islamic-umalqura|weekday:short": [
    "Ws"
   ],
   "islamic-umalqura|weekday:narrow": [
    "Wn"
   ],
   "islamic-umalqura|year:numeric,month:long,day:numeric": [
    "y",
    "' ",
    "G",
    "' ",
    "d2",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "y",
    "' ",
    "G",
    "' ",
    "d2",
    "' ",
    "Ms"
   ],
   "islamic-umalqura|month:long,day:numeric": [
    "d2",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|month:short,day:numeric": [
    "d2",
    "' ",
    "Ms"
   ],
   "islamic-umalqura|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "' ",
    "d2",
    "' ",
    "Ms"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' ",
    "Ml",
    "', ",
    "y"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "H",
    "h1",
    "':",
    "m2"
   ],
   "islamic-umalqura|dateStyle:long": [
    "d2",
    "' ",
    "Ml",
    "', ",
    "y",
    "' ",
    "G"
   ]
  }
 },
 "so": {
  "months": {
   "islamic-umalqura": {
    "long": [
     "Muxarram",
     "Safar",
     "Rabic al-awwal",
     "Rabic al-thani",
     "Jumada al-awwal",
     "jumada al-thani",
     "Rajab",
     "Shacban",
     "Ramadan",
     "Shawwal",
     "Dul al-qacda",
     "Dul xijjah"
    ],
    "short": [
     "Mux.",
     "Saf.",
     "Rab. I",
     "Rab. II",
     "Jum. I",
     "Jum. II",
     "Raj.",
     "Sha.",
     "Ram.",
     "Shaw.",
     "Dul’-Qicda.",
     "Dhuʻl-H."
    ]
   }
  },
  "weekday": {
   "islamic-umalqura": {
    "long": [
     "Axad",
     "Isniin",
     "Talaado",
     "Arbaco",
     "Khamiis",
     "Jimco",
     "Sabti"
    ],
    "short": [
     "Axd",
     "Isn",
     "Tldo",
     "Arbc",
     "Khms",
     "Jmc",
     "Sbti"
    ],
    "narrow": [
     "A",
     "I",
     "T",
     "A",
     "Kh",
     "J",
     "S"
    ]
   }
  },
  "period": [
   "GH",
   "GD"
  ],
  "era": {
   "islamic-umalqura": "AH"
  },
  "tpl": {
   "islamic-umalqura|weekday:long": [
    "Wl"
   ],
   "islamic-umalqura|weekday:short": [
    "Ws"
   ],
   "islamic-umalqura|weekday:narrow": [
    "Wn"
   ],
   "islamic-umalqura|year:numeric,month:long,day:numeric": [
    "Ml",
    "' ",
    "d2",
    "', ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "Ms",
    "' ",
    "d2",
    "', ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|month:long,day:numeric": [
    "Ml",
    "' ",
    "d2"
   ],
   "islamic-umalqura|month:short,day:numeric": [
    "Ms",
    "' ",
    "d2"
   ],
   "islamic-umalqura|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "Ml",
    "' ",
    "d2"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "Ml",
    "' ",
    "d2",
    "', ",
    "y"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "islamic-umalqura|dateStyle:long": [
    "Ml",
    "' ",
    "d2",
    "', ",
    "y",
    "' ",
    "G"
   ]
  }
 },
 "bs": {
  "months": {
   "islamic-umalqura": {
    "long": [
     "muharem",
     "safer",
     "rabiʻ i",
     "rabiʻ ii",
     "džumade i",
     "džumade ii",
     "redžeb",
     "Shaʻban",
     "ramazan",
     "ševal",
     "zul-kade",
     "zul-hidže"
    ],
    "short": [
     "muh.",
     "saf.",
     "Rab. I",
     "rab. ii",
     "džum. i",
     "džum. ii",
     "redž.",
     "ša.",
     "ram.",
     "še.",
     "zul-k.",
     "zul-h."
    ]
   }
  },
  "weekday": {
   "islamic-umalqura": {
    "long": [
     "nedjelja",
     "ponedjeljak",
     "utorak",
     "srijeda",
     "četvrtak",
     "petak",
     "subota"
    ],
    "short": [
     "ned",
     "pon",
     "uto",
     "sri",
     "čet",
     "pet",
     "sub"
    ],
    "narrow": [
     "n",
     "p",
     "u",
     "s",
     "č",
     "p",
     "s"
    ]
   }
  },
  "period": [
   "",
   ""
  ],
  "era": {
   "islamic-umalqura": "AH"
  },
  "tpl": {
   "islamic-umalqura|weekday:long": [
    "Wl"
   ],
   "islamic-umalqura|weekday:short": [
    "Ws"
   ],
   "islamic-umalqura|weekday:narrow": [
    "Wn"
   ],
   "islamic-umalqura|year:numeric,month:long,day:numeric": [
    "d2",
    "'. ",
    "Ml",
    "' ",
    "y",
    "'. ",
    "G"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "d2",
    "'. ",
    "Ms",
    "' ",
    "y",
    "'. ",
    "G"
   ],
   "islamic-umalqura|month:long,day:numeric": [
    "d2",
    "'. ",
    "Ml"
   ],
   "islamic-umalqura|month:short,day:numeric": [
    "d2",
    "'. ",
    "Ms"
   ],
   "islamic-umalqura|year:numeric,month:long": [
    "Ml",
    "' ",
    "y",
    "'. ",
    "G"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "'. ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "'. ",
    "Ml",
    "' ",
    "y",
    "'. ",
    "G"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "H",
    "h1",
    "':",
    "m2"
   ],
   "islamic-umalqura|dateStyle:long": [
    "d2",
    "'. ",
    "Ml",
    "' ",
    "y",
    "'. ",
    "G"
   ]
  }
 }
}
