import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME } from '../theme';
import { AppButton } from './AppButton';

/**
 * Centered loading spinner with optional message.
 */
export function LoadingState({
  message = 'Đang tải dữ liệu...',
  color = COLORS.primary,
  size = 'large',
  style,
}) {
  return (
    <View style={[styles.centerWrap, style]}>
      <ActivityIndicator size={size} color={color} />
      {message ? <Text style={styles.loadingText}>{message}</Text> : null}
    </View>
  );
}

/**
 * Centered empty state with icon, title, subtitle, and optional CTA button.
 */
export function EmptyState({
  icon = 'inbox',
  iconFamily: IconComponent = Feather,
  iconSize = 48,
  iconColor = COLORS.textDisabled,
  title = 'Chưa có dữ liệu',
  subtitle,
  actionLabel,
  onAction,
  actionVariant = 'soft',
  style,
}) {
  return (
    <View style={[styles.centerWrap, style]}>
      <IconComponent name={icon} size={iconSize} color={iconColor} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
      {actionLabel && onAction ? (
        <AppButton
          title={actionLabel}
          onPress={onAction}
          variant={actionVariant}
          size="sm"
          style={styles.cta}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 40,
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: THEME.fonts.medium,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  emptyTitle: {
    marginTop: 6,
    fontSize: 17,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: THEME.fonts.regular,
    color: COLORS.textPlaceholder,
    textAlign: 'center',
  },
  cta: {
    marginTop: 8,
    borderRadius: THEME.radius.pill,
    paddingHorizontal: 18,
  },
});
