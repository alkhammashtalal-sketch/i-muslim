// Made by web/scripts/android-date-names.mjs from CLDR 48.0 (ICU 78.3, Node 24.21.0): for each language
// but Arabic and English, the month names of the Gregorian and Umm al-Qura calendars, the weekdays of each (Sunday first), AM
// and PM, the eras, and each date the app writes as tokens: d1/d2 day (its least digits), y year, Ml/Ms/Mn month
// long/short/number, Wl/Ws/Wn weekday, h1/h2 hour (H first: a 24-hour clock), m2 minute, a AM/PM, G era, and 'text as
// it is.
export type DateData = {
  months: Record<string, { long: string[]; short: string[] }>
  weekday: Record<string, { long: string[]; short: string[]; narrow: string[] }>
  period: [string, string]
  era: Record<string, string>
  tpl: Record<string, string[]>
}
export const DATE_DATA: Record<string, DateData> = {
 "ur": {
  "months": {
   "gregory": {
    "long": [
     "جنوری",
     "فروری",
     "مارچ",
     "اپریل",
     "مئی",
     "جون",
     "جولائی",
     "اگست",
     "ستمبر",
     "اکتوبر",
     "نومبر",
     "دسمبر"
    ],
    "short": [
     "جنوری",
     "فروری",
     "مارچ",
     "اپریل",
     "مئی",
     "جون",
     "جولائی",
     "اگست",
     "ستمبر",
     "اکتوبر",
     "نومبر",
     "دسمبر"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "محرم",
     "صفر",
     "ر بیع الاول",
     "ر بیع الثانی",
     "جمادی الاول",
     "جمادی الثانی",
     "رجب",
     "شعبان",
     "رمضان",
     "شوال",
     "ذوالقعدۃ",
     "ذوالحجۃ"
    ],
    "short": [
     "محرم",
     "صفر",
     "ربیع الاوّل",
     "ربیع الثانی",
     "جمادی الاوّل",
     "جمادی الثانی",
     "رجب",
     "شعبان",
     "رمضان",
     "شوال",
     "ذوالقعدۃ",
     "ذوالحجۃ"
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "اتوار",
     "پیر",
     "منگل",
     "بدھ",
     "جمعرات",
     "جمعہ",
     "ہفتہ"
    ],
    "short": [
     "اتوار",
     "پیر",
     "منگل",
     "بدھ",
     "جمعرات",
     "جمعہ",
     "ہفتہ"
    ],
    "narrow": [
     "S",
     "M",
     "T",
     "W",
     "T",
     "F",
     "S"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "اتوار",
     "پیر",
     "منگل",
     "بدھ",
     "جمعرات",
     "جمعہ",
     "ہفتہ"
    ],
    "short": [
     "اتوار",
     "پیر",
     "منگل",
     "بدھ",
     "جمعرات",
     "جمعہ",
     "ہفتہ"
    ],
    "narrow": [
     "S",
     "M",
     "T",
     "W",
     "T",
     "F",
     "S"
    ]
   }
  },
  "period": [
   "AM",
   "PM"
  ],
  "era": {
   "gregory": "عیسوی",
   "islamic-umalqura": "ہجری"
  },
  "tpl": {
   "gregory|weekday:long": [
    "Wl"
   ],
   "gregory|weekday:short": [
    "Ws"
   ],
   "gregory|weekday:narrow": [
    "Wn"
   ],
   "gregory|year:numeric,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "'، ",
    "y"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "d1",
    "' ",
    "Ms",
    "'، ",
    "y"
   ],
   "gregory|month:long,day:numeric": [
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|month:short,day:numeric": [
    "d1",
    "' ",
    "Ms"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Wl",
    "'، ",
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "'، ",
    "d1",
    "' ",
    "Ml",
    "'، ",
    "y"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "gregory|dateStyle:long": [
    "d1",
    "' ",
    "Ml",
    "'، ",
    "y"
   ],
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
    "' ",
    "Ml",
    "'، ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "d2",
    "' ",
    "Ms",
    "'، ",
    "y",
    "' ",
    "G"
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
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "'، ",
    "d2",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "'، ",
    "d2",
    "' ",
    "Ml",
    "'، ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "islamic-umalqura|dateStyle:long": [
    "d2",
    "' ",
    "Ml",
    "'، ",
    "y",
    "' ",
    "G"
   ]
  }
 },
 "id": {
  "months": {
   "gregory": {
    "long": [
     "Januari",
     "Februari",
     "Maret",
     "April",
     "Mei",
     "Juni",
     "Juli",
     "Agustus",
     "September",
     "Oktober",
     "November",
     "Desember"
    ],
    "short": [
     "Jan",
     "Feb",
     "Mar",
     "Apr",
     "Mei",
     "Jun",
     "Jul",
     "Agu",
     "Sep",
     "Okt",
     "Nov",
     "Des"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "Muharam",
     "Safar",
     "Rabiulawal",
     "Rabiulakhir",
     "Jumadilawal",
     "Jumadilakhir",
     "Rajab",
     "Syakban",
     "Ramadan",
     "Syawal",
     "Zulkaidah",
     "Zulhijah"
    ],
    "short": [
     "Muh.",
     "Saf.",
     "Rab. Awal",
     "Rab. Akhir",
     "Jum. Awal",
     "Jum. Akhir",
     "Raj.",
     "Sya.",
     "Ram.",
     "Syaw.",
     "Zulka.",
     "Zulhi."
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "Minggu",
     "Senin",
     "Selasa",
     "Rabu",
     "Kamis",
     "Jumat",
     "Sabtu"
    ],
    "short": [
     "Min",
     "Sen",
     "Sel",
     "Rab",
     "Kam",
     "Jum",
     "Sab"
    ],
    "narrow": [
     "M",
     "S",
     "S",
     "R",
     "K",
     "J",
     "S"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "Ahad",
     "Senin",
     "Selasa",
     "Rabu",
     "Kamis",
     "Jumat",
     "Sabtu"
    ],
    "short": [
     "Min",
     "Sen",
     "Sel",
     "Rab",
     "Kam",
     "Jum",
     "Sab"
    ],
    "narrow": [
     "M",
     "S",
     "S",
     "R",
     "K",
     "J",
     "S"
    ]
   }
  },
  "period": [
   "",
   ""
  ],
  "era": {
   "gregory": "M",
   "islamic-umalqura": "H"
  },
  "tpl": {
   "gregory|weekday:long": [
    "Wl"
   ],
   "gregory|weekday:short": [
    "Ws"
   ],
   "gregory|weekday:narrow": [
    "Wn"
   ],
   "gregory|year:numeric,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "d1",
    "' ",
    "Ms",
    "' ",
    "y"
   ],
   "gregory|month:long,day:numeric": [
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|month:short,day:numeric": [
    "d1",
    "' ",
    "Ms"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "H",
    "h1",
    "'.",
    "m2"
   ],
   "gregory|dateStyle:long": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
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
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "d2",
    "' ",
    "Ms",
    "' ",
    "y",
    "' ",
    "G"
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
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "H",
    "h1",
    "'.",
    "m2"
   ],
   "islamic-umalqura|dateStyle:long": [
    "d2",
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "G"
   ]
  }
 },
 "ms": {
  "months": {
   "gregory": {
    "long": [
     "Januari",
     "Februari",
     "Mac",
     "April",
     "Mei",
     "Jun",
     "Julai",
     "Ogos",
     "September",
     "Oktober",
     "November",
     "Disember"
    ],
    "short": [
     "Jan",
     "Feb",
     "Mac",
     "Apr",
     "Mei",
     "Jun",
     "Jul",
     "Ogo",
     "Sep",
     "Okt",
     "Nov",
     "Dis"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "Muharam",
     "Safar",
     "Rabiulawal",
     "Rabiulakhir",
     "Jamadilawal",
     "Jamadilakhir",
     "Rejab",
     "Syaaban",
     "Ramadan",
     "Syawal",
     "Zulkaedah",
     "Zulhijah"
    ],
    "short": [
     "Muh.",
     "Saf.",
     "Rab. I",
     "Rab. II",
     "Jam. I",
     "Jam. II",
     "Rej.",
     "Syaa.",
     "Ram.",
     "Syaw.",
     "Zulk.",
     "Zulh."
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "Ahad",
     "Isnin",
     "Selasa",
     "Rabu",
     "Khamis",
     "Jumaat",
     "Sabtu"
    ],
    "short": [
     "Ahd",
     "Isn",
     "Sel",
     "Rab",
     "Kha",
     "Jum",
     "Sab"
    ],
    "narrow": [
     "A",
     "I",
     "S",
     "R",
     "K",
     "J",
     "S"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "Ahad",
     "Isnin",
     "Selasa",
     "Rabu",
     "Khamis",
     "Jumaat",
     "Sabtu"
    ],
    "short": [
     "Ahd",
     "Isn",
     "Sel",
     "Rab",
     "Kha",
     "Jum",
     "Sab"
    ],
    "narrow": [
     "A",
     "I",
     "S",
     "R",
     "K",
     "J",
     "S"
    ]
   }
  },
  "period": [
   "PG",
   "PTG"
  ],
  "era": {
   "gregory": "TM",
   "islamic-umalqura": "H"
  },
  "tpl": {
   "gregory|weekday:long": [
    "Wl"
   ],
   "gregory|weekday:short": [
    "Ws"
   ],
   "gregory|weekday:narrow": [
    "Wn"
   ],
   "gregory|year:numeric,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "d1",
    "' ",
    "Ms",
    "' ",
    "y"
   ],
   "gregory|month:long,day:numeric": [
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|month:short,day:numeric": [
    "d1",
    "' ",
    "Ms"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "gregory|dateStyle:long": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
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
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "d2",
    "' ",
    "Ms",
    "' ",
    "y",
    "' ",
    "G"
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
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "islamic-umalqura|dateStyle:long": [
    "d2",
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "G"
   ]
  }
 },
 "tr": {
  "months": {
   "gregory": {
    "long": [
     "Ocak",
     "Şubat",
     "Mart",
     "Nisan",
     "Mayıs",
     "Haziran",
     "Temmuz",
     "Ağustos",
     "Eylül",
     "Ekim",
     "Kasım",
     "Aralık"
    ],
    "short": [
     "Oca",
     "Şub",
     "Mar",
     "Nis",
     "May",
     "Haz",
     "Tem",
     "Ağu",
     "Eyl",
     "Eki",
     "Kas",
     "Ara"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "Muharrem",
     "Safer",
     "Rebiülevvel",
     "Rebiülahir",
     "Cemaziyelevvel",
     "Cemaziyelahir",
     "Recep",
     "Şaban",
     "Ramazan",
     "Şevval",
     "Zilkade",
     "Zilhicce"
    ],
    "short": [
     "Muhar.",
     "Safer",
     "R.evvel",
     "R.ahir",
     "C.evvel",
     "C.ahir",
     "Recep",
     "Şaban",
     "Ram.",
     "Şevval",
     "Zilkade",
     "Zilhicce"
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "Pazar",
     "Pazartesi",
     "Salı",
     "Çarşamba",
     "Perşembe",
     "Cuma",
     "Cumartesi"
    ],
    "short": [
     "Paz",
     "Pzt",
     "Sal",
     "Çar",
     "Per",
     "Cum",
     "Cmt"
    ],
    "narrow": [
     "P",
     "P",
     "S",
     "Ç",
     "P",
     "C",
     "C"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "Pazar",
     "Pazartesi",
     "Salı",
     "Çarşamba",
     "Perşembe",
     "Cuma",
     "Cumartesi"
    ],
    "short": [
     "Paz",
     "Pzt",
     "Sal",
     "Çar",
     "Per",
     "Cum",
     "Cmt"
    ],
    "narrow": [
     "P",
     "P",
     "S",
     "Ç",
     "P",
     "C",
     "C"
    ]
   }
  },
  "period": [
   "",
   ""
  ],
  "era": {
   "gregory": "MS",
   "islamic-umalqura": "Hicri"
  },
  "tpl": {
   "gregory|weekday:long": [
    "Wl"
   ],
   "gregory|weekday:short": [
    "Ws"
   ],
   "gregory|weekday:narrow": [
    "Wn"
   ],
   "gregory|year:numeric,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "d1",
    "' ",
    "Ms",
    "' ",
    "y"
   ],
   "gregory|month:long,day:numeric": [
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|month:short,day:numeric": [
    "d1",
    "' ",
    "Ms"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "Wl"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "Wl"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "H",
    "h1",
    "':",
    "m2"
   ],
   "gregory|dateStyle:long": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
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
    "G",
    "' ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "G",
    "' ",
    "d2",
    "' ",
    "Ms",
    "' ",
    "y"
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
    "G",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "d2",
    "' ",
    "Ml",
    "' ",
    "Wl"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "G",
    "' ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "Wl"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "H",
    "h1",
    "':",
    "m2"
   ],
   "islamic-umalqura|dateStyle:long": [
    "G",
    "' ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y"
   ]
  }
 },
 "fr": {
  "months": {
   "gregory": {
    "long": [
     "janvier",
     "février",
     "mars",
     "avril",
     "mai",
     "juin",
     "juillet",
     "août",
     "septembre",
     "octobre",
     "novembre",
     "décembre"
    ],
    "short": [
     "janv.",
     "févr.",
     "mars",
     "avr.",
     "mai",
     "juin",
     "juil.",
     "août",
     "sept.",
     "oct.",
     "nov.",
     "déc."
    ]
   },
   "islamic-umalqura": {
    "long": [
     "mouharram",
     "safar",
     "rabia al awal",
     "rabia ath-thani",
     "joumada al oula",
     "joumada ath-thania",
     "rajab",
     "chaabane",
     "ramadan",
     "chawwal",
     "dhou al qi`da",
     "dhou al-hijja"
    ],
    "short": [
     "mouh.",
     "saf.",
     "rab. aw.",
     "rab. th.",
     "joum. oul.",
     "joum. tha.",
     "raj.",
     "chaa.",
     "ram.",
     "chaw.",
     "dhou. q.",
     "dhou. h."
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "dimanche",
     "lundi",
     "mardi",
     "mercredi",
     "jeudi",
     "vendredi",
     "samedi"
    ],
    "short": [
     "dim.",
     "lun.",
     "mar.",
     "mer.",
     "jeu.",
     "ven.",
     "sam."
    ],
    "narrow": [
     "D",
     "L",
     "M",
     "M",
     "J",
     "V",
     "S"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "dimanche",
     "lundi",
     "mardi",
     "mercredi",
     "jeudi",
     "vendredi",
     "samedi"
    ],
    "short": [
     "dim.",
     "lun.",
     "mar.",
     "mer.",
     "jeu.",
     "ven.",
     "sam."
    ],
    "narrow": [
     "D",
     "L",
     "M",
     "M",
     "J",
     "V",
     "S"
    ]
   }
  },
  "period": [
   "",
   ""
  ],
  "era": {
   "gregory": "ap. J.-C.",
   "islamic-umalqura": "AH"
  },
  "tpl": {
   "gregory|weekday:long": [
    "Wl"
   ],
   "gregory|weekday:short": [
    "Ws"
   ],
   "gregory|weekday:narrow": [
    "Wn"
   ],
   "gregory|year:numeric,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "d1",
    "' ",
    "Ms",
    "' ",
    "y"
   ],
   "gregory|month:long,day:numeric": [
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|month:short,day:numeric": [
    "d1",
    "' ",
    "Ms"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Wl",
    "' ",
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "' ",
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "H",
    "h1",
    "':",
    "m2"
   ],
   "gregory|dateStyle:long": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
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
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "d2",
    "' ",
    "Ms",
    "' ",
    "y",
    "' ",
    "G"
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
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "' ",
    "d2",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "' ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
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
    "' ",
    "Ml",
    "' ",
    "y",
    "' ",
    "G"
   ]
  }
 },
 "es": {
  "months": {
   "gregory": {
    "long": [
     "enero",
     "febrero",
     "marzo",
     "abril",
     "mayo",
     "junio",
     "julio",
     "agosto",
     "septiembre",
     "octubre",
     "noviembre",
     "diciembre"
    ],
    "short": [
     "ene",
     "feb",
     "mar",
     "abr",
     "may",
     "jun",
     "jul",
     "ago",
     "sept",
     "oct",
     "nov",
     "dic"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "muharram",
     "safar",
     "rabiʻ I",
     "rabiʻ II",
     "jumada I",
     "jumada II",
     "rajab",
     "shaʻban",
     "ramadán",
     "shawwal",
     "dhuʻl-qiʻdah",
     "dhuʻl-hijjah"
    ],
    "short": [
     "muh.",
     "saf.",
     "rab. I",
     "rab. II",
     "jum. I",
     "jum. II",
     "raj.",
     "sha.",
     "ram.",
     "shaw.",
     "dhuʻl-q.",
     "dhuʻl-h."
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "domingo",
     "lunes",
     "martes",
     "miércoles",
     "jueves",
     "viernes",
     "sábado"
    ],
    "short": [
     "dom",
     "lun",
     "mar",
     "mié",
     "jue",
     "vie",
     "sáb"
    ],
    "narrow": [
     "D",
     "L",
     "M",
     "X",
     "J",
     "V",
     "S"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "domingo",
     "lunes",
     "martes",
     "miércoles",
     "jueves",
     "viernes",
     "sábado"
    ],
    "short": [
     "dom",
     "lun",
     "mar",
     "mié",
     "jue",
     "vie",
     "sáb"
    ],
    "narrow": [
     "D",
     "L",
     "M",
     "X",
     "J",
     "V",
     "S"
    ]
   }
  },
  "period": [
   "",
   ""
  ],
  "era": {
   "gregory": "d. C.",
   "islamic-umalqura": "AH"
  },
  "tpl": {
   "gregory|weekday:long": [
    "Wl"
   ],
   "gregory|weekday:short": [
    "Ws"
   ],
   "gregory|weekday:narrow": [
    "Wn"
   ],
   "gregory|year:numeric,month:long,day:numeric": [
    "d1",
    "' de ",
    "Ml",
    "' de ",
    "y"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "d1",
    "' ",
    "Ms",
    "' ",
    "y"
   ],
   "gregory|month:long,day:numeric": [
    "d1",
    "' de ",
    "Ml"
   ],
   "gregory|month:short,day:numeric": [
    "d1",
    "' ",
    "Ms"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' de ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' de ",
    "Ml"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' de ",
    "Ml",
    "' de ",
    "y"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "H",
    "h1",
    "':",
    "m2"
   ],
   "gregory|dateStyle:long": [
    "d1",
    "' de ",
    "Ml",
    "' de ",
    "y"
   ],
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
    "' de ",
    "Ml",
    "' de ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "d2",
    "' ",
    "Ms",
    "' ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|month:long,day:numeric": [
    "d2",
    "' de ",
    "Ml"
   ],
   "islamic-umalqura|month:short,day:numeric": [
    "d2",
    "' ",
    "Ms"
   ],
   "islamic-umalqura|year:numeric,month:long": [
    "Ml",
    "' de ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' de ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' de ",
    "Ml",
    "' de ",
    "y",
    "' ",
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
    "' de ",
    "Ml",
    "' de ",
    "y",
    "' ",
    "G"
   ]
  }
 },
 "bn": {
  "months": {
   "gregory": {
    "long": [
     "জানুয়ারি",
     "ফেব্রুয়ারি",
     "মার্চ",
     "এপ্রিল",
     "মে",
     "জুন",
     "জুলাই",
     "আগস্ট",
     "সেপ্টেম্বর",
     "অক্টোবর",
     "নভেম্বর",
     "ডিসেম্বর"
    ],
    "short": [
     "জানু",
     "ফেব",
     "মার্চ",
     "এপ্রি",
     "মে",
     "জুন",
     "জুল",
     "আগ",
     "সেপ",
     "অক্টো",
     "নভে",
     "ডিসে"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "মুহররম",
     "সফর",
     "রবিউল আউয়াল",
     "রবিউস সানি",
     "জমাদিউল আউয়াল",
     "জমাদিউস সানি",
     "রজব",
     "শা‘বান",
     "রমজান",
     "শাওয়াল",
     "জ্বিলকদ",
     "জ্বিলহজ্জ"
    ],
    "short": [
     "মুহররম",
     "সফর",
     "রবিউল আউয়াল",
     "রবিউস সানি",
     "জমাদিউল আউয়াল",
     "জমাদিউস সানি",
     "রজব",
     "শা‘বান",
     "রমজান",
     "শাওয়াল",
     "জ্বিলকদ",
     "জ্বিলহজ্জ"
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "রবিবার",
     "সোমবার",
     "মঙ্গলবার",
     "বুধবার",
     "বৃহস্পতিবার",
     "শুক্রবার",
     "শনিবার"
    ],
    "short": [
     "রবি",
     "সোম",
     "মঙ্গল",
     "বুধ",
     "বৃহস্পতি",
     "শুক্র",
     "শনি"
    ],
    "narrow": [
     "র",
     "সো",
     "ম",
     "বু",
     "বৃ",
     "শু",
     "শ"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "রবিবার",
     "সোমবার",
     "মঙ্গলবার",
     "বুধবার",
     "বৃহস্পতিবার",
     "শুক্রবার",
     "শনিবার"
    ],
    "short": [
     "রবি",
     "সোম",
     "মঙ্গল",
     "বুধ",
     "বৃহস্পতি",
     "শুক্র",
     "শনি"
    ],
    "narrow": [
     "র",
     "সো",
     "ম",
     "বু",
     "বৃ",
     "শু",
     "শ"
    ]
   }
  },
  "period": [
   "AM",
   "PM"
  ],
  "era": {
   "gregory": "খৃষ্টাব্দ",
   "islamic-umalqura": "যুগ"
  },
  "tpl": {
   "gregory|weekday:long": [
    "Wl"
   ],
   "gregory|weekday:short": [
    "Ws"
   ],
   "gregory|weekday:narrow": [
    "Wn"
   ],
   "gregory|year:numeric,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "', ",
    "y"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "d1",
    "' ",
    "Ms",
    "', ",
    "y"
   ],
   "gregory|month:long,day:numeric": [
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|month:short,day:numeric": [
    "d1",
    "' ",
    "Ms"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Wl",
    "' ",
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' ",
    "Ml",
    "', ",
    "y"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "gregory|dateStyle:long": [
    "d1",
    "' ",
    "Ml",
    "', ",
    "y"
   ],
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
    "' ",
    "Ml",
    "', ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "d2",
    "' ",
    "Ms",
    "', ",
    "y",
    "' ",
    "G"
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
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "' ",
    "d2",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' ",
    "Ml",
    "', ",
    "y",
    "' ",
    "G"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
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
 "hi": {
  "months": {
   "gregory": {
    "long": [
     "जनवरी",
     "फ़रवरी",
     "मार्च",
     "अप्रैल",
     "मई",
     "जून",
     "जुलाई",
     "अगस्त",
     "सितंबर",
     "अक्टूबर",
     "नवंबर",
     "दिसंबर"
    ],
    "short": [
     "जन॰",
     "फ़र॰",
     "मार्च",
     "अप्रैल",
     "मई",
     "जून",
     "जुल॰",
     "अग॰",
     "सित॰",
     "अक्टू॰",
     "नव॰",
     "दिस॰"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "मुहर्रम",
     "सफर",
     "राबी प्रथम",
     "राबी द्वितीय",
     "जुम्डा प्रथम",
     "जुम्डा द्वितीय",
     "रजब",
     "शावन",
     "रमजान",
     "शव्व्ल",
     "जिल-क्दाह",
     "जिल्-हिज्जाह"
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
   "gregory": {
    "long": [
     "रविवार",
     "सोमवार",
     "मंगलवार",
     "बुधवार",
     "गुरुवार",
     "शुक्रवार",
     "शनिवार"
    ],
    "short": [
     "रवि",
     "सोम",
     "मंगल",
     "बुध",
     "गुरु",
     "शुक्र",
     "शनि"
    ],
    "narrow": [
     "र",
     "सो",
     "मं",
     "बु",
     "गु",
     "शु",
     "श"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "रविवार",
     "सोमवार",
     "मंगलवार",
     "बुधवार",
     "गुरुवार",
     "शुक्रवार",
     "शनिवार"
    ],
    "short": [
     "रवि",
     "सोम",
     "मंगल",
     "बुध",
     "गुरु",
     "शुक्र",
     "शनि"
    ],
    "narrow": [
     "र",
     "सो",
     "मं",
     "बु",
     "गु",
     "शु",
     "श"
    ]
   }
  },
  "period": [
   "am",
   "pm"
  ],
  "era": {
   "gregory": "ईस्वी",
   "islamic-umalqura": "AH"
  },
  "tpl": {
   "gregory|weekday:long": [
    "Wl"
   ],
   "gregory|weekday:short": [
    "Ws"
   ],
   "gregory|weekday:narrow": [
    "Wn"
   ],
   "gregory|year:numeric,month:long,day:numeric": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "d1",
    "' ",
    "Ms",
    "' ",
    "y"
   ],
   "gregory|month:long,day:numeric": [
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|month:short,day:numeric": [
    "d1",
    "' ",
    "Ms"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' ",
    "Ml"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "Wl",
    "', ",
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "gregory|dateStyle:long": [
    "d1",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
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
    "G",
    "' ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "G",
    "' ",
    "d2",
    "' ",
    "Ms",
    "' ",
    "y"
   ],
   "islamic-umalqura|month:long,day:numeric": [
    "Ml",
    "' ",
    "d2"
   ],
   "islamic-umalqura|month:short,day:numeric": [
    "d2",
    "' ",
    "Ms"
   ],
   "islamic-umalqura|year:numeric,month:long": [
    "G",
    "' ",
    "y",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Wl",
    "', ",
    "d2",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "G",
    "' ",
    "Wl",
    "', ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "islamic-umalqura|dateStyle:long": [
    "G",
    "' ",
    "d2",
    "' ",
    "Ml",
    "' ",
    "y"
   ]
  }
 }
}
