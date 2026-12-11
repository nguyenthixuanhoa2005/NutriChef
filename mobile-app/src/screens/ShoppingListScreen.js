import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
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

const getShoppingListKey = (userId) => `nutrichef_shopping_list_${userId || 'guest'}`;
const getPrepListKey = (userId) => `nutrichef_prep_status_${userId || 'guest'}`;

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
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('');

  const hasLoadedRef = useRef(false);
  const wasActiveRef = useRef(isActive);

  const loadShoppingList = useCallback(async (silent = false) => {
    try {
      if (!silent && !hasLoadedRef.current) {
        setLoading(true);
      }
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      setList(saved ? JSON.parse(saved) : []);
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
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive && hasLoadedRef.current) {
      loadShoppingList(true);
    }
  }, [isActive, loadShoppingList]);

  const saveShoppingList = async (newList) => {
    try {
      const storageKey = getShoppingListKey(user?.userId);
      await AsyncStorage.setItem(storageKey, JSON.stringify(newList));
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

    const newItem = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 7),
      name: newItemName.trim(),
      qty: newItemQty.trim(),
      unit: newItemUnit.trim(),
      recipeTitle: 'Tự thêm',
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

  const toggleItem = (id) => {
    const targetItem = list.find((item) => item.id === id);
    const nextChecked = targetItem ? !targetItem.checked : true;

    const newList = list.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    );

    const sorted = [...newList].sort((a, b) => {
      if (a.checked === b.checked) return 0;
      return a.checked ? 1 : -1;
    });

    setList(sorted);
    saveShoppingList(sorted);

    if (targetItem?.recipeId) {
      syncPrepStatusItems([
        {
          recipeId: targetItem.recipeId,
          name: targetItem.name,
          checked: nextChecked,
        },
      ]);
    }
  };

  const removeItem = (id) => {
    const newList = list.filter((item) => item.id !== id);
    setList(newList);
    saveShoppingList(newList);
  };

  const clearChecked = async () => {
    const checkedWithRecipe = list
      .filter((item) => item.checked && item.recipeId)
      .map((item) => ({
        recipeId: item.recipeId,
        name: item.name,
        checked: true,
      }));

    if (checkedWithRecipe.length > 0) {
      await syncPrepStatusItems(checkedWithRecipe);
    }

    const newList = list.filter((item) => !item.checked);
    setList(newList);
    saveShoppingList(newList);
  };

  const checkedCount = useMemo(() => list.filter((item) => item.checked).length, [list]);

  const renderItem = ({ item }) => {
    const hasLinkedRecipe = Boolean(item?.recipeId && typeof onOpenRecipeDetail === 'function');
    return (
      <AppCard
        padded={false}
        style={[styles.itemCard, item.checked && styles.itemCardChecked]}
      >
        <Pressable onPress={() => toggleItem(item.id)} style={styles.checkboxArea} hitSlop={6}>
          <MaterialCommunityIcons
            name={item.checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
            size={24}
            color={item.checked ? COLORS.success : COLORS.primary}
          />
        </Pressable>

        <Pressable style={styles.itemContent} onPress={() => toggleItem(item.id)}>
          <Text style={[styles.itemName, item.checked && styles.itemNameChecked]}>
            {item.name}
            {item.qty ? ` (${item.qty} ${item.unit || ''})` : ''}
          </Text>

          {item.recipeTitle ? (
            hasLinkedRecipe ? (
              <Pressable
                style={styles.recipeLinkRow}
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenRecipeDetail(item.recipeId);
                }}
                hitSlop={4}
              >
                <Text style={styles.itemSourceLink} numberOfLines={1}>
                  Món: {item.recipeTitle}
                </Text>
                <Feather name="chevron-right" size={12} color={COLORS.primaryDark} />
              </Pressable>
            ) : (
              <Text style={styles.itemSource} numberOfLines={1}>
                Món: {item.recipeTitle}
              </Text>
            )
          ) : null}
        </Pressable>

        <Pressable onPress={() => removeItem(item.id)} style={styles.removeButton} hitSlop={6}>
          <Feather name="trash-2" size={18} color={COLORS.danger} />
        </Pressable>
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
              <Pressable onPress={() => setModalVisible(true)} style={styles.addBtnHeader}>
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

        {loading ? (
          <LoadingState message="Đang tải giỏ đi chợ..." />
        ) : list.length === 0 ? (
          <EmptyState
            icon="cart-outline"
            iconFamily={MaterialCommunityIcons}
            iconSize={64}
            title="Chưa có nguyên liệu nào trong giỏ hàng."
            subtitle="Thêm nguyên liệu từ các công thức món ăn hoặc bấm dấu + để tự thêm nhé!"
            actionLabel="Thêm thủ công ngay"
            onAction={() => setModalVisible(true)}
            style={styles.emptyLift}
          />
        ) : (
          <FlatList
            data={list}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>

      <AppModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title="Thêm nguyên liệu"
      >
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
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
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
    gap: 12,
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
});
