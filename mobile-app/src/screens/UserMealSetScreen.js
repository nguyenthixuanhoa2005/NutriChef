import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Slider from '@react-native-community/slider';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { authRequest, request } from '../services/client';
import {
  COLORS,
  FONT_BOLD,
  FONT_MEDIUM,
  FONT_REGULAR,
  IngredientPrepList,
  ScreenShell,
  useUnifiedChrome,
} from '../root';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

// Helpers for storage keys
const getShoppingListKey = (userId) => `nutrichef_shopping_list_${userId || 'guest'}`;
const getPrepListKey = (userId) => `nutrichef_prep_status_${userId || 'guest'}`;

const MEAL_TIME_OPTIONS = [
  { key: 'breakfast', label: 'Bữa sáng', icon: 'weather-sunset-up' },
  { key: 'lunch', label: 'Bữa trưa', icon: 'weather-sunny' },
  { key: 'dinner', label: 'Bữa tối', icon: 'weather-night' },
];

const GOAL_OPTIONS = [
  { key: 'lose', label: 'Giảm cân', range: [400, 600] },
  { key: 'maintain', label: 'Duy trì', range: [600, 800] },
  { key: 'gain', label: 'Tăng cân', range: [800, 1200] },
];

const MEAL_SLOT_LABELS = ['Cơm trắng', 'Món mặn', 'Rau củ', 'Canh', 'Món phụ'];
const CALORIE_MIN = 400;
const CALORIE_MAX = 1200;
const CALORIE_STEP = 50;

let cachedMealScreenState = null;

const getDishCountForMealTime = (mealTime) => {
  if (mealTime === 'breakfast') {
    return 2 + Math.floor(Math.random() * 2); // 2-3 mon
  }

  if (mealTime === 'lunch') {
    return 3 + Math.floor(Math.random() * 3); // 3-5 mon
  }

  return 5; // Dinner is always 5 dishes.
};

const resolveRecipeImage = (imageUrl) => {
  const fallback = 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950730/app-goi-y/recipes/seed_veggieBowl.jpg';
  if (!imageUrl) {
    return fallback;
  }

  const trimmed = String(imageUrl).trim();
  if (!trimmed) {
    return fallback;
  }

  return trimmed;
};

const clampToRange = (value, min, max) => Math.min(max, Math.max(min, value));

const snapToStep = (value, step) => Math.round(value / step) * step;

const inferGoalFromCalories = (calories) => {
  const value = Number(calories) || CALORIE_MIN;
  if (value <= GOAL_OPTIONS[0].range[1]) {
    return GOAL_OPTIONS[0].key;
  }

  if (value <= GOAL_OPTIONS[1].range[1]) {
    return GOAL_OPTIONS[1].key;
  }

  return GOAL_OPTIONS[2].key;
};

const buildMacroFromCalories = (calories) => {
  const normalizedCalories = Math.max(0, Number(calories) || 0);
  const protein = Math.round((normalizedCalories * 0.2) / 4);
  const carbs = Math.round((normalizedCalories * 0.5) / 4);
  const fat = Math.round((normalizedCalories * 0.3) / 9);
  return { protein, carbs, fat };
};

const dedupeRecipes = (recipes) => {
  const uniqueMap = new Map();
  (recipes || []).forEach((item) => {
    const id = Number(item?.recipe_id);
    if (!Number.isInteger(id) || id <= 0) {
      return;
    }

    if (!uniqueMap.has(id)) {
      uniqueMap.set(id, item);
    }
  });

  return [...uniqueMap.values()];
};

