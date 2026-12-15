import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { authRequest, request } from '../services/client';
import { COLORS, FONT_BOLD, FONT_MEDIUM, FONT_REGULAR, ScreenShell } from '../root';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import UserPreferenceModal from '../components/UserPreferenceModal';
import {
  normalizeReminderTimeStr,
  scheduleMealPlanReminder,
  sendTestMealReminder,
  syncWeekReminders,
} from '../utils/mealReminderNotifications';
import { addIngredientsToShoppingList, loadShoppingItems } from '../utils/shoppingListStorage';

const getPrepListKey = (userId) => `nutrichef_prep_status_${userId || 'guest'}`;

const parseIngredientJson = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const getRecipePrepProgress = (recipe, planDate, shoppingList = [], prepStatus = {}) => {
  if (!recipe?.recipe_id) return null;
  const ingredients = parseIngredientJson(recipe.ingredients_json);
  if (ingredients.length === 0) return null;

  const recipePrepMap = prepStatus[String(recipe.recipe_id)] || {};
  let readyCount = 0;
  let inCartCount = 0;

  ingredients.forEach((ing) => {
    const name = String(ing?.name || '').trim();
    if (!name) return;
    const lower = name.toLowerCase();
    const cartMatches = shoppingList.filter(
      (it) =>
        (!it.targetDate || it.targetDate === planDate) &&
        (it.recipeId == null || Number(it.recipeId) === Number(recipe.recipe_id)) &&
        String(it.name || '').trim().toLowerCase() === lower
    );
    const inCart = cartMatches.length > 0;
    const isBought = cartMatches.some((it) => Boolean(it.checked));
    const isReady = Boolean(recipePrepMap[name] || isBought);
    if (inCart) inCartCount += 1;
    if (isReady) readyCount += 1;
  });

  return {
    readyCount,
    totalCount: ingredients.length,
    allReady: readyCount === ingredients.length,
    inCartCount,
  };
};

// ─── constants ───────────────────────────────────────────────────────────────

const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Bữa sáng', icon: 'weather-sunset-up' },
  { key: 'lunch', label: 'Bữa trưa', icon: 'weather-sunny' },
  { key: 'dinner', label: 'Bữa tối', icon: 'weather-night' },
];

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

// ─── date helpers ─────────────────────────────────────────────────────────────

const toISODate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getMondayOfWeek = (date) => {
  const d = new Date(date);
  const dow = d.getDay(); // 0=Sun
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};

const formatDisplayDate = (d) =>
  new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(d);

const formatMonthYear = (d) =>
  new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(d);

const getItemCalories = (it) =>
  Number(it?.meal_set_id ? it?.meal_set?.total_calories : it?.recipe?.total_calories) || 0;

const getItemsCalorieStats = (items = []) => {
  let total = 0;
  let cooked = 0;
  items.forEach((it) => {
    const cal = getItemCalories(it);
    total += cal;
    if (it?.is_cooked) cooked += cal;
  });
  return { total: Math.round(total), cooked: Math.round(cooked) };
};

// ─── InlineMonthCalendar ──────────────────────────────────────────────────────

