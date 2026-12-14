import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import Constants from 'expo-constants';
import { Feather, FontAwesome } from '@expo/vector-icons';
import {
  checkLoginApprovalStatus,
  loginWithEmail,
  loginWithGoogle,
  fetchCurrentUser,
  requestForgotPasswordOtp,
  resetForgotPassword,
  verifyLoginOtp,
} from '../services/authApi';
import { AppButton, AppInput, AppModal, AuthLayout, COLORS, THEME } from '../root';
import PasswordChecklist, { isStrongPassword } from '../components/PasswordChecklist';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen({ onClose, onLoginSuccess, onNavigateRegister }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingType, setLoadingType] = useState('');
  const [rememberLogin, setRememberLogin] = useState(true);
  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [twoFactorMethod, setTwoFactorMethod] = useState('totp');
  const [approvalModalVisible, setApprovalModalVisible] = useState(false);
  const [approvalRequestToken, setApprovalRequestToken] = useState('');
  const [approvalRemainingSeconds, setApprovalRemainingSeconds] = useState(180);
  const approvalPollingRef = useRef(false);
  const loginSubmittingRef = useRef(false);
  const loginCompletedRef = useRef(false);
  const handledApprovalTokensRef = useRef(new Set());
  const [forgotModalVisible, setForgotModalVisible] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const showNotice = (message) => {
    const content = String(message || '').trim();
    if (!content) return;
    setNoticeMessage(content);
    setNoticeVisible(true);
  };

  const authConfig = Constants.expoConfig?.extra?.auth || {};
  const googleConfig = authConfig.google || {};
  const configuredGoogleRedirectUri = String(googleConfig.redirectUri || '').trim().replace(/\/+$/, '');
  const expoOwner = Constants.expoConfig?.owner || '';
  const expoSlug = Constants.expoConfig?.slug || 'AppGoiY';
  const appScheme = String(Constants.expoConfig?.scheme || 'appgoiy').trim() || 'appgoiy';
  const isWeb = Platform.OS === 'web';
  const isExpoGo =
    Constants.appOwnership === 'expo' ||
    (!isWeb && Constants.executionEnvironment === 'storeClient');
  const fallbackProxyRedirectUri = `https://auth.expo.io/@${expoOwner}/${expoSlug}`;

  const generatedRedirectUri = AuthSession.makeRedirectUri(
    isExpoGo
      ? { useProxy: true }
      : {
          scheme: appScheme,
          path: 'oauth/google',
        }
  );

  const googleRedirectUri =
    isExpoGo && !isWeb
      ? configuredGoogleRedirectUri || fallbackProxyRedirectUri
      : generatedRedirectUri;

  const resolvedGoogleClientId =
    googleConfig.expoClientId ||
    googleConfig.webClientId ||
    googleConfig.androidClientId ||
    googleConfig.iosClientId ||
    '';

  const [googleRequest, , promptGoogleLogin] = Google.useIdTokenAuthRequest({
    clientId: resolvedGoogleClientId,
    expoClientId: googleConfig.expoClientId || googleConfig.webClientId || resolvedGoogleClientId,
    iosClientId: googleConfig.iosClientId || undefined,
    androidClientId: googleConfig.androidClientId || undefined,
    webClientId: googleConfig.webClientId || resolvedGoogleClientId,
    redirectUri: googleRedirectUri,
    scopes: ['openid', 'profile', 'email'],
  });

  const canSubmit = useMemo(() => {
    return EMAIL_REGEX.test(email.trim()) && password.length > 0;
  }, [email, password]);

  const finishLoginWithUser = async (initialUser, securityAlert = null) => {
    if (loginCompletedRef.current) {
      return;
    }
    loginCompletedRef.current = true;

    let fullUser = initialUser || null;
    if (fullUser) {
      try {
        const currentUser = await fetchCurrentUser();
        if (currentUser) {
          fullUser = currentUser;
        }
      } catch (e) {
        console.log('Failed to fetch full user profile after login', e);
      }
    }

    if (typeof onLoginSuccess === 'function') {
      onLoginSuccess(fullUser);
    }

    if (securityAlert) {
      Alert.alert('Cảnh báo đăng nhập bất thường', securityAlert);
    } else if (fullUser?.passwordChangeRecommended) {
      Alert.alert(
        'Nhắc đổi mật khẩu định kỳ',
        `Xin chào ${fullUser?.fullName || fullUser?.email}. Đã hơn ${fullUser.passwordAgeDays} ngày bạn chưa đổi mật khẩu, bạn nên vào mục Bảo mật & Mật khẩu để cập nhật nhé!`
      );
    } else {
      Alert.alert('Đăng nhập thành công', `Xin chào ${fullUser?.fullName || fullUser?.email}`);
    }
  };

  const openDeviceApprovalWaiting = (response) => {
    approvalPollingRef.current = false;
    setApprovalRequestToken(String(response?.requestToken || ''));
    setApprovalRemainingSeconds(Number(response?.expiresInSeconds || 180));
    setApprovalModalVisible(true);
  };

  const closeDeviceApprovalWaiting = () => {
    setApprovalModalVisible(false);
    setApprovalRequestToken('');
    approvalPollingRef.current = false;
  };

  useEffect(() => {
    if (!approvalModalVisible || !approvalRequestToken) {
      return undefined;
    }

    let cancelled = false;
    const activeToken = approvalRequestToken;

    const countdownTimer = setInterval(() => {
      setApprovalRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    const pollTimer = setInterval(async () => {
      if (
        cancelled ||
        approvalPollingRef.current ||
        loginCompletedRef.current ||
        handledApprovalTokensRef.current.has(activeToken)
      ) {
        return;
      }
      approvalPollingRef.current = true;
      let resolved = false;
      try {
        const res = await checkLoginApprovalStatus({
          requestToken: activeToken,
          rememberLogin,
        });

        if (cancelled || handledApprovalTokensRef.current.has(activeToken)) {
          resolved = true;
          return;
        }

        if (res?.status === 'approved') {
          resolved = true;
          handledApprovalTokensRef.current.add(activeToken);
          setApprovalModalVisible(false);
          setApprovalRequestToken('');
          await finishLoginWithUser(res?.user, res?.securityAlert);
          return;
        }

        if (res?.status === 'rejected' || res?.status === 'expired') {
          resolved = true;
          handledApprovalTokensRef.current.add(activeToken);
          closeDeviceApprovalWaiting();
          showNotice(res?.message || 'Yêu cầu phê duyệt đăng nhập không thành công.');
        }
      } catch (error) {
        if (error?.status === 404 && !cancelled) {
          resolved = true;
          handledApprovalTokensRef.current.add(activeToken);
          closeDeviceApprovalWaiting();
          showNotice('Yêu cầu phê duyệt không tồn tại hoặc đã hết hạn.');
        }
      } finally {
        if (!resolved && !cancelled) {
          approvalPollingRef.current = false;
        }
      }
    }, 2500);

    return () => {
      cancelled = true;
      clearInterval(countdownTimer);
      clearInterval(pollTimer);
    };
  }, [approvalModalVisible, approvalRequestToken, rememberLogin]);

  const handleEmailLogin = async () => {
    if (loginSubmittingRef.current || loginCompletedRef.current) {
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      showNotice('Vui lòng nhập email hợp lệ.');
      return;
    }
    if (!password) {
      showNotice('Vui lòng nhập mật khẩu.');
      return;
    }

    loginSubmittingRef.current = true;
    try {
      setLoadingType('email');
      const response = await loginWithEmail({
        email: email.trim().toLowerCase(),
        password,
        rememberLogin,
      });

      if (response?.requiresOtp) {
        setOtpCode('');
        setTwoFactorMethod(response?.twoFactorMethod || 'totp');
        setOtpModalVisible(true);
        return;
      }

      if (response?.requiresDeviceApproval) {
        openDeviceApprovalWaiting(response);
        return;
      }

      await finishLoginWithUser(response?.user, response?.securityAlert);
    } catch (error) {
      showNotice(getFriendlyErrorMessage(error, 'Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.'));
    } finally {
      loginSubmittingRef.current = false;
      setLoadingType('');
    }
  };

  const handleVerifyOtp = async () => {
    if (loginSubmittingRef.current || loginCompletedRef.current) {
      return;
    }
    if (!/^\d{6}$/.test(otpCode.trim())) {
      showNotice('Vui lòng nhập đúng mã OTP 6 chữ số.');
      return;
    }

    loginSubmittingRef.current = true;
    try {
      setLoadingType('otp');
      const response = await verifyLoginOtp({
        email: email.trim().toLowerCase(),
        otp: otpCode.trim(),
        rememberLogin,
      });
      setOtpModalVisible(false);
      if (response?.requiresDeviceApproval) {
        openDeviceApprovalWaiting(response);
        return;
      }
      await finishLoginWithUser(response?.user, response?.securityAlert);
    } catch (error) {
      showNotice(getFriendlyErrorMessage(error, 'Mã OTP không đúng hoặc đã hết hạn.'));
    } finally {
      loginSubmittingRef.current = false;
      setLoadingType('');
    }
  };

  const openForgotPasswordModal = () => {
    setForgotEmail(email.trim().toLowerCase());
    setForgotOtp('');
    setForgotNewPassword('');
    setForgotConfirmPassword('');
    setShowForgotPassword(false);
    setForgotStep(1);
    setForgotModalVisible(true);
  };

  const handleForgotSendOtp = async () => {
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      Alert.alert('Email không hợp lệ', 'Vui lòng nhập đúng định dạng email đã đăng ký.');
      return;
    }
    try {
      setLoadingType('forgotOtp');
      const res = await requestForgotPasswordOtp(cleanEmail);
      setForgotStep(2);
      Alert.alert('Đã gửi OTP', res?.message || `Mã OTP 6 số đã được gửi tới email ${cleanEmail}.`);
    } catch (error) {
      Alert.alert('Không thể gửi OTP', getFriendlyErrorMessage(error, 'Email chưa được đăng ký hoặc không thể gửi OTP.'));
    } finally {
      setLoadingType('');
    }
  };

  const handleForgotResetPassword = async () => {
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!/^\d{6}$/.test(forgotOtp.trim())) {
      Alert.alert('Thiếu mã OTP', 'Vui lòng nhập đúng mã OTP 6 chữ số.');
      return;
    }
    if (!isStrongPassword(forgotNewPassword)) {
      Alert.alert('Mật khẩu chưa đạt chuẩn', 'Mật khẩu mới phải đáp ứng đủ 6 điều kiện bảo mật.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      Alert.alert('Không khớp', 'Xác nhận mật khẩu mới chưa khớp.');
      return;
    }
    try {
      setLoadingType('forgotReset');
      const res = await resetForgotPassword({
        email: cleanEmail,
        otp: forgotOtp.trim(),
        newPassword: forgotNewPassword,
      });
      setForgotModalVisible(false);
      setEmail(cleanEmail);
      setPassword('');
      Alert.alert('Thành công', res?.message || 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay.');
    } catch (error) {
      Alert.alert('Lỗi đặt lại mật khẩu', getFriendlyErrorMessage(error, 'Mã OTP không đúng hoặc đã hết hạn.'));
    } finally {
      setLoadingType('');
    }
  };

  const handleGoogleLogin = async () => {
    if (loginSubmittingRef.current || loginCompletedRef.current) {
      return;
    }
    const hasPlatformClientId =
      Platform.OS === 'ios'
        ? Boolean(googleConfig.iosClientId)
        : Platform.OS === 'android'
          ? Boolean(googleConfig.androidClientId)
          : Boolean(resolvedGoogleClientId);

    if (isExpoGo && !hasPlatformClientId) {
      showNotice(
        'Đăng nhập Google hiện chỉ hỗ trợ trên bản cài đặt chính thức (APK/IPA) hoặc khi đã cấu hình đường dẫn đăng nhập riêng. Bạn vui lòng đăng nhập bằng Email và Mật khẩu nhé.'
      );
      return;
    }

    if (!resolvedGoogleClientId) {
      showNotice('Đăng nhập Google hiện chưa sẵn sàng. Bạn vui lòng đăng nhập bằng Email nhé.');
      return;
    }

    if (!googleRequest) {
      showNotice('Đang chuẩn bị kết nối Google. Vui lòng thử lại sau vài giây.');
      return;
    }

    loginSubmittingRef.current = true;
    try {
      setLoadingType('google');
      const oauthResult = await promptGoogleLogin({ showInRecents: true });
      if (oauthResult.type === 'error') {
        showNotice('Đăng nhập Google không thành công. Bạn vui lòng thử lại hoặc đăng nhập bằng Email.');
        return;
      }

      if (oauthResult.type !== 'success') {
        return;
      }

      const idToken = oauthResult.params?.id_token || oauthResult.authentication?.idToken;
      const accessToken = oauthResult.params?.access_token || oauthResult.authentication?.accessToken;
      if (!idToken && !accessToken) {
        showNotice('Không thể xác thực tài khoản Google. Vui lòng thử lại.');
        return;
      }

      const response = await loginWithGoogle({
        idToken,
        accessToken,
        rememberLogin,
      });

      if (response?.requiresDeviceApproval) {
        openDeviceApprovalWaiting(response);
        return;
      }

      await finishLoginWithUser(response?.user, response?.securityAlert);
    } catch (error) {
      const backendErrorCode = error?.data?.code;
      if (backendErrorCode === 'SOCIAL_ACCOUNT_NOT_REGISTERED') {
        showNotice('Tài khoản Google này chưa được đăng ký. Vui lòng tạo tài khoản mới trước khi đăng nhập.');
        return;
      }

      showNotice(getFriendlyErrorMessage(error, 'Không thể đăng nhập bằng Google lúc này. Vui lòng thử lại.'));
    } finally {
      loginSubmittingRef.current = false;
      setLoadingType('');
    }
  };

  if (forgotModalVisible) {
    return (
      <AuthLayout
        subtitle={forgotStep === 1 ? 'Khôi phục quyền truy cập tài khoản' : 'Xác thực OTP và đặt mật khẩu mới'}
        onClose={() => {
          if (forgotStep === 2) {
            setForgotStep(1);
          } else {
            setForgotModalVisible(false);
          }
        }}
        noticeVisible={noticeVisible}
        noticeMessage={noticeMessage}
        onCloseNotice={() => setNoticeVisible(false)}
      >
        <Text style={styles.title}>Quên mật khẩu</Text>
        <Text style={styles.subtitle}>
          {forgotStep === 1
            ? 'Nhập email đã đăng ký tài khoản. Hệ thống sẽ kiểm tra tài khoản và gửi mã OTP 6 số về email của bạn.'
            : `Mã OTP 6 số đã được gửi tới email ${forgotEmail.trim().toLowerCase()}.`}
        </Text>

        {forgotStep === 1 ? (
          <View>
            <AppInput
              label="Email tài khoản"
              icon="mail"
              placeholder="name@gmail.com"
              value={forgotEmail}
              onChangeText={setForgotEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <AppButton
              title="Kiểm tra & Gửi mã OTP"
              onPress={handleForgotSendOtp}
              loading={loadingType === 'forgotOtp'}
              fullWidth
              style={styles.otpConfirmBtn}
            />
          </View>
        ) : (
          <View>
            <AppInput
              label="Mã OTP (6 chữ số)"
              icon="shield"
              placeholder="Nhập 6 số OTP từ email"
              value={forgotOtp}
              onChangeText={setForgotOtp}
              keyboardType="number-pad"
              maxLength={6}
            />
            <AppInput
              label="Mật khẩu mới"
              icon="lock"
              placeholder="Tối thiểu 8 ký tự"
              value={forgotNewPassword}
              onChangeText={setForgotNewPassword}
              secureTextEntry={!showForgotPassword}
              isPassword
              onToggleSecure={() => setShowForgotPassword(!showForgotPassword)}
            />
            <PasswordChecklist password={forgotNewPassword} />
            <AppInput
              label="Xác nhận mật khẩu mới"
              icon="shield"
              placeholder="Nhập lại mật khẩu mới"
              value={forgotConfirmPassword}
              onChangeText={setForgotConfirmPassword}
              secureTextEntry={!showForgotPassword}
            />
            <AppButton
              title="Đặt lại mật khẩu"
              onPress={handleForgotResetPassword}
              loading={loadingType === 'forgotReset'}
              fullWidth
              style={styles.otpConfirmBtn}
            />
            <Pressable
              onPress={handleForgotSendOtp}
              disabled={loadingType === 'forgotOtp'}
              style={{ marginTop: 14, alignItems: 'center' }}
            >
              <Text style={styles.forgotText}>
                {loadingType === 'forgotOtp' ? 'Đang gửi lại OTP...' : 'Gửi lại mã OTP'}
              </Text>
            </Pressable>
          </View>
        )}

        <Pressable
          onPress={() => {
            setForgotModalVisible(false);
            setForgotStep(1);
          }}
          style={{ marginTop: 20, alignItems: 'center' }}
        >
          <Text style={styles.rememberText}>Quay lại đăng nhập</Text>
        </Pressable>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      subtitle="Chào mừng bạn trở lại gian bếp"
      onClose={onClose}
      noticeVisible={noticeVisible}
      noticeMessage={noticeMessage}
      onCloseNotice={() => setNoticeVisible(false)}
    >
      <Text style={styles.title}>Đăng nhập</Text>
      <Text style={styles.subtitle}>Đăng nhập để lưu công thức, mâm cơm và theo dõi thành tựu</Text>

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
        placeholder="Nhập mật khẩu"
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!showPassword}
        isPassword
        onToggleSecure={() => setShowPassword(!showPassword)}
      />

      <View style={styles.optionsRow}>
        <Pressable
          onPress={() => setRememberLogin((current) => !current)}
          style={styles.rememberWrap}
        >
          <Feather
            name={rememberLogin ? 'check-square' : 'square'}
            size={18}
            color={rememberLogin ? COLORS.primary : COLORS.textPlaceholder}
          />
          <Text style={styles.rememberText}>Ghi nhớ</Text>
        </Pressable>

        <Pressable onPress={openForgotPasswordModal}>
          <Text style={styles.forgotText}>Quên mật khẩu?</Text>
        </Pressable>
      </View>

      <AppButton
        title="Đăng nhập"
        onPress={handleEmailLogin}
        loading={loadingType === 'email'}
        size="lg"
        fullWidth
        style={styles.loginButton}
      />

      <View style={styles.orWrap}>
        <View style={styles.orLine} />
        <Text style={styles.orText}>HOẶC</Text>
        <View style={styles.orLine} />
      </View>

      <AppButton
        title="Tiếp tục với Google"
        onPress={handleGoogleLogin}
        loading={loadingType === 'google'}
        variant="outline"
        size="md"
        fullWidth
        leftIcon={<FontAwesome name="google" size={18} color={COLORS.google} />}
        style={styles.socialButton}
      />

      <View style={styles.signupRow}>
        <Text style={styles.signupHint}>Chưa có tài khoản?</Text>
        <Pressable onPress={onNavigateRegister} hitSlop={8}>
          <Text style={styles.signupText}> Đăng ký ngay</Text>
        </Pressable>
      </View>

      <AppModal
        visible={otpModalVisible}
        onClose={() => setOtpModalVisible(false)}
        title={twoFactorMethod === 'totp' ? 'Xác thực Google Authenticator' : 'Xác thực OTP qua Email'}
      >
        <Text style={styles.otpSubtitle}>
          {twoFactorMethod === 'totp'
            ? 'Tài khoản của bạn đã bật O2Auth. Vui lòng mở ứng dụng Google Authenticator và nhập mã 6 số để đăng nhập.'
            : `Mã OTP 6 số đã được gửi tới email ${email.trim().toLowerCase()}. Vui lòng kiểm tra hộp thư để hoàn tất đăng nhập.`}
        </Text>
        <AppInput
          label="Mã OTP (6 chữ số)"
          icon="shield"
          placeholder="Nhập 6 số OTP"
          value={otpCode}
          onChangeText={setOtpCode}
          keyboardType="number-pad"
          maxLength={6}
        />
        <AppButton
          title="Xác nhận đăng nhập"
          onPress={handleVerifyOtp}
          loading={loadingType === 'otp'}
          fullWidth
          style={styles.otpConfirmBtn}
        />
      </AppModal>

      <AppModal
        visible={approvalModalVisible}
        onClose={closeDeviceApprovalWaiting}
        title="Chờ thiết bị khác phê duyệt"
      >
        <View style={styles.approvalWaitingWrap}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.approvalWaitingText}>
            Tài khoản này đang đăng nhập trên thiết bị khác. Vui lòng mở ứng dụng trên thiết bị đó và bấm{' '}
            <Text style={styles.approvalBold}>Cho phép</Text>.
          </Text>
          <Text style={styles.approvalCountdown}>
            Thời gian còn lại: {Math.floor(approvalRemainingSeconds / 60)}:
            {String(approvalRemainingSeconds % 60).padStart(2, '0')}
          </Text>
          <AppButton
            title="Hủy yêu cầu"
            variant="outline"
            onPress={closeDeviceApprovalWaiting}
            fullWidth
          />
        </View>
      </AppModal>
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
    marginBottom: 20,
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: THEME.fonts.regular,
    color: COLORS.textMuted,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 20,
  },
  rememberWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rememberText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
  },
  forgotText: {
    color: COLORS.primary,
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  loginButton: {
    marginBottom: 18,
  },
  orWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  orLine: {
    flex: 1,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  orText: {
    color: COLORS.textPlaceholder,
    fontSize: 12.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  socialButton: {
    marginBottom: 20,
  },
  signupRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signupHint: {
    color: COLORS.textMuted,
    fontSize: 14.5,
  },
  signupText: {
    color: COLORS.primary,
    fontSize: 14.5,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  otpSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  otpConfirmBtn: {
    marginTop: 6,
  },
  approvalWaitingWrap: {
    alignItems: 'center',
    gap: 14,
    paddingVertical: 6,
  },
  approvalWaitingText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  approvalBold: {
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.text,
  },
  approvalCountdown: {
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
