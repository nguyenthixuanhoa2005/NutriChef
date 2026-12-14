import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  LayoutAnimation,
  PanResponder,
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  UIManager,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppButton,
  AppCard,
  AppInput,
  AppModal,
  COLORS,
  EmptyState,
  LoadingState,
  PageHeader,
  ScreenShell,
  THEME,
} from '../root';
import {
  getPrepListKey,
  getTodayIso,
  loadShoppingItems,
  notifyShoppingSync,
  saveShoppingItems,
  subscribeShoppingSync,
} from '../utils/shoppingListStorage';
import GroceryOrderModal from '../components/GroceryOrderModal';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const toISODate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getMondayOfWeek = (date) => {
  const d = new Date(date);
  const dow = d.getDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDaysDate = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};

const formatMonthYear = (d) =>
  new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(d);

const addDaysIso = (iso, days) => {
  const base = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(base.getTime())) return iso;
  base.setDate(base.getDate() + days);
  return toISODate(base);
};

const formatShoppingDateLabel = (iso, todayIso) => {
  if (!iso) return 'Hôm nay';
  const tomorrowIso = addDaysIso(todayIso, 1);
  const [, m, d] = iso.split('-');
  const short = `${Number(d)}/${Number(m)}`;
  if (iso === todayIso) return `Hôm nay (${short})`;
  if (iso === tomorrowIso) return `Ngày mai (${short})`;
  const dateObj = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dateObj.getTime())) return iso;
  const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'short' }).format(dateObj);
  return `${weekday}, ${short}`;
};

