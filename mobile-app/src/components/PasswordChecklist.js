import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, THEME } from '../root';

export const PASSWORD_RULES = [
  {
    key: 'length',
    label: 'Ít nhất 8 ký tự',
    test: (pw) => String(pw || '').length >= 8,
  },
  {
    key: 'upper',
    label: 'Ít nhất 1 chữ cái viết hoa (A-Z)',
    test: (pw) => /[A-Z]/.test(String(pw || '')),
  },
  {
    key: 'lower',
    label: 'Ít nhất 1 chữ cái viết thường (a-z)',
    test: (pw) => /[a-z]/.test(String(pw || '')),
  },
  {
    key: 'digit',
    label: 'Ít nhất 1 chữ số (0-9)',
    test: (pw) => /\d/.test(String(pw || '')),
  },
  {
    key: 'special',
    label: 'Ít nhất 1 ký tự đặc biệt (!@#$%^&*)',
    test: (pw) => /[^A-Za-z0-9]/.test(String(pw || '')),
  },
  {
    key: 'unique',
    label: 'Ít nhất 4 ký tự khác nhau',
    test: (pw) => new Set(String(pw || '').split('')).size >= 4,
  },
];

export const isStrongPassword = (password) =>
  PASSWORD_RULES.every((rule) => rule.test(password));

export default function PasswordChecklist({ password = '' }) {
  return (
    <View style={styles.container}>
      {PASSWORD_RULES.map((rule) => {
        const passed = rule.test(password);
        return (
          <View key={rule.key} style={styles.row}>
            <MaterialCommunityIcons
              name={passed ? 'check-circle' : 'close-circle'}
              size={16}
              color={passed ? COLORS.success : COLORS.danger}
            />
            <Text style={[styles.label, passed ? styles.labelPass : styles.labelFail]}>
              {rule.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: -4,
    marginBottom: 12,
    gap: 6,
    paddingHorizontal: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontFamily: THEME.fonts.regular,
  },
  labelPass: {
    color: COLORS.successDark || COLORS.success,
    fontWeight: '600',
  },
  labelFail: {
    color: COLORS.danger,
  },
});