function InlineMonthCalendar({
  viewMonth,
  selectedDate,
  today,
  plans,
  swipeHandlers,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
}) {
  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(new Date(year, month, d));
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewMonth]);

  const weeks = useMemo(() => {
    const rows = [];
    for (let i = 0; i < calendarCells.length; i += 7) {
      rows.push(calendarCells.slice(i, i + 7));
    }
    return rows;
  }, [calendarCells]);

  return (
    <View style={ss.inlineMonthWrap} {...swipeHandlers}>
      <View style={ss.inlineMonthTitleRow}>
        <Pressable onPress={onPrevMonth} hitSlop={12} style={ss.monthNavBtn}>
          <Feather name="chevron-left" size={20} color={COLORS.text} />
        </Pressable>
        <Text style={ss.inlineMonthBigTitle}>{formatMonthYear(viewMonth)}</Text>
        <Pressable onPress={onNextMonth} hitSlop={12} style={ss.monthNavBtn}>
          <Feather name="chevron-right" size={20} color={COLORS.text} />
        </Pressable>
      </View>

      <View style={ss.monthWeekRow}>
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((lbl, idx) => (
          <Text key={lbl} style={[ss.monthWeekLabel, idx >= 5 && ss.monthWeekLabelWeekend]}>
            {lbl}
          </Text>
        ))}
      </View>

      <View style={ss.inlineMonthGrid}>
        {weeks.map((weekRow, rIdx) => (
          <View key={`row-${rIdx}`} style={ss.inlineMonthRow}>
            {weekRow.map((cellDate, cIdx) => {
              if (!cellDate) {
                return <View key={`empty-${rIdx}-${cIdx}`} style={ss.inlineMonthCell} />;
              }
              const iso = toISODate(cellDate);
              const isSelected = iso === selectedDate;
              const isToday = iso === today;
              const isWeekend = cIdx >= 5;
              const items = plans?.[iso]?.items || [];
              const hasItems = items.length > 0;
              const allCooked = hasItems && items.every((it) => Boolean(it.is_cooked));
              const calStats = hasItems ? getItemsCalorieStats(items) : { total: 0, cooked: 0 };

              return (
                <Pressable
                  key={iso}
                  style={ss.inlineMonthCell}
                  onPress={() => onSelectDate(iso)}
                >
                  <View
                    style={[
                      ss.inlineDayBubble,
                      isToday && !isSelected && ss.monthDayToday,
                      isSelected && ss.monthDaySelected,
                    ]}
                  >
                    <Text
                      style={[
                        ss.inlineDayText,
                        isWeekend && !isSelected && !isToday && ss.inlineDayWeekend,
                        isToday && !isSelected && ss.monthDayTextToday,
                        isSelected && ss.monthDayTextSelected,
                      ]}
                    >
                      {cellDate.getDate()}
                    </Text>
                    {allCooked ? (
                      <View style={ss.dayDoneBadge}>
                        <MaterialCommunityIcons name="check-circle" size={12} color={COLORS.success} />
                      </View>
                    ) : null}
                  </View>
                  {hasItems ? (
                    <View
                      style={[
                        ss.inlineMealTag,
                        allCooked ? ss.inlineMealTagCooked : ss.inlineMealTagPlanned,
                      ]}
                    >
                      <Text
                        style={[
                          ss.inlineMealTagText,
                          allCooked ? ss.inlineMealTagTextCooked : ss.inlineMealTagTextPlanned,
                        ]}
                        numberOfLines={1}
                      >
                        {items.length} món
                      </Text>
                      {calStats.total > 0 ? (
                        <Text
                          style={[
                            ss.inlineMealCalText,
                            allCooked ? ss.inlineMealTagTextCooked : ss.inlineMealTagTextPlanned,
                          ]}
                          numberOfLines={1}
                        >
                          {calStats.cooked > 0 && calStats.cooked < calStats.total
                            ? `${calStats.cooked}/${calStats.total}`
                            : calStats.total} kcal
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Text style={ss.inlineMonthHint}>
        Gạt lên/xuống hoặc trái/phải để đổi tháng • Chạm ngày để xem thực đơn
      </Text>
    </View>
  );
}

// ─── sub-components ───────────────────────────────────────────────────────────

function WeekStrip({ weekDates, selectedDate, plans, onSelectDate }) {
  const today = toISODate(new Date());
  return (
    <View style={ss.weekStrip}>
      {weekDates.map((d, i) => {
        const iso = toISODate(d);
        const isSelected = iso === selectedDate;
        const isToday = iso === today;
        const items = plans?.[iso]?.items || [];
        const hasItems = items.length > 0;
        const allCooked = hasItems && items.every((it) => Boolean(it.is_cooked));
        const calStats = hasItems ? getItemsCalorieStats(items) : { total: 0, cooked: 0 };
        return (
          <Pressable
            key={iso}
            onPress={() => onSelectDate(iso)}
            style={[ss.dayCell, isSelected && ss.dayCellSelected]}
          >
            <Text style={[ss.dayLabel, isSelected && ss.dayLabelSelected]}>{DAY_LABELS[(i + 1) % 7]}</Text>
            <View style={[ss.dayBubble, isSelected && ss.dayBubbleSelected, isToday && !isSelected && ss.dayBubbleToday]}>
              <Text style={[ss.dayNum, isSelected && ss.dayNumSelected, isToday && !isSelected && ss.dayNumToday]}>
                {d.getDate()}
              </Text>
              {allCooked ? (
                <View style={ss.dayDoneBadge}>
                  <MaterialCommunityIcons name="check-circle" size={13} color={COLORS.success} />
                </View>
              ) : null}
            </View>
            {hasItems ? (
              <Text
                style={[
                  ss.weekDayCal,
                  allCooked ? ss.weekDayCalCooked : ss.weekDayCalPlanned,
                ]}
                numberOfLines={1}
              >
                {allCooked ? '✓ ' : ''}
                {calStats.total > 0 ? `${calStats.total} kcal` : `${items.length} món`}
              </Text>
            ) : (
              <Text style={ss.weekDayCalEmpty}> </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function SlotItem({
  item,
  planDate,
  shoppingList,
  prepStatus,
  onRemove,
  onToggleCooked,
  onOpenDetail,
}) {
  const isSet = Boolean(item.meal_set_id);
  const title = isSet ? item.meal_set?.name : item.recipe?.title;
  const image = isSet ? item.meal_set?.image_url : item.recipe?.image_url;
  const cal = isSet ? item.meal_set?.total_calories : item.recipe?.total_calories;
  const cooked = Boolean(item.is_cooked);

  const initialSetRecipes = useMemo(() => {
    if (!isSet) return [];
    const rawList = Array.isArray(item.meal_set?.meal_set_recipes)
      ? item.meal_set.meal_set_recipes
      : (Array.isArray(item.meal_set?.recipes) ? item.meal_set.recipes : []);
    return rawList.map((sr) => sr?.recipe || sr).filter((r) => r && r.recipe_id);
  }, [isSet, item.meal_set?.meal_set_recipes, item.meal_set?.recipes]);

  const [setExpanded, setSetExpanded] = useState(false);
  const [fetchedSetRecipes, setFetchedSetRecipes] = useState(null);
  const [loadingSetRecipes, setLoadingSetRecipes] = useState(false);

  const setRecipes = fetchedSetRecipes ?? initialSetRecipes;

  const handleToggleSetExpand = async () => {
    const next = !setExpanded;
    setSetExpanded(next);
    if (next && setRecipes.length === 0 && item.meal_set_id && !loadingSetRecipes) {
      setLoadingSetRecipes(true);
      try {
        const res = await authRequest(`/api/meal-sets/${item.meal_set_id}/recipes`);
        const list = Array.isArray(res?.recipes) ? res.recipes : [];
        setFetchedSetRecipes(list);
      } catch {
        setFetchedSetRecipes([]);
      } finally {
        setLoadingSetRecipes(false);
      }
    }
  };

  const recipeProgress = !isSet && item.recipe
    ? getRecipePrepProgress(item.recipe, planDate, shoppingList, prepStatus)
    : null;
  const setAllReady = isSet && setRecipes.length > 0
    ? setRecipes.every((sr) => {
        const p = getRecipePrepProgress(sr, planDate, shoppingList, prepStatus);
        return p.totalCount === 0 || p.allReady;
      })
    : true;
  const ingredientsReadyForCook = isSet
    ? setAllReady
    : (!recipeProgress || recipeProgress.totalCount === 0 || recipeProgress.allReady);

  const handleCookPress = () => {
    if (cooked) return;
    if (!ingredientsReadyForCook) {
      Alert.alert(
        'Chưa đủ nguyên liệu',
        'Món này chưa đủ nguyên liệu. Hãy chuẩn bị đủ nguyên liệu và hoàn thành nấu món để tự động đánh dấu "Đã nấu" nhé!',
        !isSet && item.recipe?.recipe_id
          ? [
              { text: 'Đóng', style: 'cancel' },
              {
                text: 'Xem nguyên liệu',
                onPress: () => onOpenDetail?.(item.recipe.recipe_id, {
                  mealPlanItemId: item.item_id,
                  planDate,
                }),
              },
            ]
          : [{ text: 'Đã hiểu' }]
      );
      return;
    }
    onToggleCooked?.(item);
  };

  return (
    <View style={ss.slotItemWrap}>
      <View style={[ss.slotItem, cooked && ss.slotItemCooked]}>
        <Pressable
          onPress={handleCookPress}
          disabled={cooked}
          hitSlop={8}
          style={[ss.checkBtn, cooked && ss.checkBtnActive]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: cooked, disabled: cooked }}
        >
          {cooked ? <Feather name="check" size={14} color={COLORS.white} /> : null}
        </Pressable>
        {image ? (
          <Image source={{ uri: image }} style={ss.slotItemImg} />
        ) : (
          <View style={[ss.slotItemImg, ss.slotItemImgPlaceholder]}>
            <Feather name="image" size={18} color={COLORS.textMuted} />
          </View>
        )}
        <Pressable
          style={ss.slotItemBody}
          onPress={() => {
            if (isSet) {
              handleToggleSetExpand();
            } else if (item.recipe?.recipe_id) {
              onOpenDetail?.(item.recipe.recipe_id, {
                mealPlanItemId: item.item_id,
                planDate,
              });
            }
          }}
        >
          <Text style={[ss.slotItemTitle, cooked && ss.slotItemTitleCooked]} numberOfLines={2}>{title || '—'}</Text>
          <View style={ss.slotItemMetaRow}>
            {cal ? <Text style={ss.slotItemCal}>{Math.round(Number(cal))} kcal</Text> : null}
            {isSet && setRecipes.length > 0 ? (
              <Text style={ss.slotItemSetTag}>{setRecipes.length} món</Text>
            ) : null}
            {!isSet && item.note ? (
              <Text style={ss.slotItemSetTag} numberOfLines={1}>Mâm: {item.note}</Text>
            ) : null}
            {!cooked && recipeProgress && (recipeProgress.readyCount > 0 || recipeProgress.inCartCount > 0) ? (
              <View
                style={[
                  ss.prepBadge,
                  recipeProgress.allReady ? ss.prepBadgeReady : ss.prepBadgePartial,
                ]}
              >
                <Text
                  style={[
                    ss.prepBadgeText,
                    recipeProgress.allReady ? ss.prepBadgeTextReady : ss.prepBadgeTextPartial,
                  ]}
                >
                  {recipeProgress.allReady
                    ? `✓ Đủ NL (${recipeProgress.readyCount}/${recipeProgress.totalCount})`
                    : `NL ${recipeProgress.readyCount}/${recipeProgress.totalCount}`}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>
        {!cooked && recipeProgress?.allReady && item.recipe?.recipe_id ? (
          <Pressable
            onPress={() => onOpenDetail?.(item.recipe.recipe_id, {
              mealPlanItemId: item.item_id,
              planDate,
              autoStartCooking: true,
            })}
            hitSlop={6}
            style={ss.cookNowMiniBtn}
          >
            <MaterialCommunityIcons name="fire" size={12} color={COLORS.white} />
            <Text style={ss.cookNowMiniText}>Nấu</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={handleCookPress}
          disabled={cooked}
          hitSlop={6}
          style={[ss.cookPill, cooked && ss.cookPillActive]}
        >
          <Text style={[ss.cookPillText, cooked && ss.cookPillTextActive]}>
            {cooked ? 'Đã nấu' : 'Xong'}
          </Text>
        </Pressable>
        <Pressable onPress={() => onRemove(item.item_id)} hitSlop={8} style={ss.slotItemRemove}>
          <Feather name="x" size={16} color={COLORS.textMuted} />
        </Pressable>
      </View>

      {isSet ? (
        <Pressable style={ss.setExpandBtn} onPress={handleToggleSetExpand}>
          <Text style={ss.setExpandBtnText}>
            {setExpanded
              ? 'Ẩn món trong mâm'
              : `Xem món trong mâm${setRecipes.length > 0 ? ` (${setRecipes.length})` : ''}`}
          </Text>
          <Feather
            name={setExpanded ? 'chevron-up' : 'chevron-down'}
            size={14}
            color={COLORS.primary}
          />
        </Pressable>
      ) : null}

      {isSet && setExpanded ? (
        <View style={ss.setRecipesList}>
          {loadingSetRecipes ? (
            <ActivityIndicator size="small" color={COLORS.primary} style={{ paddingVertical: 8 }} />
          ) : setRecipes.length === 0 ? (
            <Text style={ss.emptyText}>Mâm cơm chưa có danh sách món chi tiết.</Text>
          ) : (
            setRecipes.map((sr, srIdx) => {
              const srProgress = getRecipePrepProgress(sr, planDate, shoppingList, prepStatus);
              return (
                <Pressable
                  key={`sr-${sr.recipe_id}-${srIdx}`}
                  style={ss.setRecipeRow}
                  onPress={() => onOpenDetail?.(sr.recipe_id, { planDate })}
                >
                  {sr.image_url ? (
                    <Image source={{ uri: sr.image_url }} style={ss.setRecipeThumb} />
                  ) : (
                    <Feather name="corner-down-right" size={12} color={COLORS.primary} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={ss.setRecipeName} numberOfLines={1}>{sr.title}</Text>
                    <Text style={ss.setRecipeMeta} numberOfLines={1}>
                      {Number(sr.cooking_time) || 0} phút • {Math.round(Number(sr.total_calories) || 0)} kcal
                    </Text>
                  </View>
                  {!cooked && srProgress && (srProgress.readyCount > 0 || srProgress.inCartCount > 0) ? (
                    <View
                      style={[
                        ss.prepBadge,
                        srProgress.allReady ? ss.prepBadgeReady : ss.prepBadgePartial,
                      ]}
                    >
                      <Text
                        style={[
                          ss.prepBadgeText,
                          srProgress.allReady ? ss.prepBadgeTextReady : ss.prepBadgeTextPartial,
                        ]}
                      >
                        {srProgress.allReady
                          ? 'Đủ NL'
                          : `${srProgress.readyCount}/${srProgress.totalCount}`}
                      </Text>
                    </View>
                  ) : null}
                  <Feather name="chevron-right" size={14} color={COLORS.textMuted} />
                </Pressable>
              );
            })
          )}
        </View>
      ) : null}
    </View>
  );
}

// ─── AddItemModal ─────────────────────────────────────────────────────────────

function AddItemModal({
  visible,
  mealTime,
  favRecipes,
  favMealSets,
  onClose,
  onAddRecipe,
  onAddMealSet,
  onOpenDetail,
  onLoadSuggestions,
  suggestions,
  suggestionMeta,
  loadingSuggestions,
}) {
  const [tab, setTab] = useState('suggest');
  const [expandedMealSetId, setExpandedMealSetId] = useState(null);
  const [mealSetRecipesMap, setMealSetRecipesMap] = useState({});
  const [mealSetLoadingMap, setMealSetLoadingMap] = useState({});

  useEffect(() => {
    if (visible) {
      setTab('suggest');
      setExpandedMealSetId(null);
      onLoadSuggestions?.();
    }
  }, [visible]);

  const handleToggleMealSetExpand = async (mealSetId) => {
    const id = Number(mealSetId);
    if (!id) return;
    if (expandedMealSetId === id) {
      setExpandedMealSetId(null);
      return;
    }
    setExpandedMealSetId(id);
    if (Array.isArray(mealSetRecipesMap[id])) return;

    setMealSetLoadingMap((prev) => ({ ...prev, [id]: true }));
    try {
      const data = await authRequest(`/api/meal-sets/${id}/recipes`);
      const recipes = Array.isArray(data?.recipes) ? data.recipes : [];
      setMealSetRecipesMap((prev) => ({ ...prev, [id]: recipes }));
    } catch {
      setMealSetRecipesMap((prev) => ({ ...prev, [id]: [] }));
    } finally {
      setMealSetLoadingMap((prev) => ({ ...prev, [id]: false }));
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={ss.modalContainer}>
        <View style={ss.modalHeader}>
          <Text style={ss.modalTitle}>Thêm món — {MEAL_SLOTS.find(s => s.key === mealTime)?.label || ''}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Feather name="x" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <View style={ss.tabRow}>
          {[
            { key: 'suggest', label: 'Gợi ý cho bạn' },
            { key: 'favRecipe', label: 'Món yêu thích' },
            { key: 'mealset', label: 'Mâm cơm' },
          ].map(t => (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={[ss.tabBtn, tab === t.key && ss.tabBtnActive]}>
              <Text style={[ss.tabBtnText, tab === t.key && ss.tabBtnTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'suggest' && (
          loadingSuggestions ? (
            <View style={ss.centered}><ActivityIndicator color={COLORS.primary} /></View>
          ) : (
            <FlatList
              data={suggestions}
              keyExtractor={(item, index) => `suggest-${item?.recipe_id ?? 'x'}-${index}`}
              contentContainerStyle={{ padding: 12, gap: 10 }}
              ListHeaderComponent={suggestionMeta?.target_calories_meal ? (
                <View style={ss.suggestMetaBar}>
                  <MaterialCommunityIcons name="sparkles" size={15} color={COLORS.primaryDark} />
                  <Text style={ss.suggestMetaText} numberOfLines={2}>
                    Mục tiêu bữa: ~{suggestionMeta.target_calories_meal} kcal
                    {suggestionMeta.goal === 'LOSE_WEIGHT' ? ' • Giảm cân' : suggestionMeta.goal === 'GAIN_WEIGHT' ? ' • Tăng cân' : suggestionMeta.goal === 'MAINTAIN' ? ' • Duy trì' : ''}
                    {' • Theo xu hướng của bạn & cộng đồng'}
                  </Text>
                </View>
              ) : null}
              ListEmptyComponent={<Text style={ss.emptyText}>Chưa có gợi ý. Hãy cài đặt sở thích để nhận gợi ý phù hợp.</Text>}
              renderItem={({ item }) => (
                <Pressable style={ss.suggestCard} onPress={() => onAddRecipe(item)}>
                  {item.image_url ? <Image source={{ uri: item.image_url }} style={ss.suggestImg} /> : <View style={[ss.suggestImg, ss.suggestImgPlaceholder]} />}
                  <View style={ss.suggestBody}>
                    <Text style={ss.suggestTitle} numberOfLines={2}>{item.title}</Text>
                    {item.total_calories ? <Text style={ss.suggestCal}>{Math.round(Number(item.total_calories))} kcal</Text> : null}
                    {item.suggestion_reason ? (
                      <Text style={ss.suggestReason} numberOfLines={1}>
                        {item.match_score ? `Phù hợp ${item.match_score}% • ` : ''}{item.suggestion_reason}
                      </Text>
                    ) : null}
                  </View>
                  <Feather name="plus-circle" size={22} color={COLORS.primary} />
                </Pressable>
              )}
            />
          )
        )}

        {tab === 'favRecipe' && (
          <FlatList
            data={favRecipes}
            keyExtractor={(item, index) => `fav-recipe-${item?.recipe_id ?? 'x'}-${index}`}
            contentContainerStyle={{ padding: 12, gap: 10 }}
            ListEmptyComponent={<Text style={ss.emptyText}>Bạn chưa lưu công thức yêu thích nào.</Text>}
            renderItem={({ item }) => (
              <Pressable style={ss.suggestCard} onPress={() => onAddRecipe(item)}>
                {item.image_url ? <Image source={{ uri: item.image_url }} style={ss.suggestImg} /> : <View style={[ss.suggestImg, ss.suggestImgPlaceholder]} />}
                <View style={ss.suggestBody}>
                  <Text style={ss.suggestTitle} numberOfLines={2}>{item.title}</Text>
                  {item.total_calories ? <Text style={ss.suggestCal}>{Math.round(Number(item.total_calories))} kcal</Text> : null}
                </View>
                <Feather name="plus-circle" size={22} color={COLORS.primary} />
              </Pressable>
            )}
          />
        )}

        {tab === 'mealset' && (
          <FlatList
            data={favMealSets}
            keyExtractor={(item, index) => `fav-mealset-${item?.meal_set_id ?? 'x'}-${index}`}
            contentContainerStyle={{ padding: 12, gap: 10 }}
            ListEmptyComponent={<Text style={ss.emptyText}>Bạn chưa có mâm cơm yêu thích.</Text>}
            renderItem={({ item }) => {
              const setId = Number(item.meal_set_id);
              const isExpanded = expandedMealSetId === setId;
              const innerRecipes = mealSetRecipesMap[setId] || [];
              const isLoadingInner = Boolean(mealSetLoadingMap[setId]);
              return (
                <View style={ss.mealSetCard}>
                  <View style={ss.mealSetTopRow}>
                    <Pressable
                      style={ss.mealSetHeaderTouch}
                      onPress={() => handleToggleMealSetExpand(setId)}
                    >
                      {item.image_url ? (
                        <Image source={{ uri: item.image_url }} style={ss.suggestImg} />
                      ) : (
                        <View style={[ss.suggestImg, ss.suggestImgPlaceholder]} />
                      )}
                      <View style={ss.suggestBody}>
                        <Text style={ss.suggestTitle} numberOfLines={2}>{item.name}</Text>
                        <Text style={ss.suggestCal}>
                          {Math.round(Number(item.total_calories) || 0)} kcal
                          {item.recipe_count ? ` • ${Number(item.recipe_count)} món` : ''}
                        </Text>
                      </View>
                    </Pressable>
                    <Pressable
                      onPress={() => onAddMealSet(item)}
                      hitSlop={8}
                      style={ss.mealSetAddBtn}
                    >
                      <Feather name="plus-circle" size={24} color={COLORS.primary} />
                    </Pressable>
                  </View>

                  <Pressable
                    style={ss.setExpandBtn}
                    onPress={() => handleToggleMealSetExpand(setId)}
                  >
                    <Text style={ss.setExpandBtnText}>
                      {isExpanded ? 'Ẩn món trong mâm' : 'Xem món trong mâm'}
                    </Text>
                    <Feather
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={15}
                      color={COLORS.primary}
                    />
                  </Pressable>

                  {isExpanded ? (
                    <View style={ss.mealSetInnerList}>
                      {isLoadingInner ? (
                        <ActivityIndicator size="small" color={COLORS.primary} style={{ paddingVertical: 8 }} />
                      ) : innerRecipes.length === 0 ? (
                        <Text style={ss.emptyText}>Chưa có món trong mâm cơm này.</Text>
                      ) : (
                        innerRecipes.map((recipe, rIdx) => (
                          <Pressable
                            key={`modal-set-${setId}-recipe-${recipe.recipe_id}-${rIdx}`}
                            style={ss.mealSetInnerRow}
                            onPress={() => {
                              if (typeof onOpenDetail === 'function') {
                                onClose?.();
                                onOpenDetail(recipe.recipe_id);
                              }
                            }}
                          >
                            {recipe.image_url ? (
                              <Image source={{ uri: recipe.image_url }} style={ss.mealSetInnerImg} />
                            ) : (
                              <View style={[ss.mealSetInnerImg, ss.suggestImgPlaceholder]} />
                            )}
                            <View style={ss.mealSetInnerBody}>
                              <Text style={ss.mealSetInnerTitle} numberOfLines={1}>{recipe.title}</Text>
                              <Text style={ss.mealSetInnerMeta}>
                                {Number(recipe.cooking_time) || 0} phút • {Math.round(Number(recipe.total_calories) || 0)} kcal
                              </Text>
                            </View>
                            <Feather name="chevron-right" size={16} color={COLORS.textMuted} />
                          </Pressable>
                        ))
                      )}
                    </View>
                  ) : null}
                </View>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
}

// ─── ReminderModal ────────────────────────────────────────────────────────────

const REMINDER_PRESETS = ['07:00', '11:30', '18:00'];

function ReminderModal({ visible, currentTime, onClose, onSave }) {
  const [time, setTime] = useState(currentTime || '');
  const [testing, setTesting] = useState(false);
  useEffect(() => { setTime(currentTime || ''); }, [currentTime, visible]);

  const handleSavePress = () => {
    const trimmed = time.trim();
    if (!trimmed) {
      onSave('');
      return;
    }
    const parsed = normalizeReminderTimeStr(trimmed);
    if (!parsed) {
      Alert.alert('Giờ chưa hợp lệ', 'Vui lòng nhập giờ theo định dạng HH:MM (ví dụ 07:00 hoặc 18:30).');
      return;
    }
    onSave(parsed.formatted);
  };

  const handleTestPress = async () => {
    setTesting(true);
    try {
      const res = await sendTestMealReminder();
      if (res.ok) {
        Alert.alert('Đã gửi thử thông báo', 'Thông báo kiểm tra sẽ hiển thị và đổ chuông sau 2 giây.');
      } else if (res.reason === 'permission_denied') {
        Alert.alert('Chưa cấp quyền', 'Vui lòng cấp quyền Thông báo cho ứng dụng trong cài đặt máy.');
      } else {
        Alert.alert('Không thể gửi thử', 'Thiết bị chưa hỗ trợ hoặc có lỗi khi tạo thông báo.');
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={ss.overlayBackdrop} onPress={onClose}>
          <Pressable style={ss.reminderCard}>
          <Text style={ss.reminderTitle}>Đặt giờ nhắc nhở</Text>
          <Text style={ss.reminderHint}>Nhập giờ nhắc (HH:MM) hoặc chọn nhanh bên dưới</Text>
          <View style={ss.presetRow}>
            {REMINDER_PRESETS.map((p) => (
              <Pressable key={p} style={[ss.presetChip, time === p && ss.presetChipActive]} onPress={() => setTime(p)}>
                <Text style={[ss.presetText, time === p && ss.presetTextActive]}>{p}</Text>
              </Pressable>
            ))}
            <Pressable style={ss.presetChip} onPress={() => setTime('')}>
              <Text style={ss.presetText}>Xóa</Text>
            </Pressable>
          </View>
          <TextInput
            style={ss.reminderInput}
            value={time}
            onChangeText={setTime}
            placeholder="07:00"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />
          <Pressable style={ss.testNotifBtn} onPress={handleTestPress} disabled={testing}>
            <Feather name="volume-2" size={14} color={COLORS.primaryDeep} />
            <Text style={ss.testNotifText}>{testing ? 'Đang gửi thử...' : 'Kiểm tra chuông & thông báo'}</Text>
          </Pressable>
          <View style={ss.reminderActions}>
            <Pressable style={ss.reminderCancel} onPress={onClose}>
              <Text style={ss.reminderCancelText}>Hủy</Text>
            </Pressable>
            <Pressable style={ss.reminderSave} onPress={handleSavePress}>
              <Text style={ss.reminderSaveText}>Lưu</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function MealPlanScreen({
  user,
  isGuest = false,
  isActive = true,
  refreshTrigger = 0,
  onBack,
  onLoginPress,
  onOpenRecipeDetail,
}) {
  const today = toISODate(new Date());
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek(new Date()));
  const [plans, setPlans] = useState({});          // { 'YYYY-MM-DD': { plan_id, reminder_time, items: [] } }
  const [loading, setLoading] = useState(false);
  const [addModal, setAddModal] = useState({ visible: false, mealTime: 'lunch' });
  const [reminderModal, setReminderModal] = useState({ visible: false, currentTime: null });
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [prefModalVisible, setPrefModalVisible] = useState(false);
  const [favRecipes, setFavRecipes] = useState([]);
  const [favMealSets, setFavMealSets] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionMeta, setSuggestionMeta] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [userPreference, setUserPreference] = useState(null);
  const [balanceAdvice, setBalanceAdvice] = useState(null);
  const [applyingSwapId, setApplyingSwapId] = useState(null);
  const [shoppingList, setShoppingList] = useState([]);
  const [prepStatus, setPrepStatus] = useState({});
  const wasActiveRef = useRef(isActive);

  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekStartIso = toISODate(weekStart);

  const fetchWeek = useCallback(async (startDate) => {
    if (!user) return;
    setLoading(true);
    try {
      const iso = toISODate(startDate);
      const data = await authRequest(`/api/meal-plans/week?start=${iso}`);
      const map = {};
      (data?.plans || []).forEach((p) => {
        map[p.plan_date] = p;
      });
      setPlans((prev) => ({ ...prev, ...map }));
      syncWeekReminders(map).catch(() => {});
    } catch (err) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể tải kế hoạch tuần.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  const fetchFavMealSets = useCallback(async () => {
    if (!user) return;
    try {
      const data = await authRequest('/api/meal-sets/favorites');
      setFavMealSets(data?.mealSets || []);
    } catch { /* silent */ }
  }, [user]);

  const fetchFavRecipes = useCallback(async () => {
    if (!user) return;
    try {
      const data = await authRequest('/api/recipes/favorites');
      setFavRecipes(data?.recipes || []);
    } catch { /* silent */ }
  }, [user]);

  const loadSyncPrepAndShopping = useCallback(async () => {
    const userId = user?.userId || user?.user_id;
    try {
      const [items, savedPrep] = await Promise.all([
        loadShoppingItems(userId),
        AsyncStorage.getItem(getPrepListKey(userId)),
      ]);
      setShoppingList(items);
      setPrepStatus(savedPrep ? JSON.parse(savedPrep) : {});
    } catch {
      /* silent */
    }
  }, [user?.userId, user?.user_id]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive) {
      const now = new Date();
      const currentToday = toISODate(now);
      setSelectedDate(currentToday);
      setWeekStart(getMondayOfWeek(now));
      setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
      setCalendarExpanded(false);
    }
    if (isActive) {
      loadSyncPrepAndShopping();
    }
  }, [isActive, refreshTrigger, loadSyncPrepAndShopping]);

  useEffect(() => { fetchWeek(weekStart); }, [weekStart, refreshTrigger, fetchWeek]);
  useEffect(() => { fetchFavMealSets(); fetchFavRecipes(); }, [fetchFavMealSets, fetchFavRecipes]);

  const handlePrevWeek = useCallback(() => {
    setWeekStart((s) => addDays(s, -7));
    setSelectedDate((prev) => toISODate(addDays(new Date(`${prev}T00:00:00`), -7)));
  }, []);

  const handleNextWeek = useCallback(() => {
    setWeekStart((s) => addDays(s, 7));
    setSelectedDate((prev) => toISODate(addDays(new Date(`${prev}T00:00:00`), 7)));
  }, []);

  const handleSelectAnyDate = useCallback((isoDate) => {
    const picked = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(picked.getTime())) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedDate(isoDate);
    setWeekStart(getMondayOfWeek(picked));
    setViewMonth(new Date(picked.getFullYear(), picked.getMonth(), 1));
    setCalendarExpanded(false);
  }, []);

  const handleToggleCalendarMode = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCalendarExpanded((prev) => {
      const next = !prev;
      if (next && selectedDate) {
        const base = new Date(`${selectedDate}T00:00:00`);
        if (!Number.isNaN(base.getTime())) {
          setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
        }
      }
      return next;
    });
  }, [selectedDate]);

  const handlePrevMonth = useCallback(() => {
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1));
  }, []);

  const handleNextMonth = useCallback(() => {
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1));
  }, []);

  const monthSwipeHandlersRef = useRef({ onPrev: handlePrevMonth, onNext: handleNextMonth });
  monthSwipeHandlersRef.current = { onPrev: handlePrevMonth, onNext: handleNextMonth };

  const monthSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gestureState) =>
          Math.abs(gestureState.dy) > 20 || Math.abs(gestureState.dx) > 24,
        onPanResponderRelease: (_evt, gestureState) => {
          if (Math.abs(gestureState.dy) >= Math.abs(gestureState.dx)) {
            if (gestureState.dy <= -40) {
              monthSwipeHandlersRef.current.onNext();
            } else if (gestureState.dy >= 40) {
              monthSwipeHandlersRef.current.onPrev();
            }
          } else if (gestureState.dx <= -45) {
            monthSwipeHandlersRef.current.onNext();
          } else if (gestureState.dx >= 45) {
            monthSwipeHandlersRef.current.onPrev();
          }
        },
      }),
    []
  );

  const swipeHandlersRef = useRef({ onPrev: handlePrevWeek, onNext: handleNextWeek });
  swipeHandlersRef.current = { onPrev: handlePrevWeek, onNext: handleNextWeek };

  const weekSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gestureState) =>
          Math.abs(gestureState.dx) > 28 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.6,
        onPanResponderTerminationRequest: () => true,
        onPanResponderRelease: (_evt, gestureState) => {
          if (Math.abs(gestureState.dx) <= Math.abs(gestureState.dy) * 1.4) {
            return;
          }
          if (gestureState.dx <= -48) {
            swipeHandlersRef.current.onNext();
          } else if (gestureState.dx >= 48) {
            swipeHandlersRef.current.onPrev();
          }
        },
      }),
    []
  );

  const selectedPlan = plans[selectedDate] || null;

  const handleOpenAdd = (mealTime) => {
    setAddModal({ visible: true, mealTime });
  };

  const loadBalanceAdvice = useCallback(async () => {
    if (!user || !selectedDate) return;
    try {
      const data = await authRequest(`/api/meal-plans/balance-advice?date=${selectedDate}`);
      setBalanceAdvice(data?.advice || null);
    } catch {
      setBalanceAdvice(null);
    }
  }, [selectedDate, user]);

  useEffect(() => {
    if (!user) return;
    authRequest('/api/user-preferences')
      .then((data) => {
        if (data?.preference) setUserPreference(data.preference);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    loadBalanceAdvice();
  }, [loadBalanceAdvice, plans[selectedDate]?.items, userPreference]);

  const handleReplacePlanItem = async (targetItemId, newRecipe) => {
    if (!targetItemId || !newRecipe?.recipe_id) return;
    setApplyingSwapId(newRecipe.recipe_id);
    try {
      const data = await authRequest(`/api/meal-plans/items/${targetItemId}/replace`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipe_id: newRecipe.recipe_id }),
      });
      const updatedItem = data?.item;
      if (!updatedItem) return;
      setPlans((prev) => {
        const p = prev[selectedDate];
        if (!p) return prev;
        return {
          ...prev,
          [selectedDate]: {
            ...p,
            items: (p.items || []).map((it) => (it.item_id === targetItemId ? updatedItem : it)),
          },
        };
      });
    } catch (err) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể thay thế món.'));
    } finally {
      setApplyingSwapId(null);
    }
  };

  const handleAddSuggestedToSlot = async (mealTime, recipe) => {
    if (!mealTime || !recipe?.recipe_id) return;
    setApplyingSwapId(recipe.recipe_id);
    try {
      const data = await authRequest('/api/meal-plans/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_date: selectedDate, meal_time: mealTime, recipe_id: recipe.recipe_id }),
      });
      const newItem = data?.item;
      if (!newItem) return;
      setPlans((prev) => {
        const existing = prev[selectedDate] || { plan_id: newItem.plan_id, reminder_time: null, items: [] };
        const baseItems = (existing.items || []).filter((it) => it.item_id !== newItem.item_id);
        return { ...prev, [selectedDate]: { ...existing, items: [...baseItems, newItem] } };
      });
    } catch (err) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể thêm món.'));
    } finally {
      setApplyingSwapId(null);
    }
  };

  const loadSuggestions = async () => {
    setLoadingSuggestions(true);
    try {
      const data = await authRequest(`/api/meal-plans/suggestions?date=${selectedDate}&meal_time=${addModal.mealTime}`);
      setSuggestions(data?.suggestions || []);
      setSuggestionMeta(data?.meta || null);
    } catch {
      setSuggestions([]);
      setSuggestionMeta(null);
    }
    finally { setLoadingSuggestions(false); }
  };

  const handleAddRecipe = async (recipe) => {
    setAddModal((m) => ({ ...m, visible: false }));
    try {
      const data = await authRequest('/api/meal-plans/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_date: selectedDate, meal_time: addModal.mealTime, recipe_id: recipe.recipe_id }),
      });
      const newItem = data?.item;
      if (!newItem) return;
      setPlans((prev) => {
        const existing = prev[selectedDate] || { plan_id: newItem.plan_id, reminder_time: null, items: [] };
        const baseItems = (existing.items || []).filter((it) => it.item_id !== newItem.item_id);
        const nextItems = [...baseItems, newItem];
        if (existing.reminder_time) {
          const uncooked = nextItems.filter((it) => !it.is_cooked).length;
          scheduleMealPlanReminder(selectedDate, existing.reminder_time, uncooked).catch(() => {});
        }
        return { ...prev, [selectedDate]: { ...existing, items: nextItems } };
      });
    } catch (err) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể thêm món.'));
    }
  };

  const handleAddMealSet = async (mealSet) => {
    setAddModal((m) => ({ ...m, visible: false }));
    try {
      const data = await authRequest('/api/meal-plans/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_date: selectedDate, meal_time: addModal.mealTime, meal_set_id: mealSet.meal_set_id }),
      });
      const addedItems = Array.isArray(data?.items) && data.items.length > 0
        ? data.items
        : (data?.item ? [data.item] : []);
      if (addedItems.length === 0) return;
      setPlans((prev) => {
        const existing = prev[selectedDate] || { plan_id: addedItems[0].plan_id, reminder_time: null, items: [] };
        const addedIdSet = new Set(addedItems.map((it) => it.item_id));
        const baseItems = (existing.items || []).filter((it) => !addedIdSet.has(it.item_id));
        const nextItems = [...baseItems, ...addedItems];
        if (existing.reminder_time) {
          const uncooked = nextItems.filter((it) => !it.is_cooked).length;
          scheduleMealPlanReminder(selectedDate, existing.reminder_time, uncooked).catch(() => {});
        }
        return { ...prev, [selectedDate]: { ...existing, items: nextItems } };
      });
    } catch (err) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể thêm mâm cơm.'));
    }
  };

  const handleAddPlanToShoppingList = async (targetItems, scopeLabel) => {
    const sourceItems = (targetItems || []).filter((it) => !it.is_cooked);
    const itemsToUse = sourceItems.length > 0 ? sourceItems : (targetItems || []);
    if (itemsToUse.length === 0) {
      Alert.alert('Chưa có món', 'Hãy thêm món vào lịch trước khi thêm nguyên liệu đi chợ.');
      return;
    }

    const entries = [];
    const parseIngArray = (raw) => {
      if (Array.isArray(raw)) return raw;
      if (typeof raw === 'string') {
        try {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return [];
    };

    const pushRecipeIngredients = (recipe, fallbackIngs = null) => {
      if (!recipe) return;
      const ings = fallbackIngs || parseIngArray(recipe.ingredients_json);
      ings.forEach((ing) => {
        const name = String(ing?.name || '').trim();
        if (!name) return;
        entries.push({
          name,
          qty: ing?.quantity ?? ing?.qty ?? '',
          unit: ing?.unit ?? '',
          recipeId: recipe.recipe_id,
          recipeTitle: recipe.title,
          targetDate: selectedDate,
        });
      });
    };

    const recipesNeedingFetch = [];
    const collectRecipe = (recipe) => {
      if (!recipe) return;
      const parsed = parseIngArray(recipe.ingredients_json);
      if (parsed.length > 0) {
        pushRecipeIngredients(recipe, parsed);
      } else if (recipe.recipe_id) {
        recipesNeedingFetch.push(recipe);
      }
    };

    const mealSetsNeedingFetch = [];
    itemsToUse.forEach((it) => {
      if (it.recipe) {
        collectRecipe(it.recipe);
      }
      const setRecipesList = Array.isArray(it.meal_set?.meal_set_recipes)
        ? it.meal_set.meal_set_recipes
        : (Array.isArray(it.meal_set?.recipes) ? it.meal_set.recipes : null);
      if (setRecipesList && setRecipesList.length > 0) {
        setRecipesList.forEach((sr) => collectRecipe(sr?.recipe || sr));
      } else if (it.meal_set_id) {
        mealSetsNeedingFetch.push(it.meal_set_id);
      }
    });

    if (mealSetsNeedingFetch.length > 0) {
      const uniqueSetIds = [...new Set(mealSetsNeedingFetch.map(Number).filter(Boolean))];
      const setResponses = await Promise.all(
        uniqueSetIds.map(async (msId) => {
          try {
            const res = await authRequest(`/api/meal-sets/${msId}/recipes`);
            return Array.isArray(res?.recipes) ? res.recipes : [];
          } catch {
            return [];
          }
        })
      );
      setResponses.forEach((list) => {
        list.forEach((r) => collectRecipe(r));
      });
    }

    if (recipesNeedingFetch.length > 0) {
      const uniqueIds = [...new Set(recipesNeedingFetch.map((r) => r.recipe_id))];
      const fetched = await Promise.all(
        uniqueIds.map(async (rid) => {
          try {
            const res = await request(`/api/recipes/${rid}`);
            return res?.recipe || res?.data || res;
          } catch {
            return null;
          }
        })
      );
      const fetchedMap = new Map();
      fetched.forEach((r) => {
        if (r?.recipe_id) fetchedMap.set(Number(r.recipe_id), r);
      });
      recipesNeedingFetch.forEach((r) => {
        const full = fetchedMap.get(Number(r.recipe_id));
        if (full) {
          pushRecipeIngredients({ ...r, ...full }, parseIngArray(full.ingredients_json));
        }
      });
    }

    if (entries.length === 0) {
      Alert.alert('Chưa có dữ liệu nguyên liệu', 'Các món được chọn chưa có danh sách nguyên liệu chi tiết.');
      return;
    }

    try {
      const userId = user?.userId || user?.user_id;
      const { addedCount, skippedCount } = await addIngredientsToShoppingList(userId, entries, selectedDate);
      loadSyncPrepAndShopping();
      const displayDate = formatDisplayDate(new Date(`${selectedDate}T00:00:00`));
      if (addedCount > 0) {
        Alert.alert(
          'Đã thêm vào Giỏ đi chợ',
          `Đã thêm ${addedCount} nguyên liệu (${scopeLabel}) cho ngày ${displayDate}.${skippedCount > 0 ? ` (${skippedCount} nguyên liệu đã có sẵn)` : ''}`
        );
      } else {
        Alert.alert('Đã có trong giỏ', `Tất cả nguyên liệu của ${scopeLabel} ngày ${displayDate} đã có sẵn trong Giỏ đi chợ.`);
      }
    } catch {
      Alert.alert('Lỗi', 'Không thể thêm nguyên liệu vào Giỏ đi chợ.');
    }
  };

  const handleRemoveItem = async (itemId) => {
    Alert.alert('Xóa món', 'Bạn có chắc muốn xóa khỏi kế hoạch?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa', style: 'destructive', onPress: async () => {
          try {
            await authRequest(`/api/meal-plans/items/${itemId}`, { method: 'DELETE' });
            setPlans((prev) => {
              const p = prev[selectedDate];
              if (!p) return prev;
              const nextItems = p.items.filter((i) => i.item_id !== itemId);
              if (p.reminder_time) {
                const uncooked = nextItems.filter((it) => !it.is_cooked).length;
                scheduleMealPlanReminder(selectedDate, p.reminder_time, uncooked).catch(() => {});
              }
              return { ...prev, [selectedDate]: { ...p, items: nextItems } };
            });
          } catch (err) {
            Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể xóa món.'));
          }
        },
      },
    ]);
  };

  const handleToggleCooked = async (item) => {
    if (Boolean(item?.is_cooked)) return;
    const nextCooked = true;
    try {
      const data = await authRequest(`/api/meal-plans/items/${item.item_id}/cooked`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_cooked: nextCooked }),
      });
      const updatedItem = data?.item;
      if (!updatedItem) return;
      setPlans((prev) => {
        const p = prev[selectedDate];
        if (!p) return prev;
        const nextItems = (p.items || []).map((it) => (it.item_id === item.item_id ? updatedItem : it));
        if (p.reminder_time) {
          const uncooked = nextItems.filter((it) => !it.is_cooked).length;
          if (nextItems.length > 0 && uncooked === 0) {
            scheduleMealPlanReminder(selectedDate, null, 0).catch(() => {});
          } else {
            scheduleMealPlanReminder(selectedDate, p.reminder_time, uncooked).catch(() => {});
          }
        }
        return {
          ...prev,
          [selectedDate]: {
            ...p,
            items: nextItems,
          },
        };
      });
    } catch (err) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể cập nhật trạng thái đã nấu.'));
    }
  };

  const handleSaveReminder = async (timeStr) => {
    setReminderModal({ visible: false, currentTime: null });
    const cleanTime = timeStr?.trim() || null;
    try {
      const data = await authRequest('/api/meal-plans/reminder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_date: selectedDate, reminder_time: cleanTime }),
      });
      const updated = data?.plan;
      if (updated) {
        setPlans((prev) => {
          const p = prev[selectedDate] || { plan_id: updated.plan_id, items: [] };
          return { ...prev, [selectedDate]: { ...p, plan_id: updated.plan_id, reminder_time: updated.reminder_time } };
        });
        const dayItemsNow = plans[selectedDate]?.items || [];
        const uncookedCount = dayItemsNow.filter((it) => !it.is_cooked).length;
        const notifRes = await scheduleMealPlanReminder(
          selectedDate,
          updated.reminder_time,
          uncookedCount || dayItemsNow.length
        );
        if (updated.reminder_time) {
          if (notifRes.reason === 'permission_denied') {
            Alert.alert('Chưa cấp quyền thông báo', 'Đã lưu giờ nhắc trên server, nhưng bạn cần cấp quyền Thông báo để máy đổ chuông.');
          } else if (notifRes.reason === 'past_time') {
            Alert.alert('Giờ đã qua', 'Đã lưu giờ nhắc, nhưng giờ này đã qua trong ngày nên thông báo không được đặt lịch.');
          } else if (notifRes.reason === 'web_too_far') {
            Alert.alert('Đã lưu nhắc nhở', `Đã lưu giờ nhắc ${updated.reminder_time}. Trên trình duyệt web, thông báo chỉ kêu khi bạn mở app trong vòng 24 giờ tới.`);
          } else if (notifRes.reason === 'schedule_error') {
            Alert.alert('Không thể đặt chuông', 'Đã lưu giờ nhắc trên server nhưng thiết bị không đặt được thông báo cục bộ.');
          } else if (notifRes.scheduled) {
            const extra = notifRes.mode === 'web_in_app' || notifRes.mode === 'in_app_fallback'
              ? ' (sẽ nhắc khi ứng dụng đang mở)'
              : '';
            Alert.alert('Đã đặt nhắc nhở', `Ứng dụng sẽ thông báo vào lúc ${updated.reminder_time}${extra}.`);
          }
        } else {
          Alert.alert('Đã tắt nhắc nhở', `Đã xóa giờ nhắc cho ngày ${selectedDate}.`);
        }
      }
    } catch (err) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể cập nhật nhắc nhở.'));
    }
  };

  if (isGuest) {
    return (
      <ScreenShell>
        <View style={ss.guestWrap}>
          <MaterialCommunityIcons name="calendar-month" size={64} color={COLORS.primary} />
          <Text style={ss.guestTitle}>Lịch nấu ăn theo tuần</Text>
          <Text style={ss.guestSub}>Đăng nhập để lên kế hoạch bữa ăn hàng ngày, nhận gợi ý phù hợp và đặt nhắc nhở.</Text>
          <Pressable style={ss.guestBtn} onPress={onLoginPress}>
            <Text style={ss.guestBtnText}>Đăng nhập</Text>
          </Pressable>
        </View>
      </ScreenShell>
    );
  }

  const dayItems = selectedPlan?.items || [];
  const cookedCount = dayItems.filter((it) => Boolean(it.is_cooked)).length;
  const dayCalStats = getItemsCalorieStats(dayItems);

  return (
    <ScreenShell edges={['bottom']}>
      {/* Header */}
      <View style={ss.header}>
        {calendarExpanded ? (
          <Pressable onPress={handleToggleCalendarMode} hitSlop={12} style={ss.collapseBtn}>
            <Feather name="chevron-left" size={20} color={COLORS.primary} />
            <Text style={ss.collapseBtnText}>Lịch tuần</Text>
          </Pressable>
        ) : onBack ? (
          <Pressable onPress={onBack} hitSlop={12} style={ss.backBtn}>
            <Feather name="arrow-left" size={20} color={COLORS.text} />
          </Pressable>
        ) : null}

        {!calendarExpanded ? (
          <View style={ss.weekNav}>
            <Pressable onPress={handlePrevWeek} hitSlop={12} style={ss.navArrowBtn}>
              <Feather name="chevron-left" size={20} color={COLORS.text} />
            </Pressable>
            <Pressable onPress={handleToggleCalendarMode} style={ss.monthTrigger}>
              <Feather name="calendar" size={14} color={COLORS.primary} />
              <Text style={ss.monthLabel}>{formatMonthYear(weekDates[3])}</Text>
              <Feather name="chevron-down" size={14} color={COLORS.primaryDeep} />
            </Pressable>
            <Pressable onPress={handleNextWeek} hitSlop={12} style={ss.navArrowBtn}>
              <Feather name="chevron-right" size={20} color={COLORS.text} />
            </Pressable>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <View style={ss.headerRightActions}>
          {selectedDate !== today ? (
            <Pressable onPress={() => handleSelectAnyDate(today)} hitSlop={8} style={ss.todayChip}>
              <Text style={ss.todayChipText}>Hôm nay</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={handleToggleCalendarMode}
            hitSlop={10}
            style={[ss.modeToggleBtn, calendarExpanded && ss.modeToggleBtnActive]}
          >
            <MaterialCommunityIcons
              name={calendarExpanded ? 'calendar-week' : 'calendar-month'}
              size={19}
              color={calendarExpanded ? COLORS.white : COLORS.primary}
            />
          </Pressable>
        </View>
      </View>

      {calendarExpanded ? (
        <InlineMonthCalendar
          viewMonth={viewMonth}
          selectedDate={selectedDate}
          today={today}
          plans={plans}
          swipeHandlers={monthSwipeResponder.panHandlers}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onSelectDate={handleSelectAnyDate}
        />
      ) : (
        <>
          <View {...weekSwipeResponder.panHandlers}>
            <WeekStrip
              weekDates={weekDates}
              selectedDate={selectedDate}
              plans={plans}
              onSelectDate={setSelectedDate}
            />
          </View>

          {loading ? (
            <View style={ss.centered}><ActivityIndicator color={COLORS.primary} /></View>
          ) : (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={ss.dayContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Date header + reminder */}
              <View style={ss.dayHeader}>
                <View>
                  <Text style={ss.dayHeaderText}>
                    {formatDisplayDate(new Date(selectedDate + 'T00:00:00'))}
                    {selectedDate === today ? '  •  Hôm nay' : ''}
                  </Text>
                  {dayItems.length > 0 ? (
                    <Text style={ss.dayCalText}>
                      Đã nấu {cookedCount}/{dayItems.length} món
                      {dayCalStats.total > 0
                        ? ` • ${dayCalStats.cooked > 0 ? `${dayCalStats.cooked}/` : ''}${dayCalStats.total} kcal`
                        : ''}
                    </Text>
                  ) : null}
                </View>
                <View style={ss.dayHeaderActions}>
                  {dayItems.length > 0 ? (
                    <Pressable
                      hitSlop={8}
                      onPress={() => handleAddPlanToShoppingList(dayItems, 'cả ngày')}
                      style={ss.shopQuickBtn}
                    >
                      <Feather name="shopping-bag" size={14} color={COLORS.infoDark} />
                      <Text style={ss.shopQuickText}>Đi chợ</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    hitSlop={8}
                    onPress={() => setReminderModal({ visible: true, currentTime: selectedPlan?.reminder_time })}
                    style={ss.reminderBtn}
                  >
                    <Feather name="bell" size={16} color={selectedPlan?.reminder_time ? COLORS.primary : COLORS.textMuted} />
                    {selectedPlan?.reminder_time
                      ? <Text style={ss.reminderTimeText}>{selectedPlan.reminder_time}</Text>
                      : <Text style={ss.reminderSetText}>Nhắc nhở</Text>}
                  </Pressable>
                </View>
              </View>

              {/* Daily calorie balance & replacement advice */}
              {dayItems.length > 0 && balanceAdvice ? (
                <View
                  style={[
                    ss.balanceCard,
                    balanceAdvice.balance_status === 'OVER' && ss.balanceCardOver,
                    balanceAdvice.balance_status === 'UNDER' && ss.balanceCardUnder,
                    balanceAdvice.balance_status === 'BALANCED' && ss.balanceCardBalanced,
                  ]}
                >
                  <View style={ss.balanceHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={ss.balanceTitle}>
                        Calo hôm nay: {balanceAdvice.planned_calories} / {balanceAdvice.daily_target_calories} kcal
                      </Text>
                      <Text style={ss.balanceSub}>
                        {balanceAdvice.balance_status === 'OVER'
                          ? `Vượt +${Math.abs(balanceAdvice.diff_calories)} kcal so với mục tiêu ngày`
                          : balanceAdvice.balance_status === 'UNDER'
                            ? `Còn thiếu ${Math.abs(balanceAdvice.diff_calories)} kcal so với mục tiêu ngày`
                            : 'Khẩu phần ngày đang cân bằng với mục tiêu của bạn'}
                      </Text>
                    </View>
                    <View
                      style={[
                        ss.balancePill,
                        balanceAdvice.balance_status === 'OVER' && ss.balancePillOver,
                        balanceAdvice.balance_status === 'UNDER' && ss.balancePillUnder,
                        balanceAdvice.balance_status === 'BALANCED' && ss.balancePillBalanced,
                      ]}
                    >
                      <Text
                        style={[
                          ss.balancePillText,
                          balanceAdvice.balance_status === 'OVER' && ss.balancePillTextOver,
                          balanceAdvice.balance_status === 'UNDER' && ss.balancePillTextUnder,
                          balanceAdvice.balance_status === 'BALANCED' && ss.balancePillTextBalanced,
                        ]}
                      >
                        {balanceAdvice.balance_status === 'OVER'
                          ? 'Vượt calo'
                          : balanceAdvice.balance_status === 'UNDER'
                            ? 'Thiếu calo'
                            : 'Đạt chuẩn'}
                      </Text>
                    </View>
                  </View>

                  {balanceAdvice.balance_status !== 'BALANCED' &&
                  Array.isArray(balanceAdvice.replacements) &&
                  balanceAdvice.replacements.length > 0 ? (
                    <View style={ss.balanceSuggestWrap}>
                      <Text style={ss.balanceSuggestLabel}>
                        {balanceAdvice.action_type === 'ADD'
                          ? `Gợi ý thêm vào ${MEAL_SLOTS.find((s) => s.key === balanceAdvice.target_meal_time)?.label || 'bữa ăn'}:`
                          : `Gợi ý thay "${balanceAdvice.target_item?.title}" (${Math.round(Number(balanceAdvice.target_item?.total_calories) || 0)} kcal):`}
                      </Text>
                      {balanceAdvice.replacements.map((rep, rIdx) => (
                        <View key={`rep-${rep.recipe_id}-${rIdx}`} style={ss.balanceRepRow}>
                          {rep.image_url ? (
                            <Image source={{ uri: rep.image_url }} style={ss.balanceRepImg} />
                          ) : (
                            <View style={[ss.balanceRepImg, ss.slotItemImgPlaceholder]} />
                          )}
                          <Pressable
                            style={{ flex: 1 }}
                            onPress={() => onOpenRecipeDetail?.(rep.recipe_id, { planDate: selectedDate })}
                          >
                            <Text style={ss.balanceRepTitle} numberOfLines={1}>{rep.title}</Text>
                            <Text style={ss.balanceRepMeta}>
                              {Math.round(Number(rep.total_calories) || 0)} kcal • {Number(rep.cooking_time) || 0} phút
                            </Text>
                          </Pressable>
                          <Pressable
                            style={ss.balanceRepBtn}
                            disabled={applyingSwapId === rep.recipe_id}
                            onPress={() => {
                              if (balanceAdvice.action_type === 'ADD') {
                                handleAddSuggestedToSlot(balanceAdvice.target_meal_time, rep);
                              } else if (balanceAdvice.target_item?.item_id) {
                                handleReplacePlanItem(balanceAdvice.target_item.item_id, rep);
                              }
                            }}
                          >
                            <Text style={ss.balanceRepBtnText}>
                              {applyingSwapId === rep.recipe_id
                                ? '...'
                                : balanceAdvice.action_type === 'ADD'
                                  ? 'Thêm'
                                  : 'Đổi món'}
                            </Text>
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Meal slots */}
              {MEAL_SLOTS.map((slot) => {
                const items = (selectedPlan?.items || []).filter((it) => it.meal_time === slot.key);
                const slotCalStats = getItemsCalorieStats(items);
                return (
                  <View key={slot.key} style={ss.slotCard}>
                    <View style={ss.slotHeader}>
                      <MaterialCommunityIcons name={slot.icon} size={18} color={COLORS.primary} />
                      <Text style={ss.slotLabel}>{slot.label}</Text>
                      {slotCalStats.total > 0 ? (
                        <View style={ss.slotCalBadge}>
                          <Text style={ss.slotCalBadgeText}>
                            {slotCalStats.cooked > 0 ? `${slotCalStats.cooked}/` : ''}
                            {slotCalStats.total} kcal
                          </Text>
                        </View>
                      ) : null}
                      {items.length > 0 ? (
                        <Pressable
                          onPress={() => handleAddPlanToShoppingList(items, slot.label.toLowerCase())}
                          hitSlop={8}
                          style={ss.slotShopBtn}
                        >
                          <Feather name="shopping-bag" size={14} color={COLORS.infoDark} />
                        </Pressable>
                      ) : null}
                      <Pressable onPress={() => handleOpenAdd(slot.key)} hitSlop={8} style={ss.addBtn}>
                        <Feather name="plus" size={16} color={COLORS.primary} />
                        <Text style={ss.addBtnText}>Thêm</Text>
                      </Pressable>
                    </View>
                    {items.length === 0 ? (
                      <Text style={ss.slotEmpty}>Chưa có món. Nhấn + để thêm.</Text>
                    ) : (
                      items.map((item, itemIdx) => (
                        <SlotItem
                          key={`slot-item-${item?.item_id ?? 'x'}-${itemIdx}`}
                          item={item}
                          planDate={selectedDate}
                          shoppingList={shoppingList}
                          prepStatus={prepStatus}
                          onRemove={handleRemoveItem}
                          onToggleCooked={handleToggleCooked}
                          onOpenDetail={onOpenRecipeDetail}
                        />
                      ))
                    )}
                  </View>
                );
              })}

              <Pressable style={ss.profileLink} onPress={() => setPrefModalVisible(true)}>
                <Feather name="sliders" size={15} color={COLORS.primary} />
                <Text style={ss.profileLinkText}>Cập nhật sở thích cá nhân để nhận gợi ý tốt hơn</Text>
              </Pressable>
            </ScrollView>
          )}
        </>
      )}

      <AddItemModal
        visible={addModal.visible}
        mealTime={addModal.mealTime}
        favRecipes={favRecipes}
        favMealSets={favMealSets}
        suggestions={suggestions}
        suggestionMeta={suggestionMeta}
        loadingSuggestions={loadingSuggestions}
        onClose={() => setAddModal((m) => ({ ...m, visible: false }))}
        onAddRecipe={handleAddRecipe}
        onAddMealSet={handleAddMealSet}
        onOpenDetail={onOpenRecipeDetail}
        onLoadSuggestions={loadSuggestions}
      />

      <ReminderModal
        visible={reminderModal.visible}
        currentTime={reminderModal.currentTime}
        onClose={() => setReminderModal({ visible: false, currentTime: null })}
        onSave={handleSaveReminder}
      />

      <UserPreferenceModal
        visible={prefModalVisible}
        onClose={() => setPrefModalVisible(false)}
        onSaved={(savedPref) => {
          if (savedPref) setUserPreference(savedPref);
          loadBalanceAdvice();
          if (addModal.visible) loadSuggestions();
        }}
      />
    </ScreenShell>
  );
}

const ss = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 6,
  },
  backBtn: { padding: 4 },
  weekNav: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navArrowBtn: { padding: 4 },
  monthTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  monthLabel: { fontFamily: FONT_BOLD, fontSize: 14, color: COLORS.text, textTransform: 'capitalize' },
  todayChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  todayChipText: { fontFamily: FONT_BOLD, fontSize: 11, color: COLORS.white },
  collapseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
    paddingRight: 6,
  },
  collapseBtnText: { fontFamily: FONT_BOLD, fontSize: 14, color: COLORS.primary },
  headerRightActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modeToggleBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeToggleBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  inlineMonthWrap: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 14,
  },
  inlineMonthTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 10,
  },
  inlineMonthBigTitle: {
    fontFamily: FONT_BOLD,
    fontSize: 22,
    color: COLORS.text,
    textTransform: 'capitalize',
  },
  inlineMonthGrid: {
    flex: 1,
    marginTop: 4,
  },
  inlineMonthRow: {
    flex: 1,
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 6,
  },
  inlineMonthCell: {
    flex: 1,
    alignItems: 'center',
    minHeight: 54,
  },
  inlineDayBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineDayText: {
    fontFamily: FONT_BOLD,
    fontSize: 15,
    color: COLORS.text,
  },
  inlineDayWeekend: {
    color: COLORS.textMuted,
  },
  inlineMealTag: {
    marginTop: 3,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  inlineMealTagPlanned: {
    backgroundColor: COLORS.primarySoft,
  },
  inlineMealTagCooked: {
    backgroundColor: COLORS.successSoft,
  },
  inlineMealTagText: {
    fontFamily: FONT_BOLD,
    fontSize: 9.5,
  },
  inlineMealCalText: {
    fontFamily: FONT_MEDIUM,
    fontSize: 8.5,
    textAlign: 'center',
  },
  inlineMealTagTextPlanned: {
    color: COLORS.primaryDeep,
  },
  inlineMealTagTextCooked: {
    color: COLORS.successDeep,
  },
  inlineMonthHint: {
    textAlign: 'center',
    fontFamily: FONT_REGULAR,
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 8,
  },
  monthWeekLabelWeekend: {
    color: COLORS.textMuted,
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dayCell: { alignItems: 'center', flex: 1, paddingVertical: 4, borderRadius: 10 },
  dayCellSelected: { backgroundColor: COLORS.primarySoft },
  dayLabel: { fontFamily: FONT_MEDIUM, fontSize: 11, color: COLORS.textMuted, marginBottom: 4 },
  dayLabelSelected: { color: COLORS.primaryDeep },
  dayBubble: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  dayDoneBadge: {
    position: 'absolute',
    top: -3,
    right: -4,
    backgroundColor: COLORS.surface,
    borderRadius: 999,
  },
  suggestMetaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  suggestMetaText: {
    flex: 1,
    fontFamily: FONT_MEDIUM,
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  balanceCard: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  balanceCardOver: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  balanceCardUnder: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  balanceCardBalanced: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.successBorderLight,
  },
  balanceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  balanceTitle: {
    fontFamily: FONT_BOLD,
    fontSize: 13.5,
    color: COLORS.text,
  },
  balanceSub: {
    fontFamily: FONT_REGULAR,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  balancePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  balancePillOver: { backgroundColor: '#fee2e2' },
  balancePillUnder: { backgroundColor: '#fef3c7' },
  balancePillBalanced: { backgroundColor: '#dcfce7' },
  balancePillText: { fontFamily: FONT_BOLD, fontSize: 11.5 },
  balancePillTextOver: { color: '#b91c1c' },
  balancePillTextUnder: { color: '#b45309' },
  balancePillTextBalanced: { color: COLORS.successDeep },
  balanceSuggestWrap: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
    paddingTop: 8,
  },
  balanceSuggestLabel: {
    fontFamily: FONT_BOLD,
    fontSize: 12,
    color: COLORS.text,
  },
  balanceRepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  balanceRepImg: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
  },
  balanceRepTitle: {
    fontFamily: FONT_BOLD,
    fontSize: 12.5,
    color: COLORS.text,
  },
  balanceRepMeta: {
    fontFamily: FONT_REGULAR,
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  balanceRepBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  balanceRepBtnText: {
    fontFamily: FONT_BOLD,
    fontSize: 12,
    color: COLORS.white,
  },
  dayBubbleSelected: { backgroundColor: COLORS.primary },
  dayBubbleToday: { borderWidth: 1.5, borderColor: COLORS.primary },
  dayNum: { fontFamily: FONT_BOLD, fontSize: 13, color: COLORS.text },
  dayNumSelected: { color: COLORS.white },
  dayNumToday: { color: COLORS.primary },
  weekDayCal: { fontFamily: FONT_BOLD, fontSize: 9.5, marginTop: 2 },
  weekDayCalPlanned: { color: COLORS.primaryDeep },
  weekDayCalCooked: { color: COLORS.successDeep },
  weekDayCalEmpty: { fontSize: 9.5, marginTop: 2 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dayContent: { padding: 14, gap: 12, paddingBottom: 40 },
  dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  dayHeaderText: { fontFamily: FONT_BOLD, fontSize: 15, color: COLORS.textHeading },
  dayCalText: { fontFamily: FONT_REGULAR, fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  reminderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reminderTimeText: { fontFamily: FONT_BOLD, fontSize: 13, color: COLORS.primary },
  reminderSetText: { fontFamily: FONT_MEDIUM, fontSize: 13, color: COLORS.textMuted },
  slotCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  slotHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotLabel: { flex: 1, fontFamily: FONT_BOLD, fontSize: 15, color: COLORS.text },
  slotCalBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  slotCalBadgeText: { fontFamily: FONT_BOLD, fontSize: 11, color: COLORS.primaryDark },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft,
  },
  addBtnText: { fontFamily: FONT_BOLD, fontSize: 12, color: COLORS.primaryDeep },
  slotEmpty: { fontFamily: FONT_REGULAR, fontSize: 13, color: COLORS.textMuted, fontStyle: 'italic' },
  slotItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  slotItemWrap: { gap: 4 },
  slotItemCooked: { opacity: 0.85 },
  slotItemSetTag: { fontFamily: FONT_MEDIUM, fontSize: 11, color: COLORS.infoDark },
  setExpandBtn: {
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  setExpandBtnText: {
    fontFamily: FONT_BOLD,
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  setRecipesList: { paddingLeft: 12, gap: 6, paddingTop: 4, paddingBottom: 4 },
  setRecipeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  setRecipeThumb: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
  },
  setRecipeName: { fontFamily: FONT_BOLD, fontSize: 12.5, color: COLORS.text },
  setRecipeMeta: { fontFamily: FONT_REGULAR, fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  dayHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shopQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.infoSoft,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
  },
  shopQuickText: { fontFamily: FONT_BOLD, fontSize: 12, color: COLORS.infoDark },
  slotShopBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.infoSoft,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  checkBtnActive: {
    backgroundColor: COLORS.successStrong,
    borderColor: COLORS.successStrong,
  },
  slotItemImg: { width: 46, height: 46, borderRadius: 10, backgroundColor: COLORS.surfaceMuted },
  slotItemImgPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  slotItemBody: { flex: 1 },
  slotItemTitle: { fontFamily: FONT_MEDIUM, fontSize: 14, color: COLORS.text },
  slotItemTitleCooked: { textDecorationLine: 'line-through', color: COLORS.textMuted },
  slotItemMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 3 },
  prepBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  prepBadgeReady: {
    backgroundColor: COLORS.successSoft || '#dcfce7',
  },
  prepBadgePartial: {
    backgroundColor: COLORS.infoSoft || '#e0f2fe',
  },
  prepBadgeText: {
    fontFamily: FONT_BOLD,
    fontSize: 10.5,
  },
  prepBadgeTextReady: {
    color: COLORS.successDeep || '#166534',
  },
  prepBadgeTextPartial: {
    color: COLORS.infoDark || '#0369a1',
  },
  cookNowMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.successStrong || COLORS.success,
  },
  cookNowMiniText: {
    fontFamily: FONT_BOLD,
    fontSize: 11,
    color: COLORS.white,
  },
  slotItemCal: { fontFamily: FONT_REGULAR, fontSize: 12, color: COLORS.primaryDark },
  cookedBadge: {
    backgroundColor: COLORS.successSoft || '#dcfce7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  cookedBadgeText: { fontFamily: FONT_BOLD, fontSize: 10, color: COLORS.successDeep },
  cookPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  cookPillActive: {
    backgroundColor: COLORS.successSoft || '#dcfce7',
    borderColor: COLORS.successStrong,
  },
  cookPillText: { fontFamily: FONT_MEDIUM, fontSize: 11, color: COLORS.textSecondary },
  cookPillTextActive: { fontFamily: FONT_BOLD, color: COLORS.successDeep },
  slotItemRemove: { padding: 6 },
  profileLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  profileLinkText: { fontFamily: FONT_MEDIUM, fontSize: 13, color: COLORS.primaryDeep },
  modalContainer: { flex: 1, backgroundColor: COLORS.background },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: { fontFamily: FONT_BOLD, fontSize: 16, color: COLORS.text },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primary },
  tabBtnText: { fontFamily: FONT_MEDIUM, fontSize: 12, color: COLORS.textSecondary },
  tabBtnTextActive: { fontFamily: FONT_BOLD, fontSize: 12, color: COLORS.primaryDeep },
  emptyText: { fontFamily: FONT_REGULAR, fontSize: 14, color: COLORS.textMuted, textAlign: 'center', marginTop: 32 },
  suggestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  suggestImg: { width: 54, height: 54, borderRadius: 10, backgroundColor: COLORS.surfaceMuted },
  suggestImgPlaceholder: { backgroundColor: COLORS.surfaceMuted },
  suggestBody: { flex: 1 },
  suggestTitle: { fontFamily: FONT_BOLD, fontSize: 14, color: COLORS.text },
  suggestCal: { fontFamily: FONT_REGULAR, fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  suggestReason: { fontFamily: FONT_MEDIUM, fontSize: 11, color: COLORS.primaryDark, marginTop: 2 },
  mealSetCard: {
    backgroundColor: COLORS.surface,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  mealSetTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mealSetHeaderTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mealSetAddBtn: {
    padding: 4,
  },
  mealSetInnerList: {
    gap: 8,
    paddingTop: 2,
  },
  mealSetInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  mealSetInnerImg: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
  },
  mealSetInnerBody: {
    flex: 1,
  },
  mealSetInnerTitle: {
    fontFamily: FONT_BOLD,
    fontSize: 13.5,
    color: COLORS.text,
  },
  mealSetInnerMeta: {
    fontFamily: FONT_REGULAR,
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  overlayBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  reminderCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },
  reminderTitle: { fontFamily: FONT_BOLD, fontSize: 16, color: COLORS.text },
  reminderHint: { fontFamily: FONT_REGULAR, fontSize: 12, color: COLORS.textMuted },
  presetRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  presetChipActive: { backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primary },
  presetText: { fontFamily: FONT_MEDIUM, fontSize: 12, color: COLORS.textSecondary },
  presetTextActive: { color: COLORS.primaryDeep, fontFamily: FONT_BOLD },
  reminderInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONT_BOLD,
    fontSize: 16,
    color: COLORS.text,
    textAlign: 'center',
  },
  testNotifBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  testNotifText: { fontFamily: FONT_MEDIUM, fontSize: 12, color: COLORS.primaryDeep },
  reminderActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  reminderCancel: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  reminderCancelText: { fontFamily: FONT_MEDIUM, fontSize: 14, color: COLORS.textSecondary },
  reminderSave: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  reminderSaveText: { fontFamily: FONT_BOLD, fontSize: 14, color: COLORS.white },
  guestWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  guestTitle: { fontFamily: FONT_BOLD, fontSize: 18, color: COLORS.text },
  guestSub: { fontFamily: FONT_REGULAR, fontSize: 14, color: COLORS.textMuted, textAlign: 'center' },
  guestBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  guestBtnText: { fontFamily: FONT_BOLD, fontSize: 14, color: COLORS.white },
  monthCalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  monthCalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthNavBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  monthCalTitle: {
    fontFamily: FONT_BOLD,
    fontSize: 16,
    color: COLORS.text,
    textTransform: 'capitalize',
  },
  monthWeekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  monthWeekLabel: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: FONT_MEDIUM,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  monthCell: {
    width: '14.28%',
    alignItems: 'center',
    paddingVertical: 4,
  },
  monthDayBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthDayToday: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  monthDaySelected: {
    backgroundColor: COLORS.primary,
  },
  monthDayText: {
    fontFamily: FONT_MEDIUM,
    fontSize: 13,
    color: COLORS.text,
  },
  monthDayTextToday: {
    fontFamily: FONT_BOLD,
    color: COLORS.primary,
  },
  monthDayTextSelected: {
    fontFamily: FONT_BOLD,
    color: COLORS.white,
  },
  monthDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 2,
  },
  monthDotPlanned: { backgroundColor: COLORS.primary },
  monthDotCooked: { backgroundColor: COLORS.successStrong },
  monthDotSelected: { backgroundColor: COLORS.primaryDeep },
  monthDotPlaceholder: { width: 5, height: 5, marginTop: 2 },
  monthCalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  todayJumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
  },
  todayJumpText: { fontFamily: FONT_BOLD, fontSize: 13, color: COLORS.primaryDeep },
  monthCloseBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  monthCloseText: { fontFamily: FONT_MEDIUM, fontSize: 13, color: COLORS.textSecondary },
});
