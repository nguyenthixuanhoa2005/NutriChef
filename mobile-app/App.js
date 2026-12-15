import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, AppState, Platform, Pressable, processColor, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { requireOptionalNativeModule } from 'expo-modules-core';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { BrandLogo, COLORS, SafeTopView, THEME, UnifiedChromeProvider } from './src/root';
import { AppAccountMenu, AppBottomNav, AppHeader } from './src/components/AppChrome';
import HorizontalTabPager from './src/components/HorizontalTabPager';
import TabAccessGate from './src/components/TabAccessGate';
import HomeScreen from './src/screens/HomeScreen';
import IngredientSuggestionScreen from './src/screens/IngredientSuggestionScreen';
import UserMealSetScreen from './src/screens/UserMealSetScreen';
import UserFavoritesScreen from './src/screens/UserFavoritesScreen';
import ShoppingListScreen from './src/screens/ShoppingListScreen';
import AdminDashboardScreen from './src/screens/AdminDashboardScreen';
import AdminIngredientsScreen from './src/screens/AdminIngredientsScreen';
import AdminRecipeReviewScreen from './src/screens/AdminRecipeReviewScreen';
import AdminUsersScreen from './src/screens/AdminUsersScreen';
import AdminTransactionsScreen from './src/screens/AdminTransactionsScreen';
import RecipeSubmissionScreen from './src/screens/RecipeSubmissionScreen';
import RecipeDetailScreen from './src/screens/RecipeDetailScreen';
import UserUpgradeScreen from './src/screens/UserUpgradeScreen';
import AchievementScreen from './src/screens/AchievementScreen';
import MealPlanScreen from './src/screens/MealPlanScreen';
import UserPreferenceModal from './src/components/UserPreferenceModal';
import AccountSecurityModal from './src/components/AccountSecurityModal';
import DeviceApprovalModal from './src/components/DeviceApprovalModal';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import { bootstrapAuthSession, fetchPendingLoginApprovals, logout, respondLoginApproval } from './src/services/authApi';
import { onAuthSessionExpired } from './src/services/client';
import SwipeBackContainer from './src/components/SwipeBackContainer';

WebBrowser.maybeCompleteAuthSession();

const USER_TAB_ROUTES = [
  { key: 'home', bottomNavKey: 'home' },
  { key: 'suggest', bottomNavKey: 'suggest' },
  { key: 'meal', bottomNavKey: 'menu' },
  { key: 'shopping', bottomNavKey: 'shopping' },
  { key: 'recipe-submit', bottomNavKey: 'recipes' },
  { key: 'favorites', bottomNavKey: 'favorites' },
];

const ADMIN_TAB_ROUTES = [
  { key: 'admin', bottomNavKey: 'overview' },
  { key: 'admin-users', bottomNavKey: 'users' },
  { key: 'admin-recipe-review', bottomNavKey: 'recipes' },
  { key: 'admin-ingredients', bottomNavKey: 'ingredients' },
  { key: 'admin-transactions', bottomNavKey: 'transactions' },
];

const GUEST_TAB_ROUTES = [{ key: 'home', bottomNavKey: 'home' }];
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('AppErrorBoundary caught error:', error, info?.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorBoundaryScreen}>
          <BrandLogo size={76} borderRadius={20} />
          <Text style={styles.errorBoundaryTitle}>Đã xảy ra sự cố hiển thị</Text>
          <Text style={styles.errorBoundarySubtitle}>
            Ứng dụng vừa gặp lỗi ngoài ý muốn. Bạn có thể tải lại màn hình ngay bây giờ.
          </Text>
          <Pressable style={styles.errorBoundaryButton} onPress={this.handleReset}>
            <Text style={styles.errorBoundaryButtonText}>Khôi phục giao diện</Text>
          </Pressable>
        </View>
      );
    }

    return this.props.children;
  }
}

function BootSplashScreen() {
  const scaleAnim = useRef(new Animated.Value(0.88)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 65,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 380,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [opacityAnim, scaleAnim]);

  return (
    <View style={styles.bootScreen}>
      <Animated.View
        style={[
          styles.bootLogoCard,
          { opacity: opacityAnim, transform: [{ scale: scaleAnim }] },
        ]}
      >
        <BrandLogo size={120} borderRadius={28} style={styles.bootLogoImage} />
        <Text style={styles.bootBrandTitle}>NutriChef</Text>
        <Text style={styles.bootBrandSubtitle}>Gợi ý món ngon mỗi ngày</Text>
      </Animated.View>

      <View style={styles.bootFooter}>
        <ActivityIndicator size="small" color={THEME.colors.primary} />
        <Text style={styles.bootLoadingText}>Đang chuẩn bị gian bếp...</Text>
      </View>
    </View>
  );
}

