import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { authRequest } from '../services/client';
import {
  AppCard,
  COLORS,
  LoadingState,
  PageHeader,
  ScreenShell,
  StatCard,
  withAlpha,
} from '../root';

const { width } = Dimensions.get('window');
const CARD_HALF_WIDTH = (width - 44) / 2;

const ManagementCard = ({ title, subtitle, icon, color, onPress, badge }) => (
  <AppCard onPress={onPress} style={styles.mgmtCard}>
    <View style={[styles.mgmtCardIcon, { backgroundColor: withAlpha(color, '15') }]}>
      <Feather name={icon} size={24} color={color} />
      {badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </View>
    <Text style={styles.mgmtCardTitle}>{title}</Text>
    <Text style={styles.mgmtCardSub} numberOfLines={1}>{subtitle}</Text>
  </AppCard>
);

export default function AdminDashboardScreen({
  user,
  isActive = true,
  onLogout,
  onNavigateIngredients,
  onNavigateRecipeReview,
  onNavigateUsers,
  onNavigateTransactions,
}) {
  const [stats, setStats] = useState(null);
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);
  const wasActiveRef = useRef(isActive);

  const fetchStats = useCallback(async (silent = false, isPull = false) => {
    try {
      if (isPull) {
        setRefreshing(true);
      } else if (!silent && !hasLoadedRef.current) {
        setLoading(true);
      }
      const data = await authRequest('/api/admin/stats');
      setStats(data?.stats || null);
      setRecentActivities(data?.recentActivities || []);
      hasLoadedRef.current = true;
    } catch (error) {
      if (!silent) {
        Alert.alert('Lỗi', 'Không thể tải dữ liệu thống kê.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive && hasLoadedRef.current) {
      fetchStats(true);
    }
  }, [fetchStats, isActive]);

  const navHandlers = {
    overview: fetchStats,
    ingredients: onNavigateIngredients,
    recipes: onNavigateRecipeReview,
    users: onNavigateUsers,
    transactions: onNavigateTransactions,
    profile: onLogout,
  };

  return (
    <ScreenShell
      role="admin"
      activeKey="overview"
      isGuest={false}
      user={user}
      onLogout={onLogout}
      navHandlers={navHandlers}
    >
      <ScrollView
        style={styles.mainContainer}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchStats(false, true)}
            tintColor={COLORS.admin}
            colors={[COLORS.admin]}
          />
        }
      >
        <PageHeader
          title="Bảng quản trị"
          subtitle="Chào mừng trở lại, Admin"
          rightIcon="refresh-cw"
          rightIconColor={COLORS.admin}
          rightButtonBg={COLORS.adminSoft}
          onRightPress={() => fetchStats(false, false)}
          style={styles.pageHeader}
        />

        {loading && !stats ? (
          <LoadingState color={COLORS.admin} />
        ) : (
          <>

          <View style={styles.statsGrid}>
            <StatCard
              title="Người dùng"
              value={stats?.totalUsers || 0}
              icon="users"
              color={COLORS.admin}
              style={styles.gridHalfCard}
            />
            <StatCard
              title="Công thức"
              value={stats?.totalRecipes || 0}
              icon="book-open"
              color={COLORS.success}
              style={styles.gridHalfCard}
            />
            <StatCard
              title="Chờ duyệt"
              value={stats?.pendingSubmissions || 0}
              icon="clock"
              color={COLORS.warning}
              style={styles.gridHalfCard}
            />
            <StatCard
              title="Nguyên liệu"
              value={stats?.totalIngredients || 0}
              icon="package"
              color={COLORS.dangerRose}
              style={styles.gridHalfCard}
            />
          </View>

          <Text style={styles.groupLabel}>QUẢN LÝ HỆ THỐNG</Text>
          <View style={styles.mgmtGrid}>
            <ManagementCard
              title="Kho nguyên liệu"
              subtitle="Cập nhật danh mục"
              icon="layers"
              color={COLORS.admin}
              onPress={onNavigateIngredients}
            />
            <ManagementCard
              title="Duyệt món ăn"
              subtitle={`${stats?.pendingSubmissions || 0} yêu cầu`}
              icon="check-circle"
              color={COLORS.success}
              badge={stats?.pendingSubmissions}
              onPress={() => onNavigateRecipeReview?.('review')}
            />
            <ManagementCard
              title="Người dùng"
              subtitle="Quản lý thành viên"
              icon="user-check"
              color={COLORS.warning}
              onPress={onNavigateUsers}
            />
            <ManagementCard
              title="Giao dịch"
              subtitle="Thanh toán & gói VIP"
              icon="credit-card"
              color={COLORS.dangerRose}
              onPress={onNavigateTransactions}
            />
          </View>

          <View style={styles.feedHeader}>
            <Text style={styles.groupLabel}>CÔNG THỨC MỚI NHẤT</Text>
            <Pressable onPress={() => onNavigateRecipeReview?.('catalog')}>
              <Text style={styles.textLink}>Xem tất cả</Text>
            </Pressable>
          </View>

          <AppCard padded={false} style={styles.feedContainer}>
            {recentActivities.length === 0 ? (
              <Text style={styles.emptyText}>Không có hoạt động mới.</Text>
            ) : (
              recentActivities.map((item, index) => (
                <View
                  key={index}
                  style={[styles.feedItem, index === recentActivities.length - 1 && styles.noBorder]}
                >
                  <View style={styles.activityIconBox}>
                    <MaterialCommunityIcons name="chef-hat" size={20} color={COLORS.textMuted} />
                  </View>
                  <View style={styles.activityContent}>
                    <Text style={styles.activityTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.activityMeta}>
                      Bởi {item.author_name} • {new Date(item.created_at).toLocaleDateString('vi-VN')}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </AppCard>

          <View style={{ height: 40 }} />
          </>
        )}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  pageHeader: {
    marginBottom: 18,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 24,
  },
  gridHalfCard: {
    width: CARD_HALF_WIDTH,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPlaceholder,
    marginBottom: 16,
    letterSpacing: 1.2,
    paddingLeft: 4,
  },
  mgmtGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 30,
  },
  mgmtCard: {
    width: CARD_HALF_WIDTH,
    borderRadius: 18,
    alignItems: 'center',
    borderColor: COLORS.borderSubtle,
  },
  mgmtCardIcon: {
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    position: 'relative',
  },
  mgmtCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textHeading,
    textAlign: 'center',
  },
  mgmtCardSub: {
    fontSize: 11,
    color: COLORS.textPlaceholder,
    marginTop: 4,
    textAlign: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: COLORS.dangerRose,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
  },
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  textLink: {
    fontSize: 13,
    color: COLORS.admin,
    fontWeight: '700',
    marginBottom: 16,
  },
  feedContainer: {
    borderRadius: 18,
    paddingHorizontal: 16,
    borderColor: COLORS.borderSubtle,
  },
  feedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  noBorder: {
    borderBottomWidth: 0,
  },
  activityIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  activityContent: { flex: 1 },
  activityTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textBody,
  },
  activityMeta: {
    fontSize: 12,
    color: COLORS.textPlaceholder,
    marginTop: 4,
  },
  emptyText: {
    textAlign: 'center',
    color: COLORS.textPlaceholder,
    paddingVertical: 40,
    fontSize: 14,
  },
});
