import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Dimensions,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { authRequest } from '../services/client';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import {
  AppButton,
  AppCard,
  AppModal,
  COLORS,
  LoadingState,
  ScreenShell,
  StatusBadge,
  THEME,
} from '../root';

const { width } = Dimensions.get('window');

const BANK_CONFIG = {
  bankId: 'BIDV',
  accountNo: '96247ABC2005',
  accountName: 'NGUYEN THI XUAN HOA',
};

const PREMIUM_FEATURES = [
  'Nhận gợi ý món ăn không giới hạn (Tối đa 3 lượt/ngày với bản Free)',
  'Tắt hoàn toàn quảng cáo gây phiền nhiễu',
  'Mở khóa tính năng xây dựng mâm cơm',
  'Đóng góp công thức không giới hạn',
];

const PlanCard = ({ plan, onSelect, isSelected }) => {
  const isBestValue = plan.plan_name?.toLowerCase().includes('năm');

  return (
    <Pressable
      style={[
        styles.planCard,
        isSelected && styles.planCardSelected,
        isBestValue && styles.planCardBest,
      ]}
      onPress={() => onSelect(plan)}
    >
      {isBestValue ? (
        <View style={styles.bestBadge}>
          <Text style={styles.bestBadgeText}>TIẾT KIỆM NHẤT</Text>
        </View>
      ) : null}

      <View style={styles.planHeader}>
        <MaterialCommunityIcons
          name={isBestValue ? 'crown' : 'star-outline'}
          size={32}
          color={isBestValue ? COLORS.warning : COLORS.admin}
        />
        <View style={styles.planTitleContainer}>
          <Text style={styles.planName}>{plan.plan_name}</Text>
          <Text style={styles.planDuration}>{plan.duration_days} ngày sử dụng</Text>
        </View>
      </View>

      <Text style={styles.planPrice}>
        {new Intl.NumberFormat('vi-VN').format(Number(plan?.price) || 0)}
        <Text style={styles.currency}> VNĐ</Text>
      </Text>

      <Text style={styles.planDescription}>{plan.description}</Text>

      <View style={styles.featuresList}>
        {PREMIUM_FEATURES.map((feat) => (
          <View key={feat} style={styles.featureItem}>
            <Feather name="check-circle" size={16} color={COLORS.success} />
            <Text style={styles.featureText}>{feat}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
};

export default function UserUpgradeScreen({
  user: initialUser,
  usageCount,
  isActive = true,
  onUserUpdate,
  onLogout,
  onNavigateHome,
  onNavigateSuggest,
  onNavigateMeal,
  onNavigateRecipeSubmission,
  onNavigateFavorites,
  onNavigateShopping,
  onAchievementPress,
}) {
  const [user, setUser] = useState(initialUser);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [showQR, setShowQR] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [currentPayment, setCurrentPayment] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [timeLeft, setCountdown] = useState(600);
  const timerRef = useRef(null);
  const pollingRef = useRef(null);
  const successModalTimerRef = useRef(null);
  const paymentCompletedRef = useRef(false);

  useEffect(() => () => {
    clearInterval(timerRef.current);
    clearInterval(pollingRef.current);
    clearTimeout(successModalTimerRef.current);
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      const response = await authRequest('/api/auth/me');
      if (response.status === 'success') {
        setUser(response.user);
        onUserUpdate?.(response.user);
      }
    } catch (error) {
      console.error('Lỗi lấy thông tin user:', error);
    }
  }, [onUserUpdate]);

  const fetchPlans = useCallback(async () => {
    try {
      setLoading(true);
      const response = await authRequest('/api/premium-plans');
      const planList = Array.isArray(response.plans) ? response.plans : [];
      setPlans(planList);
      if (planList.length > 0) {
        setSelectedPlan(planList[1] || planList[0]);
      }
    } catch (error) {
      Alert.alert('Lỗi', 'Không thể tải danh sách gói nâng cấp.');
    } finally {
      setLoading(false);
    }
  }, []);

  const wasActiveRef = useRef(isActive);

  useEffect(() => {
    fetchPlans();
    fetchProfile();
  }, [fetchPlans, fetchProfile]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive) {
      fetchProfile();
    }
  }, [fetchProfile, isActive]);

  const hasPendingPayment = Boolean(
    currentPayment?.payment_id &&
    currentPayment?.status !== 'SUCCESS' &&
    !showSuccessModal
  );

  const handlePaymentSuccess = useCallback(() => {
    if (paymentCompletedRef.current) {
      return;
    }
    paymentCompletedRef.current = true;
    clearInterval(timerRef.current);
    clearInterval(pollingRef.current);
    setShowQR(false);
    setCurrentPayment((prev) => (prev ? { ...prev, status: 'SUCCESS' } : prev));
    fetchProfile();
    clearTimeout(successModalTimerRef.current);
    // Defer presenting the second modal so iOS finishes dismissing the QR modal cleanly.
    successModalTimerRef.current = setTimeout(() => {
      setShowSuccessModal(true);
    }, 320);
  }, [fetchProfile]);

  const checkPaymentStatusOnce = useCallback(async (paymentId, { notifyIfPending = false } = {}) => {
    if (!paymentId || paymentCompletedRef.current) {
      return false;
    }

    try {
      const res = await authRequest(`/api/payments/${paymentId}/status`);
      if (res.payment?.status === 'SUCCESS') {
        handlePaymentSuccess();
        return true;
      }
      if (notifyIfPending) {
        Alert.alert(
          'Đang chờ xác nhận',
          'Hệ thống chưa nhận được tín hiệu chuyển khoản. Nếu bạn vừa chuyển xong, vui lòng đợi vài giây rồi thử lại.'
        );
      }
    } catch (e) {
      console.warn('⚠️ Lỗi Polling:', e.message);
      if (notifyIfPending) {
        Alert.alert('Thông báo', getFriendlyErrorMessage(e, 'Không thể kiểm tra trạng thái thanh toán lúc này.'));
      }
    }
    return false;
  }, [handlePaymentSuccess]);

  useEffect(() => {
    if (hasPendingPayment && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [hasPendingPayment, timeLeft > 0]);

  useEffect(() => {
    if (hasPendingPayment && timeLeft > 0 && currentPayment?.payment_id) {
      pollingRef.current = setInterval(() => {
        checkPaymentStatusOnce(currentPayment.payment_id);
      }, 3000);
    }

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, [hasPendingPayment, timeLeft > 0, currentPayment?.payment_id, checkPaymentStatusOnce]);

  useEffect(() => {
    if (!hasPendingPayment || !currentPayment?.payment_id) {
      return undefined;
    }

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkPaymentStatusOnce(currentPayment.payment_id);
      }
    });
    return () => sub.remove();
  }, [hasPendingPayment, currentPayment?.payment_id, checkPaymentStatusOnce]);

  useEffect(() => {
    if (hasPendingPayment && timeLeft === 0) {
      setShowQR(false);
      setCurrentPayment(null);
      Alert.alert(
        '⚠️ Thanh toán thất bại',
        'Thời gian thanh toán đã hết hạn. Vui lòng thực hiện lại nếu bạn vẫn muốn nâng cấp tài khoản.',
        [{ text: 'Đóng' }]
      );
    }
  }, [timeLeft, hasPendingPayment]);

  const handleCloseSuccess = () => {
    setShowSuccessModal(false);
    setCurrentPayment(null);
    fetchProfile();
  };

  const handleManualCheckPayment = async () => {
    if (!currentPayment?.payment_id || checkingStatus) {
      return;
    }
    try {
      setCheckingStatus(true);
      await checkPaymentStatusOnce(currentPayment.payment_id, { notifyIfPending: true });
    } finally {
      setCheckingStatus(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleUpgrade = async () => {
    if (!selectedPlan) return;

    try {
      setSubmitting(true);
      const response = await authRequest('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_id: selectedPlan.plan_id,
        }),
      });

      if (response.status === 'success') {
        paymentCompletedRef.current = false;
        setCurrentPayment(response.payment);
        setCountdown(600);
        setShowQR(true);
      }
    } catch (error) {
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể thực hiện nâng cấp lúc này. Vui lòng thử lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  const qrUrl = currentPayment
    ? `https://qr.sepay.vn/img?bank=${BANK_CONFIG.bankId}&acc=${BANK_CONFIG.accountNo}&amount=${currentPayment.amount}&des=${currentPayment.internal_reference}`
    : '';

  return (
    <ScreenShell
      role="user"
      activeKey="upgrade"
      isGuest={false}
      user={user}
      usageCount={usageCount}
      onUpgradePress={fetchProfile}
      onLogout={onLogout}
      onAchievementPress={onAchievementPress}
      navHandlers={{
        home: onNavigateHome,
        suggest: onNavigateSuggest,
        menu: onNavigateMeal,
        recipes: onNavigateRecipeSubmission,
        favorites: onNavigateFavorites,
        shopping: onNavigateShopping,
      }}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
      >
        {user?.premium ? (
          <AppCard variant="warning" style={styles.currentPlanBox}>
            <View style={styles.premiumHeader}>
              <View style={styles.crownCircle}>
                <MaterialCommunityIcons name="crown" size={32} color={COLORS.white} />
              </View>
              <View style={styles.premiumTitle}>
                <StatusBadge
                  tone="warning"
                  size="sm"
                  label="PREMIUM MEMBER"
                  style={styles.premiumBadgeContainer}
                  textStyle={styles.premiumBadgeText}
                />
                <View style={styles.currentPlanNameWrap}>
                  <Text style={styles.currentPlanName}>{user.premium.planName}</Text>
                </View>
              </View>
            </View>
            <View style={styles.premiumDivider} />
            <View style={styles.expiryBox}>
              <View style={styles.expiryIconBox}>
                <Feather name="calendar" size={14} color={COLORS.warningAmber} />
              </View>
              <Text style={styles.expiryText}>
                Hạn dùng đến:{' '}
                <Text style={styles.expiryDate}>
                  {user.premium.expiryDate
                    ? new Date(user.premium.expiryDate).toLocaleDateString('vi-VN')
                    : 'Không giới hạn'}
                </Text>
              </Text>
            </View>
          </AppCard>
        ) : (
          <View style={styles.header}>
            <Text style={styles.title}>Nâng cấp tài khoản</Text>
            <Text style={styles.subtitle}>Tận hưởng trọn bộ tính năng cao cấp từ NutriChef</Text>
          </View>
        )}

        {loading ? (
          <LoadingState message="Đang tải các gói nâng cấp..." color={COLORS.admin} style={styles.center} />
        ) : (
          <View style={styles.plansContainer}>
            {plans.map((plan) => (
              <PlanCard
                key={plan.plan_id}
                plan={plan}
                onSelect={setSelectedPlan}
                isSelected={selectedPlan?.plan_id === plan.plan_id}
              />
            ))}
          </View>
        )}

        {!user?.premium && hasPendingPayment && !showQR ? (
          <View style={styles.pendingBanner}>
            <View style={styles.pendingBannerHeader}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.pendingBannerTitle}>
                Đang chờ xác nhận giao dịch {currentPayment?.internal_reference} ({formatTime(timeLeft)})
              </Text>
            </View>
            <View style={styles.pendingBannerActions}>
              <Pressable onPress={() => setShowQR(true)} style={styles.pendingActionOutline}>
                <Text style={styles.pendingActionOutlineText}>Mở lại mã QR</Text>
              </Pressable>
              <Pressable
                onPress={handleManualCheckPayment}
                disabled={checkingStatus}
                style={styles.pendingActionSolid}
              >
                <Text style={styles.pendingActionSolidText}>
                  {checkingStatus ? 'Đang kiểm tra...' : 'Kiểm tra ngay'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {!user?.premium ? (
          <View style={styles.footer}>
            <AppButton
              title="NÂNG CẤP NGAY"
              onPress={handleUpgrade}
              loading={submitting}
              disabled={!selectedPlan || submitting}
              fullWidth
              size="lg"
              leftIcon={<MaterialCommunityIcons name="crown" size={22} color={COLORS.white} />}
              style={styles.upgradeBtn}
              textStyle={styles.upgradeBtnText}
            />
            <Text style={styles.disclaimer}>
              Bằng cách nâng cấp, bạn đồng ý với các Điều khoản và Chính sách của chúng tôi.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <AppModal
        visible={showQR}
        onClose={() => setShowQR(false)}
        title="Quét mã thanh toán"
        contentStyle={styles.qrModalCard}
      >
        <View style={styles.qrInner}>
          <View style={styles.qrContainer}>
            {qrUrl ? (
              <Image source={{ uri: qrUrl }} style={styles.qrImage} resizeMode="contain" />
            ) : (
              <ActivityIndicator size="large" color={COLORS.primary} />
            )}
          </View>

          <View style={styles.paymentInfo}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Nội dung chuyển khoản:</Text>
              <Text style={styles.infoValueHighlight}>{currentPayment?.internal_reference}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Số tiền:</Text>
              <Text style={styles.infoValue}>
                {new Intl.NumberFormat('vi-VN').format(currentPayment?.amount || 0)}đ
              </Text>
            </View>
          </View>

          <View style={styles.timerBox}>
            <Text style={styles.timerLabel}>Tự động đóng sau:</Text>
            <Text style={styles.timerValue}>{formatTime(timeLeft)}</Text>
          </View>

          <View style={styles.pollingBox}>
            <ActivityIndicator size="small" color={COLORS.success} />
            <Text style={styles.pollingText}>Đang chờ hệ thống xác nhận thanh toán...</Text>
          </View>
        </View>
      </AppModal>

      <Modal
        visible={showSuccessModal}
        transparent
        animationType="slide"
        onRequestClose={handleCloseSuccess}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.successCard}>
            <View style={styles.successIconCircle}>
              <MaterialCommunityIcons name="crown" size={50} color={COLORS.white} />
            </View>
            <Text style={styles.successTitle}>Nâng cấp thành công!</Text>
            <Text style={styles.successMessage}>
              Chúc mừng bạn đã trở thành hội viên Premium của NutriChef. Hãy tận hưởng các đặc quyền dành riêng cho bạn!
            </Text>
            <AppButton
              title="Bắt đầu trải nghiệm"
              onPress={handleCloseSuccess}
              fullWidth
              style={styles.successBtn}
            />
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 32 },
  header: { alignItems: 'center', marginBottom: 30 },
  title: { fontSize: 28, fontWeight: '900', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textMuted, marginTop: 8, textAlign: 'center' },
  center: { paddingVertical: 80 },
  plansContainer: { gap: 20 },
  planCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
    borderWidth: 2,
    borderColor: COLORS.border,
    position: 'relative',
  },
  planCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  planCardBest: {
    borderColor: COLORS.warning,
  },
  bestBadge: {
    position: 'absolute',
    top: -12,
    right: 24,
    backgroundColor: COLORS.warning,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: THEME.radius.sm,
    shadowColor: COLORS.warning,
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
    elevation: 3,
  },
  bestBadgeText: { color: COLORS.white, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  planHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  planTitleContainer: { marginLeft: 16 },
  planName: { fontSize: 20, fontWeight: '800', color: COLORS.textHeading },
  planDuration: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  planPrice: { fontSize: 24, fontWeight: '900', color: COLORS.text, marginBottom: 8 },
  currency: { fontSize: 14, color: COLORS.textMuted },
  planDescription: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 20, lineHeight: 20 },
  featuresList: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 16,
    gap: 12,
    marginBottom: 8,
  },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { flex: 1, fontSize: 13, color: COLORS.textBody, fontWeight: '500' },
  footer: { marginTop: 32, alignItems: 'center' },
  upgradeBtn: {
    borderRadius: 24,
    minHeight: 58,
  },
  upgradeBtnText: {
    fontSize: 17,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  disclaimer: { fontSize: 11, color: COLORS.textPlaceholder, marginTop: 16, textAlign: 'center' },

  currentPlanBox: {
    borderRadius: 28,
    padding: 24,
    marginBottom: 30,
    borderWidth: 1.5,
  },
  premiumHeader: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  crownCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.warning,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.warning,
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  premiumTitle: { flex: 1 },
  premiumBadgeContainer: {
    borderRadius: THEME.radius.pill,
    backgroundColor: COLORS.warningTint,
    marginBottom: 6,
  },
  premiumBadgeText: {
    color: COLORS.warningAmber,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  currentPlanNameWrap: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.warningBorderStrong,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  currentPlanName: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.warningDeep,
    letterSpacing: -0.4,
    lineHeight: 28,
    textTransform: 'uppercase',
  },
  premiumDivider: {
    height: 1,
    backgroundColor: COLORS.warningBorder,
    marginVertical: 20,
    opacity: 0.7,
  },
  expiryBox: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  expiryIconBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.warningTint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expiryText: { fontSize: 15, color: COLORS.warningDeep, fontWeight: '500' },
  expiryDate: { fontWeight: '800', color: COLORS.warningAmber },

  qrModalCard: {
    borderRadius: 28,
  },
  qrInner: {
    alignItems: 'center',
  },
  qrContainer: {
    width: width * 0.65,
    height: width * 0.65,
    backgroundColor: COLORS.background,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  qrImage: { width: '90%', height: '90%' },
  paymentInfo: { width: '100%', gap: 12, marginBottom: 20 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel: { fontSize: 14, color: COLORS.textMuted },
  infoValue: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  infoValueHighlight: { fontSize: 16, fontWeight: '900', color: COLORS.primary },
  timerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 16,
  },
  timerLabel: { fontSize: 13, color: COLORS.danger, fontWeight: '600' },
  timerValue: { fontSize: 15, color: COLORS.danger, fontWeight: '800' },
  pollingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.successTint,
    padding: 14,
    borderRadius: 16,
    width: '100%',
  },
  pollingText: { flex: 1, fontSize: 13, color: COLORS.successDeep, fontWeight: '600' },

  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successCard: {
    backgroundColor: COLORS.surface,
    width: '90%',
    borderRadius: 32,
    padding: 30,
    alignItems: 'center',
    ...THEME.shadow.elevated,
  },
  successIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.warning,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.text,
    marginBottom: 12,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  successBtn: {
    backgroundColor: COLORS.text,
  },
  pendingBanner: {
    marginTop: 18,
    padding: 14,
    borderRadius: 18,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder || COLORS.border,
    gap: 12,
  },
  pendingBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pendingBannerTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textHeading || COLORS.text,
  },
  pendingBannerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  pendingActionOutline: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  pendingActionOutlineText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  pendingActionSolid: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: COLORS.primary,
  },
  pendingActionSolidText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
});
