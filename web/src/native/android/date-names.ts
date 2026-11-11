// Made by web/scripts/android-date-names.mjs from CLDR 48.0 (ICU 78.3, Node 24.21.0): for each language
// but Arabic and English, the month names of the Gregorian and Umm al-Qura calendars, the weekdays of each (Sunday first), AM
// and PM, the eras, and each date the app writes as tokens: d1/d2 day (its least digits), y year, Ml/Ms/Mn month
// long/short/number, Wl/Ws/Wn weekday, h1/h2 hour (H first: a 24-hour clock), m2 minute, a AM/PM, B CLDR's own day
// period (flex by the hour, flexAt on the hour where it differs), G era, and 'text as it is.
export type DateData = {
  months: Record<string, { long: string[]; short: string[] }>
  weekday: Record<string, { long: string[]; short: string[]; narrow: string[] }>
  period: [string, string]
  /** CLDR's own day periods by the hour (0–23, at half past), and on the hour where they differ (token B) */
  flex?: string[]
  flexAt?: Record<string, string>
  era: Record<string, string>
  tpl: Record<string, string[]>
  /** a weekday's names within a date, where CLDR writes them otherwise than alone (Malayalam) */
  weekdayInDate?: Record<string, { long: string[]; short: string[]; narrow: string[] }>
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "h1",
    "':",
    "m2",
    "' ",
    "B"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "h1",
    "':",
    "m2",
    "' ",
    "B"
   ]
  },
  "flex": [
   "رات",
   "رات",
   "رات",
   "رات",
   "صبح",
   "صبح",
   "صبح",
   "صبح",
   "صبح",
   "صبح",
   "صبح",
   "صبح",
   "دوپہر",
   "دوپہر",
   "دوپہر",
   "دوپہر",
   "سہ پہر",
   "سہ پہر",
   "شام",
   "شام",
   "رات",
   "رات",
   "رات",
   "رات"
  ]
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "'.",
    "m2"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "'.",
    "m2"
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "h1",
    "':",
    "m2",
    "' ",
    "B"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "h1",
    "':",
    "m2",
    "' ",
    "B"
   ]
  },
  "flex": [
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "pagi",
   "tengah hari",
   "tengah hari",
   "petang",
   "petang",
   "petang",
   "petang",
   "petang",
   "malam",
   "malam",
   "malam",
   "malam",
   "malam"
  ]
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "':",
    "m2"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "':",
    "m2"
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "':",
    "m2"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "':",
    "m2"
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "':",
    "m2"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "':",
    "m2"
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "h1",
    "':",
    "m2",
    "' ",
    "B"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "h1",
    "':",
    "m2",
    "' ",
    "B"
   ]
  },
  "flex": [
   "রাত্রি",
   "রাত্রি",
   "রাত্রি",
   "রাত্রি",
   "ভোর",
   "ভোর",
   "সকাল",
   "সকাল",
   "সকাল",
   "সকাল",
   "সকাল",
   "সকাল",
   "দুপুর",
   "দুপুর",
   "দুপুর",
   "দুপুর",
   "বিকাল",
   "বিকাল",
   "সন্ধ্যা",
   "সন্ধ্যা",
   "রাত্রি",
   "রাত্রি",
   "রাত্রি",
   "রাত্রি"
  ]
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "B",
    "' ",
    "h1",
    "':",
    "m2"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "B",
    "' ",
    "h1",
    "':",
    "m2"
   ]
  },
  "flex": [
   "रात",
   "रात",
   "रात",
   "रात",
   "सुबह",
   "सुबह",
   "सुबह",
   "सुबह",
   "सुबह",
   "सुबह",
   "सुबह",
   "सुबह",
   "दोपहर",
   "दोपहर",
   "दोपहर",
   "दोपहर",
   "शाम",
   "शाम",
   "शाम",
   "शाम",
   "रात",
   "रात",
   "रात",
   "रात"
  ]
 },
 "ta": {
  "months": {
   "gregory": {
    "long": [
     "ஜனவரி",
     "பிப்ரவரி",
     "மார்ச்",
     "ஏப்ரல்",
     "மே",
     "ஜூன்",
     "ஜூலை",
     "ஆகஸ்ட்",
     "செப்டம்பர்",
     "அக்டோபர்",
     "நவம்பர்",
     "டிசம்பர்"
    ],
    "short": [
     "ஜன.",
     "பிப்.",
     "மார்.",
     "ஏப்.",
     "மே",
     "ஜூன்",
     "ஜூலை",
     "ஆக.",
     "செப்.",
     "அக்.",
     "நவ.",
     "டிச."
    ]
   },
   "islamic-umalqura": {
    "long": [
     "முஹர்ரம்",
     "சஃபர்",
     "ரபி 1",
     "ரபி 2",
     "ஜுமதா 1",
     "ஜுமதா 2",
     "ரஜப்",
     "ஷஃபான்",
     "ரமலான்",
     "ஷவ்வால்",
     "துல் கஃதா",
     "துல் ஹிஜ்ஜா"
    ],
    "short": [
     "முஹ.",
     "சஃப.",
     "ரபி 1",
     "ரபி 2",
     "ஜும. 1",
     "ஜும. 2",
     "ரஜ.",
     "ஷஃ.",
     "ரம.",
     "ஷவ்.",
     "துல் கஃ.",
     "துல் ஹிஜ்."
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "ஞாயிறு",
     "திங்கள்",
     "செவ்வாய்",
     "புதன்",
     "வியாழன்",
     "வெள்ளி",
     "சனி"
    ],
    "short": [
     "ஞாயி.",
     "திங்.",
     "செவ்.",
     "புத.",
     "வியா.",
     "வெள்.",
     "சனி"
    ],
    "narrow": [
     "ஞா",
     "தி",
     "செ",
     "பு",
     "வி",
     "வெ",
     "ச"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "ஞாயிறு",
     "திங்கள்",
     "செவ்வாய்",
     "புதன்",
     "வியாழன்",
     "வெள்ளி",
     "சனி"
    ],
    "short": [
     "ஞாயி.",
     "திங்.",
     "செவ்.",
     "புத.",
     "வியா.",
     "வெள்.",
     "சனி"
    ],
    "narrow": [
     "ஞா",
     "தி",
     "செ",
     "பு",
     "வி",
     "வெ",
     "ச"
    ]
   }
  },
  "period": [
   "AM",
   "PM"
  ],
  "era": {
   "gregory": "கி.பி.",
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
    "Ms",
    "' ",
    "d1"
   ],
   "gregory|year:numeric,month:long": [
    "Ml",
    "' ",
    "y"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Ml",
    "' ",
    "d1",
    "', ",
    "Wl"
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
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "B",
    "' ",
    "h1",
    "':",
    "m2"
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
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "B",
    "' ",
    "h1",
    "':",
    "m2"
   ]
  },
  "flex": [
   "இரவு",
   "இரவு",
   "இரவு",
   "அதிகாலை",
   "அதிகாலை",
   "காலை",
   "காலை",
   "காலை",
   "காலை",
   "காலை",
   "காலை",
   "காலை",
   "மதியம்",
   "மதியம்",
   "பிற்பகல்",
   "பிற்பகல்",
   "மாலை",
   "மாலை",
   "அந்தி மாலை",
   "அந்தி மாலை",
   "அந்தி மாலை",
   "இரவு",
   "இரவு",
   "இரவு"
  ],
  "flexAt": {
   "12": "நண்பகல்"
  }
 },
 "ml": {
  "months": {
   "gregory": {
    "long": [
     "ജനുവരി",
     "ഫെബ്രുവരി",
     "മാർച്ച്",
     "ഏപ്രിൽ",
     "മേയ്",
     "ജൂൺ",
     "ജൂലൈ",
     "ഓഗസ്റ്റ്",
     "സെപ്റ്റംബർ",
     "ഒക്‌ടോബർ",
     "നവംബർ",
     "ഡിസംബർ"
    ],
    "short": [
     "ജനു",
     "ഫെബ്രു",
     "മാർ",
     "ഏപ്രി",
     "മേയ്",
     "ജൂൺ",
     "ജൂലൈ",
     "ഓഗ",
     "സെപ്റ്റം",
     "ഒക്ടോ",
     "നവം",
     "ഡിസം"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "മുഹറം",
     "സഫർ",
     "റബീഹുൽ അവ്വൽ",
     "റബീഹുൽ ആഖിർ",
     "ജമാദുൽ അവ്വൽ",
     "ജമാദുൽ ആഖിർ",
     "റജബ്",
     "ശഹബാൻ",
     "റമളാൻ",
     "ശവ്വാൽ",
     "ദുൽ ഖഹദ്",
     "ദുൽ ഹിജ്ജ"
    ],
    "short": [
     "മുഹ.",
     "സഫ.",
     "റബീഹുൽ അവ്വ.",
     "റബീഹുൽ ആഖി.",
     "ജമാദുൽ അവ്വ.",
     "ജമാദുൽ ആഖി.",
     "റജ.",
     "ശഹബാ.",
     "റമദാ.",
     "ശവ്വാ.",
     "ദുൽ ഖഹ.",
     "ദുൽ ഹി."
    ]
   }
  },
  "weekday": {
   "gregory": {
    "long": [
     "ഞായറാഴ്‌ച",
     "തിങ്കളാഴ്‌ച",
     "ചൊവ്വാഴ്‌ച",
     "ബുധനാഴ്‌ച",
     "വ്യാഴാഴ്‌ച",
     "വെള്ളിയാഴ്‌ച",
     "ശനിയാഴ്‌ച"
    ],
    "short": [
     "ഞായർ",
     "തിങ്കൾ",
     "ചൊവ്വ",
     "ബുധൻ",
     "വ്യാഴം",
     "വെള്ളി",
     "ശനി"
    ],
    "narrow": [
     "ഞാ",
     "തി",
     "ചൊ",
     "ബു",
     "വ്യാ",
     "വെ",
     "ശ"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "ഞായറാഴ്‌ച",
     "തിങ്കളാഴ്‌ച",
     "ചൊവ്വാഴ്‌ച",
     "ബുധനാഴ്‌ച",
     "വ്യാഴാഴ്‌ച",
     "വെള്ളിയാഴ്‌ച",
     "ശനിയാഴ്‌ച"
    ],
    "short": [
     "ഞായർ",
     "തിങ്കൾ",
     "ചൊവ്വ",
     "ബുധൻ",
     "വ്യാഴം",
     "വെള്ളി",
     "ശനി"
    ],
    "narrow": [
     "ഞാ",
     "തി",
     "ചൊ",
     "ബു",
     "വ്യാ",
     "വെ",
     "ശ"
    ]
   }
  },
  "period": [
   "AM",
   "PM"
  ],
  "era": {
   "gregory": "എഡി",
   "islamic-umalqura": "ഹിജറ"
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
    "y",
    "' ",
    "Ml",
    "' ",
    "d1"
   ],
   "gregory|year:numeric,month:short,day:numeric": [
    "y",
    "' ",
    "Ms",
    "' ",
    "d1"
   ],
   "gregory|month:long,day:numeric": [
    "Ml",
    "' ",
    "d1"
   ],
   "gregory|month:short,day:numeric": [
    "Ms",
    "' ",
    "d1"
   ],
   "gregory|year:numeric,month:long": [
    "y",
    "' ",
    "Ml"
   ],
   "gregory|weekday:long,month:long,day:numeric": [
    "Ml",
    "' ",
    "d1",
    "', ",
    "Wl"
   ],
   "gregory|weekday:long,year:numeric,month:long,day:numeric": [
    "y",
    "' ",
    "Ml",
    "' ",
    "d1",
    "', ",
    "Wl"
   ],
   "gregory|hour:numeric,minute:2-digit": [
    "h1",
    "':",
    "m2",
    "' ",
    "a"
   ],
   "gregory|dateStyle:long": [
    "y",
    "' ",
    "Ml",
    "' ",
    "d1"
   ],
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "B",
    "' ",
    "h1",
    "':",
    "m2"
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
    "y",
    "' ",
    "Ml",
    "' ",
    "d2"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "G",
    "' ",
    "y",
    "' ",
    "Ms",
    "' ",
    "d2"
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
    "G",
    "' ",
    "y",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Ml",
    "' ",
    "d2",
    "', ",
    "Wl"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "G",
    "' ",
    "y",
    "' ",
    "Ml",
    "' ",
    "d2",
    "', ",
    "Wl"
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
    "y",
    "' ",
    "Ml",
    "' ",
    "d2"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "B",
    "' ",
    "h1",
    "':",
    "m2"
   ]
  },
  "flex": [
   "രാത്രി",
   "രാത്രി",
   "രാത്രി",
   "പുലർച്ചെ",
   "പുലർച്ചെ",
   "പുലർച്ചെ",
   "രാവിലെ",
   "രാവിലെ",
   "രാവിലെ",
   "രാവിലെ",
   "രാവിലെ",
   "രാവിലെ",
   "ഉച്ചയ്ക്ക്",
   "ഉച്ചയ്ക്ക്",
   "ഉച്ചതിരിഞ്ഞ്",
   "വൈകുന്നേരം",
   "വൈകുന്നേരം",
   "വൈകുന്നേരം",
   "സന്ധ്യ",
   "രാത്രി",
   "രാത്രി",
   "രാത്രി",
   "രാത്രി",
   "രാത്രി"
  ],
  "flexAt": {
   "12": "ഉച്ച"
  },
  "weekdayInDate": {
   "gregory": {
    "long": [
     "ഞായറാഴ്‌ച",
     "തിങ്കളാഴ്‌ച",
     "ചൊവ്വാഴ്ച",
     "ബുധനാഴ്‌ച",
     "വ്യാഴാഴ്‌ച",
     "വെള്ളിയാഴ്‌ച",
     "ശനിയാഴ്‌ച"
    ],
    "short": [
     "ഞായർ",
     "തിങ്കൾ",
     "ചൊവ്വ",
     "ബുധൻ",
     "വ്യാഴം",
     "വെള്ളി",
     "ശനി"
    ],
    "narrow": [
     "ഞ",
     "തി",
     "ചൊ",
     "ബു",
     "വ്യാ",
     "വെ",
     "ശ"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "ഞായറാഴ്‌ച",
     "തിങ്കളാഴ്‌ച",
     "ചൊവ്വാഴ്ച",
     "ബുധനാഴ്‌ച",
     "വ്യാഴാഴ്‌ച",
     "വെള്ളിയാഴ്‌ച",
     "ശനിയാഴ്‌ച"
    ],
    "short": [
     "ഞായർ",
     "തിങ്കൾ",
     "ചൊവ്വ",
     "ബുധൻ",
     "വ്യാഴം",
     "വെള്ളി",
     "ശനി"
    ],
    "narrow": [
     "ഞ",
     "തി",
     "ചൊ",
     "ബു",
     "വ്യാ",
     "വെ",
     "ശ"
    ]
   }
  }
 },
 "uz": {
  "months": {
   "gregory": {
    "long": [
     "январ",
     "феврал",
     "март",
     "апрел",
     "май",
     "июн",
     "июл",
     "август",
     "сентябр",
     "октябр",
     "ноябр",
     "декабр"
    ],
    "short": [
     "янв",
     "фев",
     "мар",
     "апр",
     "май",
     "июн",
     "июл",
     "авг",
     "сен",
     "окт",
     "ноя",
     "дек"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "Muharram",
     "Safar",
     "Rabiʻ I",
     "Rabiʻ II",
     "Jumada I",
     "Jumada II",
     "Rajab",
     "Shaʻban",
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
   "gregory": {
    "long": [
     "якшанба",
     "душанба",
     "сешанба",
     "чоршанба",
     "пайшанба",
     "жума",
     "шанба"
    ],
    "short": [
     "якш",
     "душ",
     "сеш",
     "чор",
     "пай",
     "жум",
     "шан"
    ],
    "narrow": [
     "Я",
     "Д",
     "С",
     "Ч",
     "П",
     "Ж",
     "Ш"
    ]
   },
   "islamic-umalqura": {
    "long": [
     "якшанба",
     "душанба",
     "сешанба",
     "чоршанба",
     "пайшанба",
     "жума",
     "шанба"
    ],
    "short": [
     "якш",
     "душ",
     "сеш",
     "чор",
     "пай",
     "жум",
     "шан"
    ],
    "narrow": [
     "Я",
     "Д",
     "С",
     "Ч",
     "П",
     "Ж",
     "Ш"
    ]
   }
  },
  "period": [
   "",
   ""
  ],
  "era": {
   "gregory": "милодий",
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
    "', ",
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
    "', ",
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
    "', ",
    "y"
   ],
   "gregory|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "':",
    "m2"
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
    "y",
    "' ",
    "Ml",
    "' ",
    "d2"
   ],
   "islamic-umalqura|year:numeric,month:short,day:numeric": [
    "G",
    "' ",
    "y",
    "' ",
    "Ms",
    "' ",
    "d2"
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
    "G",
    "' ",
    "y",
    "' ",
    "Ml"
   ],
   "islamic-umalqura|weekday:long,month:long,day:numeric": [
    "Ml",
    "' ",
    "d2",
    "', ",
    "Wl"
   ],
   "islamic-umalqura|weekday:long,year:numeric,month:long,day:numeric": [
    "G",
    "' ",
    "y",
    "' ",
    "Ml",
    "' ",
    "d2",
    "', ",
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
    "y",
    "' ",
    "Ml",
    "' ",
    "d2"
   ],
   "islamic-umalqura|hour:numeric,minute:2-digit,dayPeriod:short": [
    "H",
    "h1",
    "':",
    "m2"
   ]
  }
 }
}
