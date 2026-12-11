import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME } from '../theme';

/**
 * Reusable screen/section title bar with optional back button and right action.
 */
export function PageHeader({
  title,
  subtitle,
  onBack,
  rightIcon,
  rightIconColor = COLORS.primary,
  rightButtonBg = COLORS.surface,
  onRightPress,
  rightElement = null,
  style,
  titleStyle,
}) {
  return (
    <View style={[styles.row, style]}>
      <View style={styles.left}>
        {typeof onBack === 'function' ? (
          <Pressable onPress={onBack} style={styles.backBtn} hitSlop={10}>
            <Feather name="arrow-left" size={22} color={COLORS.textHeading} />
          </Pressable>
        ) : null}
        <View style={styles.titleWrap}>
          <Text style={[styles.title, titleStyle]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>

      {rightElement || (rightIcon ? (
        <Pressable
          onPress={onRightPress}
          style={[styles.rightBtn, { backgroundColor: rightButtonBg }]}
          hitSlop={10}
        >
          <Feather name={rightIcon} size={19} color={rightIconColor} />
        </Pressable>
      ) : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: THEME.spacing.md,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: THEME.radius.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13.5,
    fontFamily: THEME.fonts.regular,
    color: COLORS.textMuted,
  },
  rightBtn: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
