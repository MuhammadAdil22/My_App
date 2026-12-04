import { AmiriQuran_400Regular } from '@expo-google-fonts/amiri-quran/400Regular';
import { NotoNaskhArabic_400Regular } from '@expo-google-fonts/noto-naskh-arabic/400Regular';

/**
 * Amiri Quran: made for Quran text; covers every character in the Tanzil Uthmani text.
 * Noto Naskh Arabic: clear Naskh with the extra letters Pashto and Urdu need.
 * Both are open-licence fonts (SIL OFL) from Google Fonts.
 */
export const fontFamily = {
  quran: 'AmiriQuran_400Regular',
  naskh: 'NotoNaskhArabic_400Regular',
} as const;

export const fontSources = {
  AmiriQuran_400Regular,
  NotoNaskhArabic_400Regular,
};
