import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME } from '../theme';

/**
 * Reusable labeled form input with optional icon, password toggle, and error state.
 */
export function AppInput({
  label,
  required = false,
  icon,
  error = false,
  errorText,
  isPassword = false,
  secureTextEntry = false,
  onToggleSecure,
  rightElement = null,
  containerStyle,
  inputWrapStyle,
  inputStyle,
  multiline = false,
  ...rest
}) {
  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}

      <View
        style={[
          styles.inputWrap,
          multiline && styles.inputWrapMultiline,
          error && styles.inputError,
          inputWrapStyle,
        ]}
      >
        {icon ? (
          <Feather
            name={icon}
            size={18}
            color={error ? COLORS.danger : COLORS.textMuted}
          />
        ) : null}

        <TextInput
          placeholderTextColor={COLORS.textPlaceholder}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          style={[styles.input, multiline && styles.inputMultiline, inputStyle]}
          {...rest}
        />

        {isPassword ? (
          <Pressable onPress={onToggleSecure} hitSlop={10}>
            <Feather
              name={secureTextEntry ? 'eye-off' : 'eye'}
              size={18}
              color={COLORS.textMuted}
            />
          </Pressable>
        ) : null}

        {rightElement}
      </View>

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  label: {
    marginBottom: 6,
    fontSize: 13.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  required: {
    color: COLORS.danger,
  },
  inputWrap: {
    minHeight: 50,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  inputWrapMultiline: {
    minHeight: 96,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  inputError: {
    borderColor: COLORS.danger,
    borderWidth: 1.5,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: THEME.fonts.regular,
    color: COLORS.text,
  },
  inputMultiline: {
    textAlignVertical: 'top',
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.danger,
    fontWeight: '600',
  },
});
