import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { register } from '../services/authApi';
import { AppButton, AppInput, AuthLayout, COLORS, THEME } from '../root';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_POLICY_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;

export default function RegisterScreen({ onClose, onRegisterSuccess, onNavigateLogin }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const showNotice = (message, success = false) => {
    const content = String(message || '').trim();
    if (!content) return;
    setNoticeMessage(content);
    setIsSuccess(success);
    setNoticeVisible(true);
  };

  const handleNoticeClose = () => {
    setNoticeVisible(false);
    if (isSuccess && onRegisterSuccess) {
      onRegisterSuccess();
    }
  };

  const canSubmit = useMemo(() => {
    return (
      fullName.trim().length >= 2 &&
      EMAIL_REGEX.test(email.trim()) &&
      PASSWORD_POLICY_REGEX.test(password) &&
      password === confirmPassword
    );
  }, [fullName, email, password, confirmPassword]);

  const handleRegister = async () => {
    if (fullName.trim().length < 2) {
      showNotice('Vui lòng nhập họ tên đầy đủ.');
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      showNotice('Vui lòng nhập email hợp lệ.');
      return;
    }
    if (!PASSWORD_POLICY_REGEX.test(password)) {
      showNotice('Mật khẩu phải có ít nhất 6 ký tự, gồm 1 chữ hoa, 1 chữ số và 1 ký tự đặc biệt.');
      return;
    }
    if (password !== confirmPassword) {
      showNotice('Mật khẩu xác nhận không khớp.');
      return;
    }

    try {
      setLoading(true);
      await register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      showNotice('Tài khoản của bạn đã được tạo thành công. Vui lòng đăng nhập.', true);
    } catch (error) {
      showNotice(getFriendlyErrorMessage(error, 'Không thể đăng ký tài khoản lúc này. Vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      subtitle="Tạo tài khoản bếp ăn thông minh"
      onClose={onClose}
      noticeVisible={noticeVisible}
      noticeTitle={isSuccess ? 'Thành công' : 'Thông báo'}
      noticeMessage={noticeMessage}
      noticeTone={isSuccess ? 'success' : 'default'}
      onCloseNotice={handleNoticeClose}
    >
      <Text style={styles.title}>Đăng ký</Text>
      <Text style={styles.subtitle}>Điền thông tin để bắt đầu trải nghiệm cùng NutriChef</Text>

      <AppInput
        label="Họ và tên"
        icon="user"
        placeholder="Nguyễn Văn A"
        value={fullName}
        onChangeText={setFullName}
        autoCapitalize="words"
        autoCorrect={false}
      />

      <AppInput
        label="Email"
        icon="mail"
        placeholder="name@example.com"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />

      <AppInput
        label="Mật khẩu"
        icon="lock"
        placeholder="Tối thiểu 6 ký tự (Hoa, số, ký tự đặc biệt)"
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!showPassword}
        isPassword
        onToggleSecure={() => setShowPassword(!showPassword)}
      />

      <AppInput
        label="Xác nhận mật khẩu"
        icon="shield"
        placeholder="Nhập lại mật khẩu"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!showPassword}
      />

      <View style={styles.policyWrap}>
        <Text style={styles.policyText}>
          Bằng cách đăng ký, bạn đồng ý với{' '}
          <Text style={styles.policyLink}>Điều khoản dịch vụ</Text> và{' '}
          <Text style={styles.policyLink}>Chính sách bảo mật</Text> của NutriChef.
        </Text>
      </View>

      <AppButton
        title="Tạo tài khoản"
        onPress={handleRegister}
        loading={loading}
        size="lg"
        fullWidth
        style={[styles.actionButton, !canSubmit && styles.actionButtonMuted]}
      />

      <View style={styles.loginRow}>
        <Text style={styles.loginHint}>Đã có tài khoản?</Text>
        <Pressable onPress={onNavigateLogin || onClose} hitSlop={8}>
          <Text style={styles.loginLink}> Đăng nhập</Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 26,
    fontFamily: THEME.fonts.bold,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    marginTop: 4,
    marginBottom: 18,
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: THEME.fonts.regular,
    color: COLORS.textMuted,
  },
  policyWrap: {
    marginTop: 4,
    marginBottom: 18,
  },
  policyText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  policyLink: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  actionButton: {
    marginBottom: 18,
  },
  actionButtonMuted: {
    opacity: 0.92,
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginHint: {
    color: COLORS.textMuted,
    fontSize: 14.5,
  },
  loginLink: {
    color: COLORS.primary,
    fontSize: 14.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
});
