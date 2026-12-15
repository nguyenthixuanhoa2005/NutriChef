import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Keyboard,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { authRequest, request, uploadFormData } from '../services/client';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import {
  COLORS,
  EmptyState,
  FilterChips,
  ScreenShell,
  SearchBar,
  StatusBadge,
  THEME,
  useUnifiedChrome,
} from '../root';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SPOTLIGHT_CARD_WIDTH = Math.min(310, Math.round(SCREEN_WIDTH * 0.78));
const SPOTLIGHT_CARD_GAP = 12;
const PAGE_SIZE = 10;
const MAX_FREE_USAGE = 3;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const FALLBACK_RECIPE_IMAGE =
  'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950737/app-goi-y/recipes/seed_restaurantFallback.jpg';

const formatNumber = (value) => new Intl.NumberFormat('vi-VN').format(Number(value) || 0);

const normalizeSearchText = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();

const getDifficultyLabel = (diff) => {
  if (!diff) return '';
  const normalized = String(diff).trim().toUpperCase();
  if (normalized === 'EASY') return 'Dễ';
  if (normalized === 'MEDIUM') return 'Vừa';
  if (normalized === 'HARD') return 'Khó';
  return '';
};

const getDishCategoryLabel = (dishType) => {
  const normalized = String(dishType || '').trim().toUpperCase();
  if (normalized === 'MAIN_DISH') return 'Món chính';
  if (normalized === 'SIDE_DISH' || normalized === 'SOUP' || normalized === 'APPETIZER') {
    return 'Món phụ';
  }
  if (normalized === 'DESSERT' || normalized === 'DRINK') return 'Tráng miệng';
  return 'Công thức';
};

const DISH_FILTER_CHIPS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'QUICK', label: 'Nấu nhanh ≤20p' },
  { key: 'MAIN_DISH', label: 'Món chính' },
  { key: 'SIDE_DISH', label: 'Món phụ' },
  { key: 'DESSERT', label: 'Tráng miệng' },
];

const mapRecipeRow = (row, isGuest, favoriteIds) => {
  const id = Number(row.recipe_id);
  return {
    id,
    title: row.title,
    description: row.description || '',
    author: row.author_name || 'NutriChef',
    timeLabel: `${Number(row.cooking_time) || 0} phút`,
    shortTimeLabel: `${Number(row.cooking_time) || 0}p`,
    cookingTime: Number(row.cooking_time) || 0,
    views: formatNumber(row.rating_count),
    likes: formatNumber(row.like_count),
    likeCount: Number(row.like_count) || 0,
    ratingCount: Number(row.rating_count) || 0,
    rating: Number(row.avg_rating || 0).toFixed(1),
    rawRating: Number(row.avg_rating) || 0,
    premium: Boolean(isGuest),
    image: row.image_url || FALLBACK_RECIPE_IMAGE,
    isFavorite: !isGuest && Boolean(favoriteIds?.has(id)),
    dishType: row.dish_type,
    categoryLabel: getDishCategoryLabel(row.dish_type),
    difficulty: row.difficulty,
    difficultyLabel: getDifficultyLabel(row.difficulty),
    totalCalories: Math.round(Number(row.total_calories) || 0),
    recommendReason: row.recommend_reason || '',
  };
};

const SkeletonHomeView = () => {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.95, duration: 750, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: USE_NATIVE_DRIVER }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View style={[styles.skeletonWrap, { opacity: pulse }]}>
      <View style={styles.skeletonBanner} />
      <View style={styles.skeletonGridRow}>
        {[0, 1].map((idx) => (
          <View key={`sk-top-${idx}`} style={styles.skeletonCard}>
            <View style={styles.skeletonCardImg} />
            <View style={styles.skeletonCardLineLong} />
            <View style={styles.skeletonCardLineShort} />
          </View>
        ))}
      </View>
      <View style={styles.skeletonGridRow}>
        {[0, 1].map((idx) => (
          <View key={`sk-bot-${idx}`} style={styles.skeletonCard}>
            <View style={styles.skeletonCardImg} />
            <View style={styles.skeletonCardLineLong} />
            <View style={styles.skeletonCardLineShort} />
          </View>
        ))}
      </View>
    </Animated.View>
  );
};

const SpotlightCard = ({
  recipe,
  isGuest,
  onProtectedAction,
  onViewDetail,
  onToggleFavorite,
  onShare,
  onQuickActions,
  favoritePending,
}) => {
  const guardPress = () => {
    if (isGuest) {
      onProtectedAction?.();
      return false;
    }
    return true;
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.spotlightCard,
        pressed && styles.cardPressed,
      ]}
      onPress={() => {
        if (!guardPress()) return;
        onViewDetail?.(recipe.id);
      }}
      onLongPress={() => onQuickActions?.(recipe)}
      delayLongPress={320}
    >
      <View style={styles.spotlightImageWrap}>
        <Image source={{ uri: recipe.image }} style={styles.spotlightImage} />
        <View style={styles.spotlightTopOverlay}>
          <View style={styles.spotlightRatingFloat}>
            <MaterialCommunityIcons name="star" size={13} color={COLORS.warningBright} />
            <Text style={styles.spotlightRatingText}>{recipe.rating}</Text>
            {recipe.ratingCount > 0 ? (
              <Text style={styles.spotlightRatingCount}>({recipe.views})</Text>
            ) : null}
          </View>

          <View style={styles.spotlightTopActions}>
            <Pressable
              style={[styles.floatingIconBtn, recipe.isFavorite && styles.floatingIconBtnFav]}
              onPress={(e) => {
                e.stopPropagation();
                if (!guardPress()) return;
                onToggleFavorite?.(recipe.id);
              }}
              disabled={favoritePending}
              hitSlop={6}
            >
              <Feather
                name="heart"
                size={15}
                color={recipe.isFavorite ? COLORS.white : COLORS.textHeading}
              />
            </Pressable>
            <Pressable
              style={styles.floatingIconBtn}
              onPress={(e) => {
                e.stopPropagation();
                onShare?.(recipe);
              }}
              hitSlop={6}
            >
              <Feather name="share-2" size={15} color={COLORS.textHeading} />
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.spotlightBody}>
        <View style={styles.spotlightMetaRow}>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryBadgeText}>{recipe.categoryLabel}</Text>
          </View>
          <View style={styles.metaInlineItem}>
            <MaterialCommunityIcons name="clock-outline" size={13} color={COLORS.textMuted} />
            <Text style={styles.metaInlineText}>{recipe.timeLabel}</Text>
          </View>
          {recipe.totalCalories > 0 ? (
            <View style={styles.metaInlineItem}>
              <MaterialCommunityIcons name="fire" size={13} color={COLORS.primary} />
              <Text style={styles.metaInlineText}>{recipe.totalCalories} kcal</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.spotlightTitle} numberOfLines={2}>
          {recipe.title}
        </Text>

        <View style={styles.spotlightFooter}>
          <View style={styles.authorPill}>
            <MaterialCommunityIcons name="account-circle-outline" size={15} color={COLORS.textMuted} />
            <Text style={styles.spotlightAuthor} numberOfLines={1}>
              {recipe.author}
            </Text>
          </View>

          <View style={styles.viewRecipePill}>
            <Text style={styles.viewRecipePillText}>Xem món</Text>
            <Feather name="arrow-right" size={13} color={COLORS.white} />
          </View>
        </View>
      </View>
    </Pressable>
  );
};

