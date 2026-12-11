import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppAccountMenu, AppBottomNav, AppHeader } from '../../components/AppChrome';
import { COLORS } from '../theme';

/**
 * Standard authenticated/guest screen shell wrapping SafeAreaView,
 * AppHeader, AppAccountMenu, content, and AppBottomNav.
 */
export function ScreenShell({
  role = 'user',
  activeKey,
  isGuest = false,
  user,
  usageCount = 0,
  showHeader = true,
  showBottomNav = true,
  onLoginPress,
  onSignupPress,
  onUpgradePress,
  onLogout,
  onAchievementPress,
  onTabPress,
  navHandlers,
  edges = ['top', 'bottom'],
  backgroundColor = COLORS.background,
  style,
  children,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleTabPress = (tabKey) => {
    if (typeof onTabPress === 'function') {
      onTabPress(tabKey);
      return;
    }

    const handler = navHandlers?.[tabKey];
    if (typeof handler === 'function') {
      handler();
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor }, style]} edges={edges}>
      {showHeader ? (
        <AppHeader
          user={user}
          isGuest={isGuest}
          onLoginPress={onLoginPress}
          onSignupPress={onSignupPress}
          onUpgradePress={onUpgradePress}
          onAccountPress={() => setMenuOpen((prev) => !prev)}
        />
      ) : null}

      <AppAccountMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={user}
        onLogout={onLogout}
        onAchievementPress={onAchievementPress}
      />

      <View style={styles.body}>{children}</View>

      {showBottomNav ? (
        <AppBottomNav
          role={role}
          activeKey={activeKey}
          onTabPress={handleTabPress}
          user={user}
          usageCount={usageCount}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
});
