import { Platform } from 'react-native';
import { COLORS, STATUS_TOKENS, withAlpha } from './colors';

export const FONTS = {
  regular: Platform.select({
    ios: undefined,
    android: 'sans-serif',
    default: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  }),
  medium: Platform.select({
    ios: undefined,
    android: 'sans-serif-medium',
    default: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  }),
  bold: Platform.select({
    ios: undefined,
    android: 'sans-serif',
    default: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  }),
};

export const THEME = {
  colors: COLORS,
  status: STATUS_TOKENS,
  fonts: FONTS,
  radius: {
    xs: 8,
    sm: 10,
    md: 14,
    lg: 18,
    xl: 22,
    xxl: 28,
    pill: 999,
  },
  spacing: {
    xxs: 4,
    xs: 6,
    sm: 10,
    md: 16,
    lg: 20,
    xl: 24,
    xxl: 32,
  },
  shadow: {
    card: {
      shadowColor: COLORS.text,
      shadowOpacity: 0.06,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 12,
      elevation: 2,
    },
    elevated: {
      shadowColor: COLORS.text,
      shadowOpacity: 0.14,
      shadowOffset: { width: 0, height: 10 },
      shadowRadius: 18,
      elevation: 8,
    },
    accent: {
      shadowColor: COLORS.primary,
      shadowOpacity: 0.22,
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 12,
      elevation: 3,
    },
  },
};

export const FONT_REGULAR = THEME.fonts.regular;
export const FONT_MEDIUM = THEME.fonts.medium;
export const FONT_BOLD = THEME.fonts.bold;

export { COLORS, STATUS_TOKENS, withAlpha };
