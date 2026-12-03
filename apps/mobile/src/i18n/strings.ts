export type Locale = 'en' | 'ur' | 'ps' | 'ar';

export interface LocaleInfo {
  code: Locale;
  /** Name of the language written in that language. */
  nativeName: string;
  rtl: boolean;
}

export const LOCALES: readonly LocaleInfo[] = [
  { code: 'en', nativeName: 'English', rtl: false },
  { code: 'ur', nativeName: 'اردو', rtl: true },
  { code: 'ps', nativeName: 'پښتو', rtl: true },
  { code: 'ar', nativeName: 'العربية', rtl: true },
];

export const DEFAULT_LOCALE: Locale = 'en';

/**
 * Interface strings only. This file never contains Quran text or Quran
 * translations; those come from verified datasets (see docs/ARCHITECTURE.md,
 * section 5, at the repository root).
 *
 * The Urdu, Pashto and Arabic labels below are short UI words written by
 * Claude, not by a translator. Any label not translated falls back to English.
 * A native speaker must review them before release.
 */
const en = {
  'tabs.home': 'Home',
  'tabs.read': 'Read',
  'tabs.listen': 'Listen',
  'tabs.cloud': 'My Cloud',
  'tabs.profile': 'Profile',

  'home.continueReading': 'Continue Reading',
  'home.continueListening': 'Continue Listening',
  'home.recentlyPlayed': 'Recently Played',
  'home.favoriteSurahs': 'Favorite Surahs',
  'home.popularReciters': 'Popular Reciters',
  'home.dailyGoal': 'Daily Reading Goal',
  'home.recentUploads': 'Recently Uploaded Documents',
  'home.libraries': 'Libraries',
  'home.publicLibrary': 'Public Library',
  'home.personalLibrary': 'Personal Library',
  'home.nothingYet': 'Nothing here yet.',

  'read.title': 'Read the Quran',
  'listen.title': 'Listen',
  'listen.reciters': 'Reciters',
  'listen.audioNotLinked': 'Audio is not linked yet.',
  'cloud.title': 'My Cloud',
  'cloud.quranPdfs': 'My Quran Cloud',
  'cloud.audio': 'My Audio',
  'cloud.books': 'My Books',
  'cloud.addQuran': 'Add Quran PDF',
  'cloud.addBook': 'Add book (PDF)',
  'cloud.addAudio': 'Add MP3 audio',
  'cloud.fileLanguage': 'Language of the Quran PDF',
  'cloud.empty': 'Nothing added yet.',
  'cloud.adding': 'Adding…',
  'cloud.summary.added': 'Added {n}.',
  'cloud.summary.skipped': 'Skipped {n}:',
  'cloud.localNote': 'Files are kept on this phone only for now. Cloud backup comes after sign-in is built.',
  'cloud.open': 'Open',
  'cloud.edit': 'Edit',
  'cloud.delete': 'Delete',
  'cloud.save': 'Save',
  'cloud.cancel': 'Cancel',
  'cloud.titleField': 'Title',
  'cloud.reciterField': 'Reciter',
  'cloud.deleteTitle': 'Delete this file?',
  'cloud.deleteMessage': '"{title}" will be removed from this phone. Your original file is not touched.',
  'cloud.err.unsupported': 'not a valid file of this type',
  'cloud.err.empty': 'the file is empty',
  'cloud.err.tooLarge': 'the file is too large',
  'cloud.err.duplicate': 'already in your library as "{title}"',
  'cloud.err.storage': 'could not be saved (check free space)',
  'cloud.err.invalidTitle': 'The title must be 1 to 200 characters.',
  'cloud.err.generic': 'Something went wrong. Please try again.',
  'cloud.loadError': 'Your saved library could not be read.',
  'cloud.progress.page': 'Page {page} of {total}',
  'cloud.progress.pageOnly': 'Page {page}',
  'cloud.progress.time': '{pos} of {total}',

  'common.back': 'Back',
  'common.notFound': 'This file is no longer in your library.',

  'pdf.prev': 'Previous page',
  'pdf.next': 'Next page',
  'pdf.goTo': 'Go to page',
  'pdf.go': 'Go',
  'pdf.page': 'Page {page} of {total}',
  'pdf.error': 'This PDF could not be opened.',

  'audio.play': 'Play',
  'audio.pause': 'Pause',
  'audio.back15': 'Back 15 seconds',
  'audio.forward15': 'Forward 15 seconds',
  'audio.prev': 'Previous track',
  'audio.next': 'Next track',
  'audio.speed': 'Speed',
  'audio.repeatOn': 'Repeat: on',
  'audio.repeatOff': 'Repeat: off',
  'audio.seekbar': 'Playback position',

  'profile.title': 'Profile',
  'profile.appearance': 'Appearance',
  'profile.language': 'Language',
  'profile.theme.system': 'System',
  'profile.theme.light': 'Light',
  'profile.theme.dark': 'Dark',
  'profile.restartForDirection': 'Restart the app to apply the new text direction.',
  'profile.version': 'Version',

  'status.notBuilt': 'This section is not built yet.',
} as const;

