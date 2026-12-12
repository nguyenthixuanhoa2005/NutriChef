import AsyncStorage from '@react-native-async-storage/async-storage';

export const getShoppingListKey = (userId) => `nutrichef_shopping_list_${userId || 'guest'}`;
export const getPrepListKey = (userId) => `nutrichef_prep_status_${userId || 'guest'}`;

const shoppingSyncListeners = new Set();

export const subscribeShoppingSync = (listener) => {
  if (typeof listener !== 'function') return () => {};
  shoppingSyncListeners.add(listener);
  return () => {
    shoppingSyncListeners.delete(listener);
  };
};

export const notifyShoppingSync = () => {
  shoppingSyncListeners.forEach((listener) => {
    try {
      listener();
    } catch (_) {}
  });
};

export const getTodayIso = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const normalizeShoppingItem = (item, fallbackDate = getTodayIso()) => ({
  ...item,
  targetDate: /^\d{4}-\d{2}-\d{2}$/.test(String(item?.targetDate || ''))
    ? String(item.targetDate)
    : fallbackDate,
});

export const loadShoppingItems = async (userId) => {
  const raw = await AsyncStorage.getItem(getShoppingListKey(userId));
  const parsed = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(parsed)) return [];
  const today = getTodayIso();
  return parsed.map((item) => normalizeShoppingItem(item, today));
};

export const saveShoppingItems = async (userId, items) => {
  await AsyncStorage.setItem(getShoppingListKey(userId), JSON.stringify(items));
};

/**
 * Adds ingredient entries to the user's shopping list for a targetDate (defaults to today).
 * Deduplicates by (targetDate + lowercase name + recipeId).
 * Returns { addedCount, skippedCount, totalCount }.
 */
export const addIngredientsToShoppingList = async (userId, entries, targetDate = getTodayIso()) => {
  const dateIso = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || ''))
    ? String(targetDate)
    : getTodayIso();
  const existing = await loadShoppingItems(userId);
  const nextList = [...existing];
  let addedCount = 0;
  let skippedCount = 0;

  entries.forEach((entry) => {
    const name = String(entry?.name || '').trim();
    if (!name) return;
    const itemDate = /^\d{4}-\d{2}-\d{2}$/.test(String(entry?.targetDate || ''))
      ? String(entry.targetDate)
      : dateIso;
    const recipeId = entry?.recipeId ?? null;

    const alreadyExists = nextList.some(
      (it) =>
        it.targetDate === itemDate &&
        String(it.name || '').trim().toLowerCase() === name.toLowerCase() &&
        (it.recipeId ?? null) === recipeId
    );

    if (alreadyExists) {
      skippedCount += 1;
      return;
    }

    nextList.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      qty: entry?.qty ? String(entry.qty).trim() : '',
      unit: entry?.unit ? String(entry.unit).trim() : '',
      recipeId,
      recipeTitle: entry?.recipeTitle ? String(entry.recipeTitle) : '',
      targetDate: itemDate,
      checked: false,
    });
    addedCount += 1;
  });

  if (addedCount > 0) {
    await saveShoppingItems(userId, nextList);
    notifyShoppingSync();
  }

  return { addedCount, skippedCount, totalCount: nextList.length };
};
