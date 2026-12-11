import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { THEME } from './src/root';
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
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import { bootstrapAuthSession, logout } from './src/services/authApi';
import { onAuthSessionExpired } from './src/services/client';
import SwipeBackContainer from './src/components/SwipeBackContainer';

WebBrowser.maybeCompleteAuthSession();

const NUTRICHEF_LOGO = require('./assets/splash-icon.png');

function BootSplashScreen() {
  const scaleAnim = useRef(new Animated.Value(0.88)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 65,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 380,
        useNativeDriver: true,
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
        <Image source={NUTRICHEF_LOGO} style={styles.bootLogoImage} resizeMode="contain" />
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
  const [activeScreen, setActiveScreen] = useState('home');
  const [screenHistory, setScreenHistory] = useState([]);
  const [selectedRecipeId, setSelectedRecipeId] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [usageCount, setUsageCount] = useState(0);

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

  const incrementUsage = async () => {
    if (isPremium) return;
    try {
      const key = getTodayKey(currentUser?.userId);
      const nextCount = usageCount + 1;
      await AsyncStorage.setItem(key, String(nextCount));
      setUsageCount(nextCount);
    } catch (e) {
      console.error('Failed to save usage count', e);
    }
  };

  useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  const handleSuggestTabPress = () => {
    if (isLimitReached) {
      Alert.alert(
        'Giới hạn lượt dùng',
        'Bạn cần nâng cấp để mở khóa tính năng này (Bạn đã dùng hết 3 lượt miễn phí hôm nay).',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Nâng cấp ngay', onPress: () => switchToTab('upgrade') },
        ]
      );
      return;
    }
    switchToTab('suggest');
  };

  const handleMealTabPress = () => {
    if (!isPremium) {
      Alert.alert(
        'Tính năng Premium',
        'Tính năng Mâm cơm chỉ dành cho thành viên Premium. Hãy nâng cấp để trải nghiệm trọn vẹn!',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Nâng cấp ngay', onPress: () => switchToTab('upgrade') },
        ]
      );
      return;
    }
    switchToTab('meal');
  };

  const handleRecipeSubmitTabPress = () => {
    if (!isPremium) {
      Alert.alert(
        'Tính năng Premium',
        'Tính năng Đóng góp công thức chỉ dành cho thành viên Premium. Hãy nâng cấp để đóng góp nội dung!',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Nâng cấp ngay', onPress: () => switchToTab('upgrade') },
        ]
      );
      return;
    }
    switchToTab('recipe-submit');
  };

  const handleShoppingTabPress = () => {
    switchToTab('shopping');
  };

  const resetTo = useCallback((screenKey) => {
    setScreenHistory([]);
    setActiveScreen(screenKey);
  }, []);

  const switchToTab = useCallback(
    (tabKey) => {
      if (tabKey === 'home') {
        setScreenHistory([]);
        setActiveScreen('home');
        return;
      }

      if (activeScreen === tabKey) {
        return;
      }

      if (activeScreen === 'recipe-detail' && tabKey === 'shopping') {
        setScreenHistory((current) => [...current, 'recipe-detail']);
        setActiveScreen('shopping');
        return;
      }

      setScreenHistory(['home']);
      setActiveScreen(tabKey);
    },
    [activeScreen]
  );

  const navigateTo = useCallback((screenKey) => {
    setScreenHistory((current) => {
      if (activeScreen === screenKey) {
        return current;
      }

      return [...current, activeScreen];
    });
    setActiveScreen(screenKey);
  }, [activeScreen]);

  const goBack = useCallback((fallback = 'home') => {
    setScreenHistory((current) => {
      if (!current.length) {
        setActiveScreen(fallback);
        return current;
      }

      const previousScreen = current[current.length - 1];
      setActiveScreen(previousScreen);
      return current.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthSessionExpired(() => {
      setCurrentUser(null);
    });
    return unsubscribe;
  }, []);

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
        setScreenHistory([]);
        const role = String(user?.primaryRole || '').toUpperCase();
        if (role === 'ADMIN') {
          setActiveScreen('admin');
          return;
        }

        setActiveScreen('home');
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
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      // Keep UX smooth even if revoke API fails; local tokens are still cleared by logout().
      console.log('Logout warning:', error?.message || error);
    } finally {
      setCurrentUser(null);
      resetTo('login');
    }
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user || null);
    const role = String(user?.primaryRole || '').toUpperCase();
    if (role === 'ADMIN') {
      resetTo('admin');
      return;
    }

    resetTo('home');
  };

  const [selectedRecipeOptions, setSelectedRecipeOptions] = useState({});

  const previousScreen = screenHistory[screenHistory.length - 1] || null;
  const keepRecipeDetailMounted =
    !bootstrapping &&
    Boolean(selectedRecipeId) &&
    (activeScreen === 'recipe-detail' || screenHistory.includes('recipe-detail'));

  const handleOpenRecipeDetail = (recipeId, options = {}) => {
    if (!recipeId) {
      return;
    }

    setSelectedRecipeId(recipeId);
    setSelectedRecipeOptions(options);
    navigateTo('recipe-detail');
  };

  const handleBackFromRecipeDetail = useCallback(() => {
    goBack('home');
  }, [goBack]);

  const swipeBackHandler = useMemo(() => {
    if (bootstrapping) {
      return null;
    }

    if (activeScreen === 'recipe-detail') {
      return handleBackFromRecipeDetail;
    }

    if (activeScreen === 'register') {
      return () => goBack('login');
    }

    if (activeScreen === 'login') {
      return () => goBack('home');
    }

    if (
      activeScreen === 'admin-users' ||
      activeScreen === 'admin-ingredients' ||
      activeScreen === 'admin-recipe-review' ||
      activeScreen === 'admin-transactions'
    ) {
      return () => setActiveScreen('admin');
    }

    if (activeScreen !== 'home' && activeScreen !== 'admin') {
      return () => goBack('home');
    }

    return null;
  }, [activeScreen, bootstrapping, goBack, handleBackFromRecipeDetail]);

  const renderScreen = () => {
    if (bootstrapping) {
      return <BootSplashScreen />;
    }

    if (activeScreen === 'login') {
      return (
        <LoginScreen
          onClose={() => goBack('home')}
          onLoginSuccess={handleLoginSuccess}
          onNavigateRegister={() => navigateTo('register')}
        />
      );
    }

    if (activeScreen === 'register') {
      return (
        <RegisterScreen
          onClose={() => goBack('login')}
          onRegisterSuccess={() => navigateTo('login')}
        />
      );
    }

    if (activeScreen === 'admin') {
      return (
        <AdminDashboardScreen
          user={currentUser}
          onLogout={handleLogout}
          onNavigateIngredients={() => setActiveScreen('admin-ingredients')}
          onNavigateRecipeReview={() => setActiveScreen('admin-recipe-review')}
          onNavigateUsers={() => setActiveScreen('admin-users')}
          onNavigateTransactions={() => setActiveScreen('admin-transactions')}
        />
      );
    }

    if (activeScreen === 'admin-users') {
      return (
        <AdminUsersScreen
          user={currentUser}
          onBack={() => setActiveScreen('admin')}
          onLogout={handleLogout}
          onNavigateOverview={() => setActiveScreen('admin')}
          onNavigateIngredients={() => setActiveScreen('admin-ingredients')}
          onNavigateRecipeReview={() => setActiveScreen('admin-recipe-review')}
          onNavigateTransactions={() => setActiveScreen('admin-transactions')}
        />
      );
    }

    if (activeScreen === 'admin-ingredients') {
      return (
        <AdminIngredientsScreen
          user={currentUser}
          onLogout={handleLogout}
          onNavigateOverview={() => setActiveScreen('admin')}
          onNavigateRecipeReview={() => setActiveScreen('admin-recipe-review')}
          onNavigateUsers={() => setActiveScreen('admin-users')}
          onNavigateTransactions={() => setActiveScreen('admin-transactions')}
        />
      );
    }

    if (activeScreen === 'admin-recipe-review') {
      return (
        <AdminRecipeReviewScreen
          user={currentUser}
          onBackToAdmin={() => setActiveScreen('admin')}
          onLogout={handleLogout}
          onNavigateOverview={() => setActiveScreen('admin')}
          onNavigateIngredients={() => setActiveScreen('admin-ingredients')}
          onNavigateUsers={() => setActiveScreen('admin-users')}
          onNavigateTransactions={() => setActiveScreen('admin-transactions')}
        />
      );
    }

    if (activeScreen === 'admin-transactions') {
      return (
        <AdminTransactionsScreen
          user={currentUser}
          onLogout={handleLogout}
          onNavigateOverview={() => setActiveScreen('admin')}
          onNavigateIngredients={() => setActiveScreen('admin-ingredients')}
          onNavigateRecipeReview={() => setActiveScreen('admin-recipe-review')}
          onNavigateUsers={() => setActiveScreen('admin-users')}
        />
      );
    }

    if (activeScreen === 'upgrade') {
      return (
        <UserUpgradeScreen
          user={currentUser}
          usageCount={usageCount}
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
      );
    }

    if (activeScreen === 'suggest') {
      return (
        <IngredientSuggestionScreen
          isGuest={!currentUser}
          user={currentUser}
          usageCount={usageCount}
          onSuggestSuccess={incrementUsage}
          onLoginPress={() => navigateTo('login')}
          onSignupPress={() => navigateTo('register')}
          onNavigateHome={() => switchToTab('home')}
          onNavigateMeal={handleMealTabPress}
          onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
          onNavigateFavorites={() => switchToTab('favorites')}
          onNavigateUpgrade={() => switchToTab('upgrade')}
          onNavigateShopping={handleShoppingTabPress}
          onOpenRecipeDetail={handleOpenRecipeDetail}
          onGoBack={() => goBack('home')}
          onAchievementPress={() => navigateTo('achievements')}
          onRequestLogout={handleLogout}
        />
      );
    }

    if (activeScreen === 'meal') {
      return (
        <UserMealSetScreen
          isGuest={!currentUser}
          user={currentUser}
          usageCount={usageCount}
          onLoginPress={() => navigateTo('login')}
          onGoBack={() => goBack('home')}
          onNavigateHome={() => switchToTab('home')}
          onNavigateSuggest={handleSuggestTabPress}
          onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
          onNavigateFavorites={() => switchToTab('favorites')}
          onNavigateUpgrade={() => switchToTab('upgrade')}
          onNavigateShopping={handleShoppingTabPress}
          onOpenRecipeDetail={handleOpenRecipeDetail}
          onAchievementPress={() => navigateTo('achievements')}
          onRequestLogout={handleLogout}
        />
      );
    }

    if (activeScreen === 'shopping') {
      return (
        <ShoppingListScreen
          isGuest={!currentUser}
          user={currentUser}
          usageCount={usageCount}
          canGoBack={screenHistory.length > 0}
          backLabel={previousScreen === 'recipe-detail' ? 'Quay lại công thức' : 'Về trang chủ'}
          onGoBack={() => goBack('home')}
          onOpenRecipeDetail={handleOpenRecipeDetail}
          onLoginPress={() => navigateTo('login')}
          onNavigateHome={() => switchToTab('home')}
          onNavigateSuggest={handleSuggestTabPress}
          onNavigateMeal={handleMealTabPress}
          onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
          onNavigateFavorites={() => switchToTab('favorites')}
          onNavigateUpgrade={() => switchToTab('upgrade')}
          onNavigateShopping={handleShoppingTabPress}
          onAchievementPress={() => navigateTo('achievements')}
          onRequestLogout={handleLogout}
        />
      );
    }

    if (activeScreen === 'favorites') {
      return (
        <UserFavoritesScreen
          isGuest={!currentUser}
          user={currentUser}
          usageCount={usageCount}
          onLoginPress={() => navigateTo('login')}
          onNavigateHome={() => switchToTab('home')}
          onNavigateSuggest={handleSuggestTabPress}
          onNavigateMeal={handleMealTabPress}
          onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
          onNavigateUpgrade={() => switchToTab('upgrade')}
          onNavigateShopping={handleShoppingTabPress}
          onOpenRecipeDetail={handleOpenRecipeDetail}
          onAchievementPress={() => navigateTo('achievements')}
          onRequestLogout={handleLogout}
        />
      );
    }

    if (activeScreen === 'recipe-submit') {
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
          onNavigateUpgrade={() => switchToTab('upgrade')}
          onNavigateShopping={handleShoppingTabPress}
          onAchievementPress={() => navigateTo('achievements')}
          onRequestLogout={handleLogout}
        />
      );
    }

    if (activeScreen === 'recipe-detail') {
      return null;
    }

    if (activeScreen === 'achievements') {
      return (
        <AchievementScreen
          user={currentUser}
          onBack={() => switchToTab('home')}
          onNavigateSuggest={handleSuggestTabPress}
          onNavigateMeal={handleMealTabPress}
          onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
          onNavigateFavorites={() => switchToTab('favorites')}
          onNavigateUpgrade={() => switchToTab('upgrade')}
          onNavigateShopping={handleShoppingTabPress}
          onLogout={handleLogout}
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
        onNavigateUpgrade={() => switchToTab('upgrade')}
        onNavigateShopping={handleShoppingTabPress}
        onOpenRecipeDetail={handleOpenRecipeDetail}
        onAchievementPress={() => navigateTo('achievements')}
        isGuest={!currentUser}
        user={currentUser}
        usageCount={usageCount}
      />
    );
  };

  return (
    <SafeAreaProvider>
      <SwipeBackContainer
        enabled={Boolean(swipeBackHandler)}
        onSwipeBack={swipeBackHandler}
        resetKey={`${activeScreen}:${selectedRecipeId || ''}`}
      >
        {keepRecipeDetailMounted ? (
          <View
            style={
              activeScreen === 'recipe-detail'
                ? styles.preservedLayerActive
                : styles.preservedLayerHidden
            }
          >
            <RecipeDetailScreen
              recipeId={selectedRecipeId}
              autoStartCooking={selectedRecipeOptions?.autoStartCooking}
              isActive={activeScreen === 'recipe-detail'}
              isGuest={!currentUser}
              user={currentUser}
              usageCount={usageCount}
              onBack={handleBackFromRecipeDetail}
              onLoginPress={() => navigateTo('login')}
              onNavigateHome={() => switchToTab('home')}
              onNavigateSuggest={handleSuggestTabPress}
              onNavigateMeal={handleMealTabPress}
              onNavigateRecipeSubmission={handleRecipeSubmitTabPress}
              onNavigateFavorites={() => switchToTab('favorites')}
              onNavigateUpgrade={() => switchToTab('upgrade')}
              onNavigateShopping={handleShoppingTabPress}
              onRequestLogout={handleLogout}
            />
          </View>
        ) : null}
        {renderScreen()}
      </SwipeBackContainer>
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
  preservedLayerActive: {
    flex: 1,
  },
  preservedLayerHidden: {
    display: 'none',
  },
});
