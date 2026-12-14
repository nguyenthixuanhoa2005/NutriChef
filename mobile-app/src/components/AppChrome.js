import React from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, THEME } from '../constants/theme';
import { BrandLogo } from '../root/components/BrandLogo';

const USER_NAV_ITEMS = [
  { key: 'home', label: 'Trang chủ', icon: { family: Feather, name: 'home' } },
  { key: 'suggest', label: 'Gợi ý', icon: { family: MaterialCommunityIcons, name: 'creation-outline' } },
  { key: 'menu', label: 'Mâm cơm', icon: { family: MaterialCommunityIcons, name: 'silverware-fork-knife' } },
  { key: 'shopping', label: 'Giỏ', icon: { family: MaterialCommunityIcons, name: 'cart-outline' } },
  { key: 'recipes', label: 'Công thức', icon: { family: Ionicons, name: 'book-outline' } },
  { key: 'favorites', label: 'Yêu thích', icon: { family: Feather, name: 'heart' } },
];

const ADMIN_NAV_ITEMS = [
  { key: 'overview', label: 'Tổng quan', icon: { family: Feather, name: 'home' } },
  { key: 'users', label: 'Người dùng', icon: { family: Feather, name: 'users' } },
  { key: 'recipes', label: 'Công thức', icon: { family: Ionicons, name: 'book-outline' } },
  { key: 'ingredients', label: 'Nguyên liệu', icon: { family: MaterialCommunityIcons, name: 'cube-outline' } },
  { key: 'transactions', label: 'Giao dịch', icon: { family: MaterialCommunityIcons, name: 'swap-horizontal' } },
];

const NavIcon = ({ family: IconComponent, name, color, size }) => (
  <IconComponent name={name} size={size} color={color} />
);