const sumNutrition = (mealItems) =>
  mealItems.reduce(
    (acc, item) => ({
      calories: acc.calories + (Number(item?.calories) || 0),
      protein: acc.protein + (Number(item?.protein) || 0),
      carbs: acc.carbs + (Number(item?.carbs) || 0),
      fat: acc.fat + (Number(item?.fat) || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

const findBestCombo = (entries, pickCount, targetTotalCalories) => {
  let bestEntries = null;
  let bestDiff = Number.POSITIVE_INFINITY;

  const backtrack = (startIndex, chosen, currentSum) => {
    if (chosen.length === pickCount) {
      const diff = Math.abs(currentSum - targetTotalCalories);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestEntries = [...chosen];
      }
      return;
    }

    if (startIndex >= entries.length) {
      return;
    }

    const remainNeed = pickCount - chosen.length;
    const remainSource = entries.length - startIndex;
    if (remainSource < remainNeed) {
      return;
    }

    for (let index = startIndex; index < entries.length; index += 1) {
      chosen.push(entries[index]);
      backtrack(index + 1, chosen, currentSum + entries[index].calories);
      chosen.pop();
    }
  };

  backtrack(0, [], 0);
  return bestEntries;
};

const buildMealItems = ({ recipes, targetCalories, mealTime, mealGoal }) => {
  const uniqueRecipes = dedupeRecipes(recipes);
  if (uniqueRecipes.length === 0) {
    return [];
  }

  const pickCount = getDishCountForMealTime(mealTime);
  const targetTotal = Math.max(0, Number(targetCalories) || 0);
  const perDishCalories = Math.max(60, Math.round(targetTotal / pickCount));

  // Define templates based on Goal and MealTime
  const MEAL_STRUCTURES = {
    breakfast: {
      lose: ['DESSERT', 'OTHER', 'SIDE_DISH'],
      maintain: ['SIDE_DISH', 'DESSERT', 'OTHER'],
      gain: ['SIDE_DISH', 'MAIN_DISH', 'OTHER'],
    },
    lunch: {
      lose: ['SIDE_DISH', 'DESSERT', 'OTHER', 'MAIN_DISH', 'SIDE_DISH'],
      maintain: ['MAIN_DISH', 'DESSERT', 'SIDE_DISH', 'OTHER', 'MAIN_DISH'],
      gain: ['MAIN_DISH', 'SIDE_DISH', 'OTHER', 'MAIN_DISH', 'SIDE_DISH'],
    },
    dinner: {
      lose: ['SIDE_DISH', 'OTHER', 'DESSERT', 'SIDE_DISH', 'OTHER'],
      maintain: ['MAIN_DISH', 'SIDE_DISH', 'OTHER', 'DESSERT', 'SIDE_DISH'],
      gain: ['MAIN_DISH', 'MAIN_DISH', 'SIDE_DISH', 'OTHER', 'DESSERT'],
    },
  };

  const currentTemplate = MEAL_STRUCTURES[mealTime]?.[mealGoal] || ['MAIN_DISH', 'SIDE_DISH', 'OTHER'];
  const usedIds = new Set();
  const picked = [];

  const getBestForCategory = (preferredType, target) => {
    const getPool = (type) => {
      if (type === 'OTHER') {
        return uniqueRecipes.filter(
          (r) => !['MAIN_DISH', 'SIDE_DISH', 'DESSERT'].includes(r.dish_type) && !usedIds.has(r.recipe_id)
        );
      }
      return uniqueRecipes.filter((r) => r.dish_type === type && !usedIds.has(r.recipe_id));
    };

    let pool = getPool(preferredType);

    if (pool.length === 0) {
      const fallbackOrder = {
        DESSERT: ['SIDE_DISH', 'OTHER'],
        SIDE_DISH: ['OTHER', 'DESSERT'],
        OTHER: ['SIDE_DISH', 'DESSERT'],
        MAIN_DISH: ['SIDE_DISH', 'OTHER'],
      };

      const fallbacks = fallbackOrder[preferredType] || [];
      for (const fType of fallbacks) {
        pool = getPool(fType);
        if (pool.length > 0) break;
      }
    }

    if (pool.length === 0) {
      pool = uniqueRecipes.filter((r) => !usedIds.has(r.recipe_id));
    }
    if (pool.length === 0) pool = uniqueRecipes;

    return [...pool].sort((a, b) => {
      const diffA = Math.abs((toDbCalories(a.total_calories) || target) - target);
      const diffB = Math.abs((toDbCalories(b.total_calories) || target) - target);
      return diffA - diffB;
    })[0];
  };

  const getLabel = (type) => {
    switch (type) {
      case 'MAIN_DISH': return 'Món chính';
      case 'SIDE_DISH': return 'Món phụ';
      case 'DESSERT': return 'Tráng miệng';
      default: return 'Món khác';
    }
  };

  let remainingCalories = targetTotal;

  for (let i = 0; i < pickCount; i += 1) {
    const dishesLeft = pickCount - i;
    // Tính mục tiêu calorie cho món hiện tại dựa trên ngân sách còn lại
    const currentTarget = Math.max(60, Math.round(remainingCalories / dishesLeft));
    const targetType = currentTemplate[i % currentTemplate.length];

    const recipe = getBestForCategory(targetType, currentTarget);
    if (recipe) {
      usedIds.add(recipe.recipe_id);
      const calories = toDbCalories(recipe.total_calories) || currentTarget;
      const macros = buildMacroFromCalories(calories);
      
      picked.push({
        key: `${recipe.recipe_id}-${i}-${Date.now()}`,
        slotLabel: getLabel(recipe.dish_type),
        recipe,
        calories,
        protein: macros.protein,
        carbs: macros.carbs,
        fat: macros.fat,
      });

      // Cập nhật lại ngân sách còn lại sau khi đã chọn xong 1 món
      remainingCalories -= calories;
    }
  }

  return picked;
};

const parseIngredientCount = (ingredientsJson) =>
  Array.isArray(ingredientsJson) ? ingredientsJson.filter(Boolean).length : 0;

const toDbGoalType = (goalKey) => {
  if (goalKey === 'lose') {
    return 'LOSE_WEIGHT';
  }

  if (goalKey === 'gain') {
    return 'GAIN_WEIGHT';
  }

  return 'MAINTAIN';
};

const toDbCalories = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric)) : null;
};

const goalLabelByKey = (goalKey) => {
  if (goalKey === 'lose') {
    return 'Giảm cân';
  }

  if (goalKey === 'gain') {
    return 'Tăng cân';
  }

  return 'Duy trì';
};

const getDishTypeBadgeInfo = (type) => {
  switch (type) {
    case 'MAIN_DISH':
      return { label: 'Món chính', color: COLORS.primary };
    case 'SIDE_DISH':
      return { label: 'Món phụ', color: COLORS.success };
    case 'DESSERT':
      return { label: 'Tráng miệng', color: COLORS.pink };
    default:
      return { label: 'Khác', color: COLORS.textSubtle };
  }
};

