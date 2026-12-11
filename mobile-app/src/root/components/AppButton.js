import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, THEME } from '../theme';

const VARIANT_STYLES = {
  primary: {
    container: { backgroundColor: COLORS.primary, ...THEME.shadow.accent },
    text: { color: COLORS.white },
    spinner: COLORS.white,
  },
  admin: {
    container: { backgroundColor: COLORS.admin },
    text: { color: COLORS.white },
    spinner: COLORS.white,
  },
  success: {
    container: { backgroundColor: COLORS.success },
    text: { color: COLORS.white },
    spinner: COLORS.white,
  },
  danger: {
    container: { backgroundColor: COLORS.danger },
    text: { color: COLORS.white },
    spinner: COLORS.white,
  },
  soft: {
    container: {
      backgroundColor: COLORS.primarySoft,
      borderWidth: 1,
      borderColor: COLORS.primaryTint,
    },
    text: { color: COLORS.primary },
    spinner: COLORS.primary,
  },
  outline: {
    container: {
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    text: { color: COLORS.text },
    spinner: COLORS.textSecondary,
  },
  ghost: {
    container: { backgroundColor: 'transparent' },
    text: { color: COLORS.textSecondary },
    spinner: COLORS.textSecondary,
  },
};

const SIZE_STYLES = {
  sm: { minHeight: 36, paddingHorizontal: 12, borderRadius: THEME.radius.sm, fontSize: 13 },
  md: { minHeight: 46, paddingHorizontal: 16, borderRadius: THEME.radius.md, fontSize: 15 },
  lg: { minHeight: 52, paddingHorizontal: 20, borderRadius: THEME.radius.md, fontSize: 16 },
};

/**
 * Reusable action button using root theme tokens.
 */
export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon = null,
  rightIcon = null,
  fullWidth = false,
  style,
  textStyle,
  children,
}) {
  const palette = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
  const sizing = SIZE_STYLES[size] || SIZE_STYLES.md;
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: sizing.minHeight,
          paddingHorizontal: sizing.paddingHorizontal,
          borderRadius: sizing.borderRadius,
        },
        palette.container,
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.spinner} />
      ) : (
        <View style={styles.content}>
          {leftIcon}
          {children || (
            <Text
              style={[
                styles.label,
                { fontSize: sizing.fontSize },
                palette.text,
                textStyle,
              ]}
            >
              {title}
            </Text>
          )}
          {rightIcon}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
});
