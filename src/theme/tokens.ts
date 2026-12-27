export const FONT = 'Vazirmatn';
export const ICON_FONT = 'MaterialSymbols_400Regular';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Panels are rounder than what lies on them. */
export const radius = { sm: 10, md: 16, lg: 28 } as const;

/** The smallest height of anything to press. */
export const TOUCH = 48;

/** Content stops growing here on tablets. */
export const MAX_WIDTH = 680;

export const type = {
  display: { fontSize: 44, lineHeight: 72, fontWeight: '800' },
  title: { fontSize: 22, lineHeight: 36, fontWeight: '800' },
  heading: { fontSize: 17, lineHeight: 28, fontWeight: '600' },
  transcript: { fontSize: 19, lineHeight: 36, fontWeight: '400' },
  body: { fontSize: 16, lineHeight: 28, fontWeight: '400' },
  small: { fontSize: 14, lineHeight: 24, fontWeight: '400' },
} as const;

/** Milliseconds. */
export const motion = { press: 120, change: 200 } as const;
