import React, { createContext, useContext, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppAccountMenu, AppBottomNav, AppHeader } from '../../components/AppChrome';
import { COLORS } from '../theme';
import { SafeTopView } from './SafeTopView';

const UnifiedChromeContext = createContext({
  insideUnifiedShell: false,
  setPagerSwipeLocked: () => {},
});

export function UnifiedChromeProvider({
  insideUnifiedShell = true,
  setPagerSwipeLocked = () => {},
  children,
}) {
  return (
    <UnifiedChromeContext.Provider value={{ insideUnifiedShell, setPagerSwipeLocked }}>
      {children}
    </UnifiedChromeContext.Provider>
  );
}

export function useUnifiedChrome() {
  return useContext(UnifiedChromeContext);
}

/**
 * Standard authenticated/guest screen shell wrapping top/bottom safe areas,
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
  headerBackgroundColor = COLORS.primarySoft,
  style,
  children,
}) {
  const { insideUnifiedShell } = useUnifiedChrome();
  const [menuOpen, setMenuOpen] = useState(false);
  const useTopEdge = edges.includes('top');
  const useBottomEdge = edges.includes('bottom');

  // Inside the root unified shell, AppHeader + AppBottomNav stay pinned once at the top/bottom
  // so tab screens swipe smoothly with zero header mismatch or re-mount flicker.
  if (insideUnifiedShell && showHeader) {
    return <View style={[styles.screen, { backgroundColor }, style]}>{children}</View>;
  }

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
    <View style={[styles.screen, { backgroundColor }, style]}>
      {showHeader ? (
        <SafeTopView enabled={useTopEdge} backgroundColor={headerBackgroundColor}>
          <AppHeader
            user={user}
            isGuest={isGuest}
            onLoginPress={onLoginPress}
            onSignupPress={onSignupPress}
            onUpgradePress={onUpgradePress}
            onAccountPress={() => setMenuOpen((prev) => !prev)}
          />
        </SafeTopView>
      ) : null}

      <AppAccountMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        user={user}
        onLogout={onLogout}
        onAchievementPress={onAchievementPress}
      />

      {!showHeader && useTopEdge ? (
        <SafeTopView enabled backgroundColor={backgroundColor} style={styles.body}>
          {children}
        </SafeTopView>
      ) : (
        <View style={styles.body}>{children}</View>
      )}

      {showBottomNav ? (
        <SafeAreaView
          edges={useBottomEdge ? ['bottom'] : []}
          style={styles.bottomSafe}
        >
          <AppBottomNav
            role={role}
            activeKey={activeKey}
            onTabPress={handleTabPress}
            user={user}
            usageCount={usageCount}
          />
        </SafeAreaView>
      ) : useBottomEdge ? (
        <SafeAreaView edges={['bottom']} style={{ backgroundColor }} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  bottomSafe: {
    backgroundColor: COLORS.surface,
  },
});
