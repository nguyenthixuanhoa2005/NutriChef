import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { getAchievements, equipTitle } from '../services/achievementApi';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import {
  AppButton,
  AppCard,
  COLORS,
  EmptyState,
  LoadingState,
  PageHeader,
  ScreenShell,
  THEME,
} from '../root';

const AchievementItem = ({ item, onEquip, isEquipped }) => {
  const criteriaValue = Number(item?.criteria_value) || 0;
  const progressValue = Number(item?.progress) || 0;
  const progressPercent =
    criteriaValue > 0 ? Math.min(100, Math.max(0, (progressValue / criteriaValue) * 100)) : 0;
  const isCompleted = Boolean(item?.is_completed);

  return (
    <AppCard variant={isCompleted ? 'warning' : 'default'} style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconContainer, isCompleted && styles.iconContainerCompleted]}>
          <MaterialCommunityIcons
            name={isCompleted ? 'medal' : 'medal-outline'}
            size={30}
            color={isCompleted ? COLORS.warning : COLORS.textPlaceholder}
          />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.achievementName}>{item.name}</Text>
          <Text style={styles.achievementDesc}>{item.description}</Text>
        </View>
      </View>

      <View style={styles.progressSection}>
        <View style={styles.progressLabelRow}>
          <Text style={styles.progressText}>
            Tiến độ: {item.progress} / {item.criteria_value}
          </Text>
          <Text style={styles.percentText}>{Math.floor(progressPercent)}%</Text>
        </View>
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>

      {isCompleted ? (
        <View style={styles.rewardSection}>
          <View style={styles.rewardInfo}>
            <Feather name="award" size={16} color={COLORS.successDark} />
            <Text style={styles.rewardText}>Danh hiệu: {item.title_reward}</Text>
          </View>
          <AppButton
            title={isEquipped ? 'Đang dùng' : 'Trang bị'}
            variant={isEquipped ? 'primary' : 'outline'}
            size="sm"
            onPress={() => onEquip(item.title_reward)}
            style={styles.equipBtn}
          />
        </View>
      ) : null}
    </AppCard>
  );
};

export default function AchievementScreen({
  user,
  isActive = true,
  onBack,
  onNavigateSuggest,
  onNavigateMeal,
  onNavigateRecipeSubmission,
  onNavigateFavorites,
  onNavigateUpgrade,
  onNavigateShopping,
  onLogout,
}) {
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [equippedTitle, setEquippedTitle] = useState(user?.equippedTitle || null);
  const hasLoadedRef = useRef(false);
  const wasActiveRef = useRef(isActive);

  const fetchAchievements = useCallback(async (silent = false) => {
    try {
      const data = await getAchievements();
      if (data.status === 'success') {
        setAchievements(data.achievements || []);
      }
      hasLoadedRef.current = true;
    } catch (error) {
      console.error('Lỗi tải thành tựu:', error);
      if (!silent) {
        Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể tải danh sách thành tựu. Vui lòng thử lại.'));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAchievements();
  }, [fetchAchievements]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive && hasLoadedRef.current) {
      fetchAchievements(true);
    }
  }, [fetchAchievements, isActive]);

  const handleEquip = async (title) => {
    try {
      const newTitle = equippedTitle === title ? null : title;
      await equipTitle(newTitle);
      setEquippedTitle(newTitle);
      if (user) user.equippedTitle = newTitle;
      Alert.alert('Thành công', newTitle ? `Đã trang bị danh hiệu: ${newTitle}` : 'Đã tháo danh hiệu');
    } catch (error) {
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể trang bị danh hiệu lúc này.'));
    }
  };

  return (
    <ScreenShell
      role="user"
      activeKey="achievements"
      isGuest={false}
      user={user}
      onUpgradePress={onNavigateUpgrade}
      onLogout={onLogout}
      navHandlers={{
        home: onBack,
        suggest: onNavigateSuggest,
        menu: onNavigateMeal,
        recipes: onNavigateRecipeSubmission,
        favorites: onNavigateFavorites,
        shopping: onNavigateShopping,
      }}
    >
      <View style={styles.container}>
        <PageHeader title="Thành tựu & Danh hiệu" onBack={onBack} style={styles.pageHeader} />

        {loading ? (
          <LoadingState message="Đang tải thành tựu..." />
        ) : (
          <FlatList
            data={achievements}
            keyExtractor={(item, index) => String(item?.achievement_id ?? index)}
            renderItem={({ item }) => (
              <AchievementItem
                item={item}
                onEquip={handleEquip}
                isEquipped={equippedTitle === item.title_reward}
              />
            )}
            contentContainerStyle={styles.listContent}
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAchievements();
            }}
            ListEmptyComponent={
              <EmptyState icon="award" title="Chưa có thành tựu nào." />
            }
          />
        )}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 0,
  },
  pageHeader: {
    marginBottom: 10,
  },
  listContent: {
    paddingTop: 2,
    paddingBottom: 100,
    flexGrow: 1,
  },
  card: {
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  iconContainer: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  iconContainerCompleted: {
    backgroundColor: COLORS.warningTint,
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  achievementName: {
    fontSize: 16,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textHeading,
    marginBottom: 4,
  },
  achievementDesc: {
    fontSize: 13.5,
    color: COLORS.textMuted,
  },
  progressSection: {
    marginBottom: 10,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  percentText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  rewardSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 10,
  },
  rewardInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rewardText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.successDark,
  },
  equipBtn: {
    minHeight: 34,
    paddingHorizontal: 14,
  },
});
