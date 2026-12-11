import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME, withAlpha } from '../theme';

/**
 * Reusable metric summary card for dashboards.
 */
export function StatCard({ title, value, icon, color = COLORS.admin, style }) {
  return (
    <View style={[styles.card, style]}>
      <View style={[styles.iconBox, { backgroundColor: withAlpha(color, '15') }]}>
        <Feather name={icon} size={22} color={color} />
      </View>
      <View style={styles.content}>
        <Text style={styles.label} numberOfLines={1}>{title}</Text>
        <Text style={styles.value} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: THEME.radius.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    ...THEME.shadow.card,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  label: {
    fontSize: 11.5,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  value: {
    fontSize: 18,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 1,
  },
});
