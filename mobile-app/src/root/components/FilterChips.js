import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS, THEME } from '../theme';

/**
 * Reusable horizontal pill chips or segmented filter pills.
 */
export function FilterChips({
  options = [],
  selectedKey,
  onSelect,
  variant = 'primary',
  scrollable = true,
  style,
  contentContainerStyle,
}) {
  const activeColor = variant === 'admin' ? COLORS.admin : COLORS.primary;

  const chips = options.map((option) => {
    const active = option.key === selectedKey;
    return (
      <Pressable
        key={option.key}
        onPress={() => onSelect?.(option.key)}
        style={[
          styles.chip,
          !scrollable && styles.chipFlex,
          active && { backgroundColor: activeColor, borderColor: activeColor },
        ]}
      >
        <Text style={[styles.chipText, active && styles.chipTextActive]}>
          {option.label}
        </Text>
      </Pressable>
    );
  });

  if (!scrollable) {
    return <View style={[styles.rowWrap, style]}>{chips}</View>;
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
    >
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    gap: 8,
    paddingVertical: 2,
  },
  rowWrap: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radius.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipFlex: {
    flex: 1,
  },
  chipText: {
    fontSize: 13,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  chipTextActive: {
    color: COLORS.white,
  },
});
