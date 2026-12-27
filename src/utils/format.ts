export type Digits = 'fa' | 'ar' | 'en';

const DIGITS: Record<Digits, string> = { fa: '۰۱۲۳۴۵۶۷۸۹', ar: '٠١٢٣٤٥٦٧٨٩', en: '0123456789' };

export function digits(value: number | string, language: Digits): string {
  return String(value).replace(/\d/g, (d) => DIGITS[language][Number(d)]);
}

export function percent(share: number, language: Digits): string {
  const n = digits(Math.floor(Math.min(1, Math.max(0, share)) * 100), language);
  return language === 'en' ? `${n}%` : `${n}٪`;
}

/** 75 → 1:15, 3675 → 1:01:15 */
export function clock(seconds: number, language: Digits): string {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return digits(h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${two(m)}:${two(s % 60)}`, language);
}

/** Which part of a list a moment belongs to. */
export function dayOf(time: number, now: number): 'today' | 'yesterday' | 'week' | 'older' {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  if (time >= midnight) return 'today';
  const back = (days: number) => new Date(midnight).setDate(new Date(midnight).getDate() - days);
  return time >= back(1) ? 'yesterday' : time >= back(7) ? 'week' : 'older';
}
