import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME } from '../theme';
import { NoticeModal } from './AppModal';
import { BrandLogo } from './BrandLogo';
import { SafeTopView } from './SafeTopView';

/**
 * Shared layout shell for authentication screens (Login & Register).
 */
export function AuthLayout({
  subtitle,
  onClose,
  noticeVisible = false,
  noticeTitle,
  noticeMessage = '',
  noticeTone = 'default',
  onCloseNotice,
  children,
}) {
  return (
    <View style={styles.screen}>
      <NoticeModal
        visible={noticeVisible}
        title={noticeTitle}
        message={noticeMessage}
        tone={noticeTone}
        onClose={onCloseNotice}
      />

      <SafeTopView backgroundColor={COLORS.primarySoft} style={styles.topSafe}>
        <View style={styles.topOverlay}>
          {typeof onClose === 'function' ? (
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={12}>
              <Feather name="x" size={20} color={COLORS.textSecondary} />
            </Pressable>
          ) : null}

          <View style={styles.logoWrap}>
            <BrandLogo size={60} style={styles.logoImage} />
            <Text style={styles.logoText}>NutriChef</Text>
            {subtitle ? <Text style={styles.logoSubtitle}>{subtitle}</Text> : null}
          </View>
        </View>
      </SafeTopView>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexContainer}
      >
        <SafeAreaView style={styles.cardContainer} edges={['bottom']}>
          <ScrollView
            style={styles.card}
            contentContainerStyle={styles.cardContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.primarySoft,
  },
  topSafe: {
    backgroundColor: COLORS.primarySoft,
  },
  flexContainer: {
    flex: 1,
  },
  topOverlay: {
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 8,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    alignItems: 'center',
  },
  logoImage: {
    width: 60,
    height: 60,
    marginBottom: 6,
  },
  logoText: {
    color: COLORS.primary,
    fontSize: 22,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  logoSubtitle: {
    marginTop: 2,
    fontSize: 13,
    fontFamily: THEME.fonts.medium,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  cardContainer: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: THEME.radius.xxl,
    borderTopRightRadius: THEME.radius.xxl,
    borderTopWidth: 1,
    borderColor: COLORS.primaryBorder,
    ...THEME.shadow.card,
  },
  card: {
    flex: 1,
  },
  cardContent: {
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 28,
  },
});
