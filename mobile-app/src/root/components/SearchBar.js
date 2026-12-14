import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME } from '../theme';

/**
 * Reusable search bar with clear action.
 */
export function SearchBar({
  value = '',
  onChangeText,
  placeholder = 'Tìm kiếm...',
  onClear,
  editable = true,
  onFocus,
  rightAccessory = null,
  style,
  inputStyle,
}) {
  const handleClear = () => {
    if (onClear) {
      onClear();
      return;
    }
    onChangeText?.('');
  };

  if (!editable && typeof onFocus === 'function') {
    return (
      <Pressable onPress={onFocus} style={[styles.container, style]}>
        <Feather name="search" size={18} color={COLORS.textPlaceholder} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textPlaceholder}
          editable={false}
          pointerEvents="none"
          style={[styles.input, inputStyle]}
        />
        {rightAccessory}
      </Pressable>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <Feather name="search" size={18} color={COLORS.textPlaceholder} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textPlaceholder}
        editable={editable}
        onFocus={onFocus}
        style={[styles.input, inputStyle]}
      />
      {value.length > 0 ? (
        <Pressable onPress={handleClear} hitSlop={8}>
          <Feather name="x-circle" size={17} color={COLORS.textPlaceholder} />
        </Pressable>
      ) : null}
      {rightAccessory}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    fontFamily: THEME.fonts.regular,
    color: COLORS.textHeading,
  },
});
