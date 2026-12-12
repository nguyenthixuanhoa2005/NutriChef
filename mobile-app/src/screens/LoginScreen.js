import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import Constants from 'expo-constants';
import { Feather, FontAwesome } from '@expo/vector-icons';
import {
  loginWithEmail,
  loginWithGoogle,
  fetchCurrentUser,
  verifyLoginOtp,
} from '../services/authApi';
import { AppButton, AppInput, AppModal, AuthLayout, COLORS, THEME } from '../root';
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
  const [devOtpHint, setDevOtpHint] = useState('');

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

  const handleEmailLogin = async () => {
    if (!EMAIL_REGEX.test(email.trim())) {
      showNotice('Vui lòng nhập email hợp lệ.');
      return;
    }
    if (!password) {
      showNotice('Vui lòng nhập mật khẩu.');
      return;
    }

    try {
      setLoadingType('email');
      const response = await loginWithEmail({
        email: email.trim().toLowerCase(),
        password,
        rememberLogin,
      });

      if (response?.requiresOtp) {
        setOtpCode('');
        setDevOtpHint(response.devOtp ? String(response.devOtp) : '');
        setOtpModalVisible(true);
        return;
      }

      await finishLoginWithUser(response?.user, response?.securityAlert);
    } catch (error) {
      showNotice(getFriendlyErrorMessage(error, 'Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.'));
    } finally {
      setLoadingType('');
    }
  };

  const handleVerifyOtp = async () => {
    if (!/^\d{6}$/.test(otpCode.trim())) {
      showNotice('Vui lòng nhập đúng mã OTP 6 chữ số.');
      return;
    }

    try {
      setLoadingType('otp');
      const response = await verifyLoginOtp({
        email: email.trim().toLowerCase(),
        otp: otpCode.trim(),
        rememberLogin,
      });
      setOtpModalVisible(false);
      await finishLoginWithUser(response?.user, response?.securityAlert);
    } catch (error) {
      showNotice(getFriendlyErrorMessage(error, 'Mã OTP không đúng hoặc đã hết hạn.'));
    } finally {
      setLoadingType('');
    }
  };

  const handleGoogleLogin = async () => {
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

      let fullUser = response?.user || null;
      if (fullUser) {
        try {
          const currentUser = await fetchCurrentUser();
          if (currentUser) {
            fullUser = currentUser;
          }
        } catch (e) {
          console.log('Failed to fetch full user profile after Google login', e);
        }
      }

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(fullUser);
        return;
      }

      Alert.alert('Đăng nhập Google thành công', `Xin chào ${fullUser?.fullName || fullUser?.email}`);
    } catch (error) {
      const backendErrorCode = error?.data?.code;
      if (backendErrorCode === 'SOCIAL_ACCOUNT_NOT_REGISTERED') {
        showNotice('Tài khoản Google này chưa được đăng ký. Vui lòng tạo tài khoản mới trước khi đăng nhập.');
        return;
      }

      showNotice(getFriendlyErrorMessage(error, 'Không thể đăng nhập bằng Google lúc này. Vui lòng thử lại.'));
    } finally {
      setLoadingType('');
    }
  };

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

        <Pressable
          onPress={() => Alert.alert('Quên mật khẩu', 'Tính năng khôi phục mật khẩu sẽ sớm được cập nhật.')}
        >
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
        title="Xác thực OTP 2 bước"
      >
        <Text style={styles.otpSubtitle}>
          Tài khoản của bạn đã bật bảo mật O2Auth/OTP. Nhập mã OTP 6 số để hoàn tất đăng nhập.
        </Text>
        {devOtpHint ? (
          <View style={styles.devOtpBox}>
            <Text style={styles.devOtpText}>Mã OTP của bạn: {devOtpHint}</Text>
          </View>
        ) : null}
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
  devOtpBox: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  devOtpText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  otpConfirmBtn: {
    marginTop: 6,
  },
});
