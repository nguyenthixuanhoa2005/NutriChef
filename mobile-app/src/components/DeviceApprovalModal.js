import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton, AppModal, COLORS, THEME } from '../root';

const METHOD_LABELS = {
  GOOGLE: 'Đăng nhập qua Google',
  PASSWORD_2FA: 'Email / Mật khẩu + 2FA',
  PASSWORD: 'Email / Mật khẩu',
};

export default function DeviceApprovalModal({
  visible,
  request,
  submittingAction = '',
  onApprove,
  onReject,
}) {
  if (!request) {
    return null;
  }

  const methodLabel = METHOD_LABELS[request.loginMethod] || 'Email / Mật khẩu';

  return (
    <AppModal
      visible={visible}
      onClose={submittingAction ? undefined : onReject}
      title="Phê duyệt đăng nhập mới"
    >
      <Text style={styles.description}>
        Có một thiết bị khác đang yêu cầu đăng nhập vào tài khoản của bạn. Nếu đó là bạn, hãy bấm{' '}
        <Text style={styles.bold}>Cho phép</Text>.
      </Text>

      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Thiết bị</Text>
          <Text style={styles.infoValue}>{request.deviceInfo || 'Thiết bị không xác định'}</Text>
        </View>
        {request.ipAddress ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Địa chỉ IP</Text>
            <Text style={styles.infoValue}>{request.ipAddress}</Text>
          </View>
        ) : null}
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Phương thức</Text>
          <Text style={styles.infoValue}>{methodLabel}</Text>
        </View>
      </View>

      <View style={styles.actions}>
        <AppButton
          title="Từ chối"
          variant="outline"
          onPress={onReject}
          loading={submittingAction === 'REJECT'}
          disabled={Boolean(submittingAction)}
          style={styles.actionBtn}
        />
        <AppButton
          title="Cho phép"
          onPress={onApprove}
          loading={submittingAction === 'APPROVE'}
          disabled={Boolean(submittingAction)}
          style={styles.actionBtn}
        />
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  description: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginBottom: 14,
  },
  bold: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.text,
  },
  infoCard: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  infoLabel: {
    fontSize: 12.5,
    color: COLORS.textMuted,
  },
  infoValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontFamily: THEME.fonts.bold,
    fontWeight: '600',
    color: COLORS.text,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
  },
});
