/**
 * Starter reciter catalog: well-known reciters from Saudi Arabia.
 *
 * This list holds names only. It deliberately has NO audio addresses.
 * Recording sources and their usage terms have not been verified yet, so no
 * audio is linked. In Phase 4 the catalog and its audio move to the database
 * (reciters and recitations tables, see docs/ARCHITECTURE.md), and a recording
 * is published only after its source and license are checked.
 *
 * The Arabic spellings were written by hand and should be reviewed by a
 * native Arabic reader before release.
 */
export interface Reciter {
  /** Stable lowercase identifier, used as the future database slug. */
  id: string;
  nameEn: string;
  nameAr: string;
  country: 'SA';
}

export const SAUDI_RECITERS: readonly Reciter[] = [
  { id: 'abdul-rahman-al-sudais', nameEn: 'Abdul Rahman Al-Sudais', nameAr: 'عبد الرحمن السديس', country: 'SA' },
  { id: 'saud-al-shuraim', nameEn: 'Saud Al-Shuraim', nameAr: 'سعود الشريم', country: 'SA' },
  { id: 'maher-al-muaiqly', nameEn: 'Maher Al-Muaiqly', nameAr: 'ماهر المعيقلي', country: 'SA' },
  { id: 'yasser-al-dosari', nameEn: 'Yasser Al-Dosari', nameAr: 'ياسر الدوسري', country: 'SA' },
  { id: 'bandar-baleela', nameEn: 'Bandar Baleela', nameAr: 'بندر بليلة', country: 'SA' },
  { id: 'abdullah-awad-al-juhany', nameEn: 'Abdullah Awad Al-Juhany', nameAr: 'عبد الله عواد الجهني', country: 'SA' },
  { id: 'saad-al-ghamdi', nameEn: 'Saad Al-Ghamdi', nameAr: 'سعد الغامدي', country: 'SA' },
  { id: 'ahmad-al-ajmi', nameEn: 'Ahmad Al-Ajmi', nameAr: 'أحمد العجمي', country: 'SA' },
  { id: 'ali-jaber', nameEn: 'Ali Jaber', nameAr: 'علي جابر', country: 'SA' },
  { id: 'abdullah-basfar', nameEn: 'Abdullah Basfar', nameAr: 'عبد الله بصفر', country: 'SA' },
  { id: 'ali-al-hudhaify', nameEn: 'Ali Al-Hudhaify', nameAr: 'علي الحذيفي', country: 'SA' },
  { id: 'salah-al-budair', nameEn: 'Salah Al-Budair', nameAr: 'صلاح البدير', country: 'SA' },
  { id: 'abdul-muhsin-al-qasim', nameEn: 'Abdul Muhsin Al-Qasim', nameAr: 'عبد المحسن القاسم', country: 'SA' },
  { id: 'abdul-bari-al-thubaity', nameEn: 'Abdul Bari Al-Thubaity', nameAr: 'عبد الباري الثبيتي', country: 'SA' },
];