const RecipeCard = ({
  recipe,
  isGuest,
  onProtectedAction,
  onViewDetail,
  onToggleFavorite,
  onShare,
  onQuickActions,
  favoritePending,
}) => {
  const guardPress = () => {
    if (isGuest) {
      onProtectedAction?.();
      return false;
    }
    return true;
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.gridCard, pressed && styles.cardPressed]}
      onPress={() => {
        if (!guardPress()) return;
        onViewDetail?.(recipe.id);
      }}
      onLongPress={() => onQuickActions?.(recipe)}
      delayLongPress={320}
    >
      <View style={styles.gridImageWrap}>
        <Image source={{ uri: recipe.image }} style={styles.gridImage} />

        <View style={styles.gridTopBar}>
          <View style={styles.gridRatingBadge}>
            <MaterialCommunityIcons name="star" size={13} color={COLORS.warningBright} />
            <Text style={styles.gridRatingText}>{recipe.rating}</Text>
          </View>

          <Pressable
            style={[styles.gridFavBtn, recipe.isFavorite && styles.gridFavBtnActive]}
            onPress={(e) => {
              e.stopPropagation();
              if (!guardPress()) return;
              onToggleFavorite?.(recipe.id);
            }}
            disabled={favoritePending}
            hitSlop={6}
          >
            <Feather
              name="heart"
              size={15}
              color={recipe.isFavorite ? COLORS.white : COLORS.textHeading}
            />
          </Pressable>
        </View>

        {recipe.difficultyLabel ? (
          <View style={styles.gridDiffBadge}>
            <Text style={styles.gridDiffText}>{recipe.difficultyLabel}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.gridBody}>
        <View style={styles.gridMetaRow}>
          <View style={styles.gridMetaChip}>
            <MaterialCommunityIcons name="clock-outline" size={12} color={COLORS.primaryDark} />
            <Text style={styles.gridMetaChipText}>{recipe.shortTimeLabel}</Text>
          </View>
          {recipe.totalCalories > 0 ? (
            <View style={[styles.gridMetaChip, styles.gridMetaChipNeutral]}>
              <Text style={styles.gridMetaChipNeutralText}>{recipe.totalCalories} kcal</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.gridTitle} numberOfLines={2}>
          {recipe.title}
        </Text>

        <View style={styles.gridFooter}>
          <View style={styles.gridAuthorWrap}>
            <MaterialCommunityIcons name="account-circle-outline" size={14} color={COLORS.textPlaceholder} />
            <Text style={styles.gridAuthorText} numberOfLines={1}>
              {recipe.author}
            </Text>
          </View>

          <Pressable
            style={styles.gridShareBtn}
            onPress={(e) => {
              e.stopPropagation();
              onShare?.(recipe);
            }}
            hitSlop={6}
          >
            <Feather name="share-2" size={13} color={COLORS.textMuted} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
};

export default function HomeScreen({
  onLoginPress,
  onSignupPress,
  onRequestLogout,
  onNavigateSuggest,
  onNavigateMeal,
  onNavigateRecipeSubmission,
  onNavigateFavorites,
  onNavigateUpgrade,
  onNavigateShopping,
  onNavigateMealPlan,
  onOpenRecipeDetail,
  onAchievementPress,
  isGuest,
  user,
  usageCount = 0,
  isActive = true,
}) {
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [detectingDish, setDetectingDish] = useState(false);
  const [dishScanResult, setDishScanResult] = useState(null);
  const [selectedDishFilter, setSelectedDishFilter] = useState('ALL');
  const [spotlightRecipes, setSpotlightRecipes] = useState([]);
  const [collabRecipes, setCollabRecipes] = useState([]);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const spotlightListRef = useRef(null);
  const { setPagerSwipeLocked } = useUnifiedChrome();
  const [gridRecipes, setGridRecipes] = useState([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalRecipes, setTotalRecipes] = useState(0);
  const [favoritePendingId, setFavoritePendingId] = useState(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const flatListRef = useRef(null);
  const favoriteIdsRef = useRef(new Set());
  const spotlightRecipesRef = useRef([]);
  const loadingMoreRef = useRef(false);
  const requestSeqRef = useRef(0);
  const wasActiveRef = useRef(isActive);
  const mountedRef = useRef(true);

  useEffect(() => () => {
    mountedRef.current = false;
  }, []);

  const isPremiumUser = Boolean(
    user?.premium && (!user.premium.expiryDate || new Date(user.premium.expiryDate) > new Date())
  );
  const remainingAiQuota = Math.max(0, MAX_FREE_USAGE - (Number(usageCount) || 0));

  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === debouncedSearch) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 350);

    return () => clearTimeout(timer);
  }, [debouncedSearch, searchText]);

  const loadFavoriteIds = useCallback(async () => {
    if (isGuest) {
      favoriteIdsRef.current = new Set();
      return favoriteIdsRef.current;
    }

    try {
      const favoriteData = await authRequest('/api/recipes/favorites');
      const favoriteRows = Array.isArray(favoriteData?.recipes) ? favoriteData.recipes : [];
      favoriteIdsRef.current = new Set(favoriteRows.map((row) => Number(row.recipe_id)));
    } catch {
      // Keep prior set or empty set cleanly on non-fatal fetch error.
    }
    return favoriteIdsRef.current;
  }, [isGuest]);

  const fetchRecipesPage = useCallback(
    async ({ pageToLoad = 1, append = false, isPullRefresh = false } = {}) => {
      if (append && loadingMoreRef.current) {
        return;
      }

      const seq = append ? requestSeqRef.current : ++requestSeqRef.current;

      try {
        if (append) {
          loadingMoreRef.current = true;
          setLoadingMore(true);
        } else if (isPullRefresh) {
          setRefreshing(true);
        } else {
          setLoadingInitial(true);
        }

        const isLegacyFilterNeeded = selectedDishFilter === 'QUICK' || Boolean(debouncedSearch);
        const params = new URLSearchParams({
          page: String(pageToLoad),
          limit: String(PAGE_SIZE),
        });
        if (selectedDishFilter && selectedDishFilter !== 'ALL') {
          params.set('dishType', selectedDishFilter);
        }
        if (debouncedSearch) {
          params.set('search', debouncedSearch);
        }

        const [favIds, rawResponse, collabResponse] = await Promise.all([
          pageToLoad === 1 ? loadFavoriteIds() : Promise.resolve(favoriteIdsRef.current),
          request(`/api/recipes/trending?${params.toString()}`),
          !isGuest && pageToLoad === 1 && !debouncedSearch && selectedDishFilter === 'ALL'
            ? authRequest('/api/recipes/collaborative?limit=8').catch(() => null)
            : Promise.resolve(null),
        ]);

        if (seq !== requestSeqRef.current || !mountedRef.current) {
          return;
        }

        let data = rawResponse;
        const hasServerPagination = Boolean(data?.pagination);

        // Fallback compatibility if backend-api has not been restarted yet with new pagination/filter code.
        if (!hasServerPagination && pageToLoad === 1 && isLegacyFilterNeeded) {
          const fallbackParams = new URLSearchParams({ limit: '50' });
          if (selectedDishFilter !== 'ALL' && selectedDishFilter !== 'QUICK') {
            fallbackParams.set('dishType', selectedDishFilter);
          }
          data = await request(`/api/recipes/trending?${fallbackParams.toString()}`);
          if (seq !== requestSeqRef.current || !mountedRef.current) {
            return;
          }
        }

        const rows = Array.isArray(data?.recipes) ? data.recipes : [];
        let mapped = rows.map((row) => mapRecipeRow(row, isGuest, favIds));

        if (pageToLoad === 1) {
          if (isGuest || debouncedSearch || selectedDishFilter !== 'ALL') {
            setCollabRecipes([]);
          } else if (collabResponse) {
            const collabRows = Array.isArray(collabResponse?.recipes) ? collabResponse.recipes : [];
            setCollabRecipes(collabRows.map((row) => mapRecipeRow(row, isGuest, favIds)));
          }
        }

        if (!hasServerPagination) {
          if (selectedDishFilter === 'QUICK') {
            mapped = mapped.filter((item) => item.cookingTime > 0 && item.cookingTime <= 20);
          }
          if (debouncedSearch) {
            const q = normalizeSearchText(debouncedSearch);
            mapped = mapped.filter(
              (item) =>
                normalizeSearchText(item.title).includes(q) ||
                normalizeSearchText(item.author).includes(q)
            );
          }
        }

        const pagination = data?.pagination || {};
        const nextHasMore =
          typeof pagination.hasMore === 'boolean' ? pagination.hasMore : false;
        const reportedTotal = Number(pagination.total);

        setCurrentPage(pageToLoad);
        setHasMore(nextHasMore);
        setTotalRecipes(Number.isFinite(reportedTotal) ? reportedTotal : mapped.length);

        const shouldSplitSpotlight =
          pageToLoad === 1 &&
          !debouncedSearch &&
          selectedDishFilter === 'ALL' &&
          mapped.length > 4;

        if (!append) {
          if (shouldSplitSpotlight) {
            const topFour = mapped.slice(0, 4);
            spotlightRecipesRef.current = topFour;
            setSpotlightRecipes(topFour);
            setGridRecipes(mapped.slice(4));
          } else {
            spotlightRecipesRef.current = [];
            setSpotlightRecipes([]);
            setGridRecipes(mapped);
          }
          return;
        }

        setGridRecipes((prev) => {
          const seenIds = new Set([
            ...spotlightRecipesRef.current.map((item) => item.id),
            ...prev.map((item) => item.id),
          ]);
          const uniqueNext = mapped.filter((item) => !seenIds.has(item.id));
          return [...prev, ...uniqueNext];
        });
      } catch (error) {
        if (mountedRef.current && seq === requestSeqRef.current && !append) {
          Alert.alert(
            'Không thể tải dữ liệu',
            getFriendlyErrorMessage(error, 'Không thể tải danh sách công thức. Vui lòng thử lại.')
          );
          if (!isPullRefresh) {
            spotlightRecipesRef.current = [];
            setSpotlightRecipes([]);
            setGridRecipes([]);
            setHasMore(false);
          }
        }
      } finally {
        if (append) {
          loadingMoreRef.current = false;
          if (mountedRef.current) {
            setLoadingMore(false);
          }
        } else if (mountedRef.current && seq === requestSeqRef.current) {
          setRefreshing(false);
          setLoadingInitial(false);
        }
      }
    },
    [debouncedSearch, isGuest, loadFavoriteIds, selectedDishFilter]
  );

  useEffect(() => {
    fetchRecipesPage({ pageToLoad: 1, append: false, isPullRefresh: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, selectedDishFilter, isGuest]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (!isActive || wasActive || isGuest) {
      return undefined;
    }

    let cancelled = false;
    loadFavoriteIds().then((nextFavIds) => {
      if (cancelled || !(nextFavIds instanceof Set)) {
        return;
      }
      setSpotlightRecipes((prev) =>
        prev.map((item) => ({ ...item, isFavorite: nextFavIds.has(item.id) }))
      );
      setCollabRecipes((prev) =>
        prev.map((item) => ({ ...item, isFavorite: nextFavIds.has(item.id) }))
      );
      setGridRecipes((prev) =>
        prev.map((item) => ({ ...item, isFavorite: nextFavIds.has(item.id) }))
      );
    });

    return () => {
      cancelled = true;
    };
  }, [isActive, isGuest, loadFavoriteIds]);

  const handleRefresh = useCallback(() => {
    fetchRecipesPage({ pageToLoad: 1, append: false, isPullRefresh: true });
  }, [fetchRecipesPage]);

  const handleLoadMore = useCallback(() => {
    if (
      loadingInitial ||
      refreshing ||
      loadingMoreRef.current ||
      !hasMore ||
      gridRecipes.length === 0
    ) {
      return;
    }

    fetchRecipesPage({ pageToLoad: currentPage + 1, append: true });
  }, [currentPage, fetchRecipesPage, gridRecipes.length, hasMore, loadingInitial, refreshing]);

  const promptLogin = useCallback(() => {
    Alert.alert('Yêu cầu đăng nhập', 'Vui lòng đăng nhập để sử dụng đầy đủ tính năng.', [
      { text: 'Để sau', style: 'cancel' },
      { text: 'Đăng nhập', onPress: () => onLoginPress?.() },
    ]);
  }, [onLoginPress]);

  const handleProtectedAction = useCallback(() => {
    if (isGuest) {
      promptLogin();
    }
  }, [isGuest, promptLogin]);

  const handleSearchTextChange = useCallback((nextText) => {
    setSearchText(nextText);
    if (!String(nextText || '').trim()) {
      setDishScanResult(null);
    }
  }, []);

  const buildDishFilePayload = useCallback(async (asset) => {
    const fallbackName = 'dish.jpg';
    const fallbackType = 'image/jpeg';

    if (Platform.OS === 'web') {
      if (asset?.file) {
        return {
          file: asset.file,
          name: asset.fileName || asset.file.name || fallbackName,
        };
      }
      if (asset?.uri) {
        const blobResponse = await fetch(asset.uri);
        const blob = await blobResponse.blob();
        const fileType = asset.mimeType || blob.type || fallbackType;
        const fileName = asset.fileName || fallbackName;
        return {
          file: new File([blob], fileName, { type: fileType }),
          name: fileName,
        };
      }
      return null;
    }

    if (!asset?.uri) {
      return null;
    }

    return {
      uri: asset.uri,
      name: asset.fileName || fallbackName,
      type: asset.mimeType || fallbackType,
    };
  }, []);

  const detectDishFromAsset = useCallback(async (asset) => {
    if (!asset?.uri && !asset?.file) {
      return;
    }

    setDetectingDish(true);
    try {
      const formData = new FormData();
      const filePayload = await buildDishFilePayload(asset);
      if (!filePayload) {
        throw new Error('Không thể đọc ảnh đã chọn.');
      }

      if (Platform.OS === 'web') {
        formData.append('file', filePayload.file, filePayload.name);
      } else {
        formData.append('file', filePayload);
      }

      let { ok, status, data } = await uploadFormData('/api/ai/detect-dish', formData);
      if (!ok && status === 404) {
        const directRes = await fetch('https://nutrichef-ai-service.onrender.com/detect/dish', {
          method: 'POST',
          body: formData,
        });
        const directData = await directRes.json().catch(() => ({}));
        ok = directRes.ok;
        data = directData;
      }
      if (!mountedRef.current) {
        return;
      }

      const detectedDish = String(data?.detected_dish || '').trim();
      if (ok && detectedDish) {
        setDishScanResult({
          detected_dish: detectedDish,
          confidence: Number(data?.confidence || 0),
          recipe_id: data?.recipe_id ?? null,
          top_predictions: Array.isArray(data?.top_predictions) ? data.top_predictions : [],
        });
        setSelectedDishFilter('ALL');
        setSearchText(detectedDish);
        setDebouncedSearch(detectedDish);
        return;
      }

      Alert.alert(
        'Chưa nhận diện được món ăn',
        getFriendlyErrorMessage(
          { message: data?.error || data?.message || '' },
          'AI chưa nhận diện được món ăn trong ảnh. Hãy thử ảnh rõ hơn.'
        )
      );
    } catch (error) {
      if (mountedRef.current) {
        Alert.alert(
          'Lỗi nhận diện món ăn',
          getFriendlyErrorMessage(error, 'Không thể kết nối AI lúc này. Vui lòng thử lại sau.')
        );
      }
    } finally {
      if (mountedRef.current) {
        setDetectingDish(false);
      }
    }
  }, [buildDishFilePayload]);

  const pickDishImageFromLibrary = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Cần quyền', 'Vui lòng cấp quyền truy cập thư viện ảnh để tìm món ăn.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.75,
    });

    if (!result.canceled && result.assets?.[0]) {
      detectDishFromAsset(result.assets[0]);
    }
  }, [detectDishFromAsset]);

  const takeDishPhotoWithCamera = useCallback(async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Cần quyền', 'Vui lòng cấp quyền Camera để chụp ảnh món ăn.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.75,
    });

    if (!result.canceled && result.assets?.[0]) {
      detectDishFromAsset(result.assets[0]);
    }
  }, [detectDishFromAsset]);

  const handleSearchCameraPress = useCallback(() => {
    if (detectingDish) {
      return;
    }
    if (isGuest) {
      Keyboard.dismiss();
      promptLogin();
      return;
    }
    if (Platform.OS === 'web') {
      pickDishImageFromLibrary();
      return;
    }
    Alert.alert(
      'Tìm món ăn bằng hình ảnh',
      'Chọn ảnh món ăn để AI nhận diện tên món và tìm công thức.',
      [
        { text: 'Chụp ảnh', onPress: takeDishPhotoWithCamera },
        { text: 'Chọn từ thư viện', onPress: pickDishImageFromLibrary },
        { text: 'Hủy', style: 'cancel' },
      ]
    );
  }, [detectingDish, isGuest, pickDishImageFromLibrary, promptLogin, takeDishPhotoWithCamera]);

  const handleQuickAction = useCallback(
    (callback) => {
      if (isGuest) {
        promptLogin();
        return;
      }
      callback?.();
    },
    [isGuest, promptLogin]
  );

  const handleShareRecipe = useCallback(async (recipe) => {
    if (!recipe) return;
    try {
      const shareUrl = `https://nutrichef.app/recipes/${recipe.id}`;
      await Share.share({
        title: recipe.title,
        message: `Cùng xem công thức ${recipe.title} trên NutriChef: ${shareUrl}`,
        url: shareUrl,
      });
    } catch (error) {
      Alert.alert(
        'Không thể chia sẻ',
        getFriendlyErrorMessage(error, 'Không thể chia sẻ công thức này.')
      );
    }
  }, []);

  const handleToggleFavorite = useCallback(
    async (recipeId) => {
      if (!recipeId || isGuest) return;
      const target =
        gridRecipes.find((item) => item.id === recipeId) ||
        spotlightRecipes.find((item) => item.id === recipeId) ||
        collabRecipes.find((item) => item.id === recipeId);
      if (!target) return;

      try {
        setFavoritePendingId(recipeId);
        const method = target.isFavorite ? 'DELETE' : 'POST';
        const response = await authRequest(`/api/recipes/${recipeId}/favorite`, { method });
        const nextFavorite = Boolean(response?.isFavorite);
        const nextLikeCount = Number(response?.likeCount);

        if (nextFavorite) {
          favoriteIdsRef.current.add(recipeId);
        } else {
          favoriteIdsRef.current.delete(recipeId);
        }

        const applyUpdate = (list) =>
          list.map((item) => {
            if (item.id !== recipeId) return item;
            const updatedLikes = Number.isFinite(nextLikeCount) ? nextLikeCount : item.likeCount;
            return {
              ...item,
              isFavorite: nextFavorite,
              likeCount: updatedLikes,
              likes: formatNumber(updatedLikes),
            };
          });

        setGridRecipes(applyUpdate);
        setSpotlightRecipes(applyUpdate);
        setCollabRecipes(applyUpdate);
      } catch (error) {
        Alert.alert(
          'Thông báo',
          getFriendlyErrorMessage(error, 'Không thể cập nhật trạng thái yêu thích.')
        );
      } finally {
        setFavoritePendingId(null);
      }
    },
    [gridRecipes, isGuest, spotlightRecipes]
  );

  const handleOpenQuickActions = useCallback(
    (recipe) => {
      if (!recipe) return;
      if (isGuest) {
        Alert.alert(
          recipe.title,
          `${recipe.categoryLabel} · ${recipe.timeLabel}`,
          [
            { text: 'Đăng nhập để xem', onPress: () => onLoginPress?.() },
            { text: 'Chia sẻ', onPress: () => handleShareRecipe(recipe) },
            { text: 'Đóng', style: 'cancel' },
          ]
        );
        return;
      }

      Alert.alert(
        recipe.title,
        `${recipe.categoryLabel} · ${recipe.timeLabel} · ★ ${recipe.rating}`,
        [
          { text: 'Xem chi tiết & nấu', onPress: () => onOpenRecipeDetail?.(recipe.id) },
          {
            text: recipe.isFavorite ? 'Bỏ khỏi yêu thích' : 'Lưu vào yêu thích',
            onPress: () => handleToggleFavorite(recipe.id),
          },
          { text: 'Chia sẻ món', onPress: () => handleShareRecipe(recipe) },
          { text: 'Đóng', style: 'cancel' },
        ]
      );
    },
    [handleShareRecipe, handleToggleFavorite, isGuest, onLoginPress, onOpenRecipeDetail]
  );

  const firstName =
    user?.fullName?.trim().split(' ').slice(-1)[0] ||
    user?.full_name?.trim().split(' ').slice(-1)[0] ||
    'bạn';

  useEffect(() => {
    return () => {
      setPagerSwipeLocked?.(false);
    };
  }, [setPagerSwipeLocked]);

  const goToSpotlightIndex = useCallback(
    (nextIdx) => {
      if (!spotlightRecipes.length) return;
      const clamped = Math.max(0, Math.min(nextIdx, spotlightRecipes.length - 1));
      setSpotlightIndex(clamped);
      const step = SPOTLIGHT_CARD_WIDTH + SPOTLIGHT_CARD_GAP;
      spotlightListRef.current?.scrollToOffset({ offset: clamped * step, animated: true });
    },
    [spotlightRecipes.length]
  );

  const loadedCount = spotlightRecipes.length + gridRecipes.length;
  const displayTotal = Math.max(totalRecipes, loadedCount);

  return (
    <ScreenShell
      role="user"
      activeKey="home"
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
        suggest: onNavigateSuggest,
        menu: onNavigateMeal,
        recipes: onNavigateRecipeSubmission,
        favorites: onNavigateFavorites,
        upgrade: onNavigateUpgrade,
        shopping: onNavigateShopping,
      }}
    >
      <View style={styles.rootWrap}>
        <FlatList
          ref={flatListRef}
          data={loadingInitial ? [] : gridRecipes}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.35}
          scrollEventThrottle={100}
          onScroll={(event) => {
            const y = event.nativeEvent.contentOffset.y;
            if (y > 420 && !showScrollTop) {
              setShowScrollTop(true);
            } else if (y <= 420 && showScrollTop) {
              setShowScrollTop(false);
            }
          }}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <View style={styles.welcomeRow}>
                <View style={styles.welcomeTextWrap}>
                  <Text style={styles.greetingText}>Chào {firstName},</Text>
                  {user?.equippedTitle ? (
                    <StatusBadge
                      tone="primary"
                      size="sm"
                      label={user.equippedTitle}
                      icon={<MaterialCommunityIcons name="shield-check" size={14} color={COLORS.primary} />}
                      style={styles.titleBadge}
                      textStyle={styles.titleBadgeText}
                    />
                  ) : (
                    <Text style={styles.welcomeSubText}>Hôm nay bạn muốn nấu món gì?</Text>
                  )}
                </View>

                {!isGuest ? (
                  <Pressable
                    style={[styles.quotaPill, isPremiumUser && styles.quotaPillPremium]}
                    onPress={isPremiumUser ? undefined : onNavigateUpgrade}
                    disabled={isPremiumUser}
                  >
                    <MaterialCommunityIcons
                      name={isPremiumUser ? 'crown' : 'auto-fix'}
                      size={15}
                      color={isPremiumUser ? COLORS.warningDark : COLORS.primaryDark}
                    />
                    <Text
                      style={[styles.quotaPillText, isPremiumUser && styles.quotaPillPremiumText]}
                      numberOfLines={1}
                    >
                      {isPremiumUser ? 'Chef VIP' : `${remainingAiQuota}/3 lượt AI`}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <SearchBar
                value={searchText}
                onChangeText={handleSearchTextChange}
                placeholder="Tìm món ăn, tên đầu bếp..."
                editable={!isGuest}
                onFocus={() => {
                  if (isGuest) {
                    Keyboard.dismiss();
                    promptLogin();
                  }
                }}
                rightAccessory={(
                  <Pressable
                    onPress={handleSearchCameraPress}
                    disabled={detectingDish}
                    hitSlop={8}
                    style={styles.searchCameraBtn}
                    accessibilityLabel="Tìm món ăn bằng hình ảnh"
                  >
                    {detectingDish ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                      <MaterialCommunityIcons
                        name="camera-outline"
                        size={20}
                        color={COLORS.primaryDark}
                      />
                    )}
                  </Pressable>
                )}
                style={styles.searchBarFloating}
                inputStyle={styles.searchInputPremium}
              />

              {dishScanResult ? (
                <View style={styles.dishScanBanner}>
                  <View style={styles.dishScanHeader}>
                    <View style={styles.dishScanTitleRow}>
                      <MaterialCommunityIcons
                        name="sparkles"
                        size={16}
                        color={COLORS.primaryDark}
                      />
                      <Text style={styles.dishScanTitle} numberOfLines={1}>
                        AI nhận diện: {dishScanResult.detected_dish}
                      </Text>
                      {dishScanResult.confidence > 0 ? (
                        <View style={styles.dishScanConfBadge}>
                          <Text style={styles.dishScanConfText}>
                            {Math.round(dishScanResult.confidence * 100)}%
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.dishScanActions}>
                      {dishScanResult.recipe_id ? (
                        <Pressable
                          onPress={() => onOpenRecipeDetail?.(dishScanResult.recipe_id)}
                          style={styles.dishScanDetailBtn}
                        >
                          <Text style={styles.dishScanDetailText}>Xem món</Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => setDishScanResult(null)}
                        hitSlop={8}
                        style={styles.dishScanCloseBtn}
                      >
                        <Feather name="x" size={15} color={COLORS.textMuted} />
                      </Pressable>
                    </View>
                  </View>

                  {dishScanResult.top_predictions.length > 1 ? (
                    <View style={styles.dishScanChipsRow}>
                      {dishScanResult.top_predictions.slice(1, 4).map((pred, idx) => {
                        const label = String(pred?.name_vi || '').trim();
                        if (!label) {
                          return null;
                        }
                        return (
                          <Pressable
                            key={`${pred?.class_id ?? idx}-${label}`}
                            onPress={() => {
                              setSelectedDishFilter('ALL');
                              setSearchText(label);
                              setDebouncedSearch(label);
                            }}
                            style={styles.dishScanAltChip}
                          >
                            <Text style={styles.dishScanAltChipText} numberOfLines={1}>
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              ) : null}

              <Pressable
                style={({ pressed }) => [styles.heroBannerCard, pressed && styles.cardPressed]}
                onPress={() => handleQuickAction(onNavigateSuggest)}
              >
                <View style={styles.heroBannerIconBox}>
                  <MaterialCommunityIcons name="fridge-outline" size={26} color={COLORS.white} />
                </View>
                <View style={styles.heroBannerTextWrap}>
                  <Text style={styles.heroBannerTitle} numberOfLines={1}>Gợi ý từ tủ lạnh</Text>
                  <Text style={styles.heroBannerSub} numberOfLines={1}>Ảnh, giọng nói hoặc nhập nhanh</Text>
                </View>
                <View style={styles.heroBannerBtn}>
                  <Text style={styles.heroBannerBtnText}>Thử ngay</Text>
                  <Feather name="chevron-right" size={15} color={COLORS.white} />
                </View>
              </Pressable>

              <View style={styles.quickToolsRow}>
                <Pressable
                  style={({ pressed }) => [styles.quickToolCard, pressed && styles.cardPressed]}
                  onPress={() => handleQuickAction(onNavigateMeal)}
                >
                  <View style={[styles.quickToolIcon, { backgroundColor: COLORS.successSoft }]}>
                    <MaterialCommunityIcons name="silverware-variant" size={18} color={COLORS.successDark} />
                  </View>
                  <View style={styles.quickToolTextWrap}>
                    <Text style={styles.quickToolTitle} numberOfLines={1}>Mâm cơm</Text>
                    <Text style={styles.quickToolSub} numberOfLines={1}>Đủ bữa</Text>
                  </View>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.quickToolCard, pressed && styles.cardPressed]}
                  onPress={() => handleQuickAction(onNavigateShopping)}
                >
                  <View style={[styles.quickToolIcon, { backgroundColor: COLORS.infoSoft }]}>
                    <Feather name="shopping-bag" size={17} color={COLORS.infoDark} />
                  </View>
                  <View style={styles.quickToolTextWrap}>
                    <Text style={styles.quickToolTitle} numberOfLines={1}>Đi chợ</Text>
                    <Text style={styles.quickToolSub} numberOfLines={1}>Checklist</Text>
                  </View>
                </Pressable>

                {onNavigateMealPlan ? (
                  <Pressable
                    style={({ pressed }) => [styles.quickToolCard, pressed && styles.cardPressed]}
                    onPress={() => handleQuickAction(onNavigateMealPlan)}
                  >
                    <View style={[styles.quickToolIcon, { backgroundColor: COLORS.primarySoft }]}>
                      <Feather name="calendar" size={17} color={COLORS.primary} />
                    </View>
                    <View style={styles.quickToolTextWrap}>
                      <Text style={styles.quickToolTitle} numberOfLines={1}>Lịch nấu</Text>
                      <Text style={styles.quickToolSub} numberOfLines={1}>Theo tuần</Text>
                    </View>
                  </Pressable>
                ) : null}
              </View>

              {isGuest ? (
                <Pressable style={styles.guestPromptBanner} onPress={() => onLoginPress?.()}>
                  <View style={styles.guestPromptTextWrap}>
                    <Text style={styles.guestPromptTitle}>Đăng nhập để trải nghiệm trọn vẹn</Text>
                    <Text style={styles.guestPromptSub}>
                      Lưu công thức yêu thích, đi chợ & xem hướng dẫn từng bước
                    </Text>
                  </View>
                  <View style={styles.guestPromptBtn}>
                    <Text style={styles.guestPromptBtnText}>Đăng nhập</Text>
                  </View>
                </Pressable>
              ) : null}

              <FilterChips
                options={DISH_FILTER_CHIPS}
                selectedKey={selectedDishFilter}
                onSelect={setSelectedDishFilter}
                style={styles.filterChipsWrap}
                contentContainerStyle={styles.filterChipsContent}
              />

              {!loadingInitial && spotlightRecipes.length > 0 ? (
                <View style={styles.spotlightSection}>
                  <View style={styles.spotlightHeaderRow}>
                    <View style={styles.spotlightTitleRow}>
                      <MaterialCommunityIcons name="fire" size={18} color={COLORS.primary} />
                      <Text style={styles.spotlightHeaderTitle}>Nổi bật tuần này</Text>
                    </View>
                    <View style={styles.spotlightControls}>
                      <Pressable
                        onPress={() => goToSpotlightIndex(spotlightIndex - 1)}
                        disabled={spotlightIndex <= 0}
                        hitSlop={8}
                        style={[
                          styles.spotlightArrowBtn,
                          spotlightIndex <= 0 && styles.spotlightArrowBtnDisabled,
                        ]}
                      >
                        <Feather
                          name="chevron-left"
                          size={16}
                          color={spotlightIndex <= 0 ? COLORS.textPlaceholder : COLORS.primaryDark}
                        />
                      </Pressable>
                      <Text style={styles.spotlightCounter}>
                        {Math.min(spotlightIndex + 1, spotlightRecipes.length)}/{spotlightRecipes.length}
                      </Text>
                      <Pressable
                        onPress={() => goToSpotlightIndex(spotlightIndex + 1)}
                        disabled={spotlightIndex >= spotlightRecipes.length - 1}
                        hitSlop={8}
                        style={[
                          styles.spotlightArrowBtn,
                          spotlightIndex >= spotlightRecipes.length - 1 && styles.spotlightArrowBtnDisabled,
                        ]}
                      >
                        <Feather
                          name="chevron-right"
                          size={16}
                          color={
                            spotlightIndex >= spotlightRecipes.length - 1
                              ? COLORS.textPlaceholder
                              : COLORS.primaryDark
                          }
                        />
                      </Pressable>
                    </View>
                  </View>

                  <FlatList
                    ref={spotlightListRef}
                    data={spotlightRecipes}
                    keyExtractor={(item) => `spotlight-${item.id}`}
                    horizontal
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={SPOTLIGHT_CARD_WIDTH + SPOTLIGHT_CARD_GAP}
                    snapToAlignment="start"
                    decelerationRate="fast"
                    onTouchStart={() => setPagerSwipeLocked?.(true)}
                    onTouchEnd={() => setPagerSwipeLocked?.(false)}
                    onTouchCancel={() => setPagerSwipeLocked?.(false)}
                    onScrollBeginDrag={() => setPagerSwipeLocked?.(true)}
                    onScrollEndDrag={() => setPagerSwipeLocked?.(false)}
                    onMomentumScrollEnd={(e) => {
                      setPagerSwipeLocked?.(false);
                      const step = SPOTLIGHT_CARD_WIDTH + SPOTLIGHT_CARD_GAP;
                      const x = e.nativeEvent?.contentOffset?.x || 0;
                      const idx = Math.max(0, Math.min(Math.round(x / step), spotlightRecipes.length - 1));
                      setSpotlightIndex(idx);
                    }}
                    contentContainerStyle={styles.spotlightCarouselContent}
                    ItemSeparatorComponent={() => <View style={styles.spotlightGap} />}
                    renderItem={({ item }) => (
                      <SpotlightCard
                        recipe={item}
                        isGuest={isGuest}
                        onProtectedAction={handleProtectedAction}
                        onViewDetail={onOpenRecipeDetail}
                        onToggleFavorite={handleToggleFavorite}
                        onShare={handleShareRecipe}
                        onQuickActions={handleOpenQuickActions}
                        favoritePending={favoritePendingId === item.id}
                      />
                    )}
                  />

                  {spotlightRecipes.length > 1 ? (
                    <View style={styles.spotlightDotsRow}>
                      {spotlightRecipes.map((item, idx) => (
                        <Pressable
                          key={`dot-${item.id}`}
                          onPress={() => goToSpotlightIndex(idx)}
                          hitSlop={6}
                          style={[
                            styles.spotlightDot,
                            idx === spotlightIndex && styles.spotlightDotActive,
                          ]}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {!loadingInitial && !isGuest && !debouncedSearch && selectedDishFilter === 'ALL' && collabRecipes.length > 0 ? (
                <View style={styles.collabSection}>
                  <View style={styles.spotlightHeaderRow}>
                    <View style={styles.spotlightTitleRow}>
                      <MaterialCommunityIcons name="account-group-outline" size={18} color={COLORS.primary} />
                      <Text style={styles.spotlightHeaderTitle}>Gu giống bạn cũng thích</Text>
                    </View>
                  </View>

                  <FlatList
                    data={collabRecipes}
                    keyExtractor={(item) => `collab-${item.id}`}
                    horizontal
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    onTouchStart={() => setPagerSwipeLocked?.(true)}
                    onTouchEnd={() => setPagerSwipeLocked?.(false)}
                    onTouchCancel={() => setPagerSwipeLocked?.(false)}
                    onScrollBeginDrag={() => setPagerSwipeLocked?.(true)}
                    onScrollEndDrag={() => setPagerSwipeLocked?.(false)}
                    onMomentumScrollEnd={() => setPagerSwipeLocked?.(false)}
                    contentContainerStyle={styles.spotlightCarouselContent}
                    ItemSeparatorComponent={() => <View style={styles.collabGap} />}
                    renderItem={({ item }) => (
                      <Pressable
                        style={({ pressed }) => [styles.collabCard, pressed && styles.cardPressed]}
                        onPress={() => onOpenRecipeDetail?.(item.id)}
                      >
                        <Image source={{ uri: item.image }} style={styles.collabImage} />
                        <View style={styles.collabBody}>
                          <Text style={styles.collabTitle} numberOfLines={2}>
                            {item.title}
                          </Text>
                          {item.recommendReason ? (
                            <Text style={styles.collabReason} numberOfLines={2}>
                              {item.recommendReason}
                            </Text>
                          ) : null}
                          <View style={styles.collabMetaRow}>
                            <MaterialCommunityIcons name="star" size={12} color={COLORS.warningBright} />
                            <Text style={styles.collabMetaText}>{item.rating}</Text>
                            <Text style={styles.collabMetaDot}>·</Text>
                            <Text style={styles.collabMetaText}>{item.shortTimeLabel}</Text>
                          </View>
                        </View>
                      </Pressable>
                    )}
                  />
                </View>
              ) : null}

              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleGroup}>
                  <Text style={styles.sectionTitle}>
                    {debouncedSearch || selectedDishFilter !== 'ALL'
                      ? 'Kết quả phù hợp'
                      : 'Khám phá thực đơn'}
                  </Text>
                  <Text style={styles.sectionSubtitle}>
                    Chạm để xem · Nhấn giữ để lưu nhanh
                  </Text>
                </View>
                <View style={styles.recipeCountPill}>
                  <Text style={styles.recipeCountLabel}>
                    {loadingInitial ? '...' : `${displayTotal} món`}
                  </Text>
                </View>
              </View>
            </View>
          }
          ListEmptyComponent={
            loadingInitial ? (
              <SkeletonHomeView />
            ) : spotlightRecipes.length > 0 ? null : (
              <EmptyState
                icon="inbox"
                iconSize={28}
                title="Không tìm thấy công thức phù hợp."
                subtitle="Hãy thử đổi từ khóa hoặc chọn danh mục khác."
                style={styles.emptyWrap}
              />
            )
          }
          ItemSeparatorComponent={() => <View style={styles.cardSpacer} />}
          ListFooterComponent={
            !loadingInitial && loadedCount > 0 ? (
              <View style={styles.footerWrap}>
                {loadingMore ? (
                  <View style={styles.loadingMoreRow}>
                    <ActivityIndicator size="small" color={COLORS.primary} />
                    <Text style={styles.loadingMoreText}>Đang tải thêm món ngon...</Text>
                  </View>
                ) : hasMore ? (
                  <Pressable style={styles.loadMoreBtn} onPress={handleLoadMore}>
                    <Text style={styles.loadMoreBtnText}>Xem thêm công thức</Text>
                    <Feather name="chevron-down" size={16} color={COLORS.primaryDark} />
                  </Pressable>
                ) : (
                  <View style={styles.endOfListWrap}>
                    <View style={styles.endOfListLine} />
                    <Text style={styles.endOfListText}>
                      Đã hiển thị toàn bộ {displayTotal} món ăn
                    </Text>
                    <View style={styles.endOfListLine} />
                  </View>
                )}
              </View>
            ) : null
          }
          renderItem={({ item: recipe }) => (
            <RecipeCard
              recipe={recipe}
              isGuest={isGuest}
              onProtectedAction={handleProtectedAction}
              onViewDetail={onOpenRecipeDetail}
              onToggleFavorite={handleToggleFavorite}
              onShare={handleShareRecipe}
              onQuickActions={handleOpenQuickActions}
              favoritePending={favoritePendingId === recipe.id}
            />
          )}
        />

        {showScrollTop ? (
          <Pressable
            style={styles.scrollTopFab}
            onPress={() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })}
          >
            <Feather name="arrow-up" size={17} color={COLORS.white} />
            
          </Pressable>
        ) : null}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rootWrap: {
    flex: 1,
    position: 'relative',
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 30,
  },
  gridRow: {
    justifyContent: 'space-between',
  },
  cardSpacer: {
    height: 12,
  },
  cardPressed: {
    transform: [{ scale: 0.975 }],
    opacity: 0.94,
  },
  listHeader: {
    marginBottom: 12,
  },
  welcomeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 2,
    marginBottom: 14,
    gap: 10,
  },
  welcomeTextWrap: {
    flex: 1,
  },
  greetingText: {
    fontSize: 24,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  welcomeSubText: {
    fontSize: 14,
    fontFamily: THEME.fonts.medium,
    color: COLORS.textMuted,
    fontWeight: '500',
    marginTop: 2,
  },
  titleBadge: {
    marginTop: 4,
  },
  titleBadgeText: {
    textTransform: 'uppercase',
    color: COLORS.primary,
    fontWeight: '800',
  },
  quotaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    flexShrink: 0,
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 11,
    paddingVertical: 6,
    minHeight: 30,
    borderRadius: THEME.radius.pill,
  },
  quotaPillPremium: {
    backgroundColor: COLORS.warningSoft,
    borderColor: COLORS.warningBorder,
  },
  quotaPillText: {
    fontSize: 12,
    lineHeight: 16,
    includeFontPadding: false,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  quotaPillPremiumText: {
    color: COLORS.warningDark,
  },
  searchBarFloating: {
    borderRadius: 16,
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    ...THEME.shadow.card,
    marginBottom: 14,
  },
  searchInputPremium: {
    fontWeight: '500',
    fontSize: 14.5,
  },
  searchCameraBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishScanBanner: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: -6,
    marginBottom: 12,
    gap: 8,
  },
  dishScanHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dishScanTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dishScanTitle: {
    flexShrink: 1,
    fontSize: 13,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  dishScanConfBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
  },
  dishScanConfText: {
    fontSize: 11,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  dishScanActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dishScanDetailBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
  },
  dishScanDetailText: {
    fontSize: 11.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.white,
  },
  dishScanCloseBtn: {
    padding: 2,
  },
  dishScanChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dishScanAltChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  dishScanAltChipText: {
    fontSize: 11.5,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
    color: COLORS.textHeading,
  },
  heroBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 18,
    padding: 12,
    gap: 12,
    marginBottom: 10,
    ...THEME.shadow.card,
  },
  heroBannerIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBannerTextWrap: {
    flex: 1,
  },
  heroBannerTitle: {
    fontSize: 14.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
  },
  heroBannerSub: {
    fontSize: 12,
    fontFamily: THEME.fonts.regular,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  heroBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
  },
  heroBannerBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  quickToolsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  quickToolCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  quickToolIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickToolTextWrap: {
    flex: 1,
  },
  quickToolTitle: {
    fontSize: 13.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.text,
  },
  quickToolSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  guestPromptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryBorderStrong,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  guestPromptTextWrap: {
    flex: 1,
  },
  guestPromptTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  guestPromptSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  guestPromptBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  guestPromptBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterChipsWrap: {
    marginHorizontal: -14,
    marginTop: -4,
    marginBottom: 10,
  },
  filterChipsContent: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  spotlightSection: {
    marginBottom: 18,
  },
  spotlightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  spotlightTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  spotlightHeaderTitle: {
    fontSize: 17,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  spotlightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  spotlightArrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotlightArrowBtnDisabled: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.border,
  },
  spotlightCounter: {
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textSecondary,
    minWidth: 24,
    textAlign: 'center',
  },
  spotlightDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  spotlightDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.borderStrong || COLORS.border,
  },
  spotlightDotActive: {
    width: 18,
    backgroundColor: COLORS.primary,
  },
  spotlightCarouselContent: {
    paddingRight: 8,
  },
  spotlightGap: {
    width: SPOTLIGHT_CARD_GAP,
  },
  spotlightCard: {
    width: SPOTLIGHT_CARD_WIDTH,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...THEME.shadow.card,
  },
  spotlightImageWrap: {
    position: 'relative',
    width: '100%',
    height: 152,
    backgroundColor: COLORS.surfaceMuted,
  },
  spotlightImage: {
    width: '100%',
    height: '100%',
  },
  spotlightTopOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  spotlightTopActions: {
    flexDirection: 'row',
    gap: 7,
  },
  floatingIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.overlaySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingIconBtnFav: {
    backgroundColor: COLORS.danger,
  },
  spotlightRatingFloat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.overlaySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  spotlightRatingText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.text,
  },
  spotlightRatingCount: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  spotlightBody: {
    padding: 13,
  },
  spotlightMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 7,
  },
  categoryBadge: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 7,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  metaInlineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  metaInlineText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  spotlightTitle: {
    fontSize: 16.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
    lineHeight: 22,
    minHeight: 44,
  },
  spotlightFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    gap: 8,
  },
  authorPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  spotlightAuthor: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  viewRecipePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  viewRecipePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitleGroup: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  recipeCountPill: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  recipeCountLabel: {
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  skeletonWrap: {
    gap: 12,
  },
  skeletonBanner: {
    height: 170,
    borderRadius: 20,
    backgroundColor: COLORS.border,
  },
  skeletonGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  skeletonCard: {
    width: '48.5%',
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 8,
  },
  skeletonCardImg: {
    height: 112,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
  },
  skeletonCardLineLong: {
    height: 14,
    width: '85%',
    borderRadius: 6,
    backgroundColor: COLORS.surfaceMuted,
  },
  skeletonCardLineShort: {
    height: 12,
    width: '55%',
    borderRadius: 6,
    backgroundColor: COLORS.surfaceMuted,
  },
  emptyWrap: {
    minHeight: 160,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gridCard: {
    width: '48.5%',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...THEME.shadow.card,
  },
  gridImageWrap: {
    position: 'relative',
    width: '100%',
    height: 132,
    backgroundColor: COLORS.surfaceMuted,
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridTopBar: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gridRatingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.overlaySoft,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
  },
  gridRatingText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.textHeading,
  },
  gridFavBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.overlaySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridFavBtnActive: {
    backgroundColor: COLORS.danger,
  },
  gridDiffBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: COLORS.overlayDark,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  gridDiffText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.white,
  },
  gridBody: {
    padding: 11,
  },
  gridMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  gridMetaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  gridMetaChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  gridMetaChipNeutral: {
    backgroundColor: COLORS.surfaceMuted,
  },
  gridMetaChipNeutralText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  gridTitle: {
    fontSize: 14.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
    lineHeight: 19,
    minHeight: 38,
  },
  gridFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    gap: 6,
  },
  gridAuthorWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gridAuthorText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  gridShareBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerWrap: {
    paddingTop: 18,
    paddingBottom: 10,
    alignItems: 'center',
  },
  loadingMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  loadingMoreText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  loadMoreBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  endOfListWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    paddingVertical: 6,
  },
  endOfListLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  endOfListText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPlaceholder,
  },
  scrollTopFab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    ...THEME.shadow.elevated,
  },
  scrollTopFabText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '800',
  },
  collabSection: {
    marginBottom: 18,
  },
  collabGap: {
    width: 10,
  },
  collabCard: {
    width: 176,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    ...THEME.shadow.card,
  },
  collabImage: {
    width: '100%',
    height: 104,
    backgroundColor: COLORS.surfaceMuted,
  },
  collabBody: {
    padding: 10,
    gap: 4,
  },
  collabTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textHeading,
    lineHeight: 18,
  },
  collabReason: {
    fontSize: 11.5,
    color: COLORS.primaryDark || COLORS.primary,
    fontWeight: '600',
    lineHeight: 15,
  },
  collabMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  collabMetaText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  collabMetaDot: {
    fontSize: 11.5,
    color: COLORS.textPlaceholder,
  },
});
