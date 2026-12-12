import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { authRequest, request } from '../services/client';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import {
  AppCard,
  COLORS,
  EmptyState,
  IngredientPrepList,
  LoadingState,
  PageHeader,
  ScreenShell,
  THEME,
} from '../root';

const getShoppingListKey = (userId) => `nutrichef_shopping_list_${userId || 'guest'}`;
const getPrepListKey = (userId) => `nutrichef_prep_status_${userId || 'guest'}`;

const FALLBACK_IMAGE =
  'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950737/app-goi-y/recipes/seed_restaurantFallback.jpg';

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '--';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

const goalLabel = (value) => {
  const normalized = String(value || '').toUpperCase();
  if (normalized === 'LOSE_WEIGHT') return 'Giảm cân';
  if (normalized === 'GAIN_WEIGHT') return 'Tăng cân';
  return 'Duy trì';
};

const mealTypeLabel = (value) => {
  const normalized = String(value || '').toLowerCase();
  if (normalized === 'breakfast') return 'Bữa sáng';
  if (normalized === 'lunch') return 'Bữa trưa';
  if (normalized === 'dinner') return 'Bữa tối';
  return 'Bữa ăn';
};

const parseIngredientList = (json) => {
  if (!json) return [];
  try {
    const parsed = typeof json === 'string' ? JSON.parse(json) : json;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function UserFavoritesScreen({
  isGuest = false,
  user,
  usageCount,
  isActive = true,
  onLoginPress,
  onSignupPress,
  onRequestLogout,
  onNavigateHome,
  onNavigateSuggest,
  onNavigateMeal,
  onNavigateRecipeSubmission,
  onNavigateUpgrade,
  onNavigateShopping,
  onOpenRecipeDetail,
  onAchievementPress,
}) {
  const [activeTab, setActiveTab] = useState('recipes');
  const [loading, setLoading] = useState(false);
  const [favoriteRecipes, setFavoriteRecipes] = useState([]);
  const [favoriteMealSets, setFavoriteMealSets] = useState([]);
  const [expandedMealSetId, setExpandedMealSetId] = useState(null);
  const [mealSetRecipesMap, setMealSetRecipesMap] = useState({});
  const [mealSetLoadingMap, setMealSetLoadingMap] = useState({});

  const [expandedRecipeId, setExpandedRecipeId] = useState(null);
  const [localIngredientStatus, setLocalIngredientStatus] = useState({});
  const [fetchingRecipeId, setFetchingRecipeId] = useState(null);
  const [shoppingList, setShoppingList] = useState([]);
  const hasLoadedRef = useRef(false);
  const wasActiveRef = useRef(isActive);

  const fetchRecipeDetailIfMissing = async (recipe, type = 'direct') => {
    const existingIngredients = parseIngredientList(recipe.ingredients_json);
    if (existingIngredients.length > 0) return recipe;

    try {
      setFetchingRecipeId(recipe.recipe_id);
      const data = await request(`/api/recipes/${recipe.recipe_id}`);
      const detail = data?.recipe;

      if (detail) {
        if (type === 'direct') {
          setFavoriteRecipes((current) =>
            current.map((r) => (r.recipe_id === recipe.recipe_id ? { ...r, ...detail } : r))
          );
        } else {
          setMealSetRecipesMap((current) => {
            const nextMap = { ...current };
            Object.keys(nextMap).forEach((msId) => {
              nextMap[msId] = nextMap[msId].map((r) =>
                r.recipe_id === recipe.recipe_id ? { ...r, ...detail } : r
              );
            });
            return nextMap;
          });
        }
        return { ...recipe, ...detail };
      }
    } catch (error) {
      console.error('Failed to fetch recipe detail for expansion', error);
    } finally {
      setFetchingRecipeId(null);
    }
    return recipe;
  };

  const handleToggleExpand = async (recipe, contextId, type) => {
    if (expandedRecipeId === contextId) {
      setExpandedRecipeId(null);
      return;
    }
    await fetchRecipeDetailIfMissing(recipe, type);
    setExpandedRecipeId(contextId);
  };

  const loadFavorites = useCallback(async (silent = false) => {
    if (isGuest) {
      setFavoriteRecipes([]);
      setFavoriteMealSets([]);
      hasLoadedRef.current = true;
      return;
    }

    try {
      if (!silent && !hasLoadedRef.current) {
        setLoading(true);
      }
      if (!silent) {
        setExpandedMealSetId(null);
        setExpandedRecipeId(null);
        setMealSetRecipesMap({});
        setMealSetLoadingMap({});
      }
      const [recipeData, mealSetData] = await Promise.all([
        authRequest('/api/recipes/favorites'),
        authRequest('/api/meal-sets/favorites'),
      ]);

      setFavoriteRecipes(Array.isArray(recipeData?.recipes) ? recipeData.recipes : []);
      setFavoriteMealSets(Array.isArray(mealSetData?.mealSets) ? mealSetData.mealSets : []);
      hasLoadedRef.current = true;
    } catch (error) {
      if (!silent) {
        Alert.alert('Lỗi tải dữ liệu', getFriendlyErrorMessage(error, 'Không thể tải danh sách yêu thích.'));
      }
    } finally {
      setLoading(false);
    }
  }, [isGuest]);

  const loadPrepStatus = useCallback(async () => {
    try {
      const saved = await AsyncStorage.getItem(getPrepListKey(user?.userId));
      if (saved) setLocalIngredientStatus(JSON.parse(saved));
    } catch (e) {
      console.error('Failed to load prep status', e);
    }
  }, [user?.userId]);

  const savePrepStatus = async (newStatus) => {
    try {
      await AsyncStorage.setItem(getPrepListKey(user?.userId), JSON.stringify(newStatus));
    } catch (e) {
      console.error('Failed to save prep status', e);
    }
  };

  const loadShoppingListForSync = useCallback(async () => {
    try {
      const saved = await AsyncStorage.getItem(getShoppingListKey(user?.userId));
      if (saved) setShoppingList(JSON.parse(saved));
    } catch (e) {
      console.error('Failed to load shopping list for sync', e);
    }
  }, [user?.userId]);

  useEffect(() => {
    loadFavorites();
    loadShoppingListForSync();
    loadPrepStatus();
  }, [loadFavorites, loadShoppingListForSync, loadPrepStatus]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive && hasLoadedRef.current) {
      loadFavorites(true);
      loadShoppingListForSync();
      loadPrepStatus();
    }
  }, [isActive, loadFavorites, loadPrepStatus, loadShoppingListForSync]);

  const recipeCountText = useMemo(() => `${favoriteRecipes.length} công thức`, [favoriteRecipes.length]);
  const mealSetCountText = useMemo(() => `${favoriteMealSets.length} mâm cơm`, [favoriteMealSets.length]);

  const addToShoppingList = async (ingredientName, recipeTitle, qty, unit) => {
    try {
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      const list = saved ? JSON.parse(saved) : [];

      list.push({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        name: ingredientName,
        recipeTitle,
        qty,
        unit,
        checked: false,
      });

      await AsyncStorage.setItem(storageKey, JSON.stringify(list));
      Alert.alert('Thành công', `Đã thêm "${ingredientName}" vào giỏ hàng.`);
    } catch (e) {
      console.error('Failed to add to shopping list', e);
    }
  };

  const toggleLocalIngredient = (recipeId, ingName) => {
    setLocalIngredientStatus((prev) => {
      const recipeStatus = prev[recipeId] || {};
      const nextStatus = {
        ...prev,
        [recipeId]: {
          ...recipeStatus,
          [ingName]: !(recipeStatus[ingName] || false),
        },
      };
      savePrepStatus(nextStatus);
      return nextStatus;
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

  const loadMealSetRecipes = useCallback(async (mealSetId) => {
    const id = Number(mealSetId);
    if (!Number.isInteger(id) || id <= 0 || mealSetRecipesMap[id]) return;

    try {
      setMealSetLoadingMap((current) => ({ ...current, [id]: true }));
      const data = await authRequest(`/api/meal-sets/${id}/recipes`);
      const recipes = Array.isArray(data?.recipes) ? data.recipes : [];
      setMealSetRecipesMap((current) => ({ ...current, [id]: recipes }));
    } catch (error) {
      Alert.alert('Không thể tải món', getFriendlyErrorMessage(error, 'Không thể tải món ăn trong mâm cơm này.'));
    } finally {
      setMealSetLoadingMap((current) => ({ ...current, [id]: false }));
    }
  }, [mealSetRecipesMap]);

  const handleToggleMealSetExpand = async (mealSetId) => {
    const id = Number(mealSetId);
    if (!Number.isInteger(id) || id <= 0) return;

    if (expandedMealSetId === id) {
      setExpandedMealSetId(null);
      return;
    }

    setExpandedMealSetId(id);
    await loadMealSetRecipes(id);
  };

  return (
    <ScreenShell
      role="user"
      activeKey="favorites"
      isGuest={isGuest}
      user={user}
      usageCount={usageCount}
      showBottomNav={!isGuest}
      onLoginPress={onLoginPress}
      onSignupPress={onSignupPress}
      onUpgradePress={onNavigateUpgrade}
      onLogout={onRequestLogout}
      onAchievementPress={onAchievementPress}
      navHandlers={{
        home: onNavigateHome,
        suggest: onNavigateSuggest,
        menu: onNavigateMeal,
        recipes: onNavigateRecipeSubmission,
        upgrade: onNavigateUpgrade,
        shopping: onNavigateShopping,
      }}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <PageHeader
          title="Mục yêu thích"
          subtitle="Xem nhanh công thức và mâm cơm bạn đã lưu."
          style={styles.pageHeader}
        />

        <AppCard style={styles.card}>
          <View style={styles.tabRow}>
            <Pressable
              style={[styles.tabButton, activeTab === 'recipes' && styles.tabButtonActive]}
              onPress={() => setActiveTab('recipes')}
            >
              <Text style={[styles.tabText, activeTab === 'recipes' && styles.tabTextActive]}>Công thức</Text>
              <Text style={[styles.tabCount, activeTab === 'recipes' && styles.tabCountActive]}>
                {recipeCountText}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.tabButton, activeTab === 'mealSets' && styles.tabButtonActive]}
              onPress={() => setActiveTab('mealSets')}
            >
              <Text style={[styles.tabText, activeTab === 'mealSets' && styles.tabTextActive]}>Mâm cơm</Text>
              <Text style={[styles.tabCount, activeTab === 'mealSets' && styles.tabCountActive]}>
                {mealSetCountText}
              </Text>
            </Pressable>
          </View>
        </AppCard>

        {loading ? <LoadingState message="Đang tải mục yêu thích..." style={styles.loadingWrap} /> : null}

        {!loading && activeTab === 'recipes' ? (
          favoriteRecipes.length > 0 ? (
            favoriteRecipes.map((item) => (
              <View key={`fav-recipe-${item.recipe_id}`} style={styles.recipeCardWrapper}>
                <Pressable
                  style={styles.itemCard}
                  onPress={() => onOpenRecipeDetail?.(item.recipe_id)}
                >
                  <Image source={{ uri: item.image_url || FALLBACK_IMAGE }} style={styles.itemImage} />
                  <View style={styles.itemBody}>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                    <Text style={styles.itemMeta}>
                      {Number(item.cooking_time) || 0} phút • {Math.round(Number(item.total_calories) || 0)} kcal
                    </Text>
                    <Text style={styles.itemMeta}>Yêu thích: {Number(item.like_count) || 0}</Text>
                  </View>
                  <View style={styles.itemActions}>
                    <Pressable
                      onPress={() => handleToggleExpand(item, item.recipe_id, 'direct')}
                      style={[
                        styles.shoppingToggleBtn,
                        expandedRecipeId === item.recipe_id && styles.shoppingToggleBtnActive,
                      ]}
                      disabled={fetchingRecipeId === item.recipe_id}
                    >
                      {fetchingRecipeId === item.recipe_id ? (
                        <ActivityIndicator size="small" color={COLORS.primary} />
                      ) : (
                        <MaterialCommunityIcons
                          name={expandedRecipeId === item.recipe_id ? 'chevron-up' : 'format-list-checks'}
                          size={20}
                          color={expandedRecipeId === item.recipe_id ? COLORS.white : COLORS.primary}
                        />
                      )}
                    </Pressable>
                    <Feather name="chevron-right" size={18} color={COLORS.textPlaceholder} />
                  </View>
                </Pressable>
                {expandedRecipeId === item.recipe_id ? renderRecipeIngredients(item) : null}
              </View>
            ))
          ) : (
            <EmptyState
              icon="heart"
              iconSize={26}
              title="Bạn chưa có công thức yêu thích nào."
              style={styles.emptyCard}
            />
          )
        ) : null}

        {!loading && activeTab === 'mealSets' ? (
          favoriteMealSets.length > 0 ? (
            favoriteMealSets.map((item) => (
              <View key={`fav-meal-set-${item.meal_set_id}`} style={styles.mealSetCardWrap}>
                <View style={styles.itemCard}>
                  <Image source={{ uri: item.image_url || FALLBACK_IMAGE }} style={styles.itemImage} />
                  <View style={styles.itemBody}>
                    <Text style={styles.itemTitle}>{item.name || 'Mâm cơm yêu thích'}</Text>
                    <Text style={styles.itemMeta}>
                      {mealTypeLabel(item.meal_type)} • {goalLabel(item.goal_type)}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {Math.round(Number(item.total_calories) || 0)} kcal • {Number(item.recipe_count) || 0} món
                    </Text>
                    <Text style={styles.itemMeta}>Lưu ngày: {formatDate(item.saved_at || item.created_at)}</Text>
                  </View>
                </View>

                <Pressable
                  style={styles.expandButton}
                  onPress={() => handleToggleMealSetExpand(item.meal_set_id)}
                >
                  <Text style={styles.expandButtonText}>
                    {expandedMealSetId === Number(item.meal_set_id) ? 'Ẩn món trong mâm' : 'Xem món trong mâm'}
                  </Text>
                  <Feather
                    name={expandedMealSetId === Number(item.meal_set_id) ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={COLORS.primary}
                  />
                </Pressable>

                {expandedMealSetId === Number(item.meal_set_id) ? (
                  <View style={styles.innerRecipeList}>
                    {mealSetLoadingMap[Number(item.meal_set_id)] ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                      (mealSetRecipesMap[Number(item.meal_set_id)] || []).map((recipe) => (
                        <View
                          key={`meal-set-${item.meal_set_id}-recipe-${recipe.recipe_id}`}
                          style={styles.recipeCardWrapper}
                        >
                          <Pressable
                            style={styles.innerRecipeRow}
                            onPress={() => onOpenRecipeDetail?.(recipe.recipe_id)}
                          >
                            <Image source={{ uri: recipe.image_url || FALLBACK_IMAGE }} style={styles.innerRecipeImage} />
                            <View style={styles.innerRecipeBody}>
                              <Text style={styles.innerRecipeTitle}>{recipe.title}</Text>
                              <Text style={styles.innerRecipeMeta}>
                                {Number(recipe.cooking_time) || 0} phút • {Math.round(Number(recipe.total_calories) || 0)} kcal
                              </Text>
                            </View>
                            <View style={styles.itemActions}>
                              <Pressable
                                onPress={() =>
                                  handleToggleExpand(recipe, `${item.meal_set_id}-${recipe.recipe_id}`, 'mealSet')
                                }
                                style={[
                                  styles.shoppingToggleBtn,
                                  expandedRecipeId === `${item.meal_set_id}-${recipe.recipe_id}` &&
                                    styles.shoppingToggleBtnActive,
                                ]}
                                disabled={fetchingRecipeId === recipe.recipe_id}
                              >
                                {fetchingRecipeId === recipe.recipe_id ? (
                                  <ActivityIndicator size="small" color={COLORS.primary} />
                                ) : (
                                  <MaterialCommunityIcons
                                    name={
                                      expandedRecipeId === `${item.meal_set_id}-${recipe.recipe_id}`
                                        ? 'chevron-up'
                                        : 'format-list-checks'
                                    }
                                    size={18}
                                    color={
                                      expandedRecipeId === `${item.meal_set_id}-${recipe.recipe_id}`
                                        ? COLORS.white
                                        : COLORS.primary
                                    }
                                  />
                                )}
                              </Pressable>
                              <Feather name="chevron-right" size={16} color={COLORS.textPlaceholder} />
                            </View>
                          </Pressable>
                          {expandedRecipeId === `${item.meal_set_id}-${recipe.recipe_id}`
                            ? renderRecipeIngredients(recipe)
                            : null}
                        </View>
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            ))
          ) : (
            <EmptyState
              icon="silverware-fork-knife"
              iconFamily={MaterialCommunityIcons}
              iconSize={26}
              title="Bạn chưa có mâm cơm yêu thích nào."
              style={styles.emptyCard}
            />
          )
        ) : null}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
    paddingBottom: 28,
  },
  pageHeader: {
    marginBottom: 4,
  },
  card: {
    gap: 10,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  tabButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.divider,
    backgroundColor: COLORS.background,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 3,
  },
  tabButtonActive: {
    borderColor: COLORS.primaryBorderStrong,
    backgroundColor: COLORS.primarySoft,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.primaryDeep,
  },
  tabCount: {
    fontSize: 12,
    color: COLORS.textPlaceholder,
  },
  tabCountActive: {
    color: COLORS.primaryDark,
  },
  loadingWrap: {
    paddingVertical: 20,
  },
  itemCard: {
    backgroundColor: COLORS.surface,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mealSetCardWrap: {
    backgroundColor: COLORS.surface,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: COLORS.divider,
    overflow: 'hidden',
  },
  itemImage: {
    width: 82,
    height: 82,
    borderRadius: THEME.radius.sm,
    backgroundColor: COLORS.divider,
  },
  itemBody: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  itemMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  expandButton: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primarySoft,
  },
  expandButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  innerRecipeList: {
    borderTopWidth: 1,
    borderTopColor: COLORS.primaryTint,
    backgroundColor: COLORS.surface,
    padding: 10,
    gap: 8,
  },
  innerRecipeRow: {
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: COLORS.divider,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  innerRecipeImage: {
    width: 52,
    height: 52,
    borderRadius: THEME.radius.xs,
    backgroundColor: COLORS.divider,
  },
  innerRecipeBody: {
    flex: 1,
  },
  innerRecipeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  innerRecipeMeta: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: COLORS.divider,
    paddingVertical: 24,
  },
  recipeCardWrapper: {
    backgroundColor: COLORS.surface,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: COLORS.divider,
    overflow: 'hidden',
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shoppingToggleBtn: {
    width: 34,
    height: 34,
    borderRadius: THEME.radius.xs,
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
});
