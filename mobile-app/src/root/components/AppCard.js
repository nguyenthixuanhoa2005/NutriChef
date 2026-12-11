import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { COLORS, THEME } from '../theme';

const CARD_VARIANTS = {
  default: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  subtle: {
    backgroundColor: COLORS.surfaceAlt,
    borderColor: COLORS.borderSubtle,
  },
  soft: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  warning: {
    backgroundColor: COLORS.warningSoft,
    borderColor: COLORS.warningBorder,
  },
  success: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.successBorder,
  },
  danger: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
  },
};

/**
 * Reusable surface card supporting static and pressable modes.
 */
export function AppCard({
  children,
  variant = 'default',
  padded = true,
  onPress,
  disabled = false,
  style,
}) {
  const palette = CARD_VARIANTS[variant] || CARD_VARIANTS.default;
  const cardStyles = [
    styles.card,
    palette,
    padded && styles.padded,
    style,
  ];

  if (typeof onPress === 'function') {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [cardStyles, pressed && styles.pressed]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={cardStyles}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    ...THEME.shadow.card,
  },
  padded: {
    padding: THEME.spacing.md,
  },
  pressed: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },
});
