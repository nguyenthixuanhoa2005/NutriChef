import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer } from 'expo-audio';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { authRequest, request } from '../services/client';
import {
  COLORS,
  EmptyState,
  LoadingState,
  ScreenShell,
  THEME,
} from '../root';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const getShoppingListKey = (userId) => `nutrichef_shopping_list_${userId || 'guest'}`;
const getPrepListKey = (userId) => `nutrichef_prep_status_${userId || 'guest'}`;
const getCompletedStepsKey = (userId) => `nutrichef_recipe_steps_${userId || 'guest'}`;

const RELAXING_MUSIC_LIST = [
  { id: '1', title: 'Piano tĩnh lặng', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-15.mp3' },
  { id: '2', title: 'Suối nguồn thanh tịnh', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3' },
  { id: '3', title: 'Mưa rơi chữa lành', url: 'https://megamusicmonkey.com/wp-content/uploads/2018/01/Healing-Rain.mp3' },
];

const FALLBACK_RECIPE_IMAGE =
  'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950737/app-goi-y/recipes/seed_restaurantFallback.jpg';

const formatTime = (seconds) => {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const formatNumber = (value) => new Intl.NumberFormat('vi-VN').format(Number(value) || 0);

const safeArray = (value) => {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const difficultyLabel = (value) => {
  const normalized = String(value || '').toUpperCase();
  if (normalized === 'EASY') return 'Dễ làm';
  if (normalized === 'MEDIUM') return 'Trung bình';
  if (normalized === 'HARD') return 'Nâng cao';
  return 'Chưa rõ';
};

const getDishTypeBadgeInfo = (type) => {
  switch (String(type || '').toUpperCase()) {
    case 'MAIN_DISH':
      return { label: 'Món chính', color: COLORS.primary };
    case 'SIDE_DISH':
    case 'SOUP':
    case 'APPETIZER':
      return { label: 'Món phụ', color: COLORS.successDark };
    case 'DESSERT':
    case 'DRINK':
      return { label: 'Tráng miệng', color: COLORS.pink };
    default:
      return { label: 'Công thức', color: COLORS.textSecondary };
  }
};

const dbCaloriesLabel = (value) => {
  const normalized = Number(value);
  if (!Number.isFinite(normalized) || normalized <= 0) {
    return '--';
  }
  return `${Math.round(normalized)}`;
};

export default function RecipeDetailScreen({
  recipeId,
  autoStartCooking,
  isActive = true,
  isGuest = true,
  user,
  usageCount,
  onBack,
  onLoginPress,
  onNavigateHome,
  onNavigateSuggest,
  onNavigateMeal,
  onNavigateRecipeSubmission,
  onNavigateFavorites,
  onNavigateUpgrade,
  onNavigateShopping,
  onRequestLogout,
}) {
  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [submittingFavorite, setSubmittingFavorite] = useState(false);

  const [ratings, setRatings] = useState([]);
  const [userScore, setUserScore] = useState(5);
  const [userComment, setUserComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  const [localIngredientStatus, setLocalIngredientStatus] = useState({});
  const [shoppingList, setShoppingList] = useState([]);
  const [completedSteps, setCompletedSteps] = useState({});
  const [activeAnchorTab, setActiveAnchorTab] = useState('overview');

  // --- Cooking Mode States ---
  const [cookingModeVisible, setCookingModeVisible] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(true);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [showCookingGuide, setShowCookingGuide] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);

  // Music States
  const [musicModalVisible, setMusicModalVisible] = useState(false);
  const [currentMusic, setCurrentMusic] = useState(null);
  const [musicSound, setMusicSound] = useState(null);
  const [isMusicLoading, setIsMusicLoading] = useState(false);

  const timerRef = useRef(null);
  const flatListRef = useRef(null);
  const scrollViewRef = useRef(null);
  const lastScrollYRef = useRef(0);
  const wasActiveRef = useRef(isActive);
  const sheetTopRef = useRef(246);
  const sectionOffsetsRef = useRef({ ingredients: 0, steps: 0, reviews: 0 });
  const hasAutoStartedRef = useRef(false);
  const musicSoundRef = useRef(null);
  const lastHeroTapRef = useRef(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const heartBurstScale = useRef(new Animated.Value(0)).current;
  const heartBurstOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    musicSoundRef.current = musicSound;
  }, [musicSound]);

  const stopMusic = useCallback(async () => {
    const activePlayer = musicSoundRef.current;
    if (activePlayer) {
      try {
        activePlayer.pause();
        activePlayer.remove();
      } catch (e) {
        console.error('Error stopping music', e);
      }
      musicSoundRef.current = null;
      setMusicSound(null);
      setCurrentMusic(null);
    }
  }, []);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      if (musicSoundRef.current) {
        try {
          musicSoundRef.current.pause();
          musicSoundRef.current.remove();
        } catch {
          // Ignore unmount cleanup issues.
        }
      }
    };
  }, []);

  const playMusic = async (track) => {
    if (currentMusic?.id === track.id) {
      await stopMusic();
      return;
    }

    await stopMusic();

    try {
      setIsMusicLoading(true);
      const player = createAudioPlayer({ uri: track.url });
      player.loop = true;
      player.play();
      setMusicSound(player);
      setCurrentMusic(track);
    } catch (e) {
      console.error('Error playing music', e);
      Alert.alert('Lỗi', 'Không thể phát bản nhạc này.');
    } finally {
      setIsMusicLoading(false);
    }
  };

  const toggleMusicModal = () => {
    setMusicModalVisible((prev) => !prev);
  };

  const playSound = async (type) => {
    try {
      const soundUrl =
        type === 'celebration'
          ? 'https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3'
          : 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3';

      const player = createAudioPlayer({ uri: soundUrl });
      const subscription = player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          subscription.remove();
          player.remove();
        }
      });
      player.play();
    } catch (error) {
      console.error('Failed to play sound', error);
    }
  };

  useEffect(() => {
    if (cookingModeVisible && isTimerRunning && timeLeft > 0) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.04, duration: 550, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 550, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [cookingModeVisible, isTimerRunning, pulseAnim, timeLeft]);

  const fetchRecipeDetail = useCallback(async () => {
    if (!recipeId) return;

    try {
      setLoading(true);
      setActiveAnchorTab('overview');
      lastScrollYRef.current = 0;
      hasAutoStartedRef.current = false;
      const data = await request(`/api/recipes/${recipeId}`);
      setRecipe(data?.recipe || null);

      if (!isGuest) {
        try {
          const favoriteStatus = await authRequest(`/api/recipes/${recipeId}/favorite-status`);
          setIsFavorite(Boolean(favoriteStatus?.isFavorite));
        } catch {
          setIsFavorite(false);
        }
      } else {
        setIsFavorite(false);
      }

      const ratingsData = await request(`/api/recipes/${recipeId}/ratings`);
      setRatings(ratingsData?.ratings || []);
    } catch (error) {
      Alert.alert(
        'Không thể tải công thức',
        getFriendlyErrorMessage(error, 'Không thể tải chi tiết công thức.')
      );
      setRecipe(null);
    } finally {
      setLoading(false);
    }
  }, [isGuest, recipeId]);

  const loadPrepStatus = useCallback(async () => {
    try {
      const storageKey = getPrepListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      if (saved) {
        const fullStatus = JSON.parse(saved);
        setLocalIngredientStatus(fullStatus[recipeId] || {});
      } else {
        setLocalIngredientStatus({});
      }
    } catch (e) {
      console.error('Failed to load prep status', e);
    }
  }, [recipeId, user?.userId]);

  const savePrepStatus = async (newStatus) => {
    try {
      const storageKey = getPrepListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      const fullStatus = saved ? JSON.parse(saved) : {};
      fullStatus[recipeId] = newStatus;
      await AsyncStorage.setItem(storageKey, JSON.stringify(fullStatus));
    } catch (e) {
      console.error('Failed to save prep status', e);
    }
  };

  const loadShoppingListForSync = useCallback(async () => {
    try {
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      setShoppingList(saved ? JSON.parse(saved) : []);
    } catch (e) {
      console.error('Failed to load shopping list for sync', e);
    }
  }, [user?.userId]);

  const loadCompletedSteps = useCallback(async () => {
    try {
      const storageKey = getCompletedStepsKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      if (saved) {
        const fullSteps = JSON.parse(saved);
        setCompletedSteps(fullSteps[recipeId] || {});
      } else {
        setCompletedSteps({});
      }
    } catch (e) {
      console.error('Failed to load completed steps', e);
    }
  }, [recipeId, user?.userId]);

  const saveCompletedSteps = async (newStepMap) => {
    try {
      const storageKey = getCompletedStepsKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      const fullSteps = saved ? JSON.parse(saved) : {};
      fullSteps[recipeId] = newStepMap;
      await AsyncStorage.setItem(storageKey, JSON.stringify(fullSteps));
    } catch (e) {
      console.error('Failed to save completed steps', e);
    }
  };

  useEffect(() => {
    fetchRecipeDetail();
    loadShoppingListForSync();
    loadPrepStatus();
    loadCompletedSteps();
  }, [fetchRecipeDetail, loadCompletedSteps, loadPrepStatus, loadShoppingListForSync]);

  useEffect(() => {
    const justFocused = isActive && !wasActiveRef.current;
    wasActiveRef.current = isActive;

    if (!justFocused) {
      return;
    }

    loadShoppingListForSync();
    loadPrepStatus();
    loadCompletedSteps();

    if (lastScrollYRef.current > 0) {
      requestAnimationFrame(() => {
        scrollViewRef.current?.scrollTo({ y: lastScrollYRef.current, animated: false });
      });
    }
  }, [isActive, loadCompletedSteps, loadPrepStatus, loadShoppingListForSync]);

  const ingredients = useMemo(() => safeArray(recipe?.ingredients_json), [recipe]);
  const steps = useMemo(() => safeArray(recipe?.steps_json), [recipe]);

  const isIngredientBought = useCallback(
    (ingName) => {
      const lower = String(ingName || '').trim().toLowerCase();
      return shoppingList.some(
        (cartItem) => String(cartItem?.name || '').trim().toLowerCase() === lower && cartItem.checked
      );
    },
    [shoppingList]
  );

  const isIngredientInCart = useCallback(
    (ingName) => {
      const lower = String(ingName || '').trim().toLowerCase();
      return shoppingList.some(
        (cartItem) => String(cartItem?.name || '').trim().toLowerCase() === lower
      );
    },
    [shoppingList]
  );

  const isIngredientReady = useCallback(
    (ingName) => Boolean(localIngredientStatus[ingName] || isIngredientBought(ingName)),
    [isIngredientBought, localIngredientStatus]
  );

  const readyIngredientsCount = useMemo(
    () => ingredients.filter((ing) => isIngredientReady(ing?.name)).length,
    [ingredients, isIngredientReady]
  );

  const allIngredientsReady = ingredients.length > 0 && readyIngredientsCount === ingredients.length;

  const completedStepsCount = useMemo(
    () => steps.filter((_, idx) => Boolean(completedSteps[idx])).length,
    [completedSteps, steps]
  );

  const startCooking = useCallback(
    (initialIndex = 0) => {
      const totalTime = (Number(recipe?.cooking_time) || 30) * 60;
      const safeIndex =
        steps.length > 0 ? Math.max(0, Math.min(initialIndex, steps.length - 1)) : 0;

      setTimeLeft(totalTime);
      setCurrentStepIndex(safeIndex);
      setIsTimerRunning(true);
      setCookingModeVisible(true);
      setShowCookingGuide(initialIndex === 0 && steps.length > 1);
      setIsCompleted(false);

      if (steps.length > 0 && safeIndex > 0) {
        requestAnimationFrame(() => {
          flatListRef.current?.scrollToIndex({ index: safeIndex, animated: false });
        });
      }
    },
    [recipe?.cooking_time, steps.length]
  );

  useEffect(() => {
    if (
      autoStartCooking &&
      allIngredientsReady &&
      recipe &&
      !cookingModeVisible &&
      !hasAutoStartedRef.current
    ) {
      hasAutoStartedRef.current = true;
      startCooking(0);
    }
  }, [allIngredientsReady, autoStartCooking, cookingModeVisible, recipe, startCooking]);

  // --- Timer Logic ---
  useEffect(() => {
    if (cookingModeVisible && isTimerRunning && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => Math.max(0, prev - 1));
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [cookingModeVisible, isTimerRunning, timeLeft]);

  const handleSkipTimer = () => {
    setTimeLeft(0);
    setIsTimerRunning(false);
  };

  const handleToggleTimer = () => {
    setIsTimerRunning((prev) => !prev);
  };

  const handleAddMinute = () => {
    setTimeLeft((prev) => prev + 60);
    setIsTimerRunning(true);
  };

  const handleGoToCookingStep = (nextIndex) => {
    if (steps.length === 0) return;
    const bounded = Math.max(0, Math.min(nextIndex, steps.length - 1));
    setCurrentStepIndex(bounded);
    if (showCookingGuide) setShowCookingGuide(false);
    flatListRef.current?.scrollToIndex({ index: bounded, animated: true });
    playSound('success');
  };

  const handleScroll = (event) => {
    const xOffset = event.nativeEvent.contentOffset.x;
    const index = Math.round(xOffset / SCREEN_WIDTH);
    if (index !== currentStepIndex && index >= 0 && index < steps.length) {
      setCurrentStepIndex(index);
      if (showCookingGuide) setShowCookingGuide(false);
      playSound('success');
    }
  };

  const finishCooking = () => {
    setIsCompleted(true);
    setIsTimerRunning(false);
    setTimeLeft(0);
    stopMusic();
    playSound('celebration');
  };

  useEffect(() => {
    if (!cookingModeVisible) {
      stopMusic();
    }
  }, [cookingModeVisible, stopMusic]);

  const handleShareRecipe = async () => {
    if (!recipe) return;
    try {
      const shareUrl = `https://nutrichef.app/recipes/${recipe.recipe_id}`;
      await Share.share({
        message: `Cùng xem công thức ${recipe.title} trên NutriChef: ${shareUrl}`,
        title: recipe.title,
        url: shareUrl,
      });
    } catch (error) {
      Alert.alert(
        'Không thể chia sẻ',
        getFriendlyErrorMessage(error, 'Không thể chia sẻ công thức này.')
      );
    }
  };

  const triggerHeartBurst = () => {
    heartBurstScale.setValue(0.3);
    heartBurstOpacity.setValue(0.95);
    Animated.parallel([
      Animated.spring(heartBurstScale, {
        toValue: 1.25,
        friction: 4,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(heartBurstOpacity, {
        toValue: 0,
        duration: 620,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleHeroImageTap = () => {
    const now = Date.now();
    if (now - lastHeroTapRef.current < 300) {
      lastHeroTapRef.current = 0;
      triggerHeartBurst();
      if (!submittingFavorite) {
        handleToggleFavorite();
      }
      return;
    }
    lastHeroTapRef.current = now;
  };

  const handleToggleFavorite = async () => {
    if (!recipe?.recipe_id) return;

    if (isGuest) {
      Alert.alert('Yêu cầu đăng nhập', 'Bạn cần đăng nhập để lưu công thức yêu thích.', [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => onLoginPress?.() },
      ]);
      return;
    }

    try {
      setSubmittingFavorite(true);
      const method = isFavorite ? 'DELETE' : 'POST';
      const response = await authRequest(`/api/recipes/${recipe.recipe_id}/favorite`, { method });
      const nextFavorite = Boolean(response?.isFavorite);
      const nextLikeCount = Number(response?.likeCount);

      setIsFavorite(nextFavorite);
      if (Number.isFinite(nextLikeCount)) {
        setRecipe((current) => (current ? { ...current, like_count: nextLikeCount } : current));
      }
    } catch (error) {
      Alert.alert(
        'Thông báo',
        getFriendlyErrorMessage(error, 'Không thể cập nhật trạng thái yêu thích.')
      );
    } finally {
      setSubmittingFavorite(false);
    }
  };

  const handleSubmitRating = async () => {
    if (isGuest) {
      Alert.alert('Yêu cầu đăng nhập', 'Bạn cần đăng nhập để đánh giá công thức.', [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => onLoginPress?.() },
      ]);
      return;
    }

    if (!userComment.trim()) {
      Alert.alert('Thông báo', 'Vui lòng nhập nhận xét của bạn.');
      return;
    }

    try {
      setSubmittingRating(true);
      const response = await authRequest(`/api/recipes/${recipe.recipe_id}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score: userScore,
          comment: userComment.trim(),
        }),
      });

      if (response?.status === 'success') {
        Alert.alert('Thành công', 'Cảm ơn bạn đã đánh giá công thức!');
        setUserComment('');
        const ratingsData = await request(`/api/recipes/${recipe.recipe_id}/ratings`);
        setRatings(ratingsData?.ratings || []);
        setRecipe((prev) =>
          prev
            ? {
                ...prev,
                avg_rating: response.avg_rating,
                rating_count: response.rating_count,
              }
            : prev
        );
      }
    } catch (error) {
      Alert.alert(
        'Thông báo',
        getFriendlyErrorMessage(error, 'Không thể gửi đánh giá lúc này.')
      );
    } finally {
      setSubmittingRating(false);
    }
  };

  const addToShoppingList = async (ingredientName, recipeTitle, qty, unit) => {
    try {
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      const list = saved ? JSON.parse(saved) : [];
      const lower = String(ingredientName || '').trim().toLowerCase();

      if (list.some((item) => String(item?.name || '').trim().toLowerCase() === lower)) {
        setShoppingList(list);
        Alert.alert('Đã có trong giỏ', `"${ingredientName}" đã nằm trong danh sách đi chợ.`);
        return;
      }

      const newItem = {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 7),
        name: ingredientName,
        recipeId: recipe?.recipe_id || recipeId || null,
        recipeTitle,
        qty: qty || '',
        unit: unit || '',
        checked: false,
      };

      const nextList = [newItem, ...list];
      await AsyncStorage.setItem(storageKey, JSON.stringify(nextList));
      setShoppingList(nextList);
      Alert.alert('Đã thêm vào giỏ', `Đã thêm "${ingredientName}" vào danh sách đi chợ.`);
    } catch (e) {
      console.error('Failed to add to shopping list', e);
    }
  };

  const handleAddAllMissingToShopping = async () => {
    if (ingredients.length === 0) return;
    try {
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      const list = saved ? JSON.parse(saved) : [];
      const existingNames = new Set(
        list.map((item) => String(item?.name || '').trim().toLowerCase()).filter(Boolean)
      );

      const missingItems = ingredients.filter((ing) => {
        const name = String(ing?.name || '').trim();
        if (!name) return false;
        if (isIngredientReady(name)) return false;
        return !existingNames.has(name.toLowerCase());
      });

      if (missingItems.length === 0) {
        Alert.alert(
          'Giỏ đi chợ đã đủ',
          'Tất cả nguyên liệu còn thiếu đều đã chuẩn bị xong hoặc đã có trong giỏ đi chợ.'
        );
        return;
      }

      const appended = missingItems.map((ing, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: ing.name,
        recipeId: recipe?.recipe_id || recipeId || null,
        recipeTitle: recipe?.title || 'Công thức',
        qty: ing.qty || '',
        unit: ing.unit || '',
        checked: false,
      }));

      const nextList = [...appended, ...list];
      await AsyncStorage.setItem(storageKey, JSON.stringify(nextList));
      setShoppingList(nextList);
      Alert.alert(
        'Đã thêm vào giỏ',
        `Đã thêm ${missingItems.length} nguyên liệu còn thiếu vào giỏ đi chợ.`
      );
    } catch (e) {
      console.error('Failed to batch add to shopping list', e);
    }
  };

  const toggleLocalIngredient = async (ingName) => {
    const nextReady = !isIngredientReady(ingName);
    const nextStatus = {
      ...localIngredientStatus,
      [ingName]: nextReady,
    };
    setLocalIngredientStatus(nextStatus);
    savePrepStatus(nextStatus);

    const lower = String(ingName || '').trim().toLowerCase();
    const hasMatchInCart = shoppingList.some(
      (cartItem) => String(cartItem?.name || '').trim().toLowerCase() === lower
    );

    if (hasMatchInCart) {
      const updatedList = shoppingList.map((cartItem) =>
        String(cartItem?.name || '').trim().toLowerCase() === lower
          ? { ...cartItem, checked: nextReady }
          : cartItem
      );
      setShoppingList(updatedList);
      try {
        await AsyncStorage.setItem(getShoppingListKey(user?.userId), JSON.stringify(updatedList));
      } catch (e) {
        console.error('Failed to sync shopping item status', e);
      }
    }
  };

  const toggleStepCompleted = (index) => {
    setCompletedSteps((prev) => {
      const nextMap = {
        ...prev,
        [index]: !prev[index],
      };
      saveCompletedSteps(nextMap);
      return nextMap;
    });
  };

  const scrollToSection = (sectionKey) => {
    setActiveAnchorTab(sectionKey);
    if (sectionKey === 'overview') {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    const sectionY = sectionOffsetsRef.current[sectionKey];
    if (typeof sectionY === 'number' && sectionY >= 0) {
      const targetY = (sheetTopRef.current || 0) + sectionY - 12;
      scrollViewRef.current?.scrollTo({ y: Math.max(0, targetY), animated: true });
    }
  };

  if (loading) {
    return (
      <ScreenShell
        role="user"
        activeKey="home"
        isGuest={isGuest}
        user={user}
        usageCount={usageCount}
        showHeader={false}
        showBottomNav={false}
      >
        <LoadingState message="Đang chuẩn bị công thức chi tiết..." />
      </ScreenShell>
    );
  }

  if (!recipe) {
    return (
      <ScreenShell
        role="user"
        activeKey="home"
        isGuest={isGuest}
        user={user}
        usageCount={usageCount}
        showHeader={false}
        showBottomNav={false}
      >
        <View style={styles.emptyHeaderRow}>
          <Pressable style={styles.emptyBackButton} onPress={onBack}>
            <Feather name="arrow-left" size={18} color={COLORS.text} />
            <Text style={styles.emptyBackButtonText}>Quay lại</Text>
          </Pressable>
        </View>
        <EmptyState icon="inbox" iconSize={32} title="Không tìm thấy công thức." />
      </ScreenShell>
    );
  }

  const dishBadge = getDishTypeBadgeInfo(recipe.dish_type);
  const stepProgressPct =
    steps.length > 0 ? Math.round((completedStepsCount / steps.length) * 100) : 0;

  return (
    <ScreenShell
      role="user"
      activeKey="home"
      isGuest={isGuest}
      user={user}
      usageCount={usageCount}
      showHeader={false}
      showBottomNav={!isGuest && !cookingModeVisible}
      onLogout={onRequestLogout}
      navHandlers={{
        home: onNavigateHome,
        suggest: onNavigateSuggest,
        menu: onNavigateMeal,
        recipes: onNavigateRecipeSubmission,
        favorites: onNavigateFavorites,
        upgrade: onNavigateUpgrade,
        shopping: onNavigateShopping,
      }}
    >
      <View style={styles.mainWrapper}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={64}
          onScroll={(event) => {
            lastScrollYRef.current = event.nativeEvent.contentOffset.y;
          }}
        >
          {/* Full-bleed Hero Image with Floating Header Controls (Double-tap to favorite) */}
          <Pressable style={styles.heroWrapper} onPress={handleHeroImageTap}>
            <Image
              source={{ uri: recipe.image_url || FALLBACK_RECIPE_IMAGE }}
              style={styles.heroImage}
            />

            <Animated.View
              pointerEvents="none"
              style={[
                styles.heroHeartBurst,
                {
                  opacity: heartBurstOpacity,
                  transform: [{ scale: heartBurstScale }],
                },
              ]}
            >
              <MaterialCommunityIcons name="heart" size={74} color={COLORS.white} />
            </Animated.View>

            <View style={styles.heroTopActions}>
              <Pressable style={styles.heroCircleBtn} onPress={onBack} hitSlop={8}>
                <Feather name="arrow-left" size={20} color={COLORS.text} />
              </Pressable>

              <View style={styles.heroRightActions}>
                <Pressable
                  style={[styles.heroCircleBtn, isFavorite && styles.heroCircleBtnFav]}
                  onPress={handleToggleFavorite}
                  disabled={submittingFavorite}
                  hitSlop={8}
                >
                  <Feather
                    name="heart"
                    size={19}
                    color={isFavorite ? COLORS.white : COLORS.danger}
                  />
                </Pressable>

                <Pressable style={styles.heroCircleBtn} onPress={handleShareRecipe} hitSlop={8}>
                  <Feather name="share-2" size={19} color={COLORS.text} />
                </Pressable>
              </View>
            </View>

            <View style={styles.heroBottomLeft}>
              <View style={[styles.dishTypeBadge, { backgroundColor: dishBadge.color }]}>
                <Text style={styles.dishTypeBadgeText}>{dishBadge.label}</Text>
              </View>
            </View>
          </Pressable>

          {/* Rounded Sheet Surface */}
          <View
            style={styles.sheetContainer}
            onLayout={(event) => {
              sheetTopRef.current = event.nativeEvent.layout.y;
            }}
          >
            <Text style={styles.title}>{recipe.title}</Text>

            <View style={styles.authorMetaRow}>
              <View style={styles.authorChip}>
                <MaterialCommunityIcons name="chef-hat" size={15} color={COLORS.primary} />
                <Text style={styles.authorText}>{recipe.author_name || 'NutriChef'}</Text>
              </View>
              <Text style={styles.metaDot}>•</Text>
              <Text style={styles.metaSmallText}>{formatNumber(recipe.like_count)} lượt thích</Text>
              <Text style={styles.metaDot}>•</Text>
              <Text style={styles.metaSmallText}>{ratings.length} đánh giá</Text>
            </View>

            {/* 4-Column Quick Cooking Stats */}
            <View style={styles.statsGrid}>
              <View style={styles.statCell}>
                <MaterialCommunityIcons name="clock-outline" size={20} color={COLORS.primary} />
                <Text style={styles.statValue}>{Number(recipe.cooking_time) || 0}p</Text>
                <Text style={styles.statLabel}>Thời gian</Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statCell}>
                <MaterialCommunityIcons name="fire" size={20} color={COLORS.brandAccent} />
                <Text style={styles.statValue}>{dbCaloriesLabel(recipe.total_calories)}</Text>
                <Text style={styles.statLabel}>kcal</Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statCell}>
                <MaterialCommunityIcons name="speedometer" size={20} color={COLORS.infoDark} />
                <Text style={styles.statValue} numberOfLines={1}>
                  {difficultyLabel(recipe.difficulty)}
                </Text>
                <Text style={styles.statLabel}>Độ khó</Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statCell}>
                <MaterialCommunityIcons name="star" size={20} color={COLORS.warning} />
                <Text style={styles.statValue}>{Number(recipe.avg_rating || 0).toFixed(1)}</Text>
                <Text style={styles.statLabel}>Điểm</Text>
              </View>
            </View>

            {/* Prominent Primary CTA: Always accessible Cooking Mode */}
            <View style={styles.heroActionGroup}>
              <Pressable
                style={[styles.primaryCookCta, steps.length === 0 && styles.disabledButton]}
                onPress={() => {
                  if (steps.length === 0) {
                    Alert.alert('Chưa có bước nấu', 'Công thức này chưa cập nhật các bước thực hiện.');
                    return;
                  }
                  startCooking(0);
                }}
              >
                <View style={styles.primaryCookCtaIcon}>
                  <MaterialCommunityIcons name="play" size={20} color={COLORS.primary} />
                </View>
                <View style={styles.primaryCookCtaTexts}>
                  <Text style={styles.primaryCookCtaTitle}>Bắt đầu chế độ nấu từng bước</Text>
                  <Text style={styles.primaryCookCtaSub}>
                    {steps.length} bước hướng dẫn · Hẹn giờ & nhạc nền thư giãn
                  </Text>
                </View>
                <Feather name="chevron-right" size={20} color={COLORS.white} />
              </Pressable>
            </View>

            {/* Quick Section Jump Tabs */}
            <View style={styles.anchorTabsRow}>
              {[
                { key: 'overview', label: 'Tổng quan' },
                { key: 'ingredients', label: `Nguyên liệu (${ingredients.length})` },
                { key: 'steps', label: `Cách làm (${steps.length})` },
                { key: 'reviews', label: `Đánh giá (${ratings.length})` },
              ].map((tab) => {
                const active = activeAnchorTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => scrollToSection(tab.key)}
                    style={[styles.anchorTabPill, active && styles.anchorTabPillActive]}
                  >
                    <Text style={[styles.anchorTabText, active && styles.anchorTabTextActive]}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {recipe.description ? (
              <View style={styles.descriptionCard}>
                <Text style={styles.descriptionLabel}>Giới thiệu món ăn</Text>
                <Text style={styles.descriptionContent}>{recipe.description}</Text>
              </View>
            ) : null}

            {/* SECTION: NGUYÊN LIỆU */}
            <View
              style={styles.sectionBlock}
              onLayout={(event) => {
                sectionOffsetsRef.current.ingredients = event.nativeEvent.layout.y;
              }}
            >
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleWrap}>
                  <Text style={styles.sectionTitle}>Nguyên liệu cần chuẩn bị</Text>
                  <Text style={styles.sectionHelperText}>
                    Chạm để đánh dấu đã có hoặc bấm + để thêm vào giỏ đi chợ
                  </Text>
                </View>

                <View
                  style={[
                    styles.readinessBadge,
                    allIngredientsReady && styles.readinessBadgeDone,
                  ]}
                >
                  <Text
                    style={[
                      styles.readinessBadgeText,
                      allIngredientsReady && styles.readinessBadgeTextDone,
                    ]}
                  >
                    {allIngredientsReady
                      ? 'Đủ món ✓'
                      : `${readyIngredientsCount}/${ingredients.length} sẵn sàng`}
                  </Text>
                </View>
              </View>

              {ingredients.length > 0 ? (
                <View style={styles.ingredientActionsRow}>
                  {!allIngredientsReady ? (
                    <Pressable
                      style={[styles.batchShoppingBtn, styles.batchShoppingBtnFlex]}
                      onPress={handleAddAllMissingToShopping}
                    >
                      <Feather name="shopping-bag" size={14} color={COLORS.primaryDark} />
                      <Text style={styles.batchShoppingBtnText} numberOfLines={1}>
                        Thêm món thiếu vào giỏ
                      </Text>
                    </Pressable>
                  ) : null}

                  {typeof onNavigateShopping === 'function' ? (
                    <Pressable
                      style={[
                        styles.openShoppingBtn,
                        allIngredientsReady && styles.openShoppingBtnFull,
                      ]}
                      onPress={() => onNavigateShopping()}
                    >
                      <Feather name="check-square" size={14} color={COLORS.infoDark} />
                      <Text style={styles.openShoppingBtnText}>Mở giỏ đi chợ</Text>
                      <Feather name="arrow-right" size={13} color={COLORS.infoDark} />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {ingredients.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.placeholderText}>Chưa có dữ liệu nguyên liệu.</Text>
                </View>
              ) : (
                <View style={styles.ingredientsCard}>
                  {ingredients.map((item, index) => {
                    const name = item?.name || `Nguyên liệu ${index + 1}`;
                    const checked = isIngredientReady(name);
                    const inCart = isIngredientInCart(name);
                    const qtyText = [item?.qty, item?.unit].filter(Boolean).join(' ');

                    return (
                      <Pressable
                        key={`${name}-${index}`}
                        style={[
                          styles.ingredientRow,
                          index < ingredients.length - 1 && styles.ingredientRowBorder,
                          checked && styles.ingredientRowChecked,
                        ]}
                        onPress={() => toggleLocalIngredient(name)}
                      >
                        <MaterialCommunityIcons
                          name={checked ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                          size={22}
                          color={checked ? COLORS.success : COLORS.primary}
                        />

                        <Text
                          style={[styles.ingredientName, checked && styles.ingredientNameChecked]}
                          numberOfLines={2}
                        >
                          {name}
                        </Text>

                        {qtyText ? (
                          <View style={[styles.qtyBadge, checked && styles.qtyBadgeChecked]}>
                            <Text style={[styles.qtyBadgeText, checked && styles.qtyBadgeTextChecked]}>
                              {qtyText}
                            </Text>
                          </View>
                        ) : null}

                        {!checked ? (
                          <Pressable
                            style={[styles.cartAddMiniBtn, inCart && styles.cartAddedMiniBtn]}
                            onPress={(e) => {
                              e.stopPropagation();
                              addToShoppingList(name, recipe.title, item?.qty, item?.unit);
                            }}
                            hitSlop={8}
                          >
                            <Feather
                              name={inCart ? 'check' : 'plus'}
                              size={15}
                              color={inCart ? COLORS.successDark : COLORS.primaryDark}
                            />
                          </Pressable>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* SECTION: CÁCH LÀM CHI TIẾT (CENTERPIECE) */}
            <View
              style={styles.sectionBlock}
              onLayout={(event) => {
                sectionOffsetsRef.current.steps = event.nativeEvent.layout.y;
              }}
            >
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleWrap}>
                  <Text style={styles.sectionTitle}>Cách làm chi tiết</Text>
                  <Text style={styles.sectionHelperText}>
                    Chạm vào từng bước để đánh dấu đã làm xong
                  </Text>
                </View>

                {steps.length > 0 ? (
                  <Pressable
                    style={styles.handsFreeChip}
                    onPress={() => startCooking(0)}
                  >
                    <MaterialCommunityIcons name="fullscreen" size={15} color={COLORS.primaryDark} />
                    <Text style={styles.handsFreeChipText}>Nấu rảnh tay</Text>
                  </Pressable>
                ) : null}
              </View>

              {steps.length > 0 ? (
                <View style={styles.progressSummaryBox}>
                  <View style={styles.progressSummaryHeader}>
                    <Text style={styles.progressSummaryLabel}>Tiến độ thực hiện</Text>
                    <Text style={styles.progressSummaryCount}>
                      {completedStepsCount}/{steps.length} bước ({stepProgressPct}%)
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${stepProgressPct}%` },
                        completedStepsCount === steps.length && styles.progressFillDone,
                      ]}
                    />
                  </View>
                </View>
              ) : null}

              {steps.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.placeholderText}>Chưa có dữ liệu các bước nấu.</Text>
                </View>
              ) : (
                steps.map((item, index) => {
                  const isStepDone = Boolean(completedSteps[index]);
                  const stepNumber = item?.step || index + 1;

                  return (
                    <Pressable
                      key={`step-${index}`}
                      style={[styles.stepCard, isStepDone && styles.stepCardDone]}
                      onPress={() => toggleStepCompleted(index)}
                    >
                      <View style={styles.stepCardHeader}>
                        <View style={[styles.stepNumberPill, isStepDone && styles.stepNumberPillDone]}>
                          {isStepDone ? (
                            <Feather name="check" size={13} color={COLORS.white} />
                          ) : null}
                          <Text style={styles.stepNumberPillText}>
                            {isStepDone ? `Đã xong · Bước ${stepNumber}` : `Bước ${stepNumber}`}
                          </Text>
                        </View>

                        <Pressable
                          style={styles.focusStepBtn}
                          onPress={(e) => {
                            e.stopPropagation();
                            startCooking(index);
                          }}
                          hitSlop={6}
                        >
                          <MaterialCommunityIcons name="play-circle-outline" size={15} color={COLORS.primaryDark} />
                          <Text style={styles.focusStepBtnText}>Xem toàn màn hình</Text>
                        </Pressable>
                      </View>

                      <Text style={[styles.stepCardText, isStepDone && styles.stepCardTextDone]}>
                        {item?.content || ''}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>

            {/* SECTION: ĐÁNH GIÁ & NHẬN XÉT */}
            <View
              style={styles.sectionBlock}
              onLayout={(event) => {
                sectionOffsetsRef.current.reviews = event.nativeEvent.layout.y;
              }}
            >
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleWrap}>
                  <Text style={styles.sectionTitle}>Đánh giá & Nhận xét</Text>
                  <Text style={styles.sectionHelperText}>
                    {ratings.length > 0
                      ? `Trung bình ${Number(recipe.avg_rating || 0).toFixed(1)}/5 sao từ ${ratings.length} lượt`
                      : 'Chia sẻ cảm nhận của bạn sau khi nấu'}
                  </Text>
                </View>
              </View>

              <View style={styles.ratingForm}>
                <Text style={styles.ratingFormTitle}>Đánh giá của bạn</Text>
                <View style={styles.starRow}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Pressable key={`star-${s}`} onPress={() => setUserScore(s)} hitSlop={4}>
                      <MaterialCommunityIcons
                        name={s <= userScore ? 'star' : 'star-outline'}
                        size={30}
                        color={s <= userScore ? COLORS.warning : COLORS.textPlaceholder}
                      />
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  style={styles.commentInput}
                  placeholder="Món này nấu có dễ không? Chia sẻ mẹo nhỏ của bạn..."
                  placeholderTextColor={COLORS.textPlaceholder}
                  multiline
                  numberOfLines={3}
                  value={userComment}
                  onChangeText={setUserComment}
                />
                <Pressable
                  style={[styles.submitRatingButton, submittingRating && styles.disabledButton]}
                  onPress={handleSubmitRating}
                  disabled={submittingRating}
                >
                  {submittingRating ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Text style={styles.submitRatingText}>Gửi đánh giá</Text>
                  )}
                </Pressable>
              </View>

              <View style={styles.ratingsList}>
                {ratings.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.placeholderText}>
                      Chưa có đánh giá nào. Hãy là người đầu tiên!
                    </Text>
                  </View>
                ) : (
                  ratings.map((item, index) => {
                    const initial = String(item.full_name || 'N').trim().charAt(0).toUpperCase() || 'N';
                    return (
                      <View key={`rating-${item.rating_id || index}`} style={styles.ratingItem}>
                        <View style={styles.ratingHeader}>
                          <View style={styles.userAvatar}>
                            <Text style={styles.avatarText}>{initial}</Text>
                          </View>
                          <View style={styles.ratingUserMeta}>
                            <Text style={styles.userName}>{item.full_name || 'Thành viên NutriChef'}</Text>
                            <View style={styles.miniStarRow}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <MaterialCommunityIcons
                                  key={`mini-star-${s}`}
                                  name={s <= item.score ? 'star' : 'star-outline'}
                                  size={13}
                                  color={s <= item.score ? COLORS.warning : COLORS.textPlaceholder}
                                />
                              ))}
                              <Text style={styles.ratingTime}>
                                • {new Date(item.created_at).toLocaleDateString('vi-VN')}
                              </Text>
                            </View>
                          </View>
                        </View>
                        <Text style={styles.ratingComment}>{item.comment}</Text>
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Floating Bottom Action Bar */}
        {steps.length > 0 ? (
          <View style={styles.stickyBottomBar}>
            <View style={styles.stickyBottomInfo}>
              <Text style={styles.stickyBottomTitle} numberOfLines={1}>
                {recipe.title}
              </Text>
              <Text style={styles.stickyBottomMeta}>
                {Number(recipe.cooking_time) || 0} phút · {steps.length} bước thực hiện
              </Text>
            </View>

            <Pressable style={styles.stickyCookBtn} onPress={() => startCooking(0)}>
              <MaterialCommunityIcons name="fire" size={18} color={COLORS.white} />
              <Text style={styles.stickyCookBtnText}>Bắt đầu nấu</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* --- Full-Screen Cooking Mode Modal --- */}
      <Modal
        visible={cookingModeVisible && isActive}
        animationType="slide"
        presentationStyle="fullScreen"
      >
        <SafeAreaView style={styles.cookingScreen}>
          {!isCompleted ? (
            <>
              <View style={styles.cookingHeader}>
                <Pressable
                  onPress={() => {
                    stopMusic();
                    setCookingModeVisible(false);
                  }}
                  style={styles.closeCookingBtn}
                >
                  <Feather name="x" size={24} color={COLORS.textHeading} />
                </Pressable>
                <View style={styles.cookingHeaderCenter}>
                  <Text style={styles.cookingTitle} numberOfLines={1}>
                    {recipe?.title}
                  </Text>
                  <Text style={styles.cookingStepCounter}>
                    Bước {currentStepIndex + 1} / {Math.max(1, steps.length)}
                  </Text>
                </View>
                <Pressable onPress={toggleMusicModal} style={styles.musicToggleBtn}>
                  <MaterialCommunityIcons
                    name={currentMusic ? 'music-note' : 'music-note-off'}
                    size={24}
                    color={currentMusic ? COLORS.primary : COLORS.textPlaceholder}
                  />
                  {currentMusic ? <View style={styles.musicActiveDot} /> : null}
                </Pressable>
              </View>

              <View style={styles.premiumTimerWrap}>
                <Animated.View style={[styles.timerFrame, { transform: [{ scale: pulseAnim }] }]}>
                  <Text style={[styles.timerTextMain, timeLeft < 60 && styles.timerDanger]}>
                    {formatTime(timeLeft)}
                  </Text>
                  <Text style={styles.timerSubText}>THỜI GIAN CÒN LẠI</Text>
                </Animated.View>

                {timeLeft > 0 ? (
                  <View style={styles.timerControlsRow}>
                    <Pressable onPress={handleToggleTimer} style={styles.controlCircleBtn}>
                      <MaterialCommunityIcons
                        name={isTimerRunning ? 'pause' : 'play'}
                        size={26}
                        color={COLORS.white}
                      />
                    </Pressable>
                    <Pressable
                      onPress={handleAddMinute}
                      style={[styles.controlCircleBtn, styles.addMinBtnStyle]}
                    >
                      <Text style={styles.addMinBtnText}>+1p</Text>
                    </Pressable>
                    <Pressable
                      onPress={handleSkipTimer}
                      style={[styles.controlCircleBtn, styles.skipBtnStyle]}
                    >
                      <MaterialCommunityIcons name="skip-next" size={26} color={COLORS.white} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable onPress={finishCooking} style={styles.timerFinishActionBtn}>
                    <MaterialCommunityIcons name="check-circle" size={22} color={COLORS.white} />
                    <Text style={styles.timerFinishActionBtnText}>HOÀN THÀNH</Text>
                  </Pressable>
                )}
              </View>

              <View style={styles.flashcardContainer}>
                <FlatList
                  ref={flatListRef}
                  data={steps}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={handleScroll}
                  getItemLayout={(_, index) => ({
                    length: SCREEN_WIDTH,
                    offset: SCREEN_WIDTH * index,
                    index,
                  })}
                  onScrollToIndexFailed={() => {}}
                  keyExtractor={(_, index) => `step-card-${index}`}
                  renderItem={({ item, index }) => (
                    <View style={styles.flashcardWrapper}>
                      <View style={styles.flashcardPremium}>
                        <View style={styles.stepBadgeMain}>
                          <Text style={styles.stepBadgeTextMain}>{index + 1}</Text>
                        </View>
                        <Text style={styles.stepLabelMain}>
                          BƯỚC {index + 1} / {steps.length}
                        </Text>
                        <ScrollView contentContainerStyle={styles.premiumCardBody}>
                          <Text style={styles.premiumCardContent}>{item.content}</Text>
                        </ScrollView>
                        {index === steps.length - 1 ? (
                          <Pressable onPress={finishCooking} style={styles.finishBtn}>
                            <Text style={styles.finishBtnText}>HOÀN THÀNH MÓN ĂN</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  )}
                />

                {showCookingGuide ? (
                  <View pointerEvents="none" style={styles.guideOverlay}>
                    <View style={styles.guideContent}>
                      <MaterialCommunityIcons name="gesture-swipe-horizontal" size={56} color={COLORS.white} />
                      <Text style={styles.guideText}>Vuốt ngang hoặc bấm nút để chuyển bước</Text>
                    </View>
                  </View>
                ) : null}
              </View>

              {/* Bottom Navigation & Progress Dots */}
              <View style={styles.cookingFooterNav}>
                <Pressable
                  style={[styles.stepNavBtn, currentStepIndex === 0 && styles.stepNavBtnDisabled]}
                  onPress={() => handleGoToCookingStep(currentStepIndex - 1)}
                  disabled={currentStepIndex === 0}
                >
                  <Feather
                    name="chevron-left"
                    size={18}
                    color={currentStepIndex === 0 ? COLORS.textPlaceholder : COLORS.text}
                  />
                  <Text
                    style={[
                      styles.stepNavBtnText,
                      currentStepIndex === 0 && styles.stepNavBtnTextDisabled,
                    ]}
                  >
                    Trước
                  </Text>
                </Pressable>

                <View style={styles.progressDotsRow}>
                  {steps.map((_, i) => (
                    <View
                      key={`dot-${i}`}
                      style={[styles.dotPremium, i === currentStepIndex && styles.dotActivePremium]}
                    />
                  ))}
                </View>

                {currentStepIndex < steps.length - 1 ? (
                  <Pressable
                    style={[styles.stepNavBtn, styles.stepNavBtnPrimary]}
                    onPress={() => handleGoToCookingStep(currentStepIndex + 1)}
                  >
                    <Text style={styles.stepNavBtnPrimaryText}>Tiếp</Text>
                    <Feather name="chevron-right" size={18} color={COLORS.white} />
                  </Pressable>
                ) : (
                  <Pressable
                    style={[styles.stepNavBtn, styles.stepNavBtnSuccess]}
                    onPress={finishCooking}
                  >
                    <Text style={styles.stepNavBtnPrimaryText}>Xong</Text>
                    <Feather name="check" size={16} color={COLORS.white} />
                  </Pressable>
                )}
              </View>
            </>
          ) : (
            <View style={styles.celebrationScreen}>
              <View style={styles.celebrationContent}>
                <MaterialCommunityIcons name="party-popper" size={96} color={COLORS.primary} />
                <Text style={styles.congratsTitle}>Tuyệt vời!</Text>
                <Text style={styles.congratsSub}>Bạn đã hoàn thành món</Text>
                <Text style={styles.congratsRecipeName}>{recipe?.title}</Text>

                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <MaterialCommunityIcons name="fire" size={24} color={COLORS.primary} />
                    <Text style={styles.statValue}>{dbCaloriesLabel(recipe?.total_calories)}</Text>
                    <Text style={styles.statLabelCelebration}>kcal</Text>
                  </View>
                  <View style={styles.celebrationStatDivider} />
                  <View style={styles.statItem}>
                    <MaterialCommunityIcons name="clock-outline" size={24} color={COLORS.info} />
                    <Text style={styles.statValue}>{Number(recipe?.cooking_time) || 0}</Text>
                    <Text style={styles.statLabelCelebration}>phút</Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => setCookingModeVisible(false)}
                  style={styles.backToDetailBtn}
                >
                  <Text style={styles.backToDetailBtnText}>Quay lại công thức</Text>
                </Pressable>
              </View>
            </View>
          )}
        </SafeAreaView>
      </Modal>

      {/* --- Music Selection Modal --- */}
      <Modal
        visible={musicModalVisible}
        transparent
        animationType="fade"
        onRequestClose={toggleMusicModal}
      >
        <Pressable style={styles.musicModalBackdrop} onPress={toggleMusicModal}>
          <Pressable style={styles.musicCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.musicHeader}>
              <Text style={styles.musicTitle}>Nhạc thư giãn nấu ăn</Text>
              <Pressable onPress={toggleMusicModal}>
                <Feather name="x" size={20} color={COLORS.textMuted} />
              </Pressable>
            </View>

            <View style={styles.musicList}>
              {RELAXING_MUSIC_LIST.map((track) => (
                <Pressable
                  key={track.id}
                  style={[styles.musicItem, currentMusic?.id === track.id && styles.musicItemActive]}
                  onPress={() => playMusic(track)}
                >
                  <MaterialCommunityIcons
                    name={currentMusic?.id === track.id ? 'pause-circle' : 'play-circle'}
                    size={32}
                    color={currentMusic?.id === track.id ? COLORS.primary : COLORS.textDisabled}
                  />
                  <Text
                    style={[
                      styles.musicItemText,
                      currentMusic?.id === track.id && styles.musicItemTextActive,
                    ]}
                  >
                    {track.title}
                  </Text>
                  {currentMusic?.id === track.id ? (
                    <MaterialCommunityIcons name="volume-high" size={18} color={COLORS.primary} />
                  ) : null}
                </Pressable>
              ))}
            </View>

            {currentMusic ? (
              <Pressable style={styles.stopMusicBtn} onPress={stopMusic}>
                <Text style={styles.stopMusicBtnText}>Tắt nhạc</Text>
              </Pressable>
            ) : null}

            {isMusicLoading ? (
              <View style={styles.musicLoadingOverlay}>
                <ActivityIndicator color={COLORS.primary} />
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  mainWrapper: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  scrollContent: {
    paddingBottom: 108,
  },
  emptyHeaderRow: {
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  emptyBackButton: {
    minHeight: 38,
    borderRadius: 10,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.divider,
  },
  emptyBackButtonText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },
  heroWrapper: {
    position: 'relative',
    width: '100%',
    height: 270,
    backgroundColor: COLORS.surfaceMuted,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroHeartBurst: {
    position: 'absolute',
    top: '36%',
    left: '50%',
    marginLeft: -37,
    shadowColor: COLORS.black,
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
  },
  heroTopActions: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroRightActions: {
    flexDirection: 'row',
    gap: 10,
  },
  heroCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.overlaySoft,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadow.card,
  },
  heroCircleBtnFav: {
    backgroundColor: COLORS.danger,
  },
  heroBottomLeft: {
    position: 'absolute',
    bottom: 36,
    left: 16,
  },
  dishTypeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dishTypeBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.white,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sheetContainer: {
    marginTop: -24,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 22,
  },
  title: {
    fontSize: 24,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
    lineHeight: 31,
  },
  authorMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
    marginTop: 8,
    marginBottom: 16,
  },
  authorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  authorText: {
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textHeading,
  },
  metaDot: {
    color: COLORS.textPlaceholder,
    fontSize: 13,
  },
  metaSmallText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primarySoft,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 4,
  },
  statValue: {
    fontSize: 15,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: COLORS.primaryBorder,
  },
  heroActionGroup: {
    marginBottom: 16,
  },
  primaryCookCta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
    ...THEME.shadow.accent,
  },
  primaryCookCtaIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCookCtaTexts: {
    flex: 1,
  },
  primaryCookCtaTitle: {
    fontSize: 15.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.white,
  },
  primaryCookCtaSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 1,
  },
  anchorTabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  anchorTabPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  anchorTabPillActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  anchorTabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  anchorTabTextActive: {
    color: COLORS.primaryDark,
  },
  descriptionCard: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    padding: 14,
    marginBottom: 20,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: COLORS.primaryDark,
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  descriptionContent: {
    fontSize: 14.5,
    color: COLORS.textBody,
    lineHeight: 22,
  },
  sectionBlock: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  sectionTitleWrap: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
  },
  sectionHelperText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  readinessBadge: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  readinessBadgeDone: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.successBorderLight,
  },
  readinessBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  readinessBadgeTextDone: {
    color: COLORS.successDeep,
  },
  ingredientActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  batchShoppingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  batchShoppingBtnFlex: {
    flex: 1,
  },
  batchShoppingBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  openShoppingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.infoSoft,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  openShoppingBtnFull: {
    flex: 1,
  },
  openShoppingBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.infoDark,
  },
  ingredientsCard: {
    backgroundColor: COLORS.background,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: COLORS.surface,
  },
  ingredientRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  ingredientRowChecked: {
    backgroundColor: COLORS.successTint,
  },
  ingredientName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    lineHeight: 21,
  },
  ingredientNameChecked: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  qtyBadge: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  qtyBadgeChecked: {
    backgroundColor: COLORS.successBorder,
  },
  qtyBadgeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textBody,
  },
  qtyBadgeTextChecked: {
    color: COLORS.successDeep,
  },
  cartAddMiniBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartAddedMiniBtn: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.successBorderLight,
  },
  handsFreeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  handsFreeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  progressSummaryBox: {
    backgroundColor: COLORS.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 14,
  },
  progressSummaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressSummaryLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  progressSummaryCount: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  progressFillDone: {
    backgroundColor: COLORS.success,
  },
  stepCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    padding: 15,
    marginBottom: 12,
    ...THEME.shadow.card,
  },
  stepCardDone: {
    backgroundColor: COLORS.successTint,
    borderColor: COLORS.successBorderStrong,
    borderLeftColor: COLORS.success,
  },
  stepCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  stepNumberPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  stepNumberPillDone: {
    backgroundColor: COLORS.success,
  },
  stepNumberPillText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  focusStepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  focusStepBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  stepCardText: {
    fontSize: 15.8,
    color: COLORS.text,
    lineHeight: 24,
    fontWeight: '500',
  },
  stepCardTextDone: {
    color: COLORS.textMuted,
  },
  emptyBox: {
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  placeholderText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  ratingForm: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ratingFormTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textHeading,
    marginBottom: 8,
  },
  starRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  commentInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    padding: 12,
    fontSize: 14.5,
    color: COLORS.text,
    textAlignVertical: 'top',
    minHeight: 84,
    marginBottom: 12,
  },
  submitRatingButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitRatingText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
  ratingsList: {
    gap: 12,
  },
  ratingItem: {
    backgroundColor: COLORS.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 12,
  },
  ratingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  userAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  ratingUserMeta: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textHeading,
  },
  miniStarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  ratingTime: {
    fontSize: 11,
    color: COLORS.textPlaceholder,
    marginLeft: 4,
  },
  ratingComment: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  stickyBottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 11,
    ...THEME.shadow.elevated,
  },
  stickyBottomInfo: {
    flex: 1,
  },
  stickyBottomTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  stickyBottomMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  stickyCookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 14,
    ...THEME.shadow.accent,
  },
  stickyCookBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },

  // Cooking Mode Styles
  cookingScreen: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  cookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  closeCookingBtn: {
    padding: 8,
  },
  cookingHeaderCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  cookingTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  cookingStepCounter: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginTop: 2,
  },
  premiumTimerWrap: {
    alignItems: 'center',
    paddingVertical: 18,
    backgroundColor: COLORS.surface,
  },
  timerFrame: {
    width: 144,
    height: 144,
    borderRadius: 72,
    borderWidth: 6,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primarySoft,
    ...THEME.shadow.accent,
  },
  timerTextMain: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.textHeading,
    fontVariant: ['tabular-nums'],
  },
  timerSubText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    marginTop: 3,
  },
  timerDanger: {
    color: COLORS.danger,
  },
  timerControlsRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 18,
  },
  controlCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadow.card,
  },
  addMinBtnStyle: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  addMinBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  skipBtnStyle: {
    backgroundColor: COLORS.textMuted,
  },
  flashcardContainer: {
    flex: 1,
    position: 'relative',
  },
  flashcardWrapper: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  flashcardPremium: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: 'center',
    ...THEME.shadow.card,
  },
  stepBadgeMain: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  stepBadgeTextMain: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: '900',
  },
  stepLabelMain: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: 1.5,
    marginBottom: 16,
  },
  premiumCardBody: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  premiumCardContent: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textHeading,
    textAlign: 'center',
    lineHeight: 34,
  },
  finishBtn: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 99,
    marginTop: 18,
  },
  finishBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  cookingFooterNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 10,
  },
  stepNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
  },
  stepNavBtnDisabled: {
    opacity: 0.45,
  },
  stepNavBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  stepNavBtnTextDisabled: {
    color: COLORS.textPlaceholder,
  },
  stepNavBtnPrimary: {
    backgroundColor: COLORS.primary,
  },
  stepNavBtnSuccess: {
    backgroundColor: COLORS.success,
  },
  stepNavBtnPrimaryText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.white,
  },
  progressDotsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  dotPremium: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.borderStrong,
  },
  dotActivePremium: {
    backgroundColor: COLORS.primary,
    width: 20,
  },
  musicToggleBtn: {
    padding: 8,
    position: 'relative',
  },
  musicActiveDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  musicModalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'flex-end',
  },
  musicCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    minHeight: 300,
  },
  musicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  musicTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  musicList: {
    gap: 12,
  },
  musicItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 12,
  },
  musicItemActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  musicItemText: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  musicItemTextActive: {
    color: COLORS.primaryDark,
  },
  stopMusicBtn: {
    marginTop: 20,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
  },
  stopMusicBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.danger,
  },
  musicLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.overlaySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
  },
  guideOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    borderRadius: 28,
    marginHorizontal: 20,
    marginVertical: 10,
  },
  guideContent: {
    alignItems: 'center',
    gap: 12,
  },
  guideText: {
    color: COLORS.white,
    fontSize: 16.5,
    fontWeight: '800',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  celebrationScreen: {
    flex: 1,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  celebrationContent: {
    alignItems: 'center',
    width: '100%',
  },
  congratsTitle: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.textHeading,
    marginTop: 20,
  },
  congratsSub: {
    fontSize: 16,
    color: COLORS.textMuted,
    marginTop: 8,
  },
  congratsRecipeName: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primary,
    textAlign: 'center',
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 32,
    backgroundColor: COLORS.background,
    padding: 22,
    borderRadius: 22,
    width: '100%',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  celebrationStatDivider: {
    width: 1,
    height: 40,
    backgroundColor: COLORS.border,
  },
  statLabelCelebration: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPlaceholder,
  },
  backToDetailBtn: {
    marginTop: 40,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 36,
    paddingVertical: 16,
    borderRadius: 18,
    width: '100%',
    alignItems: 'center',
  },
  backToDetailBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '800',
  },
  timerFinishActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.success,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 16,
    marginTop: 18,
  },
  timerFinishActionBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});
