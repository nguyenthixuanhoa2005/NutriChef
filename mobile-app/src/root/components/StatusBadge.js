import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, STATUS_TOKENS, THEME } from '../theme';

const TONE_MAP = {
  neutral: { bg: COLORS.surfaceSubtle, color: COLORS.textSecondary, border: COLORS.border },
  primary: { bg: COLORS.primarySoft, color: COLORS.primaryDark, border: COLORS.primaryBorder },
  admin: { bg: COLORS.adminSoft, color: COLORS.admin, border: COLORS.adminSoft },
  info: { bg: COLORS.infoSoft, color: COLORS.infoDark, border: COLORS.infoBorder },
  success: { bg: COLORS.successSoft, color: COLORS.successDark, border: COLORS.successBorder },
  warning: { bg: COLORS.warningSoft, color: COLORS.warningDark, border: COLORS.warningBorder },
  danger: { bg: COLORS.dangerSoft, color: COLORS.danger, border: COLORS.dangerBorder },
};

/**
 * Reusable pill badge for status labels, roles, or tags.
 */
export function StatusBadge({
  label,
  status,
  tone = 'neutral',
  icon = null,
  size = 'md',
  style,
  textStyle,
}) {
  const statusToken = status ? STATUS_TOKENS[String(status).toUpperCase()] : null;
  const palette = statusToken || TONE_MAP[tone] || TONE_MAP.neutral;
  const text = label || statusToken?.label || status || '';

  return (
    <View
      style={[
        styles.badge,
        size === 'sm' && styles.badgeSm,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.text,
          size === 'sm' && styles.textSm,
          { color: palette.color },
          textStyle,
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.xs,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  text: {
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  textSm: {
    fontSize: 11,
  },
});