export default function ShoppingListScreen({
  onNavigateShopping,
  isGuest = false,
  user,
  usageCount,
  isActive = true,
  canGoBack = false,
  backLabel = 'Quay lại',
  onGoBack,
  onOpenRecipeDetail,
  onLoginPress,
  onSignupPress,
  onRequestLogout,
  onNavigateHome,
  onNavigateSuggest,
  onNavigateMeal,
  onNavigateRecipeSubmission,
  onNavigateFavorites,
  onNavigateUpgrade,
  onAchievementPress,
}) {
  const todayIso = getTodayIso();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDateFilter, setSelectedDateFilter] = useState(todayIso);
  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek(new Date()));
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [modalVisible, setModalVisible] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('');
  const [newItemDate, setNewItemDate] = useState(todayIso);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [readyToCookNotice, setReadyToCookNotice] = useState(null);
  const [groceryModalVisible, setGroceryModalVisible] = useState(false);

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysDate(weekStart, i)),
    [weekStart]
  );

  const dayStatsMap = useMemo(() => {
    const map = new Map();
    list.forEach((it) => {
      const key = it.targetDate || todayIso;
      const cur = map.get(key) || { total: 0, done: 0 };
      cur.total += 1;
      if (it.checked) cur.done += 1;
      map.set(key, cur);
    });
    return map;
  }, [list, todayIso]);

  const handleSelectCalendarDate = useCallback((iso) => {
    const picked = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(picked.getTime())) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedDateFilter(iso);
    setWeekStart(getMondayOfWeek(picked));
    setViewMonth(new Date(picked.getFullYear(), picked.getMonth(), 1));
    setCalendarExpanded(false);
  }, []);

  const handlePrevWeek = useCallback(() => {
    setWeekStart((s) => addDaysDate(s, -7));
    setSelectedDateFilter((prev) => (prev === 'ALL' ? 'ALL' : addDaysIso(prev, -7)));
  }, []);

  const handleNextWeek = useCallback(() => {
    setWeekStart((s) => addDaysDate(s, 7));
    setSelectedDateFilter((prev) => (prev === 'ALL' ? 'ALL' : addDaysIso(prev, 7)));
  }, []);

  const handleToggleCalendarMode = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCalendarExpanded((prev) => {
      const next = !prev;
      if (next) {
        const baseIso = selectedDateFilter !== 'ALL' ? selectedDateFilter : todayIso;
        const base = new Date(`${baseIso}T00:00:00`);
        if (!Number.isNaN(base.getTime())) {
          setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
        }
      }
      return next;
    });
  }, [selectedDateFilter, todayIso]);

  const handlePrevMonth = useCallback(() => {
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1));
  }, []);

  const handleNextMonth = useCallback(() => {
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1));
  }, []);

  const weekSwipeRef = useRef({ prev: handlePrevWeek, next: handleNextWeek });
  weekSwipeRef.current = { prev: handlePrevWeek, next: handleNextWeek };
  const weekSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gs) =>
          Math.abs(gs.dx) > 24 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
        onPanResponderRelease: (_evt, gs) => {
          if (gs.dx <= -48) weekSwipeRef.current.next();
          else if (gs.dx >= 48) weekSwipeRef.current.prev();
        },
      }),
    []
  );

  const monthSwipeRef = useRef({ prev: handlePrevMonth, next: handleNextMonth });
  monthSwipeRef.current = { prev: handlePrevMonth, next: handleNextMonth };
  const monthSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gs) =>
          Math.abs(gs.dy) > 20 || Math.abs(gs.dx) > 24,
        onPanResponderRelease: (_evt, gs) => {
          if (Math.abs(gs.dy) >= Math.abs(gs.dx)) {
            if (gs.dy <= -40) monthSwipeRef.current.next();
            else if (gs.dy >= 40) monthSwipeRef.current.prev();
          } else if (gs.dx <= -45) {
            monthSwipeRef.current.next();
          } else if (gs.dx >= 45) {
            monthSwipeRef.current.prev();
          }
        },
      }),
    []
  );

  const monthWeeks = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));
    while (cells.length % 7 !== 0) cells.push(null);
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [viewMonth]);

  const hasLoadedRef = useRef(false);
  const wasActiveRef = useRef(isActive);

  const loadShoppingList = useCallback(async (silent = false) => {
    try {
      if (!silent && !hasLoadedRef.current) {
        setLoading(true);
      }
      const items = await loadShoppingItems(user?.userId);
      setList(items);
      hasLoadedRef.current = true;
    } catch (e) {
      console.error('Failed to load shopping list', e);
    } finally {
      setLoading(false);
    }
  }, [user?.userId]);

  useEffect(() => {
    loadShoppingList();
  }, [loadShoppingList]);

  useEffect(() => {
    return subscribeShoppingSync(() => {
      loadShoppingList(true);
    });
  }, [loadShoppingList]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive) {
      const now = new Date();
      const currentToday = getTodayIso();
      setSelectedDateFilter(currentToday);
      setWeekStart(getMondayOfWeek(now));
      setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
      setNewItemDate(currentToday);
      setCalendarExpanded(false);
      if (hasLoadedRef.current) {
        loadShoppingList(true);
      }
    }
  }, [isActive, loadShoppingList]);

  const saveShoppingList = async (newList, shouldNotify = true) => {
    try {
      await saveShoppingItems(user?.userId, newList);
      if (shouldNotify) {
        notifyShoppingSync();
      }
    } catch (e) {
      console.error('Failed to save shopping list', e);
    }
  };

  const syncPrepStatusItems = async (entries) => {
    const validEntries = entries.filter((entry) => entry?.recipeId && entry?.name);
    if (validEntries.length === 0) return;

    try {
      const storageKey = getPrepListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      const fullStatus = saved ? JSON.parse(saved) : {};

      validEntries.forEach(({ recipeId, name, checked }) => {
        const key = String(recipeId);
        if (!fullStatus[key] || typeof fullStatus[key] !== 'object') {
          fullStatus[key] = {};
        }
        const lowerName = String(name).trim().toLowerCase();
        const existingKey = Object.keys(fullStatus[key]).find(
          (k) => String(k || '').trim().toLowerCase() === lowerName
        );
        if (existingKey && existingKey !== name) {
          fullStatus[key][existingKey] = Boolean(checked);
        }
        fullStatus[key][name] = Boolean(checked);
      });

      await AsyncStorage.setItem(storageKey, JSON.stringify(fullStatus));
    } catch (e) {
      console.error('Failed to sync prep status from shopping list', e);
    }
  };

  const addItemManually = () => {
    if (!newItemName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên nguyên liệu.');
      return;
    }

    if (newItemQty.trim()) {
      const qtyNum = parseFloat(newItemQty);
      if (isNaN(qtyNum) || qtyNum <= 0) {
        Alert.alert('Số lượng không hợp lệ', 'Vui lòng nhập số lượng lớn hơn 0.');
        return;
      }
    }

    const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(String(newItemDate || '').trim())
      ? String(newItemDate).trim()
      : todayIso;

    const newItem = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 7),
      name: newItemName.trim(),
      qty: newItemQty.trim(),
      unit: newItemUnit.trim(),
      recipeTitle: 'Tự thêm',
      targetDate,
      checked: false,
    };

    const newList = [newItem, ...list];
    setList(newList);
    saveShoppingList(newList);

    setNewItemName('');
    setNewItemQty('');
    setNewItemUnit('');
    setModalVisible(false);
  };

  const toggleGroup = useCallback((groupId) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }, []);

  const toggleItem = async (id) => {
    const targetItem = list.find((item) => item.id === id);
    if (!targetItem) return;
    const nextChecked = !targetItem.checked;

    const newList = list.map((item) =>
      item.id === id ? { ...item, checked: nextChecked } : item
    );

    const sorted = [...newList].sort((a, b) => {
      if (a.checked === b.checked) return 0;
      return a.checked ? 1 : -1;
    });

    setList(sorted);

    if (targetItem.recipeId) {
      await syncPrepStatusItems([
        {
          recipeId: targetItem.recipeId,
          name: targetItem.name,
          checked: nextChecked,
        },
      ]);

      const itemDate = targetItem.targetDate || todayIso;
      if (nextChecked) {
        const dishItems = sorted.filter(
          (it) =>
            (it.targetDate || todayIso) === itemDate &&
            it.recipeId != null &&
            Number(it.recipeId) === Number(targetItem.recipeId)
        );
        if (dishItems.length > 0 && dishItems.every((it) => it.checked)) {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setReadyToCookNotice({
            recipeId: targetItem.recipeId,
            recipeTitle: targetItem.recipeTitle || 'món này',
            targetDate: itemDate,
          });
        }
      } else if (
        readyToCookNotice &&
        Number(readyToCookNotice.recipeId) === Number(targetItem.recipeId) &&
        readyToCookNotice.targetDate === itemDate
      ) {
        setReadyToCookNotice(null);
      }
    }

    await saveShoppingList(sorted, true);
  };

  const toggleGroupAllItems = async (group) => {
    if (!group?.items?.length) return;
    const nextChecked = !group.allDone;
    const groupItemIds = new Set(group.items.map((it) => it.id));

    const newList = list.map((item) =>
      groupItemIds.has(item.id) ? { ...item, checked: nextChecked } : item
    );

    const sorted = [...newList].sort((a, b) => {
      if (a.checked === b.checked) return 0;
      return a.checked ? 1 : -1;
    });

    setList(sorted);

    if (group.recipeId) {
      await syncPrepStatusItems(
        group.items.map((item) => ({
          recipeId: group.recipeId,
          name: item.name,
          checked: nextChecked,
        }))
      );

      if (nextChecked) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setReadyToCookNotice({
          recipeId: group.recipeId,
          recipeTitle: group.recipeTitle || 'món này',
          targetDate: group.targetDate || todayIso,
        });
      } else if (
        readyToCookNotice &&
        Number(readyToCookNotice.recipeId) === Number(group.recipeId) &&
        readyToCookNotice.targetDate === (group.targetDate || todayIso)
      ) {
        setReadyToCookNotice(null);
      }
    }

    await saveShoppingList(sorted, true);
  };

  const removeItem = async (id) => {
    const newList = list.filter((item) => item.id !== id);
    setList(newList);
    await saveShoppingList(newList, true);
  };

  const availableDates = useMemo(() => {
    const set = new Set(list.map((it) => it.targetDate || todayIso));
    return Array.from(set).sort();
  }, [list, todayIso]);

  const filteredList = useMemo(() => {
    if (selectedDateFilter === 'ALL') return list;
    return list.filter((it) => (it.targetDate || todayIso) === selectedDateFilter);
  }, [list, selectedDateFilter, todayIso]);

  const sections = useMemo(() => {
    const dateGroups = new Map();
    filteredList.forEach((it) => {
      const dateKey = it.targetDate || todayIso;
      if (!dateGroups.has(dateKey)) dateGroups.set(dateKey, []);
      dateGroups.get(dateKey).push(it);
    });

    return Array.from(dateGroups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateKey, items]) => {
        const dishMap = new Map();
        items.forEach((it) => {
          const hasRecipe = it.recipeId != null && it.recipeId !== '';
          const groupKey = hasRecipe
            ? `recipe:${it.recipeId}`
            : `manual:${String(it.recipeTitle || 'Tự thêm').trim().toLowerCase()}`;
          if (!dishMap.has(groupKey)) {
            dishMap.set(groupKey, {
              id: `${dateKey}::${groupKey}`,
              dateKey,
              groupKey,
              recipeId: hasRecipe ? it.recipeId : null,
              recipeTitle: it.recipeTitle || 'Tự thêm',
              items: [],
            });
          }
          dishMap.get(groupKey).items.push(it);
        });

        const dishGroups = Array.from(dishMap.values())
          .map((group) => {
            const sortedItems = [...group.items].sort(
              (a, b) => Number(Boolean(a.checked)) - Number(Boolean(b.checked))
            );
            const doneCount = sortedItems.filter((it) => it.checked).length;
            return {
              ...group,
              items: sortedItems,
              totalCount: sortedItems.length,
              doneCount,
              allDone: sortedItems.length > 0 && doneCount === sortedItems.length,
            };
          })
          .sort((a, b) => {
            if (a.allDone !== b.allDone) return a.allDone ? 1 : -1;
            if (Boolean(a.recipeId) !== Boolean(b.recipeId)) return a.recipeId ? -1 : 1;
            return String(a.recipeTitle).localeCompare(String(b.recipeTitle));
          });

        return {
          dateKey,
          title: formatShoppingDateLabel(dateKey, todayIso),
          doneCount: items.filter((it) => it.checked).length,
          totalItemsCount: items.length,
          data: dishGroups,
        };
      });
  }, [filteredList, todayIso]);

  const clearChecked = async () => {
    const scopeSet = new Set(filteredList.filter((it) => it.checked).map((it) => it.id));
    const checkedWithRecipe = list
      .filter((item) => scopeSet.has(item.id) && item.recipeId)
      .map((item) => ({
        recipeId: item.recipeId,
        name: item.name,
        checked: true,
      }));

    if (checkedWithRecipe.length > 0) {
      await syncPrepStatusItems(checkedWithRecipe);
    }

    const newList = list.filter((item) => !scopeSet.has(item.id));
    setList(newList);
    await saveShoppingList(newList, true);
  };

  const checkedCount = useMemo(() => filteredList.filter((item) => item.checked).length, [filteredList]);

  const openAddModal = () => {
    setNewItemDate(selectedDateFilter !== 'ALL' ? selectedDateFilter : todayIso);
    setModalVisible(true);
  };

  const renderDishGroup = ({ item: group }) => {
    const isCollapsed = Boolean(collapsedGroups[group.id]);
    const hasLinkedRecipe = Boolean(group.recipeId && typeof onOpenRecipeDetail === 'function');

    return (
      <AppCard
        padded={false}
        style={[styles.dishCard, group.allDone && styles.dishCardDone]}
      >
        <Pressable
          onPress={() => toggleGroup(group.id)}
          style={styles.dishHeader}
        >
          <View style={[styles.dishIconWrap, group.allDone && styles.dishIconWrapDone]}>
            <MaterialCommunityIcons
              name={group.recipeId ? 'food-variant' : 'basket-outline'}
              size={18}
              color={group.allDone ? COLORS.successDark : COLORS.primaryDark}
            />
          </View>

          <View style={styles.dishHeaderContent}>
            <Text style={styles.dishTitle} numberOfLines={1}>
              {group.recipeTitle}
            </Text>
            <Text style={[styles.dishProgress, group.allDone && styles.dishProgressDone]}>
              {group.allDone
                ? `✓ Đủ nguyên liệu (${group.totalCount}/${group.totalCount})`
                : `Đã mua ${group.doneCount}/${group.totalCount} nguyên liệu`}
            </Text>
          </View>

          {hasLinkedRecipe ? (
            group.allDone ? (
              <Pressable
                style={styles.dishCookBtn}
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenRecipeDetail(group.recipeId, { autoStartCooking: true });
                }}
                hitSlop={6}
              >
                <MaterialCommunityIcons name="fire" size={13} color={COLORS.white} />
                <Text style={styles.dishCookBtnText}>Nấu ngay</Text>
              </Pressable>
            ) : (
              <Pressable
                style={styles.dishViewBtn}
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenRecipeDetail(group.recipeId);
                }}
                hitSlop={6}
              >
                <Feather name="external-link" size={14} color={COLORS.primaryDark} />
              </Pressable>
            )
          ) : null}

          <View style={styles.dishChevron}>
            <Feather
              name={isCollapsed ? 'chevron-down' : 'chevron-up'}
              size={18}
              color={COLORS.textMuted}
            />
          </View>
        </Pressable>

        {!isCollapsed ? (
          <View style={styles.dishItemsWrap}>
            {group.items.length > 0 ? (
              <Pressable
                onPress={() => toggleGroupAllItems(group)}
                style={[styles.groupCheckAllBtn, group.allDone && styles.groupCheckAllBtnDone]}
              >
                <MaterialCommunityIcons
                  name={group.allDone ? 'check-all' : 'checkbox-multiple-marked-outline'}
                  size={15}
                  color={group.allDone ? COLORS.successDark : COLORS.primaryDark}
                />
                <Text
                  style={[
                    styles.groupCheckAllBtnText,
                    group.allDone && styles.groupCheckAllBtnTextDone,
                  ]}
                >
                  {group.allDone ? 'Đã có hết nguyên liệu (Bỏ tích)' : 'Tích đã có hết nguyên liệu'}
                </Text>
              </Pressable>
            ) : null}

            {group.items.map((ing, idx) => (
              <View
                key={ing.id}
                style={[
                  styles.dishItemRow,
                  idx < group.items.length - 1 && styles.dishItemRowBorder,
                  ing.checked && styles.dishItemRowChecked,
                ]}
              >
                <Pressable onPress={() => toggleItem(ing.id)} style={styles.checkboxArea} hitSlop={6}>
                  <MaterialCommunityIcons
                    name={ing.checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                    size={22}
                    color={ing.checked ? COLORS.success : COLORS.primary}
                  />
                </Pressable>

                <Pressable style={styles.itemContent} onPress={() => toggleItem(ing.id)}>
                  <Text style={[styles.itemName, ing.checked && styles.itemNameChecked]}>
                    {ing.name}
                    {ing.qty ? ` (${ing.qty} ${ing.unit || ''})` : ''}
                  </Text>
                </Pressable>

                <Pressable onPress={() => removeItem(ing.id)} style={styles.removeButton} hitSlop={6}>
                  <Feather name="trash-2" size={17} color={COLORS.danger} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </AppCard>
    );
  };

  return (
    <ScreenShell
      role="user"
      activeKey="shopping"
      isGuest={isGuest}
      user={user}
      usageCount={usageCount}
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
        favorites: onNavigateFavorites,
        upgrade: onNavigateUpgrade,
        shopping: typeof onNavigateShopping === 'function' ? onNavigateShopping : loadShoppingList,
      }}
    >
      <View style={styles.container}>
        {canGoBack && typeof onGoBack === 'function' ? (
          <View style={styles.backBarRow}>
            <Pressable style={styles.backPillBtn} onPress={onGoBack}>
              <Feather name="arrow-left" size={16} color={COLORS.primaryDark} />
              <Text style={styles.backPillText}>{backLabel}</Text>
            </Pressable>

            {list.length > 0 ? (
              <View style={styles.progressSummaryPill}>
                <Text style={styles.progressSummaryText}>
                  Đã mua {checkedCount}/{list.length}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <PageHeader
          title="Giỏ đi chợ"
          rightElement={
            <View style={styles.headerActions}>
              <Pressable onPress={openAddModal} style={styles.addBtnHeader}>
                <Feather name="plus-circle" size={22} color={COLORS.primary} />
              </Pressable>
              {checkedCount > 0 ? (
                <Pressable onPress={clearChecked} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>Xóa đã chọn</Text>
                </Pressable>
              ) : null}
            </View>
          }
        />

        <Pressable
          style={styles.groceryEntryBar}
          onPress={() => setGroceryModalVisible(true)}
        >
          <View style={styles.groceryEntryLeft}>
            <MaterialCommunityIcons name="shopping-outline" size={18} color={COLORS.white} />
            <View>
              <Text style={styles.groceryEntryTitle}>Đi chợ hộ (Siêu Thị Việt + GHN)</Text>
              <Text style={styles.groceryEntrySub}>Ghép món từ giỏ, xem báo giá & theo dõi giao hàng</Text>
            </View>
          </View>
          <Feather name="chevron-right" size={18} color={COLORS.white} />
        </Pressable>

        <View style={styles.calBar}>
          <Pressable onPress={handlePrevWeek} hitSlop={10} style={styles.calArrowBtn}>
            <Feather name="chevron-left" size={18} color={COLORS.text} />
          </Pressable>
          <Pressable onPress={handleToggleCalendarMode} style={styles.calMonthBtn}>
            <Feather name="calendar" size={14} color={COLORS.primary} />
            <Text style={styles.calMonthText}>
              {formatMonthYear(calendarExpanded ? viewMonth : weekDates[3])}
            </Text>
            <Feather name={calendarExpanded ? 'chevron-up' : 'chevron-down'} size={14} color={COLORS.primaryDeep} />
          </Pressable>
          <Pressable onPress={handleNextWeek} hitSlop={10} style={styles.calArrowBtn}>
            <Feather name="chevron-right" size={18} color={COLORS.text} />
          </Pressable>

          <Pressable
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setSelectedDateFilter('ALL');
              setCalendarExpanded(false);
            }}
            style={[styles.allFilterChip, selectedDateFilter === 'ALL' && styles.allFilterChipActive]}
          >
            <Text style={[styles.allFilterText, selectedDateFilter === 'ALL' && styles.allFilterTextActive]}>
              Tất cả ({list.length})
            </Text>
          </Pressable>

          {selectedDateFilter !== todayIso ? (
            <Pressable onPress={() => handleSelectCalendarDate(todayIso)} style={styles.todaySmallChip}>
              <Text style={styles.todaySmallText}>Hôm nay</Text>
            </Pressable>
          ) : null}
        </View>

        {calendarExpanded ? (
          <View style={styles.monthCalBox} {...monthSwipeResponder.panHandlers}>
            <View style={styles.monthTitleRow}>
              <Pressable onPress={handlePrevMonth} hitSlop={10} style={styles.calArrowBtn}>
                <Feather name="chevron-left" size={18} color={COLORS.text} />
              </Pressable>
              <Text style={styles.monthBigTitle}>{formatMonthYear(viewMonth)}</Text>
              <Pressable onPress={handleNextMonth} hitSlop={10} style={styles.calArrowBtn}>
                <Feather name="chevron-right" size={18} color={COLORS.text} />
              </Pressable>
            </View>
            <View style={styles.monthWeekHeader}>
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((lbl) => (
                <Text key={lbl} style={styles.monthWeekLbl}>{lbl}</Text>
              ))}
            </View>
            {monthWeeks.map((row, rIdx) => (
              <View key={`mr-${rIdx}`} style={styles.monthRow}>
                {row.map((cellDate, cIdx) => {
                  if (!cellDate) return <View key={`me-${rIdx}-${cIdx}`} style={styles.monthCell} />;
                  const iso = toISODate(cellDate);
                  const isSel = iso === selectedDateFilter;
                  const isToday = iso === todayIso;
                  const stat = dayStatsMap.get(iso);
                  const allDone = stat && stat.total > 0 && stat.done === stat.total;
                  return (
                    <Pressable key={iso} style={styles.monthCell} onPress={() => handleSelectCalendarDate(iso)}>
                      <View
                        style={[
                          styles.monthBubble,
                          isToday && !isSel && styles.monthBubbleToday,
                          isSel && styles.monthBubbleSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.monthDayNum,
                            isToday && !isSel && styles.monthDayNumToday,
                            isSel && styles.monthDayNumSelected,
                          ]}
                        >
                          {cellDate.getDate()}
                        </Text>
                        {allDone ? (
                          <View style={styles.dayDoneBadge}>
                            <MaterialCommunityIcons name="check-circle" size={12} color={COLORS.success} />
                          </View>
                        ) : null}
                      </View>
                      {stat ? (
                        <Text
                          style={[styles.monthCountTxt, allDone ? styles.monthCountDone : styles.monthCountPending]}
                          numberOfLines={1}
                        >
                          {allDone ? '✓ ' : ''}{stat.total} món
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.weekStrip} {...weekSwipeResponder.panHandlers}>
            {weekDates.map((d, i) => {
              const iso = toISODate(d);
              const isSel = iso === selectedDateFilter;
              const isToday = iso === todayIso;
              const stat = dayStatsMap.get(iso);
              const allDone = stat && stat.total > 0 && stat.done === stat.total;
              return (
                <Pressable
                  key={iso}
                  onPress={() => setSelectedDateFilter(iso)}
                  style={[styles.weekCell, isSel && styles.weekCellSelected]}
                >
                  <Text style={[styles.weekDayLbl, isSel && styles.weekDayLblSelected]}>
                    {DAY_LABELS[(i + 1) % 7]}
                  </Text>
                  <View
                    style={[
                      styles.weekBubble,
                      isSel && styles.weekBubbleSelected,
                      isToday && !isSel && styles.weekBubbleToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.weekDayNum,
                        isSel && styles.weekDayNumSelected,
                        isToday && !isSel && styles.weekDayNumToday,
                      ]}
                    >
                      {d.getDate()}
                    </Text>
                    {allDone ? (
                      <View style={styles.dayDoneBadge}>
                        <MaterialCommunityIcons name="check-circle" size={12} color={COLORS.success} />
                      </View>
                    ) : null}
                  </View>
                  {stat ? (
                    <Text
                      style={[styles.weekCountTxt, allDone ? styles.monthCountDone : styles.monthCountPending]}
                      numberOfLines={1}
                    >
                      {allDone ? '✓ ' : ''}{stat.total}
                    </Text>
                  ) : (
                    <Text style={styles.weekCountEmpty}> </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}

        {!calendarExpanded && (loading ? (
          <LoadingState message="Đang tải giỏ đi chợ..." />
        ) : filteredList.length === 0 ? (
          <EmptyState
            icon="cart-outline"
            iconFamily={MaterialCommunityIcons}
            iconSize={64}
            title={
              selectedDateFilter === 'ALL'
                ? 'Chưa có nguyên liệu nào trong giỏ hàng.'
                : `Chưa có nguyên liệu cho ${formatShoppingDateLabel(selectedDateFilter, todayIso)}.`
            }
            subtitle="Thêm nguyên liệu từ lịch nấu ăn, công thức món ăn hoặc bấm dấu + để tự thêm nhé!"
            actionLabel="Thêm thủ công ngay"
            onAction={openAddModal}
            style={styles.emptyLift}
          />
        ) : (
          <SectionList
            sections={sections}
            renderItem={renderDishGroup}
            keyExtractor={(group) => group.id}
            stickySectionHeadersEnabled={false}
            renderSectionHeader={({ section }) => (
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionHeaderLeft}>
                  <Feather name="calendar" size={14} color={COLORS.primary} />
                  <Text style={styles.sectionHeaderTitle}>{section.title}</Text>
                </View>
                <Text style={styles.sectionHeaderCount}>
                  Đã mua {section.doneCount}/{section.totalItemsCount}
                </Text>
              </View>
            )}
            contentContainerStyle={[
              styles.listContent,
              readyToCookNotice && styles.listContentWithNotice,
            ]}
          />
        ))}
      </View>

      <AppModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title="Thêm nguyên liệu"
      >
        <Text style={styles.modalDateLabel}>Ngày đi chợ</Text>
        <View style={styles.modalDateRow}>
          {[
            { label: 'Hôm nay', iso: todayIso },
            { label: 'Ngày mai', iso: addDaysIso(todayIso, 1) },
          ].map((opt) => {
            const active = newItemDate === opt.iso;
            return (
              <Pressable
                key={opt.iso}
                onPress={() => setNewItemDate(opt.iso)}
                style={[styles.modalDateChip, active && styles.modalDateChipActive]}
              >
                <Text style={[styles.modalDateChipText, active && styles.modalDateChipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <AppInput
          label="Hoặc chọn ngày (YYYY-MM-DD)"
          placeholder={todayIso}
          value={newItemDate}
          onChangeText={setNewItemDate}
        />
        <AppInput
          label="Tên nguyên liệu"
          required
          placeholder="Ví dụ: Thịt bò, Cà chua..."
          value={newItemName}
          onChangeText={setNewItemName}
        />

        <View style={styles.rowInputs}>
          <AppInput
            label="Số lượng"
            placeholder="Ví dụ: 500, 2..."
            value={newItemQty}
            onChangeText={setNewItemQty}
            keyboardType="numeric"
            containerStyle={styles.flexInput}
          />
          <AppInput
            label="Đơn vị"
            placeholder="Ví dụ: g, quả, kg..."
            value={newItemUnit}
            onChangeText={setNewItemUnit}
            containerStyle={styles.flexInput}
          />
        </View>

        <AppButton
          title="Thêm vào giỏ"
          onPress={addItemManually}
          fullWidth
          style={styles.submitBtn}
        />
      </AppModal>

      {readyToCookNotice ? (
        <View style={styles.readyNoticeBanner}>
          <View style={styles.readyNoticeTopRow}>
            <View style={styles.readyNoticeIconWrap}>
              <MaterialCommunityIcons name="pot-steam" size={20} color={COLORS.white} />
            </View>
            <View style={styles.readyNoticeTexts}>
              <Text style={styles.readyNoticeTitle} numberOfLines={2}>
                Đã có đủ nguyên liệu nấu món {readyToCookNotice.recipeTitle}!
              </Text>
              <Text style={styles.readyNoticeSub}>
                Mọi nguyên liệu đã sẵn sàng. Vào bếp ngay nhé!
              </Text>
            </View>
            <Pressable
              onPress={() => setReadyToCookNotice(null)}
              hitSlop={10}
              style={styles.readyNoticeClose}
            >
              <Feather name="x" size={18} color={COLORS.textMuted} />
            </Pressable>
          </View>

          {typeof onOpenRecipeDetail === 'function' ? (
            <Pressable
              style={styles.readyNoticeActionBtn}
              onPress={() => {
                const targetId = readyToCookNotice.recipeId;
                setReadyToCookNotice(null);
                onOpenRecipeDetail(targetId, { autoStartCooking: true });
              }}
            >
              <MaterialCommunityIcons name="fire" size={16} color={COLORS.white} />
              <Text style={styles.readyNoticeActionText}>Bắt đầu nấu ngay</Text>
              <Feather name="chevron-right" size={16} color={COLORS.white} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <GroceryOrderModal
        visible={groceryModalVisible}
        onClose={() => setGroceryModalVisible(false)}
        user={user}
        isGuest={isGuest}
        shoppingItems={list}
        onRequireLogin={onLoginPress}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  groceryEntryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 10,
    gap: 10,
  },
  groceryEntryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  groceryEntryTitle: {
    fontSize: 13.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.white,
  },
  groceryEntrySub: {
    fontSize: 11.5,
    color: '#fff7ed',
    marginTop: 1,
  },
  backBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 10,
  },
  backPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  backPillText: {
    fontSize: 13,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  progressSummaryPill: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  progressSummaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addBtnHeader: {
    padding: 4,
  },
  clearBtn: {
    paddingVertical: 4,
  },
  clearBtnText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  listContent: {
    paddingBottom: 24,
    gap: 10,
  },
  listContentWithNotice: {
    paddingBottom: 150,
  },
  dishCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  dishCardDone: {
    borderColor: COLORS.successBorder || COLORS.border,
  },
  dishHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 12,
    gap: 10,
    backgroundColor: COLORS.surface,
  },
  dishIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishIconWrapDone: {
    backgroundColor: COLORS.successSoft || '#DCFCE7',
  },
  dishHeaderContent: {
    flex: 1,
    gap: 2,
  },
  dishTitle: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 15,
    color: COLORS.textHeading,
  },
  dishProgress: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  dishProgressDone: {
    color: COLORS.successDark || COLORS.success,
    fontWeight: '700',
  },
  dishCookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.success,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  dishCookBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  dishViewBtn: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishChevron: {
    paddingLeft: 2,
  },
  dishItemsWrap: {
    borderTopWidth: 1,
    borderTopColor: COLORS.divider || COLORS.borderSubtle,
    backgroundColor: COLORS.background,
    paddingHorizontal: 13,
  },
  groupCheckAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    marginBottom: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  groupCheckAllBtnDone: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.successBorderLight,
  },
  groupCheckAllBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  groupCheckAllBtnTextDone: {
    color: COLORS.successDark,
  },
  dishItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  dishItemRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  dishItemRowChecked: {
    opacity: 0.72,
  },
  readyNoticeBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.success,
    padding: 14,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 8,
  },
  readyNoticeTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  readyNoticeIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readyNoticeTexts: {
    flex: 1,
    gap: 2,
  },
  readyNoticeTitle: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 14.5,
    color: COLORS.textHeading,
  },
  readyNoticeSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  readyNoticeClose: {
    padding: 2,
  },
  readyNoticeActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.success,
    paddingVertical: 10,
    borderRadius: 12,
  },
  readyNoticeActionText: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 14,
    color: COLORS.white,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 13,
  },
  itemCardChecked: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderStrong,
    opacity: 0.78,
  },
  checkboxArea: {
    paddingRight: 12,
  },
  itemContent: {
    flex: 1,
  },
  itemName: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 15.5,
    color: COLORS.textBody,
  },
  itemNameChecked: {
    textDecorationLine: 'line-through',
    color: COLORS.textPlaceholder,
  },
  itemSource: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 3,
  },
  recipeLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 3,
    alignSelf: 'flex-start',
  },
  itemSourceLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  removeButton: {
    padding: 8,
  },
  emptyLift: {
    marginTop: -40,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 12,
  },
  flexInput: {
    flex: 1,
  },
  submitBtn: {
    marginTop: 4,
  },
  dateFilterScroll: {
    maxHeight: 42,
    marginBottom: 8,
  },
  dateFilterRow: {
    gap: 8,
    alignItems: 'center',
    paddingVertical: 2,
  },
  dateChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  dateChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  dateChipTextActive: {
    color: COLORS.primaryDeep,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 4,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionHeaderTitle: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 13.5,
    color: COLORS.textHeading,
  },
  sectionHeaderCount: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  modalDateLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textHeading,
    marginBottom: 6,
  },
  modalDateRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  modalDateChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalDateChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  modalDateChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  modalDateChipTextActive: {
    color: COLORS.primaryDeep,
    fontWeight: '700',
  },
  calBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  calArrowBtn: { padding: 4 },
  calMonthBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  calMonthText: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 13,
    color: COLORS.text,
    textTransform: 'capitalize',
  },
  allFilterChip: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  allFilterChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  allFilterText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  allFilterTextActive: { color: COLORS.primaryDeep, fontWeight: '700' },
  todaySmallChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  todaySmallText: { fontSize: 11, fontWeight: '700', color: COLORS.white },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 8,
    marginBottom: 10,
  },
  weekCell: { flex: 1, alignItems: 'center', paddingVertical: 3, borderRadius: 10 },
  weekCellSelected: { backgroundColor: COLORS.primarySoft },
  weekDayLbl: { fontSize: 10.5, fontWeight: '600', color: COLORS.textMuted, marginBottom: 3 },
  weekDayLblSelected: { color: COLORS.primaryDeep },
  weekBubble: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  dayDoneBadge: {
    position: 'absolute',
    top: -3,
    right: -4,
    backgroundColor: COLORS.surface,
    borderRadius: 999,
  },
  weekBubbleSelected: { backgroundColor: COLORS.primary },
  weekBubbleToday: { borderWidth: 1.5, borderColor: COLORS.primary },
  weekDayNum: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  weekDayNumSelected: { color: COLORS.white },
  weekDayNumToday: { color: COLORS.primary },
  weekCountTxt: { fontSize: 9.5, fontWeight: '700', marginTop: 2 },
  weekCountEmpty: { fontSize: 9.5, marginTop: 2 },
  monthCalBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 12,
  },
  monthTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthBigTitle: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 18,
    color: COLORS.text,
    textTransform: 'capitalize',
  },
  monthWeekHeader: { flexDirection: 'row', marginBottom: 4 },
  monthWeekLbl: { width: '14.28%', textAlign: 'center', fontSize: 11.5, fontWeight: '600', color: COLORS.textMuted },
  monthRow: {
    flex: 1,
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 4,
  },
  monthCell: { flex: 1, alignItems: 'center', minHeight: 48 },
  monthBubble: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  monthBubbleToday: { borderWidth: 1.5, borderColor: COLORS.primary },
  monthBubbleSelected: { backgroundColor: COLORS.primary },
  monthDayNum: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  monthDayNumToday: { color: COLORS.primary },
  monthDayNumSelected: { color: COLORS.white },
  monthCountTxt: { fontSize: 9.5, fontWeight: '700', marginTop: 2 },
  monthCountPending: { color: COLORS.primaryDeep },
  monthCountDone: { color: COLORS.successDeep },
});
