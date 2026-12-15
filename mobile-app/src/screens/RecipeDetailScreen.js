import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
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
import YouTubeStepPlayer from '../components/YouTubeStepPlayer';
import {
  getPrepListKey,
  getShoppingListKey,
  getTodayIso,
  notifyShoppingSync,
  subscribeShoppingSync,
} from '../utils/shoppingListStorage';

const MAX_RECIPE_CACHE = 12;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const recipeDetailCache = new Map();
const recipeScrollOffsets = new Map();

const MEAL_SLOT_OPTIONS = [
  { key: 'breakfast', label: 'Bữa sáng' },
  { key: 'lunch', label: 'Bữa trưa' },
  { key: 'dinner', label: 'Bữa tối' },
];

const getDefaultMealSlot = () => {
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  return 'dinner';
};

const setBoundedCache = (map, key, value) => {
  if (!key) return;
  if (map.has(key)) {
    map.delete(key);
  }
  map.set(key, value);
  if (map.size > MAX_RECIPE_CACHE) {
    const oldestKey = map.keys().next().value;
    map.delete(oldestKey);
  }
};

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
  mealPlanItemId,
  planDate,
  isActive = true,
  isGuest = true,
  user,
  usageCount,
  onBack,
  onOpenRecipeDetail,
  onCookingModeChange,
  onMealPlanCooked,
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
  const { width: rawWindowWidth } = useWindowDimensions();
  const screenWidth = Math.max(320, Math.round(rawWindowWidth) || 375);

  const cachedEntry = recipeId ? recipeDetailCache.get(String(recipeId)) : null;
  const [recipe, setRecipe] = useState(() => cachedEntry?.recipe || null);
  const [loading, setLoading] = useState(() => !cachedEntry?.recipe);
  const [isFavorite, setIsFavorite] = useState(() => Boolean(cachedEntry?.isFavorite));
  const [submittingFavorite, setSubmittingFavorite] = useState(false);

  const [ratings, setRatings] = useState(() => cachedEntry?.ratings || []);
  const [alsoLikedRecipes, setAlsoLikedRecipes] = useState(() => cachedEntry?.alsoLikedRecipes || []);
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
  const [autoMarkedCooked, setAutoMarkedCooked] = useState(false);
  const [alreadyInTodayPlan, setAlreadyInTodayPlan] = useState(false);
  const [addedToTodayPlan, setAddedToTodayPlan] = useState(false);
  const [addingToTodayPlan, setAddingToTodayPlan] = useState(false);
  const [selectedMealSlot, setSelectedMealSlot] = useState(() => getDefaultMealSlot());

  // Music States
  const [musicModalVisible, setMusicModalVisible] = useState(false);
  const [currentMusic, setCurrentMusic] = useState(null);
  const [musicSound, setMusicSound] = useState(null);
  const [isMusicLoading, setIsMusicLoading] = useState(false);

  const timerRef = useRef(null);
  const flatListRef = useRef(null);
  const scrollViewRef = useRef(null);
  const lastScrollYRef = useRef(recipeId ? recipeScrollOffsets.get(String(recipeId)) || 0 : 0);
  const wasActiveRef = useRef(isActive);
  const sheetTopRef = useRef(246);
  const sectionOffsetsRef = useRef({ ingredients: 0, steps: 0, reviews: 0 });
  const hasAutoStartedRef = useRef(false);
  const musicSoundRef = useRef(null);
  const sfxPlayersRef = useRef(new Set());
  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);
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
      if (mountedRef.current) {
        setMusicSound(null);
        setCurrentMusic(null);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      clearInterval(timerRef.current);
      if (musicSoundRef.current) {
        try {
          musicSoundRef.current.pause();
          musicSoundRef.current.remove();
        } catch {
          // Ignore unmount cleanup issues.
        }
        musicSoundRef.current = null;
      }
      sfxPlayersRef.current.forEach(({ player, subscription, timeoutId }) => {
        clearTimeout(timeoutId);
        try {
          subscription?.remove?.();
          player?.pause?.();
          player?.remove?.();
        } catch {
          // Ignore sfx cleanup errors.
        }
      });
      sfxPlayersRef.current.clear();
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
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });
      const player = createAudioPlayer({ uri: track.url });
      player.loop = true;
      player.volume = 0.75;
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
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });
      const soundUrl =
        type === 'celebration'
          ? 'https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3'
          : 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3';

      const player = createAudioPlayer({ uri: soundUrl });
      const entry = { player, subscription: null, timeoutId: null };
      const cleanup = () => {
        clearTimeout(entry.timeoutId);
        sfxPlayersRef.current.delete(entry);
        try {
          entry.subscription?.remove?.();
          player.remove();
        } catch {
          // Ignore cleanup errors.
        }
      };

      entry.subscription = player.addListener('playbackStatusUpdate', (status) => {
        if (status?.didJustFinish) {
          cleanup();
        }
      });
      entry.timeoutId = setTimeout(cleanup, 12000);
      sfxPlayersRef.current.add(entry);
      player.play();
    } catch (error) {
      console.error('Failed to play sound', error);
    }
  };

  const hasTimeLeft = timeLeft > 0;

  useEffect(() => {
    if (cookingModeVisible && isTimerRunning && hasTimeLeft) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.04, duration: 550, useNativeDriver: USE_NATIVE_DRIVER }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 550, useNativeDriver: USE_NATIVE_DRIVER }),
        ])
      );
      loop.start();
      return () => {
        loop.stop();
        pulseAnim.setValue(1);
      };
    }

    pulseAnim.setValue(1);
    return undefined;
  }, [cookingModeVisible, hasTimeLeft, isTimerRunning, pulseAnim]);

  const fetchRecipeDetail = useCallback(async () => {
    if (!recipeId) return;
    const seq = ++fetchSeqRef.current;
    const cacheKey = String(recipeId);
    const existingCache = recipeDetailCache.get(cacheKey);

    try {
      if (existingCache?.recipe) {
        setRecipe(existingCache.recipe);
        setIsFavorite(Boolean(existingCache.isFavorite));
        setRatings(existingCache.ratings || []);
        setAlsoLikedRecipes(existingCache.alsoLikedRecipes || []);
        setLoading(false);
      } else {
        setLoading(true);
        setAlsoLikedRecipes([]);
      }
      setActiveAnchorTab('overview');
      hasAutoStartedRef.current = false;

      // Bắn song song cả 4 request; tắt loading ngay khi chi tiết món ăn về.
      const recipePromise = request(`/api/recipes/${recipeId}`);
      const favoritePromise = !isGuest
        ? authRequest(`/api/recipes/${recipeId}/favorite-status`)
            .then((res) => Boolean(res?.isFavorite))
            .catch(() => false)
        : Promise.resolve(false);
      const ratingsPromise = request(`/api/recipes/${recipeId}/ratings`).catch(() => null);
      const alsoLikedPromise = (
        isGuest
          ? request(`/api/recipes/${recipeId}/also-liked?limit=8`)
          : authRequest(`/api/recipes/${recipeId}/also-liked?limit=8`).catch(() =>
              request(`/api/recipes/${recipeId}/also-liked?limit=8`)
            )
      ).catch(() => null);

      const data = await recipePromise;
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;

      const nextRecipe = data?.recipe || null;
      setRecipe(nextRecipe);
      setLoading(false);

      const [nextFavorite, ratingsData, alsoLikedData] = await Promise.all([
        favoritePromise,
        ratingsPromise,
        alsoLikedPromise,
      ]);
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;

      setIsFavorite(nextFavorite);
      const nextRatings = ratingsData
        ? ratingsData?.ratings || []
        : existingCache?.ratings || [];
      if (ratingsData) {
        setRatings(nextRatings);
      }

      const nextAlsoLiked = Array.isArray(alsoLikedData?.recipes)
        ? alsoLikedData.recipes
        : existingCache?.alsoLikedRecipes || [];
      if (alsoLikedData) {
        setAlsoLikedRecipes(nextAlsoLiked);
      }

      if (nextRecipe) {
        setBoundedCache(recipeDetailCache, cacheKey, {
          recipe: nextRecipe,
          isFavorite: nextFavorite,
          ratings: nextRatings,
          alsoLikedRecipes: nextAlsoLiked,
        });
      }
    } catch (error) {
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      if (!existingCache?.recipe) {
        Alert.alert(
          'Không thể tải công thức',
          getFriendlyErrorMessage(error, 'Không thể tải chi tiết công thức.')
        );
        setRecipe(null);
      }
    } finally {
      if (mountedRef.current && seq === fetchSeqRef.current) {
        setLoading(false);
      }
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
    return subscribeShoppingSync(() => {
      loadShoppingListForSync();
      loadPrepStatus();
    });
  }, [loadPrepStatus, loadShoppingListForSync]);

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

  const getMatchingCartItems = useCallback(
    (ingName) => {
      const lowerName = String(ingName || '').trim().toLowerCase();
      if (!lowerName) return [];
      const currentRecipeId = Number(recipe?.recipe_id || recipeId);
      const nameMatches = shoppingList.filter(
        (cartItem) => String(cartItem?.name || '').trim().toLowerCase() === lowerName
      );
      const recipeMatches = nameMatches.filter(
        (cartItem) => cartItem?.recipeId != null && Number(cartItem.recipeId) === currentRecipeId
      );
      if (recipeMatches.length > 0) return recipeMatches;
      return nameMatches.filter((cartItem) => cartItem?.recipeId == null);
    },
    [recipe?.recipe_id, recipeId, shoppingList]
  );

  const isIngredientBought = useCallback(
    (ingName) => {
      return getMatchingCartItems(ingName).some((cartItem) => Boolean(cartItem.checked));
    },
    [getMatchingCartItems]
  );

  const isIngredientInCart = useCallback(
    (ingName) => {
      return getMatchingCartItems(ingName).length > 0;
    },
    [getMatchingCartItems]
  );

  const isIngredientReady = useCallback(
    (ingName) => {
      const cartMatches = getMatchingCartItems(ingName);
      if (cartMatches.length > 0) {
        return cartMatches.some((cartItem) => Boolean(cartItem.checked));
      }
      if (Object.prototype.hasOwnProperty.call(localIngredientStatus, ingName)) {
        return Boolean(localIngredientStatus[ingName]);
      }
      const lower = String(ingName || '').trim().toLowerCase();
      const matchedKey = Object.keys(localIngredientStatus).find(
        (key) => String(key || '').trim().toLowerCase() === lower
      );
      return matchedKey ? Boolean(localIngredientStatus[matchedKey]) : false;
    },
    [getMatchingCartItems, localIngredientStatus]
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

  const scrollToSection = useCallback((sectionKey) => {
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
  }, []);

  const startCooking = useCallback(
    (initialIndex = 0) => {
      if (steps.length === 0) {
        Alert.alert('Chưa có bước nấu', 'Công thức này chưa cập nhật các bước thực hiện.');
        return;
      }

      if (ingredients.length > 0 && !allIngredientsReady) {
        const missingCount = ingredients.length - readyIngredientsCount;
        Alert.alert(
          'Chưa đủ nguyên liệu',
          `Bạn mới tích ${readyIngredientsCount}/${ingredients.length} nguyên liệu (còn thiếu ${missingCount}). Vui lòng tích đủ nguyên liệu bên dưới trước khi bắt đầu nấu nhé!`,
          [
            {
              text: 'Kiểm tra nguyên liệu',
              onPress: () => scrollToSection('ingredients'),
            },
          ]
        );
        return;
      }

      const totalTime = (Number(recipe?.cooking_time) || 30) * 60;
      const safeIndex =
        steps.length > 0 ? Math.max(0, Math.min(initialIndex, steps.length - 1)) : 0;

      setTimeLeft(totalTime);
      setCurrentStepIndex(safeIndex);
      setIsTimerRunning(true);
      setCookingModeVisible(true);
      setShowCookingGuide(initialIndex === 0 && steps.length > 1);
      setIsCompleted(false);
      setAutoMarkedCooked(false);
      setAlreadyInTodayPlan(false);
      setAddedToTodayPlan(false);
      setAddingToTodayPlan(false);
      setSelectedMealSlot(getDefaultMealSlot());

      if (steps.length > 0 && safeIndex > 0) {
        requestAnimationFrame(() => {
          flatListRef.current?.scrollToIndex({ index: safeIndex, animated: false });
        });
      }
    },
    [
      allIngredientsReady,
      ingredients.length,
      readyIngredientsCount,
      recipe?.cooking_time,
      scrollToSection,
      steps.length,
    ]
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

  useEffect(() => {
    const savedOffset = recipeId ? recipeScrollOffsets.get(String(recipeId)) || 0 : 0;
    lastScrollYRef.current = savedOffset;
    if (savedOffset > 0 && recipe) {
      requestAnimationFrame(() => {
        scrollViewRef.current?.scrollTo({ y: savedOffset, animated: false });
      });
    }
  }, [recipeId, Boolean(recipe)]);

  // --- Timer Logic ---
  useEffect(() => {
    if (cookingModeVisible && isTimerRunning && hasTimeLeft) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => Math.max(0, prev - 1));
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [cookingModeVisible, hasTimeLeft, isTimerRunning]);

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
    const index = Math.round(xOffset / screenWidth);
    if (index !== currentStepIndex && index >= 0 && index < steps.length) {
      setCurrentStepIndex(index);
      if (showCookingGuide) setShowCookingGuide(false);
      playSound('success');
    }
  };

  const finishCooking = async () => {
    setIsCompleted(true);
    setIsTimerRunning(false);
    setTimeLeft(0);
    stopMusic();
    playSound('celebration');

    if (!isGuest && user && recipeId) {
      try {
        if (mealPlanItemId) {
          const data = await authRequest(`/api/meal-plans/items/${mealPlanItemId}/cooked`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_cooked: true }),
          });
          if (data?.item?.is_cooked) {
            setAutoMarkedCooked(true);
            setAlreadyInTodayPlan(true);
            onMealPlanCooked?.();
          }
        } else {
          const targetDate = planDate || getTodayIso();
          const data = await authRequest(`/api/meal-plans/recipes/${recipeId}/cooked`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ plan_date: targetDate }),
          });
          if ((data?.updatedCount || 0) > 0) {
            setAutoMarkedCooked(true);
            setAlreadyInTodayPlan(true);
            onMealPlanCooked?.();
          } else if (data?.alreadyInPlan) {
            setAlreadyInTodayPlan(true);
          }
        }
      } catch {
        // Silent: cooking completion should never fail due to meal plan sync
      }
    }
  };

  const handleAddToTodayMealPlan = async () => {
    if (isGuest || !user || !recipeId || addingToTodayPlan || addedToTodayPlan) {
      return;
    }

    const targetDate = planDate || getTodayIso();
    try {
      setAddingToTodayPlan(true);
      await authRequest('/api/meal-plans/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_date: targetDate,
          meal_time: selectedMealSlot,
          recipe_id: Number(recipeId),
          is_cooked: true,
        }),
      });
      setAddedToTodayPlan(true);
      setAlreadyInTodayPlan(true);
      onMealPlanCooked?.();
    } catch (err) {
      Alert.alert(
        'Không thể thêm vào lịch',
        getFriendlyErrorMessage(err, 'Vui lòng thử lại sau ít phút.')
      );
    } finally {
      setAddingToTodayPlan(false);
    }
  };

  useEffect(() => {
    onCookingModeChange?.(Boolean(cookingModeVisible));
    if (!cookingModeVisible) {
      setMusicModalVisible(false);
      stopMusic();
    }
  }, [cookingModeVisible, onCookingModeChange, stopMusic]);

  useEffect(() => () => {
    onCookingModeChange?.(false);
  }, [onCookingModeChange]);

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
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(heartBurstOpacity, {
        toValue: 0,
        duration: 620,
        useNativeDriver: USE_NATIVE_DRIVER,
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
        targetDate: getTodayIso(),
        checked: false,
      };

      const nextList = [newItem, ...list];
      await AsyncStorage.setItem(storageKey, JSON.stringify(nextList));
      setShoppingList(nextList);
      notifyShoppingSync();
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

      const today = getTodayIso();
      const appended = missingItems.map((ing, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: ing.name,
        recipeId: recipe?.recipe_id || recipeId || null,
        recipeTitle: recipe?.title || 'Công thức',
        qty: ing.qty || '',
        unit: ing.unit || '',
        targetDate: today,
        checked: false,
      }));

      const nextList = [...appended, ...list];
      await AsyncStorage.setItem(storageKey, JSON.stringify(nextList));
      setShoppingList(nextList);
      notifyShoppingSync();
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
    await savePrepStatus(nextStatus);

    const matchedCartIds = new Set(getMatchingCartItems(ingName).map((item) => item.id));

    if (matchedCartIds.size > 0) {
      const updatedList = shoppingList.map((cartItem) =>
        matchedCartIds.has(cartItem.id)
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
    notifyShoppingSync();
  };

  const handleToggleAllIngredients = async () => {
    if (ingredients.length === 0) return;
    const nextReady = !allIngredientsReady;

    const nextStatus = { ...localIngredientStatus };
    const matchedCartIds = new Set();
    ingredients.forEach((item, index) => {
      const name = item?.name || `Nguyên liệu ${index + 1}`;
      nextStatus[name] = nextReady;
      getMatchingCartItems(name).forEach((cartItem) => {
        matchedCartIds.add(cartItem.id);
      });
    });

    setLocalIngredientStatus(nextStatus);
    await savePrepStatus(nextStatus);

    if (matchedCartIds.size > 0) {
      const updatedList = shoppingList.map((cartItem) =>
        matchedCartIds.has(cartItem.id)
          ? { ...cartItem, checked: nextReady }
          : cartItem
      );
      setShoppingList(updatedList);
      try {
        await AsyncStorage.setItem(getShoppingListKey(user?.userId), JSON.stringify(updatedList));
      } catch (e) {
        console.error('Failed to batch sync shopping list', e);
      }
    }

    notifyShoppingSync();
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
      <KeyboardAvoidingView
        style={styles.mainWrapper}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.detailScroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          scrollEventThrottle={64}
          onScroll={(event) => {
            const y = event.nativeEvent.contentOffset.y;
            lastScrollYRef.current = y;
            if (recipeId) {
              setBoundedCache(recipeScrollOffsets, String(recipeId), y);
            }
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

            {/* Prominent Primary CTA: Only shown when all ingredients are ready */}
            {steps.length > 0 && (allIngredientsReady || ingredients.length === 0) ? (
              <View style={styles.heroActionGroup}>
                <Pressable
                  style={styles.primaryCookCta}
                  onPress={() => startCooking(0)}
                >
                  <View style={styles.primaryCookCtaIcon}>
                    <MaterialCommunityIcons name="play" size={20} color={COLORS.primary} />
                  </View>
                  <View style={styles.primaryCookCtaTexts}>
                    <Text style={styles.primaryCookCtaTitle}>Bắt đầu chế độ nấu từng bước</Text>
                    <Text style={styles.primaryCookCtaSub}>
                      {`${steps.length} bước hướng dẫn · Hẹn giờ & nhạc nền thư giãn`}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={20} color={COLORS.white} />
                </Pressable>
              </View>
            ) : null}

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
                <View style={styles.ingredientActionsWrap}>
                  <Pressable
                    style={[
                      styles.checkAllIngredientsBtn,
                      allIngredientsReady && styles.checkAllIngredientsBtnDone,
                    ]}
                    onPress={handleToggleAllIngredients}
                  >
                    <MaterialCommunityIcons
                      name={allIngredientsReady ? 'check-all' : 'checkbox-multiple-marked-outline'}
                      size={16}
                      color={allIngredientsReady ? COLORS.successDark : COLORS.white}
                    />
                    <Text
                      style={[
                        styles.checkAllIngredientsBtnText,
                        allIngredientsReady && styles.checkAllIngredientsBtnTextDone,
                      ]}
                    >
                      {allIngredientsReady ? 'Đã có hết nguyên liệu (Chạm để bỏ tích)' : 'Tích đã có hết nguyên liệu'}
                    </Text>
                  </Pressable>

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

                      {item?.video_url ? (
                        <YouTubeStepPlayer
                          videoUrl={item.video_url}
                          label={`Video hướng dẫn bước ${stepNumber}`}
                        />
                      ) : null}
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

              {alsoLikedRecipes.length > 0 ? (
                <View style={styles.alsoLikedSection}>
                  <View style={styles.alsoLikedHeader}>
                    <MaterialCommunityIcons name="heart-multiple-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.alsoLikedTitle}>Người thích món này cũng thích</Text>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.alsoLikedList}
                  >
                    {alsoLikedRecipes.map((item) => (
                      <Pressable
                        key={`also-liked-${item.recipe_id}`}
                        style={styles.alsoLikedCard}
                        onPress={() => onOpenRecipeDetail?.(item.recipe_id)}
                      >
                        <Image
                          source={{ uri: item.image_url || FALLBACK_RECIPE_IMAGE }}
                          style={styles.alsoLikedImage}
                        />
                        <View style={styles.alsoLikedBody}>
                          <Text style={styles.alsoLikedCardTitle} numberOfLines={2}>
                            {item.title}
                          </Text>
                          {item.recommend_reason ? (
                            <Text style={styles.alsoLikedReason} numberOfLines={2}>
                              {item.recommend_reason}
                            </Text>
                          ) : null}
                          <Text style={styles.alsoLikedMeta}>
                            {Number(item.avg_rating || 0).toFixed(1)} ★ · {Number(item.cooking_time) || 0}p
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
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
                {Number(recipe.cooking_time) || 0} phút · {steps.length} bước
                {ingredients.length > 0
                  ? allIngredientsReady
                    ? ' · Đủ nguyên liệu'
                    : ` · Tích ${readyIngredientsCount}/${ingredients.length} NL`
                  : ''}
              </Text>
            </View>

            <Pressable
              style={[
                styles.stickyCookBtn,
                ingredients.length > 0 && !allIngredientsReady && styles.disabledButton,
              ]}
              disabled={ingredients.length > 0 && !allIngredientsReady}
              onPress={() => startCooking(0)}
            >
              <MaterialCommunityIcons name="fire" size={18} color={COLORS.white} />
              <Text style={styles.stickyCookBtnText}>
                {ingredients.length > 0 && !allIngredientsReady ? 'Chưa đủ NL' : 'Bắt đầu nấu'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {/* --- Full-Screen Cooking Mode Modal --- */}
      <Modal
        visible={cookingModeVisible && isActive}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => {
          setMusicModalVisible(false);
          stopMusic();
          setCookingModeVisible(false);
        }}
      >
        <SafeAreaView style={styles.cookingScreen}>
          {!isCompleted ? (
            <>
              <View style={styles.cookingTopSection}>
                <View style={styles.cookingHeader}>
                  <Pressable
                    onPress={() => {
                      stopMusic();
                      setCookingModeVisible(false);
                    }}
                    style={styles.cookingHeaderBtn}
                  >
                    <Feather name="x" size={22} color={COLORS.textHeading} />
                  </Pressable>
                  <Text style={styles.cookingTitle} numberOfLines={1}>
                    {recipe?.title}
                  </Text>
                  <Pressable
                    onPress={toggleMusicModal}
                    style={[
                      styles.cookingHeaderBtn,
                      (musicModalVisible || currentMusic) && styles.cookingHeaderBtnActive,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={currentMusic ? 'music-note' : 'music-note-off'}
                      size={22}
                      color={currentMusic || musicModalVisible ? COLORS.primary : COLORS.textMuted}
                    />
                    {currentMusic ? <View style={styles.musicActiveDot} /> : null}
                  </Pressable>
                </View>

                {/* Inline Top Music Panel (always stays at top, never drops to bottom) */}
                {musicModalVisible ? (
                  <View style={styles.musicTopPanel}>
                    <View style={styles.musicHeader}>
                      <View style={styles.musicHeaderLeft}>
                        <MaterialCommunityIcons name="music-note" size={16} color={COLORS.primary} />
                        <Text style={styles.musicTitle}>Nhạc nấu ăn thư giãn</Text>
                      </View>
                      <View style={styles.musicHeaderActions}>
                        {currentMusic ? (
                          <Pressable style={styles.stopMusicInlineBtn} onPress={stopMusic}>
                            <MaterialCommunityIcons name="stop" size={13} color={COLORS.danger} />
                            <Text style={styles.stopMusicInlineText}>Tắt nhạc</Text>
                          </Pressable>
                        ) : null}
                        <Pressable onPress={toggleMusicModal} hitSlop={10} style={styles.musicCloseBtn}>
                          <Feather name="chevron-up" size={18} color={COLORS.textMuted} />
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.musicList}>
                      {RELAXING_MUSIC_LIST.map((track) => {
                        const isPlayingThis = currentMusic?.id === track.id;
                        return (
                          <Pressable
                            key={track.id}
                            style={[styles.musicItem, isPlayingThis && styles.musicItemActive]}
                            onPress={() => playMusic(track)}
                          >
                            <MaterialCommunityIcons
                              name={isPlayingThis ? 'pause-circle' : 'play-circle'}
                              size={24}
                              color={isPlayingThis ? COLORS.primary : COLORS.textDisabled}
                            />
                            <Text
                              style={[
                                styles.musicItemText,
                                isPlayingThis && styles.musicItemTextActive,
                              ]}
                              numberOfLines={1}
                            >
                              {track.title}
                            </Text>
                            {isPlayingThis ? (
                              <View style={styles.musicPlayingBadge}>
                                <MaterialCommunityIcons name="volume-high" size={13} color={COLORS.primary} />
                                <Text style={styles.musicPlayingText}>Đang phát</Text>
                              </View>
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>

                    {isMusicLoading ? (
                      <View style={styles.musicLoadingOverlay}>
                        <ActivityIndicator color={COLORS.primary} size="small" />
                      </View>
                    ) : null}
                  </View>
                ) : currentMusic ? (
                  <Pressable style={styles.musicNowPlayingBar} onPress={toggleMusicModal}>
                    <MaterialCommunityIcons name="music-note" size={15} color={COLORS.primary} />
                    <Text style={styles.musicNowPlayingText} numberOfLines={1}>
                      Đang phát: {currentMusic.title}
                    </Text>
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        stopMusic();
                      }}
                      hitSlop={8}
                      style={styles.musicNowPlayingStop}
                    >
                      <Feather name="x" size={14} color={COLORS.textMuted} />
                    </Pressable>
                  </Pressable>
                ) : null}

                <View style={styles.cookingProgressBarTrack}>
                  <View
                    style={[
                      styles.cookingProgressBarFill,
                      { width: `${((currentStepIndex + 1) / Math.max(1, steps.length)) * 100}%` },
                    ]}
                  />
                </View>

                <View style={styles.cookingTimerRow}>
                  <Animated.View
                    style={[
                      styles.timerPill,
                      timeLeft < 60 && styles.timerPillDanger,
                      { transform: [{ scale: pulseAnim }] },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="timer-outline"
                      size={18}
                      color={timeLeft < 60 ? COLORS.danger : COLORS.primary}
                    />
                    <Text style={[styles.timerTextMain, timeLeft < 60 && styles.timerDanger]}>
                      {formatTime(timeLeft)}
                    </Text>
                  </Animated.View>

                  {timeLeft > 0 ? (
                    <View style={styles.timerControlsRow}>
                      <Pressable onPress={handleToggleTimer} style={styles.timerPlayBtn}>
                        <MaterialCommunityIcons
                          name={isTimerRunning ? 'pause' : 'play'}
                          size={20}
                          color={COLORS.white}
                        />
                      </Pressable>
                      <Pressable onPress={handleAddMinute} style={styles.timerChipBtn}>
                        <Text style={styles.timerChipBtnText}>+1 phút</Text>
                      </Pressable>
                      <Pressable onPress={handleSkipTimer} style={styles.timerChipBtn}>
                        <MaterialCommunityIcons name="skip-next" size={16} color={COLORS.textMuted} />
                        <Text style={styles.timerChipBtnText}>Bỏ qua</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable onPress={finishCooking} style={styles.timerFinishActionBtn}>
                      <MaterialCommunityIcons name="check-circle" size={16} color={COLORS.white} />
                      <Text style={styles.timerFinishActionBtnText}>Hoàn thành</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              <View style={styles.flashcardContainer}>
                <FlatList
                  ref={flatListRef}
                  data={steps}
                  horizontal
                  pagingEnabled
                  bounces={false}
                  directionalLockEnabled
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator={false}
                  style={styles.cookingFlatList}
                  onScrollBeginDrag={() => {
                    if (showCookingGuide) setShowCookingGuide(false);
                  }}
                  onMomentumScrollEnd={handleScroll}
                  getItemLayout={(_, index) => ({
                    length: screenWidth,
                    offset: screenWidth * index,
                    index,
                  })}
                  onScrollToIndexFailed={() => {}}
                  keyExtractor={(_, index) => `step-card-${index}`}
                  renderItem={({ item, index }) => (
                    <View style={[styles.flashcardWrapper, { width: screenWidth }]}>
                      <View style={styles.flashcardPremium}>
                        <View style={styles.stepHeaderInline}>
                          <View style={styles.stepHeaderLeft}>
                            <View style={styles.stepBadgeMain}>
                              <Text style={styles.stepBadgeTextMain}>{index + 1}</Text>
                            </View>
                            <Text style={styles.stepLabelMain}>
                              Bước {index + 1} / {steps.length}
                            </Text>
                          </View>
                        </View>

                        <ScrollView
                          style={styles.premiumCardScroll}
                          contentContainerStyle={styles.premiumCardBody}
                          showsVerticalScrollIndicator={false}
                          nestedScrollEnabled
                        >
                          <Text style={styles.premiumCardContent}>{item.content}</Text>
                          {item?.video_url ? (
                            <YouTubeStepPlayer
                              videoUrl={item.video_url}
                              label={`Video hướng dẫn bước ${index + 1}`}
                              large
                            />
                          ) : null}
                        </ScrollView>
                      </View>
                    </View>
                  )}
                />

                {showCookingGuide ? (
                  <View style={styles.guideHintWrap} pointerEvents="box-none">
                    <Pressable
                      style={styles.guideHintPill}
                      onPress={() => setShowCookingGuide(false)}
                    >
                      <View style={styles.guideHintIconCircle}>
                        <MaterialCommunityIcons
                          name="gesture-swipe-horizontal"
                          size={18}
                          color={COLORS.primary}
                        />
                      </View>
                      <Text style={styles.guideHintText}>
                        Vuốt ngang hoặc bấm nút để chuyển bước
                      </Text>
                      <Feather name="x" size={15} color={COLORS.textPlaceholder} />
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {/* Bottom Navigation & Progress Dots */}
              <View
                style={[
                  styles.cookingFooterNav,
                  currentStepIndex >= steps.length - 1 && styles.cookingFooterNavCenter,
                ]}
              >
                {currentStepIndex < steps.length - 1 ? (
                  <>
                    <Pressable
                      style={[styles.stepNavBtnPrev, currentStepIndex === 0 && styles.stepNavBtnDisabled]}
                      onPress={() => handleGoToCookingStep(currentStepIndex - 1)}
                      disabled={currentStepIndex === 0}
                    >
                      <View
                        style={[
                          styles.stepNavIconCirclePrev,
                          currentStepIndex === 0 && styles.stepNavIconCircleDisabled,
                        ]}
                      >
                        <Feather
                          name="arrow-left"
                          size={16}
                          color={currentStepIndex === 0 ? COLORS.textPlaceholder : COLORS.textHeading}
                        />
                      </View>
                      <Text
                        style={[
                          styles.stepNavBtnPrevText,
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

                    <Pressable
                      style={styles.stepNavBtnNext}
                      onPress={() => handleGoToCookingStep(currentStepIndex + 1)}
                    >
                      <Text style={styles.stepNavBtnNextText}>Tiếp</Text>
                      <View style={styles.stepNavIconCircleNext}>
                        <Feather name="arrow-right" size={16} color={COLORS.white} />
                      </View>
                    </Pressable>
                  </>
                ) : (
                  <Pressable
                    style={[styles.stepNavBtnNext, styles.stepNavBtnSuccess, styles.stepNavBtnFinishCenter]}
                    onPress={finishCooking}
                  >
                    <Text style={styles.stepNavBtnNextText}>Hoàn thành</Text>
                    <View style={styles.stepNavIconCircleNext}>
                      <Feather name="check" size={16} color={COLORS.white} />
                    </View>
                  </Pressable>
                )}
              </View>
            </>
          ) : (
            <ScrollView
              style={styles.celebrationScroll}
              contentContainerStyle={styles.celebrationScreen}
              showsVerticalScrollIndicator={false}
            >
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

                {autoMarkedCooked || addedToTodayPlan ? (
                  <View style={styles.autoCookedBadge}>
                    <Feather name="check-circle" size={16} color={COLORS.successDeep} />
                    <Text style={styles.autoCookedBadgeText}>
                      {addedToTodayPlan
                        ? `Đã thêm vào ${MEAL_SLOT_OPTIONS.find((m) => m.key === selectedMealSlot)?.label?.toLowerCase() || 'lịch nấu ăn'} hôm nay`
                        : 'Đã tự động tích "Đã nấu" trong lịch nấu ăn'}
                    </Text>
                  </View>
                ) : alreadyInTodayPlan ? (
                  <View style={styles.autoCookedBadge}>
                    <Feather name="check-circle" size={16} color={COLORS.successDeep} />
                    <Text style={styles.autoCookedBadgeText}>Món này đã có trong lịch nấu ăn hôm nay</Text>
                  </View>
                ) : !isGuest && user && recipeId ? (
                  <View style={styles.addPlanPromptCard}>
                    <Text style={styles.addPlanPromptTitle}>
                      Bạn đã nấu xong món {recipe?.title || 'này'}!
                    </Text>
                    <Text style={styles.addPlanPromptSub}>
                      Bạn có muốn thêm vào lịch nấu ăn hôm nay không?
                    </Text>
                    <View style={styles.addPlanSlotRow}>
                      {MEAL_SLOT_OPTIONS.map((slot) => {
                        const selected = selectedMealSlot === slot.key;
                        return (
                          <Pressable
                            key={slot.key}
                            onPress={() => setSelectedMealSlot(slot.key)}
                            style={[styles.addPlanSlotChip, selected && styles.addPlanSlotChipActive]}
                            disabled={addingToTodayPlan}
                          >
                            <Text
                              style={[
                                styles.addPlanSlotChipText,
                                selected && styles.addPlanSlotChipTextActive,
                              ]}
                            >
                              {slot.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <Pressable
                      onPress={handleAddToTodayMealPlan}
                      disabled={addingToTodayPlan}
                      style={[styles.addPlanActionBtn, addingToTodayPlan && styles.addPlanActionBtnDisabled]}
                    >
                      {addingToTodayPlan ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <>
                          <Feather name="calendar" size={16} color={COLORS.white} />
                          <Text style={styles.addPlanActionBtnText}>Thêm vào lịch nấu hôm nay</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => setCookingModeVisible(false)}
                  style={styles.backToDetailBtn}
                >
                  <Text style={styles.backToDetailBtnText}>Quay lại công thức</Text>
                </Pressable>
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  mainWrapper: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  detailScroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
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
  ingredientActionsWrap: {
    marginBottom: 12,
    gap: 8,
  },
  checkAllIngredientsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  checkAllIngredientsBtnDone: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorderLight,
  },
  checkAllIngredientsBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  checkAllIngredientsBtnTextDone: {
    color: COLORS.successDeep,
  },
  ingredientActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 11,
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
  cookingTopSection: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  cookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  cookingHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: COLORS.background,
  },
  cookingHeaderBtnActive: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  cookingTitle: {
    flex: 1,
    fontSize: 21,
    fontWeight: '900',
    color: COLORS.textHeading,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  cookingProgressBarTrack: {
    height: 3,
    backgroundColor: COLORS.borderSubtle,
    marginHorizontal: 16,
    borderRadius: 99,
    overflow: 'hidden',
    marginBottom: 8,
  },
  cookingProgressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 99,
  },
  cookingTimerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
  },
  timerPillDanger: {
    backgroundColor: '#FFF1F0',
    borderColor: COLORS.danger,
  },
  timerTextMain: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textHeading,
    fontVariant: ['tabular-nums'],
    lineHeight: 24,
  },
  timerDanger: {
    color: COLORS.danger,
  },
  timerControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timerPlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadow.card,
  },
  timerChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  timerChipBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  flashcardContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: COLORS.surface,
  },
  cookingFlatList: {
    flex: 1,
  },
  flashcardWrapper: {
    flex: 1,
  },
  flashcardPremium: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
  },
  stepHeaderInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  stepHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBadgeMain: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeTextMain: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '900',
  },
  stepLabelMain: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textHeading,
    letterSpacing: 0.2,
  },
  stepDoneToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  stepDoneToggleBtnActive: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  stepDoneToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  stepDoneToggleTextActive: {
    color: COLORS.white,
  },
  premiumCardScroll: {
    flex: 1,
    width: '100%',
  },
  premiumCardBody: {
    paddingBottom: 20,
    gap: 14,
  },
  premiumCardContent: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.textHeading,
    textAlign: 'left',
    lineHeight: 29,
  },
  stepIngredientsCard: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 10,
  },
  stepSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepSectionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  stepIngredientsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stepIngredientChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepIngredientName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    maxWidth: 140,
  },
  stepIngredientAmount: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  nextStepPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  nextStepPreviewLeft: {
    flex: 1,
    gap: 3,
  },
  nextStepPreviewLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  nextStepPreviewText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textHeading,
    lineHeight: 19,
  },
  nextStepPreviewArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finalStepTipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  finalStepTipText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
    lineHeight: 18,
  },
  cookingFooterNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
  },
  cookingFooterNavCenter: {
    justifyContent: 'center',
  },
  stepNavBtnFinishCenter: {
    paddingLeft: 26,
    paddingRight: 10,
    minWidth: 190,
    justifyContent: 'center',
  },
  stepNavBtnPrev: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    paddingLeft: 8,
    paddingRight: 16,
    borderRadius: 99,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepNavIconCirclePrev: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNavIconCircleDisabled: {
    backgroundColor: 'transparent',
  },
  stepNavBtnDisabled: {
    opacity: 0.45,
    borderColor: COLORS.borderSubtle,
  },
  stepNavBtnPrevText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  stepNavBtnTextDisabled: {
    color: COLORS.textPlaceholder,
  },
  stepNavBtnNext: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    paddingLeft: 18,
    paddingRight: 8,
    borderRadius: 99,
    backgroundColor: COLORS.primary,
    ...THEME.shadow.accent,
  },
  stepNavIconCircleNext: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNavBtnSuccess: {
    backgroundColor: COLORS.success,
  },
  stepNavBtnNextText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.white,
  },
  progressDotsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  dotPremium: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.borderStrong,
  },
  dotActivePremium: {
    backgroundColor: COLORS.primary,
    width: 18,
    borderRadius: 3,
  },
  musicActiveDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  musicTopPanel: {
    marginHorizontal: 14,
    marginBottom: 10,
    backgroundColor: COLORS.background,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    position: 'relative',
  },
  musicHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  musicHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  musicHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  musicCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  musicTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  musicList: {
    gap: 6,
  },
  musicItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 8,
  },
  musicItemActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  musicItemText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.text,
  },
  musicItemTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  musicPlayingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: COLORS.surface,
  },
  musicPlayingText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  stopMusicInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: '#FFF1F0',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  stopMusicInlineText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.danger,
  },
  musicNowPlayingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  musicNowPlayingText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  musicNowPlayingStop: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  musicLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.overlaySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  guideHintWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    alignItems: 'center',
    zIndex: 10,
  },
  guideHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 99,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
    ...THEME.shadow.card,
  },
  guideHintIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideHintText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textMuted,
    flexShrink: 1,
  },
  celebrationScroll: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  celebrationScreen: {
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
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
    marginTop: 24,
    marginBottom: 16,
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
    marginTop: 12,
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
    gap: 6,
    backgroundColor: COLORS.success,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 99,
  },
  timerFinishActionBtnText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '800',
  },
  autoCookedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorderStrong,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 16,
  },
  autoCookedBadgeText: {
    color: COLORS.successDeep,
    fontSize: 13,
    fontWeight: '700',
  },
  addPlanPromptCard: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder || COLORS.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    alignItems: 'center',
  },
  addPlanPromptTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textHeading,
    textAlign: 'center',
  },
  addPlanPromptSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  addPlanSlotRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  addPlanSlotChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  addPlanSlotChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  addPlanSlotChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  addPlanSlotChipTextActive: {
    color: COLORS.primaryDark || COLORS.primary,
  },
  addPlanActionBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  addPlanActionBtnDisabled: {
    opacity: 0.7,
  },
  addPlanActionBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  alsoLikedSection: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  alsoLikedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  alsoLikedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  alsoLikedList: {
    gap: 10,
    paddingRight: 4,
  },
  alsoLikedCard: {
    width: 158,
    backgroundColor: COLORS.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    overflow: 'hidden',
  },
  alsoLikedImage: {
    width: '100%',
    height: 92,
    backgroundColor: COLORS.surfaceMuted,
  },
  alsoLikedBody: {
    padding: 9,
    gap: 4,
  },
  alsoLikedCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textHeading,
    lineHeight: 17,
  },
  alsoLikedReason: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primaryDark || COLORS.primary,
    lineHeight: 14,
  },
  alsoLikedMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
});
