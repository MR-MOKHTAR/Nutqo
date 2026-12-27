import type { AppLanguage } from '@/settings';

/** The languages of the app, each in its own words. */
export const LANGUAGES: { code: AppLanguage; name: string; hello: string }[] = [
  { code: 'fa', name: 'فارسی', hello: 'سلام' },
  { code: 'ar', name: 'العربية', hello: 'أهلًا' },
  { code: 'en', name: 'English', hello: 'Hello' },
];
