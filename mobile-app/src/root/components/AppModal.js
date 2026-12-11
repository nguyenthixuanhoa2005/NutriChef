import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, THEME } from '../theme';
import { AppButton } from './AppButton';

/**
 * Reusable modal dialog supporting centered card and bottom sheet variants.
 */
export function AppModal({
  visible,
  onClose,
  title,
  variant = 'center',
  animationType,
  scrollable = false,
  footer = null,
  contentStyle,
  children,
}) {
  const isBottom = variant === 'bottom';

  return (
    <Modal
      visible={visible}
      transparent
      animationType={animationType || (isBottom ? 'slide' : 'fade')}
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, isBottom && styles.backdropBottom]}>
        <View style={[styles.card, isBottom && styles.cardBottom, contentStyle]}>
          {title ? (
            <View style={styles.header}>
              <Text style={styles.title}>{title}</Text>
              {onClose ? (
                <Pressable onPress={onClose} hitSlop={12}>
                  <Feather name="x" size={22} color={COLORS.textMuted} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {scrollable ? (
            <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
              {children}
            </ScrollView>
          ) : (
            <View style={styles.body}>{children}</View>
          )}

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

/**
 * Simple notice modal used in auth and alert flows.
 */
export function NoticeModal({
  visible,
  title = 'Thông báo',
  message = '',
  buttonLabel = 'Đã hiểu',
  tone = 'default',
  onClose,
}) {
  const titleColor =
    tone === 'success'
      ? COLORS.success
      : tone === 'danger'
        ? COLORS.danger
        : COLORS.text;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.noticeCard}>
          <Text style={[styles.noticeTitle, { color: titleColor }]}>{title}</Text>
          <Text style={styles.noticeMessage}>{message}</Text>
          <AppButton title={buttonLabel} onPress={onClose} fullWidth />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  backdropBottom: {
    justifyContent: 'flex-end',
    alignItems: 'stretch',
    padding: 0,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: COLORS.surface,
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    ...THEME.shadow.elevated,
  },
  cardBottom: {
    maxWidth: '100%',
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderTopLeftRadius: THEME.radius.xxl,
    borderTopRightRadius: THEME.radius.xxl,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
  },
  body: {
    padding: 18,
  },
  scrollBody: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  noticeCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: THEME.radius.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    ...THEME.shadow.elevated,
  },
  noticeTitle: {
    fontSize: 17,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
  },
  noticeMessage: {
    marginTop: 8,
    marginBottom: 16,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: THEME.fonts.regular,
    color: COLORS.textSecondary,
  },
});
