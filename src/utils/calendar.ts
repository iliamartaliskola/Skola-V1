import { Language, SchoolEvent } from '../types';

export const MONTH_NAMES: Record<Language, string[]> = {
  ka: [
    'იანვარი',
    'თებერვალი',
    'მარტი',
    'აპრილი',
    'მაისი',
    'ივნისი',
    'ივლისი',
    'აგვისტო',
    'სექტემბერი',
    'ოქტომბერი',
    'ნოემბერი',
    'დეკემბერი',
  ],
  es: [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ],
  eu: [
    'Urtarrila',
    'Otsaila',
    'Martxoa',
    'Apirila',
    'Maiatza',
    'Ekaina',
    'Uztaila',
    'Abuztua',
    'Iraila',
    'Urria',
    'Azaroa',
    'Abendua',
  ],
};

// Mon -> Sun (ISO 8601 week order matching react-calendar's default 'iso8601' calendarType)
export const SHORT_WEEKDAYS: Record<Language, string[]> = {
  ka: ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'],
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  eu: ['Al', 'As', 'Az', 'Og', 'Or', 'Lr', 'Ig'],
};

const PARSE_MONTH_MAP: Array<[string, number]> = [
  ['იანვ', 1],
  ['თებ', 2],
  ['მარტ', 3],
  ['აპრ', 4],
  ['მაის', 5],
  ['ივნ', 6],
  ['ივლ', 7],
  ['აგვ', 8],
  ['სექტ', 9],
  ['ოქტ', 10],
  ['ნოემბ', 11],
  ['დეკ', 12],
  ['enero', 1],
  ['febrero', 2],
  ['marzo', 3],
  ['abril', 4],
  ['mayo', 5],
  ['junio', 6],
  ['julio', 7],
  ['agosto', 8],
  ['septiembre', 9],
  ['setiembre', 9],
  ['octubre', 10],
  ['noviembre', 11],
  ['diciembre', 12],
  ['urtarril', 1],
  ['otsail', 2],
  ['martxo', 3],
  ['apiril', 4],
  ['maiatz', 5],
  ['ekain', 6],
  ['uztail', 7],
  ['abuztu', 8],
  ['irail', 9],
  ['urri', 10],
  ['azaro', 11],
  ['abendu', 12],
];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateKey(dateKey: string): Date | null {
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function parseEventDateKey(
  ev: Pick<SchoolEvent, 'eventDate' | 'dateLabel'>,
  fallbackYear = 2026,
): string | null {
  if (ev.eventDate && /^\d{4}-\d{2}-\d{2}$/.test(ev.eventDate.trim())) {
    return ev.eventDate.trim();
  }

  const label = (ev.dateLabel || '').trim().toLowerCase();
  if (!label) return null;

  const isoMatch = label.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  const dmyMatch = label.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    return `${dmyMatch[3]}-${month}-${day}`;
  }

  let matchedMonth: number | null = null;
  for (const [token, monthNum] of PARSE_MONTH_MAP) {
    if (label.includes(token)) {
      matchedMonth = monthNum;
      break;
    }
  }
  if (!matchedMonth) return null;

  const yearMatch = label.match(/\b(20\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : fallbackYear;

  const dayMatch = label.match(/\b([1-9]|[12]\d|3[01])\b/);
  const day = dayMatch ? Number(dayMatch[1]) : 1;

  return `${year}-${String(matchedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export interface SchoolHoliday {
  dateKey: string;
  titleKa: string;
  titleEs: string;
  titleEu: string;
  kind: 'georgian' | 'local';
  isNonSchoolDay?: boolean;
}

const FIXED_HOLIDAYS: Array<{
  mmdd: string;
  titleKa: string;
  titleEs: string;
  titleEu: string;
  kind: 'georgian' | 'local';
  isNonSchoolDay?: boolean;
}> = [
  {
    mmdd: '01-01',
    titleKa: 'ახალი წელი · არასასწავლო დღე',
    titleEs: 'Año Nuevo · Día no lectivo',
    titleEu: 'Urteberri Eguna · Eskola oporrak',
    kind: 'local',
    isNonSchoolDay: true,
  },
  {
    mmdd: '01-06',
    titleKa: 'ნათლისღება (ესპანეთი · Reyes Magos)',
    titleEs: 'Epifanía del Señor (Reyes)',
    titleEu: 'Errege Eguna',
    kind: 'local',
    isNonSchoolDay: true,
  },
  {
    mmdd: '01-07',
    titleKa: 'ქრისტეშობის დღესასწაული (საქართველო)',
    titleEs: 'Navidad Ortodoxa Georgiana',
    titleEu: 'Georgiar Eguberri Eguna',
    kind: 'georgian',
    isNonSchoolDay: true,
  },
  {
    mmdd: '01-19',
    titleKa: 'ნათლისღება (მართლმადიდებლური დღესასწაული)',
    titleEs: 'Epifanía Ortodoxa (Bautismo de Cristo)',
    titleEu: 'Ortodoxoen Epifania',
    kind: 'georgian',
  },
  {
    mmdd: '03-03',
    titleKa: 'დედის დღე საქართველოში',
    titleEs: 'Día de la Madre en Georgia',
    titleEu: 'Amaren Eguna Georgian',
    kind: 'georgian',
  },
  {
    mmdd: '04-09',
    titleKa: 'საქართველოს ეროვნული ერთიანობის დღე',
    titleEs: 'Día de la Unidad Nacional de Georgia',
    titleEu: 'Georgiako Batasun Nazionalaren Eguna',
    kind: 'georgian',
  },
  {
    mmdd: '04-14',
    titleKa: 'დედაენის — ქართული ენის დღე',
    titleEs: 'Día de la Lengua Georgiana (Deda Ena)',
    titleEu: 'Georgieraren Eguna (Deda Ena)',
    kind: 'georgian',
  },
  {
    mmdd: '04-28',
    titleKa: 'სან პრუდენსიო · არაბას (ვიტორია) მხარის დღესასწაული',
    titleEs: 'San Prudencio · Fiesta de Álava',
    titleEu: 'San Prudentzio · Arabako Jaia',
    kind: 'local',
  },
  {
    mmdd: '05-01',
    titleKa: 'შრომის საერთაშორისო დღე',
    titleEs: 'Día Internacional del Trabajo',
    titleEu: 'Langileen Eguna',
    kind: 'local',
  },
  {
    mmdd: '05-06',
    titleKa: 'გიორგობა · წმ. გიორგის სამრევლოს დღესასწაული',
    titleEs: 'Giorgoba · Fiesta Patronal de San Jorge',
    titleEu: 'Giorgoba · San Jorge Parrokiako Jaia',
    kind: 'georgian',
  },
  {
    mmdd: '05-26',
    titleKa: 'საქართველოს დამოუკიდებლობის დღე',
    titleEs: 'Día de la Independencia de Georgia',
    titleEu: 'Georgiako Independentzia Eguna',
    kind: 'georgian',
  },
  {
    mmdd: '07-25',
    titleKa: 'სანტიაგოს დღესასწაული (ვიტორია · Día del Blusa)',
    titleEs: 'Santiago Apóstol · Día del Blusa y de la Neska',
    titleEu: 'Santiago Eguna · Blusa eta Neskaren Eguna',
    kind: 'local',
  },
  {
    mmdd: '08-05',
    titleKa: 'ვიტორია-გასტეიზის დღესასწაული (La Blanca)',
    titleEs: 'Fiestas de la Virgen Blanca (Vitoria-Gasteiz)',
    titleEu: 'Andre Maria Zuriaren Jaiak (Vitoria-Gasteiz)',
    kind: 'local',
  },
  {
    mmdd: '08-28',
    titleKa: 'მარიამობა · ყოვლადწმინდა ღვთისმშობლის მიძინება',
    titleEs: 'Dormición de la Virgen (Mariamoba)',
    titleEu: 'Mariamoba · Ama Birjinaren Jaia',
    kind: 'georgian',
  },
  {
    mmdd: '10-12',
    titleKa: 'ესპანეთის ეროვნული დღესასწაული',
    titleEs: 'Fiesta Nacional de España',
    titleEu: 'Espainiako Jai Nazionala',
    kind: 'local',
  },
  {
    mmdd: '10-14',
    titleKa: 'სვეტიცხოვლობა · მცხეთობის დღესასწაული',
    titleEs: 'Svetitskhovloba (Fiesta de Mtskheta)',
    titleEu: 'Svetitskhovloba Jaia',
    kind: 'georgian',
  },
  {
    mmdd: '11-01',
    titleKa: 'ყველაწმინდის დღე (Todos los Santos)',
    titleEs: 'Día de Todos los Santos',
    titleEu: 'Santu Guztien Eguna',
    kind: 'local',
  },
  {
    mmdd: '11-23',
    titleKa: 'გიორგობა · ქართული ეროვნული დღესასწაული',
    titleEs: 'Giorgoba · Festividad de San Jorge',
    titleEu: 'Giorgoba · San Jorge Jaia',
    kind: 'georgian',
  },
  {
    mmdd: '12-06',
    titleKa: 'ესპანეთის კონსტიტუციის დღე',
    titleEs: 'Día de la Constitución Española',
    titleEu: 'Espainiako Konstituzioaren Eguna',
    kind: 'local',
  },
  {
    mmdd: '12-08',
    titleKa: 'უბიწოდ ჩასახვის დღე (ესპანეთი)',
    titleEs: 'Inmaculada Concepción',
    titleEu: 'Sortzez Garbia',
    kind: 'local',
  },
  {
    mmdd: '12-25',
    titleKa: 'შობა (ესპანეთი) · სადღესასწაულო არდადეგები',
    titleEs: 'Navidad · Vacaciones escolares',
    titleEu: 'Eguberria · Eskola oporrak',
    kind: 'local',
    isNonSchoolDay: true,
  },
];

function addDays(date: Date, offset: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
  return next;
}

// Meeus/Julian Easter converted to Gregorian calendar (exact for 1900–2099)
function getOrthodoxEasterDate(year: number): Date {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31); // 3=March, 4=April in Julian
  const day = ((d + e + 114) % 31) + 1;
  const julianAsLocal = new Date(year, month - 1, day);
  // Julian -> Gregorian offset for 1900..2099 is +13 days
  return addDays(julianAsLocal, 13);
}

// Anonymous Gregorian algorithm for Western Easter (Semana Santa in Basque Country/Spain)
function getWesternEasterDate(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

export function getSchoolHolidaysForYear(year: number): Map<string, SchoolHoliday[]> {
  const map = new Map<string, SchoolHoliday[]>();
  const pushHoliday = (dateKey: string, entry: Omit<SchoolHoliday, 'dateKey'>) => {
    const list = map.get(dateKey) || [];
    list.push({ dateKey, ...entry });
    map.set(dateKey, list);
  };

  for (const item of FIXED_HOLIDAYS) {
    pushHoliday(`${year}-${item.mmdd}`, {
      titleKa: item.titleKa,
      titleEs: item.titleEs,
      titleEu: item.titleEu,
      kind: item.kind,
      isNonSchoolDay: item.isNonSchoolDay,
    });
  }

  // Movable Georgian Orthodox Easter Holidays
  const orthoEaster = getOrthodoxEasterDate(year);
  pushHoliday(toDateKey(addDays(orthoEaster, -2)), {
    titleKa: 'წითელი პარასკევი (მართლმადიდებლური)',
    titleEs: 'Viernes Santo Ortodoxo',
    titleEu: 'Ostiral Santu Ortodoxoa',
    kind: 'georgian',
    isNonSchoolDay: true,
  });
  pushHoliday(toDateKey(orthoEaster), {
    titleKa: 'ბრწყინვალე აღდგომა ქრისტესი',
    titleEs: 'Pascua Ortodoxa Georgiana',
    titleEu: 'Georgiar Pazko Igandea',
    kind: 'georgian',
    isNonSchoolDay: true,
  });
  pushHoliday(toDateKey(addDays(orthoEaster, 1)), {
    titleKa: 'ბრწყინვალე ორშაბათი (მიცვალებულთა ხსენება)',
    titleEs: 'Lunes de Pascua Ortodoxo',
    titleEu: 'Pazko Astelehen Ortodoxoa',
    kind: 'georgian',
    isNonSchoolDay: true,
  });

  // Movable Basque / Spanish Holy Week (Semana Santa)
  const westEaster = getWesternEasterDate(year);
  pushHoliday(toDateKey(addDays(westEaster, -3)), {
    titleKa: 'დიდი ხუთშაბათი (ესპანეთი · Jueves Santo)',
    titleEs: 'Jueves Santo (País Vasco)',
    titleEu: 'Ostegun Santua (Euskal Herria)',
    kind: 'local',
    isNonSchoolDay: true,
  });
  pushHoliday(toDateKey(addDays(westEaster, -2)), {
    titleKa: 'დიდი პარასკევი (ესპანეთი · Viernes Santo)',
    titleEs: 'Viernes Santo',
    titleEu: 'Ostiral Santua',
    kind: 'local',
    isNonSchoolDay: true,
  });
  pushHoliday(toDateKey(addDays(westEaster, 1)), {
    titleKa: 'აღდგომის ორშაბათი (ბასკეთი · Lunes de Pascua)',
    titleEs: 'Lunes de Pascua (País Vasco)',
    titleEu: 'Pazko Astelehena (Euskal Herria)',
    kind: 'local',
    isNonSchoolDay: true,
  });

  return map;
}

export function isSundaySchoolSessionDate(
  date: Date,
  holidayMap?: Map<string, SchoolHoliday[]>,
  customHolidayDates?: Set<string>,
): boolean {
  if (date.getDay() !== 0) return false;
  const month = date.getMonth() + 1;
  // Academic year: September through June (July & August summer recess)
  if (month === 7 || month === 8) return false;
  const key = toDateKey(date);
  if (customHolidayDates?.has(key)) return false;
  const holidays = holidayMap?.get(key);
  if (
    holidays?.some(
      (h) =>
        h.isNonSchoolDay ||
        h.dateKey.endsWith('-01-01') ||
        h.dateKey.endsWith('-12-25'),
    )
  ) {
    return false;
  }
  return true;
}

export function formatCalendarDateHeading(date: Date, lang: Language): string {
  const monthName = MONTH_NAMES[lang][date.getMonth()] || '';
  const day = date.getDate();
  const year = date.getFullYear();
  // JS Date.getDay(): 0 = Sun..6 = Sat -> map to Mon-first index 0..6
  const monIndex = (date.getDay() + 6) % 7;
  const weekday = SHORT_WEEKDAYS[lang][monIndex] || '';
  if (lang === 'ka') {
    return `${day} ${monthName}, ${year} · ${weekday}`;
  }
  if (lang === 'eu') {
    return `${year}ko ${monthName.toLowerCase()}ren ${day}a · ${weekday}`;
  }
  return `${day} de ${monthName.toLowerCase()} de ${year} · ${weekday}`;
}

export function formatMonthYearLabel(date: Date, lang: Language): string {
  const monthName = MONTH_NAMES[lang][date.getMonth()] || '';
  return `${monthName} ${date.getFullYear()}`;
}

export function formatShortWeekdayLabel(date: Date, lang: Language): string {
  const monIndex = (date.getDay() + 6) % 7;
  return SHORT_WEEKDAYS[lang][monIndex] || '';
}