export function AppHeader({
  onLoginPress,
  onSignupPress,
  isGuest = true,
  onAccountPress,
  user,
  onUpgradePress,
}) {
  const isAdmin =
    user?.role?.toLowerCase() === 'admin' ||
    user?.primaryRole?.toLowerCase() === 'admin';
  const premiumData = user?.premium;
  const isPremiumActive =
    premiumData && (!premiumData.expiryDate || new Date(premiumData.expiryDate) > new Date());

  return (
    <View style={styles.headerWrap}>
      <View style={styles.headerBar}>
        <View style={styles.brandWrap}>
          <BrandLogo size={40} style={styles.brandLogoImage} />
          <Text style={styles.brandText}>NutriChef</Text>
        </View>

        {isGuest ? (
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={onLoginPress}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              accessibilityRole="button"
              style={styles.ghostButton}
            >
              <Text style={styles.ghostButtonText}>Đăng nhập</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSignupPress}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              accessibilityRole="button"
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Đăng ký</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.authenticatedActions}>
            {isAdmin ? (
              <View style={[styles.upgradeBadge, styles.adminBadge]}>
                <Feather name="shield" size={14} color={COLORS.info} />
                <Text style={[styles.upgradeText, styles.adminText]}>Quản trị viên</Text>
              </View>
            ) : (
              <Pressable style={styles.upgradeBadge} onPress={onUpgradePress} hitSlop={8}>
                <MaterialCommunityIcons name="crown" size={16} color={COLORS.warning} />
                <Text style={styles.upgradeText} numberOfLines={1}>
                  {isPremiumActive ? premiumData.planName : 'Nâng cấp Premium'}
                </Text>
              </Pressable>
            )}

            <Pressable style={styles.avatarBubble} onPress={onAccountPress} hitSlop={8}>
              <Feather name="user" size={18} color={COLORS.white} />
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

export function AppAccountMenu({
  visible,
  onClose,
  user,
  onLogout,
  onAchievementPress,
  onMealPlanPress,
  onPreferencesPress,
  onSecurityPress,
}) {
  const displayName = user?.fullName || user?.name || 'Người dùng';
  const displayEmail = user?.email || 'user@nutrichef.app';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.menuBackdrop} onPress={onClose}>
        <View style={styles.menuPopup}>
          <View style={styles.menuHeader}>
            <Text style={styles.menuName}>{displayName}</Text>
            <Text style={styles.menuEmail}>{displayEmail}</Text>
          </View>

          {onMealPlanPress ? (
            <Pressable
              style={styles.menuRow}
              onPress={() => {
                onClose();
                requestAnimationFrame(() => {
                  onMealPlanPress?.();
                });
              }}
            >
              <View style={styles.menuIconWrap}>
                <Feather name="calendar" size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.menuText}>Lịch nấu ăn</Text>
            </Pressable>
          ) : null}

          {onPreferencesPress ? (
            <Pressable
              style={styles.menuRow}
              onPress={() => {
                onClose();
                requestAnimationFrame(() => {
                  onPreferencesPress?.();
                });
              }}
            >
              <View style={styles.menuIconWrap}>
                <Feather name="sliders" size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.menuText}>Sở thích cá nhân</Text>
            </Pressable>
          ) : null}

          {onAchievementPress ? (
            <Pressable
              style={styles.menuRow}
              onPress={() => {
                onClose();
                requestAnimationFrame(() => {
                  onAchievementPress?.();
                });
              }}
            >
              <View style={styles.menuIconWrap}>
                <Feather name="award" size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.menuText}>Thành tựu</Text>
            </Pressable>
          ) : null}

          {onSecurityPress ? (
            <Pressable
              style={styles.menuRow}
              onPress={() => {
                onClose();
                requestAnimationFrame(() => {
                  onSecurityPress?.();
                });
              }}
            >
              <View style={styles.menuIconWrap}>
                <Feather name="shield" size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.menuText}>Bảo mật & Mật khẩu</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={styles.menuRow}
            onPress={() => {
              onClose();
              onLogout?.();
            }}
          >
            <View style={styles.menuIconWrap}>
              <Feather name="log-out" size={18} color={COLORS.danger} />
            </View>
            <Text style={styles.menuTextDanger}>Đăng xuất</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

export function AppBottomNav({ activeKey = 'home', onTabPress, role = 'user', user, usageCount = 0 }) {
  const navItems = role === 'admin' ? ADMIN_NAV_ITEMS : USER_NAV_ITEMS;
  const isUserRole = role !== 'admin';
  const MAX_FREE_USAGE = 3;
  const isPremium = user?.premium && (!user.premium.expiryDate || new Date(user.premium.expiryDate) > new Date());
  const isLimitReached = !isPremium && usageCount >= MAX_FREE_USAGE;

  return (
    <View style={[styles.bottomNavWrap, isUserRole && styles.bottomNavWrapUser]}>
      <View style={[styles.bottomNavBar, isUserRole && styles.bottomNavBarUser]}>
        {navItems.map((item) => {
          const active = item.key === activeKey;
          const iconColor = active ? COLORS.white : COLORS.textMuted;

          let showLimitCrown = false;
          if (role !== 'admin') {
            if (item.key === 'suggest') {
              showLimitCrown = isLimitReached;
            } else if (item.key === 'menu' || item.key === 'recipes') {
              showLimitCrown = !isPremium;
            }
          }

          return (
            <Pressable
              key={item.key}
              onPress={() => onTabPress?.(item.key)}
              style={[styles.navItem, isUserRole && styles.navItemUser]}
            >
              <View style={styles.navIconSlot}>
                <View
                  key={active ? 'bubble-active' : 'bubble-idle'}
                  collapsable={false}
                  style={[styles.navIconBubble, active && styles.navIconBubbleActive]}
                >
                  <NavIcon {...item.icon} size={20} color={iconColor} />
                </View>
                {showLimitCrown ? (
                  <View style={styles.navLimitCrown}>
                    <MaterialCommunityIcons name="crown" size={10} color={COLORS.warning} />
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[styles.navLabel, active && styles.navLabelActive]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    width: '100%',
    backgroundColor: COLORS.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primaryBorder,
  },
  headerBar: {
    width: '100%',
    maxWidth: 980,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  brandLogoImage: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.sm,
  },
  brandText: {
    fontSize: 19,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.primary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 8,
    flexShrink: 0,
  },
  buttonPressed: {
    opacity: 0.72,
  },
  authenticatedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 8,
  },
  upgradeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    gap: 5,
    maxWidth: 165,
  },
  upgradeText: {
    fontSize: 12.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.warningDark,
  },
  adminBadge: {
    backgroundColor: COLORS.infoSoft,
    borderColor: COLORS.infoBorder,
  },
  adminText: {
    color: COLORS.infoDark,
  },
  avatarBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostButton: {
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostButtonText: {
    fontSize: 14,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  primaryButton: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: THEME.radius.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadow.accent,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  bottomNavWrap: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 4,
  },
  bottomNavWrapUser: {
    paddingTop: 2,
    paddingBottom: 2,
  },
  bottomNavBar: {
    width: '100%',
    maxWidth: 980,
    alignSelf: 'center',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  bottomNavBarUser: {
    minHeight: 64,
  },
  navItem: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  navItemUser: {
    paddingVertical: 2,
  },
  navIconSlot: {
    width: 44,
    height: 34,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconBubble: {
    width: 44,
    height: 34,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconBubbleActive: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    overflow: 'hidden',
  },
  navLimitCrown: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: COLORS.warningSoft,
    borderRadius: THEME.radius.xs,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    padding: 1,
  },
  navLabel: {
    width: '100%',
    marginTop: 3,
    fontSize: 10,
    lineHeight: 14,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  navLabelActive: {
    color: COLORS.primary,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdropLight,
    justifyContent: 'flex-start',
  },
  menuPopup: {
    marginTop: 64,
    marginRight: 14,
    alignSelf: 'flex-end',
    width: 260,
    borderRadius: THEME.radius.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.divider,
    ...THEME.shadow.elevated,
    overflow: 'hidden',
  },
  menuHeader: {
    backgroundColor: COLORS.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  menuEmail: {
    marginTop: 2,
    fontSize: 13,
    color: COLORS.textSubtle,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuIconWrap: {
    width: 30,
    height: 30,
    borderRadius: THEME.radius.xs,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  menuTextDanger: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.danger,
  },
});
