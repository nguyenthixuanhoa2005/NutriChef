import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { AppButton, AppCard, COLORS, THEME } from '../root';

/**
 * Inline upgrade gate shown inside locked pager tabs when a free-tier user
 * swipes onto a Premium or quota-limited tab.
 */
export default function TabAccessGate({
  mode = 'premium',
  featureTitle = 'Tính năng Premium',
  onUpgradePress,
  onGoHomePress,
}) {
  const isLimit = mode === 'limit';

  return (
    <View style={styles.wrapper}>
      <AppCard style={styles.card}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons
            name={isLimit ? 'auto-fix' : 'crown'}
            size={34}
            color={COLORS.warning}
          />
        </View>

        <Text style={styles.title}>
          {isLimit ? 'Đã dùng hết lượt AI hôm nay' : featureTitle}
        </Text>

        <Text style={styles.description}>
          {isLimit
            ? 'Bạn đã sử dụng 3/3 lượt gợi ý miễn phí trong ngày. Nâng cấp Premium để dùng AI không giới hạn.'
            : `${featureTitle} chỉ dành cho hội viên Premium. Nâng cấp để mở khóa toàn bộ tính năng và tắt quảng cáo.`}
        </Text>

        <View style={styles.actions}>
          <AppButton
            title="Nâng cấp Premium ngay"
            onPress={onUpgradePress}
            fullWidth
            leftIcon={<MaterialCommunityIcons name="crown" size={18} color={COLORS.white} />}
          />
          {typeof onGoHomePress === 'function' ? (
            <AppButton
              title="Về trang chủ"
              variant="outline"
              onPress={onGoHomePress}
              fullWidth
              leftIcon={<Feather name="home" size={16} color={COLORS.textSecondary} />}
            />
          ) : null}
        </View>
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  card: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 22,
    borderRadius: THEME.radius.xl,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.textHeading,
    textAlign: 'center',
  },
  description: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: 22,
  },
});
