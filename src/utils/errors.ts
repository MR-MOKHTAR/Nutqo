import type { ErrorCode } from 'tinyasr';

import { strings } from '@/i18n';

export function errorCode(error: unknown): ErrorCode {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code in strings.errors ? (code as ErrorCode) : 'engine';
}
