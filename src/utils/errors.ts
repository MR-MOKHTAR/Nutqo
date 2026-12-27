import type { ErrorCode } from 'tinyasr';

const MESSAGES: Record<ErrorCode, string> = {
  network: 'اینترنت قطع شد. آن‌چه دانلود شده می‌ماند و از همان‌جا ادامه پیدا می‌کند.',
  'no-space': 'فضای خالی گوشی کافی نیست. کمی جا باز کن و دوباره امتحان کن.',
  storage: 'ذخیره روی گوشی انجام نشد. فضای خالی را بررسی کن و دوباره امتحان کن.',
  corrupt: 'فایل مدل خراب رسید و پاک شد. دوباره دانلودش کن.',
  cancelled: '',
  busy: 'کار دیگری در حال انجام است. اول صبر کن تمام شود یا متوقفش کن.',
  'not-installed': 'مدل این زبان روی گوشی نیست. اول دانلودش کن.',
  microphone: 'میکروفون باز نشد. شاید اپ دیگری از آن استفاده می‌کند.',
  'no-audio': 'این فایل صدا ندارد.',
  unreadable: 'این فایل خوانده نشد. شاید خراب است یا گوشی قالبش را نمی‌شناسد.',
  engine: 'موتور تبدیل گفتار خطا داد. دوباره امتحان کن.',
};

export function errorCode(error: unknown): ErrorCode {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code in MESSAGES ? (code as ErrorCode) : 'engine';
}

export function errorMessage(code: ErrorCode): string {
  return MESSAGES[code];
}