export default function App() {
  const [navState, setNavState] = useState({ activeScreen: 'home', history: [] });
  const activeScreen = navState.activeScreen;
  const screenHistory = navState.history;
  const [selectedRecipeId, setSelectedRecipeId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [usageCount, setUsageCount] = useState(0);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [preferenceModalOpen, setPreferenceModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [pagerSwipeLocked, setPagerSwipeLocked] = useState(false);
  const [recipeCookingModeOpen, setRecipeCookingModeOpen] = useState(false);
  const [previewPagerKey, setPreviewPagerKey] = useState(null);
  const [adminRecipeModeRequest, setAdminRecipeModeRequest] = useState(null);

  const accountSessionKey = currentUser?.userId
    ? `user_${currentUser.userId}_${String(currentUser.primaryRole || '').toUpperCase()}`
    : 'guest';
  const isAdminUser =
    String(currentUser?.primaryRole || currentUser?.role || '').toUpperCase() === 'ADMIN';
  const lastTabKeyRef = useRef(isAdminUser ? 'admin' : 'home');

  useEffect(() => {
    setPreviewPagerKey(null);
    setAccountMenuOpen(false);
    setPagerSwipeLocked(false);
  }, [activeScreen, accountSessionKey]);

  const MAX_FREE_USAGE = 3;
  const isPremium = currentUser?.premium && (!currentUser.premium.expiryDate || new Date(currentUser.premium.expiryDate) > new Date());
  const isLimitReached = !isPremium && usageCount >= MAX_FREE_USAGE;

  const getTodayKey = (userId) => {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    return `usage_${userId || 'guest'}_${dateStr}`;
  };

  const loadUsage = useCallback(async () => {
    try {
      const key = getTodayKey(currentUser?.userId);
      const saved = await AsyncStorage.getItem(key);
      if (saved) {
        setUsageCount(parseInt(saved, 10) || 0);
      } else {
        setUsageCount(0);
      }
    } catch (e) {
      console.error('Failed to load usage count', e);
    }
  }, [currentUser?.userId]);

  const incrementUsage = useCallback(async () => {
    if (isPremium) return;
    try {
      const key = getTodayKey(currentUser?.userId);
      const nextCount = usageCount + 1;
      await AsyncStorage.setItem(key, String(nextCount));
      setUsageCount(nextCount);
    } catch (e) {
      console.error('Failed to save usage count', e);
    }
  }, [currentUser?.userId, isPremium, usageCount]);

  useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  const resetTo = useCallback((screenKey) => {
    setNavState({ activeScreen: screenKey, history: [] });
  }, []);

  const switchToTab = useCallback((tabKey) => {
    setNavState((current) => {
      if (tabKey === 'home' || tabKey === 'admin') {
        if (current.activeScreen === tabKey && current.history.length === 0) {
          return current;
        }
        return { activeScreen: tabKey, history: [] };
      }

      if (current.activeScreen === tabKey) {
        return current;
      }

      if (current.activeScreen === 'recipe-detail' && tabKey === 'shopping') {
        return {
          activeScreen: 'shopping',
          history: [...current.history, 'recipe-detail'],
        };
      }

      const rootTab = tabKey.startsWith('admin-') ? 'admin' : 'home';
      return { activeScreen: tabKey, history: [rootTab] };
    });
  }, []);

  const navigateTo = useCallback((screenKey) => {
    setNavState((current) => {
      if (current.activeScreen === screenKey) {
        return current;
      }
      return {
        activeScreen: screenKey,
        history: [...current.history, current.activeScreen],
      };
    });
  }, []);

  const goBack = useCallback((fallback = 'home') => {
    setNavState((current) => {
      if (!current.history.length) {
        if (current.activeScreen === fallback) {
          return current;
        }
        return { activeScreen: fallback, history: [] };
      }

      const previousScreen = current.history[current.history.length - 1];
      return {
        activeScreen: previousScreen,
        history: current.history.slice(0, -1),
      };
    });
  }, []);

  useEffect(() => {
    try {
      const systemUI = requireOptionalNativeModule('ExpoSystemUI');
      if (systemUI?.setBackgroundColorAsync) {
        systemUI.setBackgroundColorAsync(processColor(COLORS.primarySoft))?.catch?.(() => {});
      }
    } catch (_) {}
  }, []);

  const [pendingApproval, setPendingApproval] = useState(null);
  const [approvalSubmittingAction, setApprovalSubmittingAction] = useState('');
  const approvalFetchInFlightRef = useRef(false);
  const approvalSubmittingRef = useRef(false);
  const approvalPollSeqRef = useRef(0);
  const resolvedApprovalTokensRef = useRef(new Set());
  const hasCurrentUserRef = useRef(Boolean(currentUser));
  hasCurrentUserRef.current = Boolean(currentUser);

  const checkPendingApprovals = useCallback(async () => {
    if (
      !hasCurrentUserRef.current ||
      approvalFetchInFlightRef.current ||
      approvalSubmittingRef.current
    ) {
      return;
    }
    const pollSeq = approvalPollSeqRef.current;
    approvalFetchInFlightRef.current = true;
    try {
      const res = await fetchPendingLoginApprovals();
      if (
        !hasCurrentUserRef.current ||
        approvalSubmittingRef.current ||
        pollSeq !== approvalPollSeqRef.current
      ) {
        return;
      }
      const nextRequests = Array.isArray(res?.requests) ? res.requests : [];
      const firstRequest =
        nextRequests.find(
          (item) => item?.requestToken && !resolvedApprovalTokensRef.current.has(item.requestToken)
        ) || null;
      setPendingApproval((prev) => {
        if (!firstRequest) return null;
        if (prev?.requestToken === firstRequest.requestToken) return prev;
        return firstRequest;
      });
    } catch (_) {
      // Ignore transient polling errors
    } finally {
      approvalFetchInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!currentUser) {
      approvalPollSeqRef.current += 1;
      approvalSubmittingRef.current = false;
      resolvedApprovalTokensRef.current.clear();
      setPendingApproval(null);
      return undefined;
    }

    checkPendingApprovals();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') {
        checkPendingApprovals();
      }
    }, 4000);

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkPendingApprovals();
      }
    });

    return () => {
      clearInterval(timer);
      sub?.remove?.();
    };
  }, [currentUser, checkPendingApprovals]);

  const handleRespondDeviceApproval = useCallback(async (action) => {
    const targetToken = pendingApproval?.requestToken;
    if (!targetToken || approvalSubmittingRef.current) return;

    approvalSubmittingRef.current = true;
    approvalPollSeqRef.current += 1;
    setApprovalSubmittingAction(action);

    try {
      const res = await respondLoginApproval({
        requestToken: targetToken,
        action,
      });
      resolvedApprovalTokensRef.current.add(targetToken);
      approvalPollSeqRef.current += 1;
      setPendingApproval(null);
      Alert.alert(
        action === 'APPROVE' ? 'Đã phê duyệt' : 'Đã từ chối',
        res?.message || (action === 'APPROVE' ? 'Thiết bị mới đã được phép đăng nhập.' : 'Đã từ chối thiết bị mới.')
      );
    } catch (error) {
      if (error?.status === 404 || error?.status === 400) {
        resolvedApprovalTokensRef.current.add(targetToken);
      }
      approvalPollSeqRef.current += 1;
      setPendingApproval(null);
      Alert.alert('Thông báo', error?.message || 'Yêu cầu phê duyệt đã hết hạn hoặc không còn hiệu lực.');
    } finally {
      approvalSubmittingRef.current = false;
      setApprovalSubmittingAction('');
    }
  }, [pendingApproval]);

  const handleSuggestTabPress = useCallback(() => {
    if (isLimitReached) {
      Alert.alert(
        'Giới hạn lượt dùng',
        'Bạn cần nâng cấp để mở khóa tính năng này (Bạn đã dùng hết 3 lượt miễn phí hôm nay).',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Nâng cấp ngay', onPress: () => navigateTo('upgrade') },
        ]
      );
      return;
    }
    switchToTab('suggest');
  }, [isLimitReached, navigateTo, switchToTab]);

  const handleMealTabPress = useCallback(() => {
    if (!isPremium) {
      Alert.alert(
        'Tính năng Premium',
        'Tính năng Mâm cơm chỉ dành cho thành viên Premium. Hãy nâng cấp để trải nghiệm trọn vẹn!',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Nâng cấp ngay', onPress: () => navigateTo('upgrade') },
        ]
      );
      return;
    }
    switchToTab('meal');
  }, [isPremium, navigateTo, switchToTab]);

  const handleRecipeSubmitTabPress = useCallback(() => {
    if (!isPremium) {
      Alert.alert(
        'Tính năng Premium',
        'Tính năng Đóng góp công thức chỉ dành cho thành viên Premium. Hãy nâng cấp để đóng góp nội dung!',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Nâng cấp ngay', onPress: () => navigateTo('upgrade') },
        ]
      );
      return;
    }
    switchToTab('recipe-submit');
  }, [isPremium, navigateTo, switchToTab]);

  const handleShoppingTabPress = useCallback(() => {
    switchToTab('shopping');
  }, [switchToTab]);

  const handleOpenLogin = useCallback(() => {
    setAccountMenuOpen(false);
    navigateTo('login');
  }, [navigateTo]);

  const handleOpenRegister = useCallback(() => {
    setAccountMenuOpen(false);
    navigateTo('register');
  }, [navigateTo]);

  useEffect(() => {
    const unsubscribe = onAuthSessionExpired(() => {
      setAccountMenuOpen(false);
      setPreviewPagerKey(null);
      setSelectedRecipeId(null);
      setCurrentUser(null);
      lastTabKeyRef.current = 'home';
      resetTo('home');
    });
    return unsubscribe;
  }, [resetTo]);

  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      const startedAt = Date.now();
      try {
        const user = await bootstrapAuthSession();
        if (cancelled) {
          return;
        }

        setCurrentUser(user || null);
        const role = String(user?.primaryRole || user?.role || '').toUpperCase();
        if (role === 'ADMIN') {
          lastTabKeyRef.current = 'admin';
          resetTo('admin');
          return;
        }

        lastTabKeyRef.current = 'home';
        resetTo('home');
      } finally {
        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, 900 - elapsed);
        if (remaining > 0) {
          await new Promise((resolve) => setTimeout(resolve, remaining));
        }
        if (!cancelled) {
          setBootstrapping(false);
        }
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [resetTo]);

  const handleLogout = useCallback(async () => {
    try {
      await logout();
    } catch (error) {
      // Keep UX smooth even if revoke API fails; local tokens are still cleared by logout().
      console.log('Logout warning:', error?.message || error);
    } finally {
      setAccountMenuOpen(false);
      setPreviewPagerKey(null);
      lastTabKeyRef.current = 'home';
      setSelectedRecipeId(null);
      setCurrentUser(null);
      resetTo('login');
    }
  }, [resetTo]);

  const handleLoginSuccess = (user) => {
    setAccountMenuOpen(false);
    setPreviewPagerKey(null);
    setSelectedRecipeId(null);
    setCurrentUser(user || null);
    const role = String(user?.primaryRole || user?.role || '').toUpperCase();
    if (role === 'ADMIN') {
      lastTabKeyRef.current = 'admin';
      resetTo('admin');
      return;
    }

    lastTabKeyRef.current = 'home';
    resetTo('home');
  };

  const [selectedRecipeOptions, setSelectedRecipeOptions] = useState({});
  const [mealPlanRefreshKey, setMealPlanRefreshKey] = useState(0);

  const previousScreen = screenHistory[screenHistory.length - 1] || null;
  const showRecipeDetail =
    !bootstrapping &&
    Boolean(selectedRecipeId) &&
    activeScreen === 'recipe-detail';

  useEffect(() => {
    if (!showRecipeDetail) {
      setRecipeCookingModeOpen(false);
    }
  }, [showRecipeDetail]);

  const handleOpenRecipeDetail = useCallback(
    (recipeId, options = {}) => {
      if (!recipeId) {
        return;
      }

      setSelectedRecipeId(recipeId);
      setSelectedRecipeOptions(options);
      navigateTo('recipe-detail');
    },
    [navigateTo]
  );

  const handleBackFromRecipeDetail = useCallback(() => {
    goBack('home');
  }, [goBack]);

  const tabRoutes = useMemo(() => {
    if (isAdminUser) return ADMIN_TAB_ROUTES;
    if (currentUser) return USER_TAB_ROUTES;
    return GUEST_TAB_ROUTES;
  }, [currentUser, isAdminUser]);

  const tabRouteKeySet = useMemo(() => new Set(tabRoutes.map((item) => item.key)), [tabRoutes]);

  useEffect(() => {
    if (tabRouteKeySet.has(activeScreen)) {
      lastTabKeyRef.current = activeScreen;
    }
  }, [activeScreen, tabRouteKeySet]);

  const pagerActiveKey = tabRouteKeySet.has(activeScreen)
    ? activeScreen
    : tabRouteKeySet.has(lastTabKeyRef.current)
      ? lastTabKeyRef.current
      : tabRoutes[0].key;

  const isInnerOverlayActive = activeScreen === 'upgrade' || activeScreen === 'achievements' || activeScreen === 'meal-plan';
  const isAuthScreenActive = activeScreen === 'login' || activeScreen === 'register';
  const isFullscreenOverlayActive = activeScreen === 'recipe-detail' || isAuthScreenActive;
  const showUnifiedBottomNav = Boolean(currentUser);

  const resolvedBottomNavKey = useMemo(() => {
    if (isInnerOverlayActive) {
      return activeScreen;
    }
    const targetPagerKey = previewPagerKey || pagerActiveKey;
    const found = tabRoutes.find((item) => item.key === targetPagerKey);
    return found?.bottomNavKey || tabRoutes[0].bottomNavKey;
  }, [activeScreen, isInnerOverlayActive, pagerActiveKey, previewPagerKey, tabRoutes]);

  const handlePagerChangeKey = useCallback(
    (nextKey) => {
      setPreviewPagerKey(null);
      if (!nextKey) {
        return;
      }
      const rootTab = isAdminUser ? 'admin' : 'home';
      setNavState((current) => {
        if (current.activeScreen === nextKey) {
          return current;
        }
        return {
          activeScreen: nextKey,
          history: nextKey === rootTab ? [] : [rootTab],
        };
      });
    },
    [isAdminUser]
  );

  const handleBottomNavPress = useCallback(
    (navKey) => {
      if (isAdminUser) {
        if (navKey === 'overview') switchToTab('admin');
        else if (navKey === 'users') switchToTab('admin-users');
        else if (navKey === 'recipes') switchToTab('admin-recipe-review');
        else if (navKey === 'ingredients') switchToTab('admin-ingredients');
        else if (navKey === 'transactions') switchToTab('admin-transactions');
        return;
      }

      if (navKey === 'home') switchToTab('home');
      else if (navKey === 'suggest') handleSuggestTabPress();
      else if (navKey === 'menu') handleMealTabPress();
      else if (navKey === 'shopping') handleShoppingTabPress();
      else if (navKey === 'recipes') handleRecipeSubmitTabPress();
      else if (navKey === 'favorites') switchToTab('favorites');
    },
    [isAdminUser, switchToTab, handleSuggestTabPress, handleMealTabPress, handleShoppingTabPress, handleRecipeSubmitTabPress]
  );

  const renderTabContent = useCallback(
    (screenKey, { isActive: pageIsActive }) => {
      const effectiveActive =
        pageIsActive && !isInnerOverlayActive && !isFullscreenOverlayActive;

      if (screenKey === 'admin') {
        return (
          <AdminDashboardScreen
            user={currentUser}
            isActive={effectiveActive}
            onLogout={handleLogout}
            onNavigateIngredients={() => switchToTab('admin-ingredients')}
            onNavigateRecipeReview={(mode) => {
              if (mode) {
                setAdminRecipeModeRequest({ mode, seq: Date.now() });
              }
              switchToTab('admin-recipe-review');
            }}
            onNavigateUsers={() => switchToTab('admin-users')}
            onNavigateTransactions={() => switchToTab('admin-transactions')}
          />
        );
      }

      if (screenKey === 'admin-users') {
        return (
          <AdminUsersScreen
            user={currentUser}
            isActive={effectiveActive}
            onBack={() => switchToTab('admin')}
            onLogout={handleLogout}
            onNavigateOverview={() => switchToTab('admin')}
            onNavigateIngredients={() => switchToTab('admin-ingredients')}
            onNavigateRecipeReview={() => switchToTab('admin-recipe-review')}
            onNavigateTransactions={() => switchToTab('admin-transactions')}
          />
        );
      }

      if (screenKey === 'admin-ingredients') {
        return (
          <AdminIngredientsScreen
            user={currentUser}
            isActive={effectiveActive}
            onLogout={handleLogout}
            onNavigateOverview={() => switchToTab('admin')}
            onNavigateRecipeReview={() => switchToTab('admin-recipe-review')}
            onNavigateUsers={() => switchToTab('admin-users')}
            onNavigateTransactions={() => switchToTab('admin-transactions')}
          />
        );
      }

      if (screenKey === 'admin-recipe-review') {
        return (
          <AdminRecipeReviewScreen
            user={currentUser}
            isActive={effectiveActive}
            modeRequest={adminRecipeModeRequest}
            onBackToAdmin={() => switchToTab('admin')}
            onLogout={handleLogout}
            onNavigateOverview={() => switchToTab('admin')}
            onNavigateIngredients={() => switchToTab('admin-ingredients')}
            onNavigateUsers={() => switchToTab('admin-users')}
            onNavigateTransactions={() => switchToTab('admin-transactions')}
          />
        );
      }

      if (screenKey === 'admin-transactions') {
        return (
          <AdminTransactionsScreen
            user={currentUser}
            isActive={effectiveActive}
            onLogout={handleLogout}
            onNavigateOverview={() => switchToTab('admin')}
            onNavigateIngredients={() => switchToTab('admin-ingredients')}
            onNavigateRecipeReview={() => switchToTab('admin-recipe-review')}
            onNavigateUsers={() => switchToTab('admin-users')}
          />
        );
      }

      if (screenKey === 'suggest') {
        if (isLimitReached) {
          return (
            <TabAccessGate
              mode="limit"
              featureTitle="Gợi ý món ăn AI"
              onUpgradePress={() => navigateTo('upgrade')}
              onGoHomePress={() => switchToTab('home')}
            />
          );
        }

        return (
          <IngredientSuggestionScreen
            isGuest={!currentUser}
            user={currentUser}
            usageCount={usageCount}
            isActive={effectiveActive}
            onSuggestSuccess={incrementUsage}
            onLoginPress={() => navigateTo('login')}
            onSignupPress={() => navigateTo('register')}
            onNavigateHome={() => switchToTab('home')}
            onNavigateMeal={handleMealTabPress}
            onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
            onNavigateFavorites={() => switchToTab('favorites')}
            onNavigateUpgrade={() => navigateTo('upgrade')}
            onNavigateShopping={handleShoppingTabPress}
            onOpenRecipeDetail={handleOpenRecipeDetail}
            onGoBack={() => switchToTab('home')}
            onAchievementPress={() => navigateTo('achievements')}
            onRequestLogout={handleLogout}
          />
        );
      }

      if (screenKey === 'meal') {
        if (!isPremium) {
          return (
            <TabAccessGate
              mode="premium"
              featureTitle="Xây dựng mâm cơm"
              onUpgradePress={() => navigateTo('upgrade')}
              onGoHomePress={() => switchToTab('home')}
            />
          );
        }

        return (
          <UserMealSetScreen
            isGuest={!currentUser}
            user={currentUser}
            usageCount={usageCount}
            onLoginPress={() => navigateTo('login')}
            onGoBack={() => switchToTab('home')}
            onNavigateHome={() => switchToTab('home')}
            onNavigateSuggest={handleSuggestTabPress}
            onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
            onNavigateFavorites={() => switchToTab('favorites')}
            onNavigateUpgrade={() => navigateTo('upgrade')}
            onNavigateShopping={handleShoppingTabPress}
            onOpenRecipeDetail={handleOpenRecipeDetail}
            onAchievementPress={() => navigateTo('achievements')}
            onRequestLogout={handleLogout}
          />
        );
      }

      if (screenKey === 'shopping') {
        return (
          <ShoppingListScreen
            isGuest={!currentUser}
            user={currentUser}
            usageCount={usageCount}
            isActive={effectiveActive}
            canGoBack={screenHistory.length > 0 && previousScreen === 'recipe-detail'}
            backLabel="Quay lại công thức"
            onGoBack={() => goBack('home')}
            onOpenRecipeDetail={handleOpenRecipeDetail}
            onLoginPress={() => navigateTo('login')}
            onNavigateHome={() => switchToTab('home')}
            onNavigateSuggest={handleSuggestTabPress}
            onNavigateMeal={handleMealTabPress}
            onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
            onNavigateFavorites={() => switchToTab('favorites')}
            onNavigateUpgrade={() => navigateTo('upgrade')}
            onNavigateShopping={handleShoppingTabPress}
            onAchievementPress={() => navigateTo('achievements')}
            onRequestLogout={handleLogout}
          />
        );
      }

      if (screenKey === 'favorites') {
        return (
          <UserFavoritesScreen
            isGuest={!currentUser}
            user={currentUser}
            usageCount={usageCount}
            isActive={effectiveActive}
            onLoginPress={() => navigateTo('login')}
            onNavigateHome={() => switchToTab('home')}
            onNavigateSuggest={handleSuggestTabPress}
            onNavigateMeal={handleMealTabPress}
            onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
            onNavigateUpgrade={() => navigateTo('upgrade')}
            onNavigateShopping={handleShoppingTabPress}
            onOpenRecipeDetail={handleOpenRecipeDetail}
            onAchievementPress={() => navigateTo('achievements')}
            onRequestLogout={handleLogout}
          />
        );
      }

      if (screenKey === 'recipe-submit') {
        if (!isPremium) {
          return (
            <TabAccessGate
              mode="premium"
              featureTitle="Đóng góp công thức"
              onUpgradePress={() => navigateTo('upgrade')}
              onGoHomePress={() => switchToTab('home')}
            />
          );
        }

        return (
          <RecipeSubmissionScreen
            isGuest={!currentUser}
            user={currentUser}
            usageCount={usageCount}
            onLoginPress={() => navigateTo('login')}
            onNavigateHome={() => switchToTab('home')}
            onNavigateSuggest={handleSuggestTabPress}
            onNavigateMeal={handleMealTabPress}
            onNavigateFavorites={() => switchToTab('favorites')}
            onNavigateUpgrade={() => navigateTo('upgrade')}
            onNavigateShopping={handleShoppingTabPress}
            onAchievementPress={() => navigateTo('achievements')}
            onRequestLogout={handleLogout}
          />
        );
      }

      return (
        <HomeScreen
          onLoginPress={() => navigateTo('login')}
          onSignupPress={() => navigateTo('register')}
          onRequestLogout={handleLogout}
          onNavigateSuggest={handleSuggestTabPress}
          onNavigateMeal={handleMealTabPress}
          onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
          onNavigateFavorites={() => switchToTab('favorites')}
          onNavigateUpgrade={() => navigateTo('upgrade')}
          onNavigateShopping={handleShoppingTabPress}
          onNavigateMealPlan={() => navigateTo('meal-plan')}
          onOpenRecipeDetail={handleOpenRecipeDetail}
          onAchievementPress={() => navigateTo('achievements')}
          isGuest={!currentUser}
          user={currentUser}
          usageCount={usageCount}
          isActive={effectiveActive}
        />
      );
    },
    [
      adminRecipeModeRequest,
      currentUser,
      goBack,
      handleLogout,
      handleMealTabPress,
      handleOpenRecipeDetail,
      handleRecipeSubmitTabPress,
      handleShoppingTabPress,
      handleSuggestTabPress,
      incrementUsage,
      isFullscreenOverlayActive,
      isInnerOverlayActive,
      isLimitReached,
      isPremium,
      navigateTo,
      previousScreen,
      screenHistory.length,
      switchToTab,
      usageCount,
    ]
  );

  const pagerPages = useMemo(
    () =>
      tabRoutes.map((route) => ({
        key: route.key,
        render: (meta) => renderTabContent(route.key, meta),
      })),
    [renderTabContent, tabRoutes]
  );

  return (
    <SafeAreaProvider style={{ backgroundColor: COLORS.primarySoft }}>
      <StatusBar style="dark" backgroundColor={COLORS.primarySoft} />
      <AppErrorBoundary
        onReset={() => {
          setAccountMenuOpen(false);
          setPreviewPagerKey(null);
          setSelectedRecipeId(null);
          resetTo(isAdminUser ? 'admin' : 'home');
        }}
      >
        {bootstrapping ? (
          <BootSplashScreen />
        ) : (
        <View style={[styles.rootShell, isAuthScreenActive && { backgroundColor: COLORS.primarySoft }]}>
          <UnifiedChromeProvider
            insideUnifiedShell
            setPagerSwipeLocked={setPagerSwipeLocked}
          >
            <View
              style={styles.shellContainer}
              pointerEvents={isFullscreenOverlayActive ? 'none' : 'auto'}
            >
              <SafeTopView
                enabled
                backgroundColor={COLORS.primarySoft}
                style={styles.headerLayer}
              >
                <AppHeader
                  user={currentUser}
                  isGuest={!currentUser}
                  onLoginPress={handleOpenLogin}
                  onSignupPress={handleOpenRegister}
                  onUpgradePress={() => navigateTo('upgrade')}
                  onAccountPress={() => setAccountMenuOpen((prev) => !prev)}
                />
              </SafeTopView>

              <AppAccountMenu
                visible={accountMenuOpen}
                onClose={() => setAccountMenuOpen(false)}
                user={currentUser}
                onLogout={handleLogout}
                onMealPlanPress={
                  !isAdminUser && currentUser ? () => navigateTo('meal-plan') : undefined
                }
                onPreferencesPress={
                  !isAdminUser && currentUser ? () => setPreferenceModalOpen(true) : undefined
                }
                onAchievementPress={
                  !isAdminUser && currentUser ? () => navigateTo('achievements') : undefined
                }
                onSecurityPress={
                  currentUser ? () => setSecurityModalOpen(true) : undefined
                }
              />

              <View style={styles.shellBody}>
                <View
                  style={styles.pagerHost}
                  pointerEvents={isInnerOverlayActive || isFullscreenOverlayActive ? 'none' : 'auto'}
                >
                  <HorizontalTabPager
                    pages={pagerPages}
                    activeKey={pagerActiveKey}
                    onChangeKey={handlePagerChangeKey}
                    onPreviewKeyChange={setPreviewPagerKey}
                    scrollEnabled={
                      !isInnerOverlayActive &&
                      !isFullscreenOverlayActive &&
                      !pagerSwipeLocked &&
                      Boolean(currentUser) &&
                      pagerPages.length > 1
                    }
                    resetKey={`${accountSessionKey}:${isAdminUser ? 'admin' : currentUser ? 'user' : 'guest'}`}
                  />
                </View>

                {isInnerOverlayActive ? (
                  <View style={styles.innerOverlayLayer}>
                    <SwipeBackContainer
                      enabled={activeScreen !== 'meal-plan'}
                      onSwipeBack={() => goBack(isAdminUser ? 'admin' : 'home')}
                      resetKey={activeScreen}
                      transparentRoot
                    >
                      {activeScreen === 'upgrade' ? (
                        <UserUpgradeScreen
                          user={currentUser}
                          usageCount={usageCount}
                          isActive={activeScreen === 'upgrade'}
                          onUserUpdate={setCurrentUser}
                          onLogout={handleLogout}
                          onNavigateHome={() => switchToTab('home')}
                          onNavigateSuggest={handleSuggestTabPress}
                          onNavigateMeal={handleMealTabPress}
                          onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
                          onNavigateFavorites={() => switchToTab('favorites')}
                          onNavigateShopping={handleShoppingTabPress}
                          onAchievementPress={() => navigateTo('achievements')}
                        />
                      ) : activeScreen === 'meal-plan' ? (
                        <MealPlanScreen
                          user={currentUser}
                          isGuest={!currentUser}
                          isActive={activeScreen === 'meal-plan' && !showRecipeDetail}
                          refreshTrigger={mealPlanRefreshKey}
                          onBack={() => goBack('home')}
                          onLoginPress={() => navigateTo('login')}
                          onOpenRecipeDetail={handleOpenRecipeDetail}
                        />
                      ) : (
                        <AchievementScreen
                          user={currentUser}
                          isActive={activeScreen === 'achievements'}
                          onBack={() => goBack('home')}
                          onNavigateSuggest={handleSuggestTabPress}
                          onNavigateMeal={handleMealTabPress}
                          onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
                          onNavigateFavorites={() => switchToTab('favorites')}
                          onNavigateUpgrade={() => navigateTo('upgrade')}
                          onNavigateShopping={handleShoppingTabPress}
                          onLogout={handleLogout}
                        />
                      )}
                    </SwipeBackContainer>
                  </View>
                ) : null}
              </View>

              {showUnifiedBottomNav ? (
                <SafeAreaView edges={['bottom']} style={styles.bottomSafe}>
                  <AppBottomNav
                    role={isAdminUser ? 'admin' : 'user'}
                    activeKey={resolvedBottomNavKey}
                    onTabPress={handleBottomNavPress}
                    user={currentUser}
                    usageCount={usageCount}
                  />
                </SafeAreaView>
              ) : (
                <SafeAreaView edges={['bottom']} style={styles.bottomSafeGuest} />
              )}
            </View>
          </UnifiedChromeProvider>

          {showRecipeDetail ? (
            <View style={styles.fullscreenOverlay}>
              <SwipeBackContainer
                enabled={!recipeCookingModeOpen}
                onSwipeBack={handleBackFromRecipeDetail}
                resetKey={`recipe-detail:${selectedRecipeId || ''}`}
                transparentRoot
              >
                <RecipeDetailScreen
                  recipeId={selectedRecipeId}
                  autoStartCooking={selectedRecipeOptions?.autoStartCooking}
                  mealPlanItemId={selectedRecipeOptions?.mealPlanItemId}
                  planDate={selectedRecipeOptions?.planDate}
                  isActive
                  isGuest={!currentUser}
                  user={currentUser}
                  usageCount={usageCount}
                  onBack={handleBackFromRecipeDetail}
                  onOpenRecipeDetail={handleOpenRecipeDetail}
                  onCookingModeChange={setRecipeCookingModeOpen}
                  onMealPlanCooked={() => setMealPlanRefreshKey((k) => k + 1)}
                  onLoginPress={() => navigateTo('login')}
                  onNavigateHome={() => switchToTab('home')}
                  onNavigateSuggest={handleSuggestTabPress}
                  onNavigateMeal={handleMealTabPress}
                  onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
                  onNavigateFavorites={() => switchToTab('favorites')}
                  onNavigateUpgrade={() => navigateTo('upgrade')}
                  onNavigateShopping={handleShoppingTabPress}
                  onRequestLogout={handleLogout}
                />
              </SwipeBackContainer>
            </View>
          ) : null}

          {isAuthScreenActive ? (
            <View style={styles.authOverlay}>
              <SwipeBackContainer
                enabled
                onSwipeBack={() => goBack(activeScreen === 'register' ? 'login' : 'home')}
                resetKey={activeScreen}
                transparentRoot
              >
                {activeScreen === 'login' ? (
                  <LoginScreen
                    onClose={() => goBack('home')}
                    onLoginSuccess={handleLoginSuccess}
                    onNavigateRegister={handleOpenRegister}
                  />
                ) : (
                  <RegisterScreen
                    onClose={() => goBack('home')}
                    onRegisterSuccess={handleOpenLogin}
                    onNavigateLogin={handleOpenLogin}
                  />
                )}
              </SwipeBackContainer>
            </View>
          ) : null}
        </View>
        )}
        <UserPreferenceModal
          visible={preferenceModalOpen}
          onClose={() => setPreferenceModalOpen(false)}
        />

        <AccountSecurityModal
          visible={securityModalOpen}
          onClose={() => setSecurityModalOpen(false)}
          user={currentUser}
          onUserUpdated={(updated) => setCurrentUser(updated)}
        />

        <DeviceApprovalModal
          visible={Boolean(currentUser && pendingApproval)}
          request={pendingApproval}
          submittingAction={approvalSubmittingAction}
          onApprove={() => handleRespondDeviceApproval('APPROVE')}
          onReject={() => handleRespondDeviceApproval('REJECT')}
        />
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.colors.primarySoft,
    paddingHorizontal: 24,
    paddingTop: 120,
    paddingBottom: 64,
  },
  bootLogoCard: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bootLogoImage: {
    width: 120,
    height: 120,
    marginBottom: 14,
  },
  bootBrandTitle: {
    fontSize: 32,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: THEME.colors.primary,
    letterSpacing: 0.4,
  },
  bootBrandSubtitle: {
    marginTop: 6,
    fontSize: 15,
    fontFamily: THEME.fonts.medium,
    fontWeight: '500',
    color: THEME.colors.textMuted,
  },
  bootFooter: {
    alignItems: 'center',
    gap: 10,
  },
  bootLoadingText: {
    fontSize: 13.5,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  rootShell: {
    flex: 1,
    position: 'relative',
    backgroundColor: COLORS.background,
  },
  shellContainer: {
    flex: 1,
    zIndex: 1,
    backgroundColor: COLORS.background,
  },
  headerLayer: {
    zIndex: 10,
    elevation: 4,
  },
  shellBody: {
    flex: 1,
  },
  pagerHost: {
    flex: 1,
  },
  innerOverlayLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.background,
    zIndex: 20,
    elevation: 20,
    overflow: 'hidden',
  },
  fullscreenOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.background,
    zIndex: 50,
    elevation: 50,
    overflow: 'hidden',
  },
  authOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.primarySoft,
    zIndex: 60,
    elevation: 60,
    overflow: 'hidden',
  },
  bottomSafe: {
    backgroundColor: COLORS.surface,
    zIndex: 10,
    elevation: 8,
  },
  bottomSafeGuest: {
    backgroundColor: COLORS.background,
  },
  errorBoundaryScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    paddingHorizontal: 28,
    gap: 12,
  },
  errorBoundaryTitle: {
    fontSize: 20,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
    marginTop: 8,
  },
  errorBoundarySubtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  errorBoundaryButton: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
  },
  errorBoundaryButtonText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
});
