const DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function digits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => DIGITS[Number(d)]);
}

export function megabytes(bytes: number): string {
  return `${digits(Math.round(bytes / 1_000_000))} مگابایت`;
}

export function percent(share: number): string {
  return `${digits(Math.floor(Math.min(1, Math.max(0, share)) * 100))}٪`;
}

/** 75 → ۱:۱۵, 3675 → ۱:۰۱:۱۵ */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return digits(h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`);
}
