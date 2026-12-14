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
  onScroll = null,
  scrollEventThrottle = 150,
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
            <ScrollView
              style={styles.scrollBody}
              showsVerticalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={scrollEventThrottle}
            >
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
  const toneConfig =
    tone === 'success'
      ? {
          icon: 'check-circle',
          color: COLORS.success,
          bg: COLORS.successSoft || '#dcfce7',
          border: COLORS.successBorderLight || '#bbf7d0',
          titleColor: COLORS.successDeep || COLORS.success,
        }
      : tone === 'danger'
        ? {
            icon: 'alert-circle',
            color: COLORS.danger,
            bg: '#fef2f2',
            border: '#fecaca',
            titleColor: COLORS.danger,
          }
        : {
            icon: 'info',
            color: COLORS.primary,
            bg: COLORS.primarySoft,
            border: COLORS.primaryBorder,
            titleColor: COLORS.text,
          };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.noticeCard}>
          <View
            style={[
              styles.noticeIconWrap,
              { backgroundColor: toneConfig.bg, borderColor: toneConfig.border },
            ]}
          >
            <Feather name={toneConfig.icon} size={28} color={toneConfig.color} />
          </View>
          <Text style={[styles.noticeTitle, { color: toneConfig.titleColor }]}>{title}</Text>
          {message ? <Text style={styles.noticeMessage}>{message}</Text> : null}
          <AppButton title={buttonLabel} onPress={onClose} fullWidth style={styles.noticeBtn} />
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
    maxWidth: 340,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
    ...THEME.shadow.elevated,
  },
  noticeIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  noticeTitle: {
    fontSize: 18.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  noticeMessage: {
    marginTop: 8,
    marginBottom: 20,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: THEME.fonts.regular,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  noticeBtn: {
    borderRadius: 14,
  },
});
