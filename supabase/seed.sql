-- Starter reciter catalog (names only). Mirrors apps/mobile/src/data/reciters.ts.
-- No recordings are seeded: audio is added later, one recording at a time,
-- only from a source whose license has been checked.
insert into public.reciters (slug, name_en, name_ar, country_code) values
  ('abdul-rahman-al-sudais', 'Abdul Rahman Al-Sudais', 'عبد الرحمن السديس', 'SA'),
  ('saud-al-shuraim', 'Saud Al-Shuraim', 'سعود الشريم', 'SA'),
  ('maher-al-muaiqly', 'Maher Al-Muaiqly', 'ماهر المعيقلي', 'SA'),
  ('yasser-al-dosari', 'Yasser Al-Dosari', 'ياسر الدوسري', 'SA'),
  ('bandar-baleela', 'Bandar Baleela', 'بندر بليلة', 'SA'),
  ('abdullah-awad-al-juhany', 'Abdullah Awad Al-Juhany', 'عبد الله عواد الجهني', 'SA'),
  ('saad-al-ghamdi', 'Saad Al-Ghamdi', 'سعد الغامدي', 'SA'),
  ('ahmad-al-ajmi', 'Ahmad Al-Ajmi', 'أحمد العجمي', 'SA'),
  ('ali-jaber', 'Ali Jaber', 'علي جابر', 'SA'),
  ('abdullah-basfar', 'Abdullah Basfar', 'عبد الله بصفر', 'SA'),
  ('ali-al-hudhaify', 'Ali Al-Hudhaify', 'علي الحذيفي', 'SA'),
  ('salah-al-budair', 'Salah Al-Budair', 'صلاح البدير', 'SA'),
  ('abdul-muhsin-al-qasim', 'Abdul Muhsin Al-Qasim', 'عبد المحسن القاسم', 'SA'),
  ('abdul-bari-al-thubaity', 'Abdul Bari Al-Thubaity', 'عبد الباري الثبيتي', 'SA')
on conflict (slug) do nothing;
