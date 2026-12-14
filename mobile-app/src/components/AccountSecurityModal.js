import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Image, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { AppButton, AppInput, AppModal, COLORS, THEME } from '../root';
import PasswordChecklist, { isStrongPassword } from './PasswordChecklist';
import {
  changePassword,
  fetchActiveSessions,
  fetchSecurityAlerts,
  requestSecurityOtp,
  revokeOtherSessions,
  revokeSession,
  setupTwoFactor,
  toggleTwoFactor,
  verifyCurrentPassword,
} from '../services/authApi';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export default function AccountSecurityModal({ visible, onClose, user, onUserUpdated }) {
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(Boolean(user?.twoFactorEnabled));
  const [pending2FA, setPending2FA] = useState(null);
  const [twoFactorOtp, setTwoFactorOtp] = useState('');
  const [totpSetup, setTotpSetup] = useState(null);
  const [loading2FA, setLoading2FA] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwOtp, setPwOtp] = useState('');
  const [emailOtpSentMessage, setEmailOtpSentMessage] = useState('');
  const [loadingOtp, setLoadingOtp] = useState(false);
  const [loadingPw, setLoadingPw] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [securityAlerts, setSecurityAlerts] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const pollingInFlightRef = useRef(false);

  const refreshSecurityDataSilently = async () => {
    if (pollingInFlightRef.current) return;
    pollingInFlightRef.current = true;
    try {
      const [sessionsRes, alertsRes] = await Promise.all([
        fetchActiveSessions().catch(() => null),
        fetchSecurityAlerts().catch(() => null),
      ]);
      if (sessionsRes) {
        setSessions(Array.isArray(sessionsRes?.sessions) ? sessionsRes.sessions : []);
      }
      if (alertsRes) {
        setSecurityAlerts(Array.isArray(alertsRes?.alerts) ? alertsRes.alerts : []);
      }
    } finally {
      pollingInFlightRef.current = false;
    }
  };

  const loadSecurityData = async () => {
    try {
      setLoadingSessions(true);
      await refreshSecurityDataSilently();
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    if (!visible) {
      return undefined;
    }

    setTwoFactorEnabled(Boolean(user?.twoFactorEnabled));
    setPending2FA(null);
    setTwoFactorOtp('');
    setTotpSetup(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPwOtp('');
    setEmailOtpSentMessage('');
    loadSecurityData();

    const intervalId = setInterval(() => {
      if (AppState.currentState === 'active') {
        refreshSecurityDataSilently();
      }
    }, 4000);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshSecurityDataSilently();
      }
    });

    return () => {
      clearInterval(intervalId);
      appStateSub?.remove?.();
    };
  }, [visible, user?.twoFactorEnabled]);

  const handleRevokeSession = async (tokenId) => {
    try {
      setLoadingSessions(true);
      await revokeSession(tokenId);
      setSessions((prev) => prev.filter((s) => s.tokenId !== tokenId));
      await refreshSecurityDataSilently();
      Alert.alert('Thành công', 'Đã đăng xuất thiết bị này.');
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể đăng xuất thiết bị.'));
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleRevokeOthers = async () => {
    try {
      setLoadingSessions(true);
      const res = await revokeOtherSessions();
      Alert.alert('Thành công', res?.message || 'Đã đăng xuất các thiết bị khác.');
      await loadSecurityData();
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể đăng xuất các thiết bị khác.'));
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleToggle2FASwitch = async (nextValue) => {
    try {
      setLoading2FA(true);
      if (nextValue) {
        const res = await setupTwoFactor();
        setTotpSetup({
          qrCodeDataUrl: res?.qrCodeDataUrl || '',
          manualEntryKey: res?.manualEntryKey || '',
          otpauthUrl: res?.otpauthUrl || '',
        });
      } else {
        setTotpSetup(null);
      }
      setPending2FA(nextValue);
      setTwoFactorOtp('');
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể khởi tạo xác thực Google Authenticator.'));
    } finally {
      setLoading2FA(false);
    }
  };

  const handleConfirm2FA = async () => {
    if (!/^\d{6}$/.test(twoFactorOtp.trim())) {
      Alert.alert('Thiếu mã xác thực', 'Vui lòng nhập đúng mã 6 chữ số từ Google Authenticator.');
      return;
    }

    try {
      setLoading2FA(true);
      const res = await toggleTwoFactor({
        enabled: Boolean(pending2FA),
        otp: twoFactorOtp.trim(),
      });
      setTwoFactorEnabled(Boolean(pending2FA));
      setPending2FA(null);
      setTwoFactorOtp('');
      setTotpSetup(null);
      if (res?.user && typeof onUserUpdated === 'function') {
        onUserUpdated(res.user);
      }
      Alert.alert('Thành công', res?.message || 'Đã cập nhật xác thực 2 bước.');
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Mã Google Authenticator không đúng hoặc đã hết hạn.'));
    } finally {
      setLoading2FA(false);
    }
  };

  const handleRequestPasswordOtp = async () => {
    if (!currentPassword) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập mật khẩu hiện tại trước khi lấy mã OTP.');
      return;
    }

    try {
      setLoadingOtp(true);
      await verifyCurrentPassword(currentPassword);

      if (!isStrongPassword(newPassword)) {
        Alert.alert('Mật khẩu chưa đạt chuẩn', 'Mật khẩu mới phải đáp ứng đủ 6 điều kiện bảo mật trước khi gửi OTP.');
        return;
      }
      if (newPassword === currentPassword) {
        Alert.alert('Không hợp lệ', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
        return;
      }
      if (newPassword !== confirmPassword) {
        Alert.alert('Không khớp', 'Xác nhận mật khẩu mới chưa khớp.');
        return;
      }

      const res = await requestSecurityOtp('CHANGE_PASSWORD', {
        currentPassword,
        newPassword,
      });
      const msg = res?.message || `Đã gửi mã OTP 6 số tới email ${user?.email || 'đăng ký'}.`;
      setEmailOtpSentMessage(msg);
      Alert.alert('Đã gửi OTP qua Email', msg);
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Mật khẩu hiện tại không đúng hoặc không thể gửi OTP.'));
    } finally {
      setLoadingOtp(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập mật khẩu hiện tại.');
      return;
    }

    try {
      setLoadingPw(true);
      await verifyCurrentPassword(currentPassword);

      if (!isStrongPassword(newPassword)) {
        Alert.alert('Mật khẩu chưa đạt chuẩn', 'Vui lòng đáp ứng đủ 6 điều kiện bảo mật mật khẩu.');
        return;
      }
      if (newPassword === currentPassword) {
        Alert.alert('Không hợp lệ', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
        return;
      }
      if (newPassword !== confirmPassword) {
        Alert.alert('Không khớp', 'Xác nhận mật khẩu mới chưa khớp.');
        return;
      }
      if (!/^\d{6}$/.test(pwOtp.trim())) {
        Alert.alert('Thiếu OTP', 'Vui lòng bấm "Lấy mã OTP" và nhập đủ 6 chữ số.');
        return;
      }

      const res = await changePassword({
        currentPassword,
        newPassword,
        otp: pwOtp.trim(),
      });
      Alert.alert('Thành công', res?.message || 'Đổi mật khẩu thành công!');
      if (typeof onUserUpdated === 'function' && user) {
        onUserUpdated({
          ...user,
          passwordUpdatedAt: res?.passwordUpdatedAt || new Date().toISOString(),
          passwordAgeDays: 0,
          passwordChangeRecommended: false,
        });
      }
      onClose?.();
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể đổi mật khẩu.'));
    } finally {
      setLoadingPw(false);
    }
  };

  const passwordAgeDays = Number(user?.passwordAgeDays || 0);
  const needsRotation = Boolean(user?.passwordChangeRecommended);

  return (
    <AppModal visible={visible} onClose={onClose} title="Bảo mật & Mật khẩu">
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
        <View style={[styles.statusBanner, needsRotation ? styles.statusWarn : styles.statusSafe]}>
          <MaterialCommunityIcons
            name={needsRotation ? 'shield-alert-outline' : 'shield-check-outline'}
            size={20}
            color={needsRotation ? COLORS.warningDark || '#b45309' : COLORS.successDark || COLORS.success}
          />
          <View style={styles.statusTexts}>
            <Text style={styles.statusTitle}>
              {needsRotation
                ? `Nên đổi mật khẩu định kỳ (${passwordAgeDays} ngày)`
                : `Mật khẩu an toàn (đã dùng ${passwordAgeDays} ngày)`}
            </Text>
            <Text style={styles.statusSub}>
              Khuyến nghị đổi mật khẩu mỗi 90 ngày và bật OTP 2 bước.
            </Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.rowBetween}>
            <View style={styles.rowInfo}>
              <Text style={styles.sectionTitle}>Xác thực 2 bước (O2Auth - Google Authenticator)</Text>
              <Text style={styles.sectionSub}>
                Yêu cầu mã TOTP 6 số từ Google Authenticator mỗi khi đăng nhập
              </Text>
            </View>
            <Switch
              value={twoFactorEnabled}
              onValueChange={handleToggle2FASwitch}
              disabled={loading2FA}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.primary }}
              thumbColor={COLORS.white}
            />
          </View>

          {pending2FA !== null ? (
            <View style={styles.otpConfirmBox}>
              {pending2FA && totpSetup ? (
                <View style={styles.totpSetupBox}>
                  <Text style={styles.otpConfirmLabel}>
                    1. Quét mã QR bằng Google Authenticator (hoặc nhập khóa thủ công):
                  </Text>
                  {totpSetup.qrCodeDataUrl ? (
                    <View style={styles.qrWrap}>
                      <Image source={{ uri: totpSetup.qrCodeDataUrl }} style={styles.qrImage} />
                    </View>
                  ) : null}
                  {totpSetup.manualEntryKey ? (
                    <View style={styles.secretKeyBox}>
                      <Text style={styles.secretKeyLabel}>Khóa thiết lập (nhấn giữ để sao chép):</Text>
                      <Text selectable style={styles.secretKeyValue}>{totpSetup.manualEntryKey}</Text>
                    </View>
                  ) : null}
                  {totpSetup.otpauthUrl ? (
                    <Pressable
                      style={styles.openAuthBtn}
                      onPress={() => Linking.openURL(totpSetup.otpauthUrl).catch(() => {
                        Alert.alert('Thông báo', 'Không tìm thấy ứng dụng Google Authenticator. Vui lòng quét QR hoặc nhập khóa thủ công.');
                      })}
                    >
                      <Feather name="external-link" size={14} color={COLORS.primaryDark} />
                      <Text style={styles.openAuthText}>Mở nhanh Google Authenticator</Text>
                    </Pressable>
                  ) : null}
                  <Text style={styles.otpConfirmLabel}>
                    2. Nhập mã 6 số hiển thị trên Google Authenticator:
                  </Text>
                </View>
              ) : (
                <Text style={styles.otpConfirmLabel}>
                  Nhập mã 6 số từ Google Authenticator để TẮT xác thực 2 bước:
                </Text>
              )}
              <AppInput
                placeholder="Nhập 6 số Google Authenticator"
                value={twoFactorOtp}
                onChangeText={setTwoFactorOtp}
                keyboardType="number-pad"
                maxLength={6}
              />
              <View style={styles.otpActionsRow}>
                <Pressable
                  style={styles.cancelSmallBtn}
                  onPress={() => {
                    setPending2FA(null);
                    setTotpSetup(null);
                  }}
                >
                  <Text style={styles.cancelSmallText}>Hủy</Text>
                </Pressable>
                <AppButton
                  title="Xác nhận"
                  size="sm"
                  onPress={handleConfirm2FA}
                  loading={loading2FA}
                  style={styles.confirmSmallBtn}
                />
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Đổi mật khẩu (có xác thực OTP)</Text>

          <AppInput
            label="Mật khẩu hiện tại"
            icon="lock"
            placeholder="Nhập mật khẩu hiện tại"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry={!showPasswords}
            isPassword
            onToggleSecure={() => setShowPasswords(!showPasswords)}
          />

          <AppInput
            label="Mật khẩu mới"
            icon="key"
            placeholder="Tối thiểu 8 ký tự"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry={!showPasswords}
          />

          <PasswordChecklist password={newPassword} />

          <AppInput
            label="Xác nhận mật khẩu mới"
            icon="shield"
            placeholder="Nhập lại mật khẩu mới"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPasswords}
          />

          <View style={styles.otpRow}>
            <View style={styles.otpInputWrap}>
              <AppInput
                label="Mã OTP xác thực"
                placeholder="6 số OTP"
                value={pwOtp}
                onChangeText={setPwOtp}
                keyboardType="number-pad"
                maxLength={6}
              />
            </View>
            <Pressable
              style={styles.getOtpBtn}
              onPress={handleRequestPasswordOtp}
              disabled={loadingOtp}
            >
              <Feather name="send" size={14} color={COLORS.primaryDark} />
              <Text style={styles.getOtpText}>{loadingOtp ? 'Đang gửi...' : 'Lấy mã OTP'}</Text>
            </Pressable>
          </View>

          {emailOtpSentMessage ? (
            <View style={styles.devOtpBanner}>
              <Text style={styles.emailSentText}>{emailOtpSentMessage}</Text>
            </View>
          ) : null}

          <AppButton
            title="Cập nhật mật khẩu"
            onPress={handleChangePassword}
            loading={loadingPw}
            fullWidth
            style={styles.submitBtn}
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Cảnh báo hoạt động bất thường</Text>
          {securityAlerts.length === 0 ? (
            <Text style={styles.safeText}>Không phát hiện hoạt động đăng nhập bất thường.</Text>
          ) : (
            <View style={styles.alertsList}>
              {securityAlerts.map((alert, index) => (
                <View
                  key={`${alert.code || 'alert'}-${index}`}
                  style={[
                    styles.alertItem,
                    alert.level === 'danger'
                      ? styles.alertDanger
                      : alert.level === 'warning'
                        ? styles.alertWarn
                        : styles.alertInfo,
                  ]}
                >
                  <Text style={styles.alertTitle}>{alert.title}</Text>
                  <Text style={styles.alertDetail}>{alert.detail}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Thiết bị đăng nhập ({sessions.length})</Text>
            {sessions.length > 1 ? (
              <Pressable onPress={handleRevokeOthers} disabled={loadingSessions}>
                <Text style={styles.revokeAllText}>Đăng xuất máy khác</Text>
              </Pressable>
            ) : null}
          </View>
          {sessions.length === 0 ? (
            <Text style={styles.sectionSub}>Chưa có phiên đăng nhập nào đang hoạt động.</Text>
          ) : (
            <View style={styles.sessionsList}>
              {sessions.map((session) => (
                <View key={session.tokenId} style={styles.sessionRow}>
                  <View style={styles.sessionInfo}>
                    <View style={styles.sessionTop}>
                      <Text style={styles.sessionDevice} numberOfLines={1}>
                        {session.deviceInfo}
                      </Text>
                      {session.isCurrent ? (
                        <View style={styles.currentBadge}>
                          <Text style={styles.currentBadgeText}>Máy này</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.sessionMeta} numberOfLines={1}>
                      IP: {session.ipAddress} •{' '}
                      {session.createdAt ? new Date(session.createdAt).toLocaleString('vi-VN') : '--'}
                    </Text>
                  </View>
                  {!session.isCurrent ? (
                    <Pressable
                      style={styles.revokeBtn}
                      onPress={() => handleRevokeSession(session.tokenId)}
                      disabled={loadingSessions}
                    >
                      <Text style={styles.revokeBtnText}>Đăng xuất</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  scroll: {
    maxHeight: 520,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
  },
  statusSafe: {
    backgroundColor: COLORS.successSoft || '#dcfce7',
    borderColor: COLORS.successBorder || '#86efac',
  },
  statusWarn: {
    backgroundColor: '#fef3c7',
    borderColor: '#fcd34d',
  },
  statusTexts: {
    flex: 1,
    gap: 2,
  },
  statusTitle: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 13.5,
    color: COLORS.textHeading,
  },
  statusSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  sectionCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    fontSize: 14.5,
    color: COLORS.textHeading,
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  otpConfirmBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  otpConfirmLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textBody,
    marginBottom: 6,
  },
  otpActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
  },
  cancelSmallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelSmallText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  confirmSmallBtn: {
    minWidth: 100,
  },
  otpRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  otpInputWrap: {
    flex: 1,
  },
  getOtpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 13,
    marginBottom: 12,
  },
  getOtpText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  devOtpBanner: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 10,
    alignItems: 'center',
  },
  emailSentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  totpSetupBox: {
    marginBottom: 8,
  },
  qrWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 10,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  qrImage: {
    width: 170,
    height: 170,
  },
  secretKeyBox: {
    backgroundColor: COLORS.white,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  secretKeyLabel: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginBottom: 3,
  },
  secretKeyValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textHeading,
    letterSpacing: 1,
  },
  openAuthBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  openAuthText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  submitBtn: {
    marginTop: 4,
  },
  safeText: {
    fontSize: 12.5,
    color: COLORS.successDark || COLORS.success,
    fontWeight: '600',
  },
  alertsList: {
    gap: 8,
    marginTop: 4,
  },
  alertItem: {
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
  },
  alertDanger: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  alertWarn: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  alertInfo: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  alertTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textHeading,
  },
  alertDetail: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  revokeAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.danger,
    marginBottom: 4,
  },
  sessionsList: {
    gap: 8,
    marginTop: 6,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle || COLORS.border,
  },
  sessionInfo: {
    flex: 1,
    gap: 2,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionDevice: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textHeading,
    flexShrink: 1,
  },
  currentBadge: {
    backgroundColor: COLORS.successSoft || '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  currentBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.successDark || COLORS.success,
  },
  sessionMeta: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  revokeBtn: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  revokeBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.dangerDark || COLORS.danger,
  },
});