const parseIngredientList = (json) => {
  if (!json) return [];
  try {
    const parsed = typeof json === 'string' ? JSON.parse(json) : json;
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
};

export default function UserMealSetScreen({
  isGuest = false,
  user,
  usageCount,
  onLoginPress,
  onSignupPress,
  onGoBack,
  onRequestLogout,
  onNavigateHome,
  onNavigateSuggest,
  onNavigateRecipeSubmission,
  onNavigateFavorites,
  onNavigateUpgrade,
  onNavigateShopping,
  onOpenRecipeDetail,
  onAchievementPress,
}) {
  const { setPagerSwipeLocked } = useUnifiedChrome();
  const [mealTime, setMealTime] = useState(() => cachedMealScreenState?.mealTime || 'lunch');
  const [mealGoal, setMealGoal] = useState(() => cachedMealScreenState?.mealGoal || 'maintain');
  const [targetCalories, setTargetCalories] = useState(() => cachedMealScreenState?.targetCalories || 650);
  const [loadingPool, setLoadingPool] = useState(true);
  const [isGeneratingMeal, setIsGeneratingMeal] = useState(false);
  const [isSavingMeal, setIsSavingMeal] = useState(false);
  const [recipePool, setRecipePool] = useState(() => cachedMealScreenState?.recipePool || []);
  const [mealItems, setMealItems] = useState(() => cachedMealScreenState?.mealItems || []);
  const [viewMode, setViewMode] = useState(() => cachedMealScreenState?.viewMode || 'builder');
  const [favoriteRecipeMap, setFavoriteRecipeMap] = useState({});
  const [favoritePendingId, setFavoritePendingId] = useState(null);
  const [saveToastMessage, setSaveToastMessage] = useState('');
  const [saveToastType, setSaveToastType] = useState('success');
  const [showSaveToast, setShowSaveToast] = useState(false);
  const saveToastTimerRef = useRef(null);

  // New state for ingredient expansion
  const [expandedRecipeId, setExpandedRecipeId] = useState(null);
  const [localIngredientStatus, setLocalIngredientStatus] = useState({}); // { [recipeId]: { [ingName]: boolean } }
  const [fetchingRecipeId, setFetchingRecipeId] = useState(null);
  const [shoppingList, setShoppingList] = useState([]); // Persistent shopping list for sync

  const loadPrepStatus = useCallback(async () => {
    try {
      const storageKey = getPrepListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      if (saved) {
        setLocalIngredientStatus(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load prep status in meal set', e);
    }
  }, [user?.userId]);

  const savePrepStatus = async (newStatus) => {
    try {
      const storageKey = getPrepListKey(user?.userId);
      await AsyncStorage.setItem(storageKey, JSON.stringify(newStatus));
    } catch (e) {
      console.error('Failed to save prep status in meal set', e);
    }
  };

  const loadShoppingListForSync = useCallback(async () => {
    try {
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      if (saved) {
        setShoppingList(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load shopping list for sync', e);
    }
  }, [user?.userId]);

  const totalNutrition = useMemo(() => sumNutrition(mealItems), [mealItems]);

  const fetchRecipeDetailIfMissing = async (recipe) => {
    const existingIngredients = parseIngredientList(recipe.ingredients_json);
    if (existingIngredients.length > 0) {
      return recipe;
    }

    try {
      setFetchingRecipeId(recipe.recipe_id);
      const data = await request(`/api/recipes/${recipe.recipe_id}`);
      const detail = data?.recipe;

      if (detail) {
        setMealItems((current) =>
          current.map((item) =>
            item.recipe?.recipe_id === recipe.recipe_id
              ? { ...item, recipe: { ...item.recipe, ...detail } }
              : item
          )
        );
        return { ...recipe, ...detail };
      }
    } catch (error) {
      console.error('Failed to fetch recipe detail for expansion in meal set', error);
    } finally {
      setFetchingRecipeId(null);
    }
    return recipe;
  };

  const handleToggleExpand = async (recipe) => {
    if (expandedRecipeId === recipe.recipe_id) {
      setExpandedRecipeId(null);
      return;
    }

    await fetchRecipeDetailIfMissing(recipe);
    setExpandedRecipeId(recipe.recipe_id);
  };

  const selectedGoalMeta = useMemo(
    () => GOAL_OPTIONS.find((g) => g.key === mealGoal) || GOAL_OPTIONS[1],
    [mealGoal]
  );

  const handleCaloriesChange = (value) => {
    const nextCalories = clampToRange(Number(value) || CALORIE_MIN, CALORIE_MIN, CALORIE_MAX);
    setTargetCalories(nextCalories);
    setMealGoal(inferGoalFromCalories(nextCalories));
  };

  const hydrateMealItemsFromDb = async (items) => {
    const hydrated = await Promise.all(
      items.map(async (item) => {
        const recipeId = Number(item?.recipe?.recipe_id);
        if (!Number.isInteger(recipeId) || recipeId <= 0) {
          return item;
        }

        try {
          const data = await request(`/api/recipes/${recipeId}`);
          const detail = data?.recipe;
          if (!detail) {
            return item;
          }

          const calories = toDbCalories(detail.total_calories) ?? toDbCalories(item.calories) ?? 0;
          const macros = buildMacroFromCalories(calories);
          return {
            ...item,
            recipe: {
              ...item.recipe,
              ...detail,
            },
            calories,
            protein: macros.protein,
            carbs: macros.carbs,
            fat: macros.fat,
            ingredientCount: parseIngredientCount(detail.ingredients_json),
          };
        } catch {
          return item;
        }
      })
    );

    return hydrated;
  };

  useEffect(() => {
    cachedMealScreenState = {
      mealTime,
      mealGoal,
      targetCalories,
      recipePool,
      mealItems,
      viewMode,
    };
  }, [mealGoal, mealItems, mealTime, recipePool, targetCalories, viewMode]);

  useEffect(() => {
    let mounted = true;

    const fetchPool = async () => {
      try {
        if (!cachedMealScreenState?.recipePool?.length) {
          setLoadingPool(true);
        }
        const data = await request('/api/recipes/trending?limit=100');
        if (!mounted) {
          return;
        }

        const recipes = Array.isArray(data?.recipes) ? data.recipes : [];
        setRecipePool(recipes);
      } catch (error) {
        if (mounted) {
          Alert.alert('Lỗi tải dữ liệu', error.message || 'Không thể tải danh sách món ăn.');
        }
      } finally {
        if (mounted) {
          setLoadingPool(false);
        }
      }
    };

    fetchPool();
    loadShoppingListForSync();
    loadPrepStatus();

    return () => {
      mounted = false;
    };
  }, [loadPrepStatus, loadShoppingListForSync]);

  useEffect(() => {
    setTargetCalories((current) => clampToRange(current, CALORIE_MIN, CALORIE_MAX));
  }, [selectedGoalMeta]);

  useEffect(() => () => {
    if (saveToastTimerRef.current) {
      clearTimeout(saveToastTimerRef.current);
    }
  }, []);

  const handleGenerateMeal = async () => {
    const validTarget = clampToRange(targetCalories, CALORIE_MIN, CALORIE_MAX);
    const built = buildMealItems({
      recipes: recipePool,
      targetCalories: validTarget,
      mealTime,
      mealGoal,
    });

    if (built.length === 0) {
      Alert.alert('Không có dữ liệu', 'Hiện chưa đủ món để tạo mâm cơm.');
      return;
    }

    setIsGeneratingMeal(true);
    try {
      const hydrated = await hydrateMealItemsFromDb(built);
      setMealItems(hydrated);
      setViewMode('result');
    } finally {
      setIsGeneratingMeal(false);
    }
  };

  const handleSaveMealSet = async () => {
    if (isGuest) {
      Alert.alert('Yêu cầu đăng nhập', 'Bạn cần đăng nhập để lưu mâm cơm yêu thích.', [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => onLoginPress?.() },
      ]);
      return;
    }

    if (mealItems.length === 0) {
      Alert.alert('Chưa có mâm cơm', 'Hãy tạo mâm cơm trước khi lưu.');
      return;
    }

    const recipeIds = mealItems
      .map((item) => Number(item?.recipe?.recipe_id))
      .filter((id) => Number.isInteger(id) && id > 0);

    if (recipeIds.length === 0) {
      Alert.alert('Thiếu dữ liệu', 'Không tìm thấy món ăn hợp lệ để lưu.');
      return;
    }

    const payload = {
      name: `Mâm ${mealTime} ${targetCalories} kcal`,
      targetCalories,
      mealType: mealTime,
      goalType: toDbGoalType(mealGoal),
      imageUrl: mealItems[0]?.recipe?.image_url || null,
      recipeIds,
    };

    setIsSavingMeal(true);
    try {
      const response = await authRequest('/api/meal-sets/favorite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const savedCalories = toDbCalories(response?.mealSet?.total_calories);
      const successMessage = `Đã lưu mâm cơm vào mục yêu thích${savedCalories !== null ? ` - ${savedCalories} kcal` : ''}.`;
      setSaveToastMessage(successMessage);
      setSaveToastType('success');
      setShowSaveToast(true);
      if (saveToastTimerRef.current) {
        clearTimeout(saveToastTimerRef.current);
      }
      saveToastTimerRef.current = setTimeout(() => {
        setShowSaveToast(false);
      }, 2200);
    } catch (error) {
      setSaveToastMessage(error.message || 'Không thể lưu mâm cơm vào hệ thống.');
      setSaveToastType('error');
      setShowSaveToast(true);
      if (saveToastTimerRef.current) {
        clearTimeout(saveToastTimerRef.current);
      }
      saveToastTimerRef.current = setTimeout(() => {
        setShowSaveToast(false);
      }, 2600);
    } finally {
      setIsSavingMeal(false);
    }
  };

  const handleRebuildMeal = async () => {
    await handleGenerateMeal();
  };

  useEffect(() => {
    let cancelled = false;

    const loadFavoriteStatus = async () => {
      if (isGuest || mealItems.length === 0) {
        setFavoriteRecipeMap({});
        return;
      }

      const ids = [...new Set(
        mealItems
          .map((item) => Number(item?.recipe?.recipe_id))
          .filter((id) => Number.isInteger(id) && id > 0)
      )];

      if (ids.length === 0) {
        setFavoriteRecipeMap({});
        return;
      }

      try {
        const favoriteData = await authRequest('/api/recipes/favorites');
        const favoriteRows = Array.isArray(favoriteData?.recipes) ? favoriteData.recipes : [];
        const favoriteIds = new Set(favoriteRows.map((row) => Number(row.recipe_id)));

        if (cancelled) {
          return;
        }

        const nextMap = ids.reduce((acc, id) => {
          acc[id] = favoriteIds.has(id);
          return acc;
        }, {});
        setFavoriteRecipeMap(nextMap);
      } catch {
        if (!cancelled) {
          setFavoriteRecipeMap({});
        }
      }
    };

    loadFavoriteStatus();

    return () => {
      cancelled = true;
    };
  }, [isGuest, mealItems]);

  const handleToggleRecipeFavorite = async (recipeId) => {
    const id = Number(recipeId);
    if (!Number.isInteger(id) || id <= 0) {
      return;
    }

    if (isGuest) {
      Alert.alert('Yêu cầu đăng nhập', 'Bạn cần đăng nhập để lưu công thức yêu thích.', [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => onLoginPress?.() },
      ]);
      return;
    }

    try {
      setFavoritePendingId(id);
      const currentValue = Boolean(favoriteRecipeMap[id]);
      const response = await authRequest(`/api/recipes/${id}/favorite`, {
        method: currentValue ? 'DELETE' : 'POST',
      });
      const nextValue = Boolean(response?.isFavorite);
      setFavoriteRecipeMap((current) => ({
        ...current,
        [id]: nextValue,
      }));
    } catch (error) {
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể cập nhật trạng thái yêu thích.'));
    } finally {
      setFavoritePendingId(null);
    }
  };

  const addToShoppingList = async (ingredientName, recipeTitle, qty, unit) => {
    try {
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      let list = saved ? JSON.parse(saved) : [];
      
      const newItem = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        name: ingredientName,
        recipeTitle: recipeTitle,
        qty: qty,
        unit: unit,
        checked: false,
      };

      list.push(newItem);
      await AsyncStorage.setItem(storageKey, JSON.stringify(list));
      Alert.alert('Thành công', `Đã thêm "${ingredientName}" vào giỏ hàng.`);
    } catch (e) {
      console.error('Failed to add to shopping list', e);
    }
  };

  const toggleLocalIngredient = (recipeId, ingName) => {
    setLocalIngredientStatus((prev) => {
      const recipeStatus = prev[recipeId] || {};
      const isChecked = recipeStatus[ingName] || false;
      
      const newStatus = {
        ...prev,
        [recipeId]: {
          ...recipeStatus,
          [ingName]: !isChecked,
        },
      };
      savePrepStatus(newStatus);
      return newStatus;
    });
  };

  const renderRecipeIngredients = (recipe) => (
    <IngredientPrepList
      recipe={recipe}
      statusMap={localIngredientStatus[recipe.recipe_id] || {}}
      shoppingList={shoppingList}
      onToggleIngredient={toggleLocalIngredient}
      onAddToShopping={addToShoppingList}
      onCookNow={(recipeId) => onOpenRecipeDetail?.(recipeId, { autoStartCooking: true })}
    />
  );

  const handleSwapMealItem = (index) => {
    const uniquePool = dedupeRecipes(recipePool);
    if (uniquePool.length <= 1) {
      Alert.alert('Thông báo', 'Hiện chưa đủ món để đổi.');
      return;
    }

    setMealItems((current) => {
      const targetItem = current[index];
      if (!targetItem?.recipe) {
        return current;
      }

      const usedIds = new Set(current.map((item) => Number(item.recipe?.recipe_id)).filter(Boolean));
      const fallbackCandidates = uniquePool.filter(
        (item) => Number(item.recipe_id) !== Number(targetItem.recipe.recipe_id)
      );
      const availableCandidates = uniquePool.filter((item) => {
        const candidateId = Number(item.recipe_id);
        return candidateId !== Number(targetItem.recipe.recipe_id) && !usedIds.has(candidateId);
      });

      const candidatePool = availableCandidates.length > 0 ? availableCandidates : fallbackCandidates;
      const targetTotalCalories = Math.max(0, Number(targetCalories) || 0);
      const currentTotalCalories = current.reduce(
        (sum, mealItem) => sum + (toDbCalories(mealItem?.calories) ?? 0),
        0
      );
      const currentItemCalories = toDbCalories(targetItem?.calories) ?? 0;
      const otherItemsCalories = Math.max(0, currentTotalCalories - currentItemCalories);
      const dishCount = Math.max(1, current.length);
      const perDishTargetCalories = Math.max(60, Math.round(targetTotalCalories / dishCount));

      const replacement = [...candidatePool].sort((left, right) => {
        const leftCalories = toDbCalories(left?.total_calories) ?? perDishTargetCalories;
        const rightCalories = toDbCalories(right?.total_calories) ?? perDishTargetCalories;

        const leftTotalDiff = Math.abs((otherItemsCalories + leftCalories) - targetTotalCalories);
        const rightTotalDiff = Math.abs((otherItemsCalories + rightCalories) - targetTotalCalories);

        if (leftTotalDiff !== rightTotalDiff) {
          return leftTotalDiff - rightTotalDiff;
        }

        // Tie-breaker: pick candidate closer to ideal per-dish calories.
        return Math.abs(leftCalories - perDishTargetCalories) - Math.abs(rightCalories - perDishTargetCalories);
      })[0];

      if (!replacement) {
        return current;
      }

      const calories = toDbCalories(replacement.total_calories)
        ?? toDbCalories(targetItem.calories)
        ?? perDishTargetCalories;
      const macros = buildMacroFromCalories(calories);
      const swapped = current.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              recipe: replacement,
              key: `${replacement.recipe_id}-${itemIndex}-${Date.now()}`,
              calories,
              protein: macros.protein,
              carbs: macros.carbs,
              fat: macros.fat,
            }
          : item
      );

      hydrateMealItemsFromDb(swapped).then((hydrated) => setMealItems(hydrated));
      return swapped;
    });
  };

  return (
    <ScreenShell
      role="user"
      activeKey="menu"
      isGuest={isGuest}
      user={user}
      usageCount={usageCount}
      showBottomNav={!isGuest}
      backgroundColor={COLORS.background}
      onLoginPress={onLoginPress}
      onSignupPress={onSignupPress}
      onUpgradePress={onNavigateUpgrade}
      onLogout={onRequestLogout}
      onAchievementPress={onAchievementPress}
      navHandlers={{
        home: onNavigateHome,
        suggest: onNavigateSuggest,
        recipes: onNavigateRecipeSubmission,
        favorites: onNavigateFavorites,
        upgrade: onNavigateUpgrade,
        shopping: onNavigateShopping,
      }}
    >
      <ScrollView contentContainerStyle={styles.container}>
        {viewMode === 'builder' ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>CHỌN BỮA ĂN</Text>
            <View style={styles.mealTimeRow}>
              {MEAL_TIME_OPTIONS.map((option) => {
                const active = mealTime === option.key;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => setMealTime(option.key)}
                    style={[styles.mealTimeButton, active && styles.mealTimeButtonActive]}
                  >
                    <MaterialCommunityIcons
                      name={option.icon}
                      size={20}
                      color={active ? COLORS.primary : COLORS.textPlaceholder}
                    />
                    <Text style={[styles.mealTimeText, active && styles.mealTimeTextActive]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>MỤC TIÊU</Text>
            <View style={styles.goalList}>
              {GOAL_OPTIONS.map((goal) => {
                const active = mealGoal === goal.key;
                return (
                  <Pressable
                    key={goal.key}
                    onPress={() => {
                      setMealGoal(goal.key);
                      const [minValue, maxValue] = goal.range;
                      const midpoint = (minValue + maxValue) / 2;
                      const nextCalories = snapToStep(midpoint, CALORIE_STEP);
                      setTargetCalories(clampToRange(nextCalories, CALORIE_MIN, CALORIE_MAX));
                    }}
                    style={[styles.goalCard, active && styles.goalCardActive]}
                  >
                    <Text style={[styles.goalTitle, active && styles.goalTitleActive]}>{goal.label}</Text>
                    <Text style={styles.goalSubTitle}>{goal.range[0]} - {goal.range[1]} kcal/bữa</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>TỔNG CALO</Text>
            <View style={styles.calorieHeader}>
              <Text style={styles.calorieCurrentText}>{targetCalories}</Text>
              <Text style={styles.calorieCurrentLabel}>kcal</Text>
            </View>

            <Slider
              minimumValue={CALORIE_MIN}
              maximumValue={CALORIE_MAX}
              step={CALORIE_STEP}
              value={targetCalories}
              onSlidingStart={() => setPagerSwipeLocked(true)}
              onSlidingComplete={() => setPagerSwipeLocked(false)}
              onValueChange={handleCaloriesChange}
              minimumTrackTintColor={COLORS.primary}
              maximumTrackTintColor={COLORS.divider}
              thumbTintColor={COLORS.primaryDark}
              style={styles.slider}
            />

            <View style={styles.calorieRangeLabels}>
              <Text style={styles.calorieRangeLabel}>{CALORIE_MIN} kcal</Text>
              <Text style={styles.calorieRangeLabel}>{CALORIE_MAX} kcal</Text>
            </View>

            <Text style={styles.goalHintText}>
              Khoảng khuyến nghị cho mục tiêu này: {selectedGoalMeta.range[0]} - {selectedGoalMeta.range[1]} kcal/bữa
            </Text>

            <Pressable
              onPress={handleGenerateMeal}
              style={[styles.generateButton, (loadingPool || isGeneratingMeal) && styles.disabledButton]}
              disabled={loadingPool || isGeneratingMeal}
            >
              {loadingPool || isGeneratingMeal ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <>
                  <MaterialCommunityIcons name="silverware-fork-knife" size={18} color={COLORS.white} />
                  <Text style={styles.generateButtonText}>Tạo mâm cơm</Text>
                </>
              )}
            </Pressable>
          </View>
        ) : null}

        {viewMode === 'result' && mealItems.length > 0 ? (
          <View style={styles.resultCard}>
            <View style={styles.resultBackRow}>
              <Pressable
                style={styles.resultBackButton}
                onPress={() => setViewMode('builder')}
              >
                <Feather name="arrow-left" size={16} color={COLORS.primary} />
                <Text style={styles.resultBackText}>Quay lại</Text>
              </Pressable>
            </View>
            <View style={styles.resultHeader}>
              <Text style={styles.resultTitle}>Mâm cơm của bạn</Text>
              <View style={styles.nutritionSummaryRow}>
                <View style={styles.nutritionItem}>
                  <Text style={styles.nutritionLabel}>TỔNG CALO</Text>
                  <Text style={styles.nutritionValue}>{totalNutrition.calories}</Text>
                </View>
                <View style={styles.nutritionItemNoBorder}>
                  <Text style={styles.nutritionLabel}>MỤC TIÊU</Text>
                  <Text style={styles.nutritionValueSmall}>{goalLabelByKey(mealGoal)}</Text>
                </View>
              </View>
              <Text style={styles.goalTargetHint}>Mục tiêu đặt: {targetCalories} kcal</Text>
            </View>

            <View style={styles.menuList}>
              {mealItems.map((item, index) => {
                const badge = getDishTypeBadgeInfo(item.recipe?.dish_type);
                return (
                  <View key={item.key} style={styles.menuItemWrapper}>
                    <View style={styles.menuItemCard}>
                      <View style={styles.imageContainer}>
                        <Image source={{ uri: resolveRecipeImage(item.recipe?.image_url) }} style={styles.menuItemImage} />
                        <View style={[styles.dishTypeBadge, { backgroundColor: badge.color }]}>
                          <Text style={styles.dishTypeBadgeText}>{badge.label}</Text>
                        </View>
                      </View>
                      <View style={styles.menuItemBody}>
                        <Text style={styles.menuItemTitle}>{item.recipe?.title || item.slotLabel}</Text>
                        <Text style={styles.menuItemSub}>{item.slotLabel}</Text>
                        <Text style={styles.menuItemMeta}>
                          {item.recipe?.difficulty || '--'} • {item.recipe?.cooking_time || '--'} phút • {item.ingredientCount || 0} nguyên liệu
                        </Text>
                        {item.recipe?.description ? (
                          <Text numberOfLines={2} style={styles.menuItemDescription}>{item.recipe.description}</Text>
                        ) : null}
                        <Pressable style={styles.swapButton} onPress={() => handleSwapMealItem(index)}>
                          <MaterialCommunityIcons name="swap-horizontal" size={16} color={COLORS.primary} />
                          <Text style={styles.swapButtonText}>Đổi món này</Text>
                        </Pressable>
                      </View>
                      <View style={styles.menuSideMeta}>
                        <View style={styles.calorieChip}>
                          <Text style={styles.calorieChipText}>{toDbCalories(item.calories) ?? '--'} kcal</Text>
                        </View>
                        <View style={styles.itemActionGroup}>
                          <Pressable
                            onPress={() => handleToggleRecipeFavorite(item.recipe?.recipe_id)}
                            disabled={favoritePendingId === Number(item.recipe?.recipe_id)}
                          >
                            {favoritePendingId === Number(item.recipe?.recipe_id) ? (
                              <ActivityIndicator size="small" color={COLORS.danger} />
                            ) : (
                              <Feather
                                name="heart"
                                size={18}
                                color={favoriteRecipeMap[Number(item.recipe?.recipe_id)] ? COLORS.danger : COLORS.textPlaceholder}
                              />
                            )}
                          </Pressable>
                          <Pressable 
                            onPress={() => handleToggleExpand(item.recipe)}
                            style={[styles.shoppingToggleBtn, expandedRecipeId === item.recipe?.recipe_id && styles.shoppingToggleBtnActive]}
                            disabled={fetchingRecipeId === item.recipe?.recipe_id}
                          >
                            {fetchingRecipeId === item.recipe?.recipe_id ? (
                              <ActivityIndicator size="small" color={COLORS.primary} />
                            ) : (
                              <MaterialCommunityIcons 
                                name={expandedRecipeId === item.recipe?.recipe_id ? 'chevron-up' : 'format-list-checks'} 
                                size={18} 
                                color={expandedRecipeId === item.recipe?.recipe_id ? COLORS.white : COLORS.primary} 
                              />
                            )}
                          </Pressable>
                          <Pressable onPress={() => onOpenRecipeDetail?.(item.recipe?.recipe_id)}>
                            <Feather name="eye" size={18} color={COLORS.info} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                    {expandedRecipeId === item.recipe?.recipe_id && renderRecipeIngredients(item.recipe)}
                  </View>
                );
              })}
            </View>

            <View style={styles.actionRow}>
              <Pressable
                style={[styles.saveButton, isSavingMeal && styles.disabledButton]}
                onPress={handleSaveMealSet}
                disabled={isSavingMeal}
              >
                {isSavingMeal ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <>
                    <Feather name="heart" size={16} color={COLORS.white} />
                    <Text style={styles.saveButtonText}>Lưu</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                style={[styles.rebuildButton, isGeneratingMeal && styles.disabledButton]}
                onPress={handleRebuildMeal}
                disabled={isGeneratingMeal}
              >
                {isGeneratingMeal ? (
                  <ActivityIndicator color={COLORS.primary} size="small" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="reload" size={16} color={COLORS.primary} />
                    <Text style={styles.rebuildButtonText}>Tạo lại</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {showSaveToast ? (
        <View pointerEvents="none" style={styles.toastOverlay}>
          <View style={[styles.toastCard, saveToastType === 'error' && styles.toastCardError]}>
            <Feather
              name={saveToastType === 'error' ? 'x-circle' : 'check-circle'}
              size={24}
              color={saveToastType === 'error' ? COLORS.dangerDeep : COLORS.successStrong}
            />
            <Text style={[styles.toastText, saveToastType === 'error' && styles.toastTextError]}>{saveToastMessage}</Text>
          </View>
        </View>
      ) : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
  },
  sectionTitle: {
    fontFamily: FONT_BOLD,
    fontSize: 14,
    color: COLORS.textBody,
    letterSpacing: 0.5,
  },
  mealTimeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mealTimeButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.divider,
    borderRadius: 14,
    minHeight: 78,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.background,
  },
  mealTimeButtonActive: {
    borderColor: COLORS.primaryBorderStrong,
    backgroundColor: COLORS.primarySoft,
  },
  mealTimeText: {
    fontFamily: FONT_MEDIUM,
    fontSize: 13,
    color: COLORS.textSubtle,
  },
  mealTimeTextActive: {
    color: COLORS.primaryDark,
  },
  goalList: {
    gap: 8,
  },
  goalCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    backgroundColor: COLORS.background,
  },
  goalCardActive: {
    borderColor: COLORS.primaryBorderStrong,
    backgroundColor: COLORS.primarySoft,
  },
  goalTitle: {
    fontFamily: FONT_BOLD,
    fontSize: 15,
    color: COLORS.text,
  },
  goalTitleActive: {
    color: COLORS.primaryDeep,
  },
  goalSubTitle: {
    marginTop: 3,
    fontFamily: FONT_MEDIUM,
    fontSize: 13,
    color: COLORS.textPlaceholder,
  },
  calorieHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  calorieCurrentText: {
    fontFamily: FONT_BOLD,
    fontSize: 32,
    color: COLORS.primary,
  },
  calorieCurrentLabel: {
    fontFamily: FONT_MEDIUM,
    fontSize: 15,
    color: COLORS.textPlaceholder,
    paddingBottom: 5,
  },
  slider: {
    marginTop: -4,
    marginHorizontal: -6,
    height: 42,
  },
  calorieRangeLabels: {
    marginTop: -4,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  calorieRangeLabel: {
    fontFamily: FONT_MEDIUM,
    fontSize: 12,
    color: COLORS.textPlaceholder,
  },
  goalHintText: {
    marginTop: 2,
    fontFamily: FONT_MEDIUM,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  generateButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  generateButtonText: {
    fontFamily: FONT_BOLD,
    color: COLORS.white,
    fontSize: 16,
  },
  disabledButton: {
    opacity: 0.65,
  },
  resultCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  resultBackRow: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: COLORS.surface,
  },
  resultBackButton: {
    alignSelf: 'flex-start',
    minHeight: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  resultBackText: {
    fontFamily: FONT_MEDIUM,
    fontSize: 13,
    color: COLORS.primary,
  },
  resultHeader: {
    backgroundColor: COLORS.primary,
    padding: 14,
  },
  resultTitle: {
    fontFamily: FONT_BOLD,
    color: COLORS.white,
    fontSize: 22,
    marginBottom: 10,
  },
  nutritionSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: 8,
  },
  nutritionItem: {
    flex: 1,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.25)',
  },
  nutritionItemNoBorder: {
    flex: 1,
  },
  nutritionLabel: {
    fontFamily: FONT_MEDIUM,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
  },
  nutritionValue: {
    marginTop: 4,
    fontFamily: FONT_BOLD,
    color: COLORS.white,
    fontSize: 22,
  },
  nutritionValueSmall: {
    marginTop: 6,
    fontFamily: FONT_BOLD,
    color: COLORS.white,
    fontSize: 20,
  },
  goalTargetHint: {
    marginTop: 8,
    fontFamily: FONT_MEDIUM,
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
  },
  menuList: {
    padding: 12,
    gap: 10,
  },
  menuItemWrapper: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  menuItemCard: {
    padding: 10,
    flexDirection: 'row',
    gap: 10,
  },
  menuItemImage: {
    width: 86,
    height: 86,
    borderRadius: 10,
    backgroundColor: COLORS.divider,
  },
  imageContainer: {
    position: 'relative',
    width: 86,
    height: 86,
  },
  dishTypeBadge: {
    position: 'absolute',
    top: -4,
    left: -4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    shadowColor: COLORS.black,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3,
    elevation: 4,
  },
  dishTypeBadgeText: {
    fontFamily: FONT_BOLD,
    fontSize: 9,
    color: COLORS.white,
    textTransform: 'uppercase',
  },
  menuItemBody: {
    flex: 1,
  },
  menuItemTitle: {
    fontFamily: FONT_BOLD,
    fontSize: 16,
    color: COLORS.text,
  },
  menuItemSub: {
    marginTop: 2,
    fontFamily: FONT_MEDIUM,
    fontSize: 13,
    color: COLORS.textMuted,
  },
  menuItemMeta: {
    marginTop: 4,
    fontFamily: FONT_MEDIUM,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  menuItemDescription: {
    marginTop: 4,
    fontFamily: FONT_REGULAR,
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  swapButton: {
    marginTop: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  swapButtonText: {
    fontFamily: FONT_BOLD,
    color: COLORS.primary,
    fontSize: 13,
  },
  menuSideMeta: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    minWidth: 58,
  },
  itemActionGroup: {
    gap: 12,
    alignItems: 'center',
  },
  shoppingToggleBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shoppingToggleBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  calorieChip: {
    borderRadius: 999,
    backgroundColor: COLORS.text,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  calorieChipText: {
    fontFamily: FONT_MEDIUM,
    color: COLORS.white,
    fontSize: 11,
  },
  actionRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    gap: 10,
  },
  saveButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: COLORS.successStrong,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
  },
  saveButtonText: {
    fontFamily: FONT_BOLD,
    color: COLORS.white,
    fontSize: 16,
  },
  rebuildButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
    backgroundColor: COLORS.surface,
  },
  rebuildButtonText: {
    fontFamily: FONT_BOLD,
    color: COLORS.primary,
    fontSize: 16,
  },
  toastOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastCard: {
    maxWidth: '86%',
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 15,
    backgroundColor: COLORS.successTint,
    borderWidth: 1,
    borderColor: COLORS.successBorderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: COLORS.black,
    shadowOpacity: 0.14,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 14,
    elevation: 8,
  },
  toastCardError: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
  },
  toastText: {
    flex: 1,
    fontFamily: FONT_BOLD,
    color: COLORS.successTextDeep,
    fontSize: 16,
    lineHeight: 22,
  },
  toastTextError: {
    color: COLORS.dangerTextDeep,
  },
});