export type StringKey = keyof typeof en;
type Strings = Record<StringKey, string>;

const ur: Strings = {
  ...en,
  'tabs.home': 'ہوم',
  'tabs.read': 'پڑھیں',
  'tabs.listen': 'سنیں',
  'tabs.cloud': 'میرا کلاؤڈ',
  'tabs.profile': 'پروفائل',
  'profile.title': 'پروفائل',
  'profile.appearance': 'ظاہری شکل',
  'profile.language': 'زبان',
  'profile.theme.system': 'سسٹم',
  'profile.theme.light': 'روشن',
  'profile.theme.dark': 'گہرا',
  'cloud.books': 'میری کتابیں',
  'cloud.addQuran': 'قرآن پی ڈی ایف شامل کریں',
  'cloud.addBook': 'کتاب شامل کریں (پی ڈی ایف)',
  'cloud.addAudio': 'ایم پی تھری آڈیو شامل کریں',
  'cloud.open': 'کھولیں',
  'cloud.edit': 'ترمیم',
  'cloud.delete': 'حذف کریں',
  'cloud.save': 'محفوظ کریں',
  'cloud.cancel': 'منسوخ',
  'common.back': 'واپس',
  'audio.play': 'چلائیں',
  'audio.pause': 'روکیں',
};

const ps: Strings = {
  ...en,
  'tabs.home': 'کور',
  'tabs.read': 'لوستل',
  'tabs.listen': 'اورېدل',
  'tabs.cloud': 'زما کلاوډ',
  'tabs.profile': 'پروفایل',
  'profile.title': 'پروفایل',
  'profile.language': 'ژبه',
  'profile.theme.system': 'سیسټم',
  'profile.theme.light': 'روښانه',
  'profile.theme.dark': 'تیاره',
  'cloud.books': 'زما کتابونه',
  'cloud.addQuran': 'د قرآن PDF زیاتول',
  'cloud.addBook': 'کتاب زیات کړئ (PDF)',
  'cloud.addAudio': 'MP3 آډیو زیات کړئ',
  'cloud.open': 'پرانیستل',
  'cloud.edit': 'سمول',
  'cloud.delete': 'ړنګول',
  'cloud.save': 'خوندي کړئ',
  'cloud.cancel': 'لغوه',
  'common.back': 'شاته',
  'audio.play': 'غږول',
  'audio.pause': 'ودرول',
};

const ar: Strings = {
  ...en,
  'tabs.home': 'الرئيسية',
  'tabs.read': 'اقرأ',
  'tabs.listen': 'استمع',
  'tabs.cloud': 'سحابتي',
  'tabs.profile': 'الملف الشخصي',
  'profile.title': 'الملف الشخصي',
  'profile.language': 'اللغة',
  'profile.theme.system': 'النظام',
  'profile.theme.light': 'فاتح',
  'profile.theme.dark': 'داكن',
  'cloud.books': 'كتبي',
  'cloud.addQuran': 'إضافة مصحف PDF',
  'cloud.addBook': 'إضافة كتاب (PDF)',
  'cloud.addAudio': 'إضافة صوت MP3',
  'cloud.open': 'فتح',
  'cloud.edit': 'تعديل',
  'cloud.delete': 'حذف',
  'cloud.save': 'حفظ',
  'cloud.cancel': 'إلغاء',
  'common.back': 'رجوع',
  'audio.play': 'تشغيل',
  'audio.pause': 'إيقاف مؤقت',
};

export const strings: Record<Locale, Strings> = { en, ur, ps, ar };

export function isRtlLocale(locale: Locale): boolean {
  return LOCALES.find((l) => l.code === locale)?.rtl ?? false;
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && LOCALES.some((l) => l.code === value);
}

/** Maps a device language tag such as "ur-PK" or "ps_AF" to a supported locale. */
export function detectLocale(deviceTag: string | null | undefined): Locale {
  const base = deviceTag?.toLowerCase().split(/[-_]/)[0];
  return isLocale(base) ? base : DEFAULT_LOCALE;
}

/** Looks a key up in the locale, falling back to English. */
export function translate(locale: Locale, key: StringKey): string {
  return strings[locale][key] ?? strings.en[key];
}
