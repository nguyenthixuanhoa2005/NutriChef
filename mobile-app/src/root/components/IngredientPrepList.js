import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, THEME } from '../theme';

const parseIngredientList = (json) => {
  if (!json) return [];
  try {
    const parsed = typeof json === 'string' ? JSON.parse(json) : json;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/**
 * Reusable expandable ingredient preparation checklist synced with shopping list.
 */
export function IngredientPrepList({
  recipe,
  statusMap = {},
  shoppingList = [],
  onToggleIngredient,
  onAddToShopping,
  onCookNow,
  style,
}) {
  const rawIngredients = parseIngredientList(recipe?.ingredients_json);

  if (rawIngredients.length === 0) {
    return (
      <View style={[styles.container, style]}>
        <Text style={styles.emptyText}>Không có dữ liệu nguyên liệu.</Text>
      </View>
    );
  }

  const isItemReady = (name) => {
    const lower = String(name || '').toLowerCase();
    const isBought = shoppingList.some(
      (cartItem) => String(cartItem.name || '').toLowerCase() === lower && cartItem.checked
    );
    return Boolean(statusMap[name] || isBought);
  };

  const sorted = [...rawIngredients].sort((a, b) => {
    const aChecked = isItemReady(a.name);
    const bChecked = isItemReady(b.name);
    if (aChecked === bChecked) return 0;
    return aChecked ? 1 : -1;
  });

  const allReady = rawIngredients.every((ing) => isItemReady(ing.name));

  return (
    <View style={[styles.container, style]}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Nguyên liệu cần thiết:</Text>
        {allReady && typeof onCookNow === 'function' ? (
          <Pressable onPress={() => onCookNow(recipe.recipe_id)} style={styles.cookNowBtn}>
            <MaterialCommunityIcons name="fire" size={14} color={COLORS.white} />
            <Text style={styles.cookNowText}>Nấu ngay</Text>
          </Pressable>
        ) : null}
      </View>

      {sorted.map((ing, idx) => {
        const isChecked = isItemReady(ing.name);
        return (
          <Pressable
            key={`${ing.name}-${idx}`}
            style={styles.row}
            onPress={() => onToggleIngredient?.(recipe.recipe_id, ing.name)}
          >
            <View style={styles.checkbox}>
              <MaterialCommunityIcons
                name={isChecked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={20}
                color={isChecked ? COLORS.textPlaceholder : COLORS.primary}
              />
            </View>

            <Text style={[styles.name, isChecked && styles.nameChecked]}>
              {ing.name}
              {ing.qty ? ` (${ing.qty} ${ing.unit || ''})` : ''}
            </Text>

            {!isChecked && typeof onAddToShopping === 'function' ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onAddToShopping(ing.name, recipe.title, ing.qty, ing.unit);
                }}
                style={styles.addBtn}
                hitSlop={8}
              >
                <Feather name="plus-circle" size={18} color={COLORS.primary} />
              </Pressable>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textBody,
  },
  cookNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.success,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: THEME.radius.xs,
  },
  cookNowText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  checkbox: {
    marginRight: 8,
  },
  name: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  nameChecked: {
    textDecorationLine: 'line-through',
    color: COLORS.textPlaceholder,
  },
  addBtn: {
    padding: 4,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textPlaceholder,
    fontStyle: 'italic',
  },
});
