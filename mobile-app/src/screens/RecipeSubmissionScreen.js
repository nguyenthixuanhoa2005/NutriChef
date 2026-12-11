import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { authRequest } from '../services/client';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import {
  AppButton,
  AppCard,
  AppInput,
  COLORS,
  FilterChips,
  ScreenShell,
  StatusBadge,
  THEME,
} from '../root';

const EMPTY_FORM = {
  title: '',
  description: '',
  ingredientsText: '',
  stepsText: '',
  dishType: 'MAIN_DISH',
  cookingTime: '',
  totalCalories: '',
  difficulty: 'EASY',
};

const DISH_TYPE_OPTIONS = [
  { key: 'MAIN_DISH', label: 'Món chính' },
  { key: 'SIDE_DISH', label: 'Món phụ' },
  { key: 'DESSERT', label: 'Tráng miệng' },
];

const DIFFICULTY_OPTIONS = [
  { key: 'EASY', label: 'Dễ' },
  { key: 'MEDIUM', label: 'Trung bình' },
  { key: 'HARD', label: 'Khó' },
];

const toIngredientArray = (value) =>
  String(value || '')
    .split(/\n+/)
    .map((line) => String(line || '').trim())
    .filter(Boolean)
    .map((line) => {
      const bracketRegex = /^(.*?)\s*\((.*?)\)$/;
      const match = line.match(bracketRegex);

      if (match) {
        const name = match[1].trim();
        const detail = match[2].trim();
        const unitRegex = /^(\d+(?:\.\d+)?)\s*(.*)$/;
        const unitMatch = detail.match(unitRegex);

        if (unitMatch) {
          return {
            name,
            qty: Number(unitMatch[1]),
            unit: unitMatch[2].trim() || null,
          };
        }

        return { name, qty: null, unit: detail };
      }

      return { name: line, qty: null, unit: null };
    });

const toStepsArray = (value) =>
  String(value || '')
    .split(/\n+/)
    .map((line) => String(line || '').trim())
    .filter(Boolean)
    .map((line, index) => {
      const pipeIndex = line.indexOf('|');
      if (pipeIndex > 0) {
        const content = line.slice(0, pipeIndex).trim();
        const videoUrl = line.slice(pipeIndex + 1).trim();
        if (content) {
          return videoUrl
            ? { step: index + 1, content, video_url: videoUrl }
            : { step: index + 1, content };
        }
      }
      return { step: index + 1, content: line };
    });

const validateSubmissionForm = (form) => {
  const nextErrors = {};
  const title = String(form.title || '').trim();
  const ingredients = toIngredientArray(form.ingredientsText);
  const steps = toStepsArray(form.stepsText);
  const calories = Number(form.totalCalories);
  const cookingTime = Number(form.cookingTime);

  if (!title) nextErrors.title = 'Tên món là bắt buộc.';
  if (!form.dishType) nextErrors.dishType = 'Vui lòng chọn loại món.';
  if (!form.difficulty) nextErrors.difficulty = 'Vui lòng chọn độ khó.';
  if (ingredients.length === 0) nextErrors.ingredientsText = 'Cần ít nhất 1 nguyên liệu.';
  if (steps.length === 0) nextErrors.stepsText = 'Cần ít nhất 1 bước nấu.';

  if (!String(form.totalCalories || '').trim()) {
    nextErrors.totalCalories = 'Calories là bắt buộc.';
  } else if (!Number.isFinite(calories) || calories <= 0) {
    nextErrors.totalCalories = 'Calories phải lớn hơn 0.';
  }

  if (!String(form.cookingTime || '').trim()) {
    nextErrors.cookingTime = 'Thời gian nấu là bắt buộc.';
  } else if (!Number.isInteger(cookingTime) || cookingTime <= 0) {
    nextErrors.cookingTime = 'Thời gian nấu phải là số nguyên lớn hơn 0.';
  }

  return nextErrors;
};

export default function RecipeSubmissionScreen({
  isGuest = false,
  user,
  usageCount,
  onLoginPress,
  onNavigateHome,
  onNavigateSuggest,
  onNavigateMeal,
  onNavigateFavorites,
  onNavigateUpgrade,
  onNavigateShopping,
  onAchievementPress,
  onRequestLogout,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [errors, setErrors] = useState({});
  const [selectedImage, setSelectedImage] = useState(null);

  const ingredientCount = useMemo(() => toIngredientArray(form.ingredientsText).length, [form.ingredientsText]);
  const stepsCount = useMemo(() => toStepsArray(form.stepsText).length, [form.stepsText]);

  const fetchMySubmissions = useCallback(async () => {
    if (isGuest) {
      setSubmissions([]);
      return;
    }

    try {
      setLoadingList(true);
      const data = await authRequest('/api/recipes/submissions/me');
      setSubmissions(Array.isArray(data?.submissions) ? data.submissions : []);
    } catch (error) {
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể tải danh sách công thức đã gửi.'));
    } finally {
      setLoadingList(false);
    }
  }, [isGuest]);

  useEffect(() => {
    fetchMySubmissions();
  }, [fetchMySubmissions]);

  const submitRecipe = async () => {
    if (isGuest) {
      Alert.alert('Yêu cầu đăng nhập', 'Bạn cần đăng nhập để gửi công thức.', [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => onLoginPress?.() },
      ]);
      return;
    }

    const nextErrors = validateSubmissionForm(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      Alert.alert('Thiếu hoặc sai dữ liệu', 'Vui lòng kiểm tra các trường có dấu * và nhập đúng định dạng.');
      return;
    }

    setErrors({});

    const payload = new FormData();
    payload.append('title', form.title.trim());
    payload.append('description', form.description.trim() || '');
    payload.append('ingredients_json', JSON.stringify(toIngredientArray(form.ingredientsText)));
    payload.append('steps_json', JSON.stringify(toStepsArray(form.stepsText)));
    payload.append('dish_type', form.dishType);
    payload.append('cooking_time', String(Number(form.cookingTime)));
    payload.append('total_calories', String(Number(form.totalCalories)));
    payload.append('difficulty', form.difficulty);

    if (selectedImage?.uri) {
      payload.append('image', {
        uri: selectedImage.uri,
        name: selectedImage.fileName || `recipe-${Date.now()}.jpg`,
        type: selectedImage.mimeType || 'image/jpeg',
      });
    }

    try {
      setSubmitting(true);
      await authRequest('/api/recipes/submissions', {
        method: 'POST',
        body: payload,
      });

      Alert.alert('Đã gửi thành công', 'Công thức của bạn đang chờ admin duyệt.');
      setForm(EMPTY_FORM);
      setErrors({});
      setSelectedImage(null);
      await fetchMySubmissions();
    } catch (error) {
      Alert.alert('Không thể gửi công thức', getFriendlyErrorMessage(error, 'Không thể gửi công thức lúc này. Vui lòng thử lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  const pickRecipeImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Cần quyền truy cập ảnh', 'Vui lòng cho phép ứng dụng truy cập thư viện ảnh để tải ảnh món ăn.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (result.canceled || !Array.isArray(result.assets) || result.assets.length === 0) {
        return;
      }

      setSelectedImage(result.assets[0]);
    } catch (error) {
      Alert.alert('Không thể chọn ảnh', getFriendlyErrorMessage(error, 'Vui lòng thử lại.'));
    }
  };

  return (
    <ScreenShell
      role="user"
      activeKey="recipes"
      isGuest={isGuest}
      user={user}
      usageCount={usageCount}
      showBottomNav={!isGuest}
      onLoginPress={onLoginPress}
      onSignupPress={onLoginPress}
      onUpgradePress={onNavigateUpgrade}
      onLogout={onRequestLogout}
      onAchievementPress={onAchievementPress}
      navHandlers={{
        home: onNavigateHome,
        suggest: onNavigateSuggest,
        menu: onNavigateMeal,
        favorites: onNavigateFavorites,
        upgrade: onNavigateUpgrade,
        shopping: onNavigateShopping,
      }}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <AppCard style={styles.card}>
          <View style={styles.heroRow}>
            <View style={styles.heroIcon}>
              <Feather name="edit-3" size={18} color={COLORS.primary} />
            </View>
            <View style={styles.heroTextWrap}>
              <Text style={styles.title}>Đóng góp công thức</Text>
              <Text style={styles.subTitle}>Công thức sẽ được kiểm duyệt bởi admin!</Text>
            </View>
          </View>

          <AppInput
            label="Tên món"
            required
            value={form.title}
            onChangeText={(v) => {
              setForm((c) => ({ ...c, title: v }));
              setErrors((prev) => ({ ...prev, title: null }));
            }}
            placeholder="Tên công thức"
            error={Boolean(errors.title)}
            errorText={errors.title}
            containerStyle={styles.fieldGap}
          />

          <AppInput
            label="Mô tả"
            value={form.description}
            onChangeText={(v) => setForm((c) => ({ ...c, description: v }))}
            placeholder="Mô tả ngắn"
            multiline
            containerStyle={styles.fieldGap}
          />

          <Text style={styles.fieldTitle}>
            Loại món <Text style={styles.requiredMark}>*</Text>
          </Text>
          <FilterChips
            options={DISH_TYPE_OPTIONS}
            selectedKey={form.dishType}
            onSelect={(key) => {
              setForm((c) => ({ ...c, dishType: key }));
              setErrors((prev) => ({ ...prev, dishType: null }));
            }}
          />
          {errors.dishType ? <Text style={styles.fieldError}>{errors.dishType}</Text> : null}

          <Text style={styles.fieldTitle}>
            Độ khó <Text style={styles.requiredMark}>*</Text>
          </Text>
          <FilterChips
            options={DIFFICULTY_OPTIONS}
            selectedKey={form.difficulty}
            onSelect={(key) => {
              setForm((c) => ({ ...c, difficulty: key }));
              setErrors((prev) => ({ ...prev, difficulty: null }));
            }}
          />
          {errors.difficulty ? <Text style={styles.fieldError}>{errors.difficulty}</Text> : null}

          <AppInput
            label="Nguyên liệu"
            required
            value={form.ingredientsText}
            onChangeText={(v) => {
              setForm((c) => ({ ...c, ingredientsText: v }));
              setErrors((prev) => ({ ...prev, ingredientsText: null }));
            }}
            placeholder="Nguyên liệu (mỗi dòng 1 nguyên liệu)"
            multiline
            error={Boolean(errors.ingredientsText)}
            errorText={errors.ingredientsText}
            containerStyle={styles.fieldGap}
          />

          <AppInput
            label="Các bước nấu"
            required
            value={form.stepsText}
            onChangeText={(v) => {
              setForm((c) => ({ ...c, stepsText: v }));
              setErrors((prev) => ({ ...prev, stepsText: null }));
            }}
            placeholder="Mỗi dòng 1 bước (tùy chọn thêm | link YouTube ở cuối dòng)"
            multiline
            error={Boolean(errors.stepsText)}
            errorText={errors.stepsText}
            containerStyle={styles.fieldGap}
          />

          <View style={styles.row}>
            <AppInput
              label="Calories"
              required
              value={form.totalCalories}
              onChangeText={(v) => {
                setForm((c) => ({ ...c, totalCalories: v.replace(/[^0-9]/g, '') }));
                setErrors((prev) => ({ ...prev, totalCalories: null }));
              }}
              placeholder="Calories *"
              keyboardType="number-pad"
              error={Boolean(errors.totalCalories)}
              errorText={errors.totalCalories}
              containerStyle={styles.halfInput}
            />
            <AppInput
              label="Phút nấu"
              required
              value={form.cookingTime}
              onChangeText={(v) => {
                setForm((c) => ({ ...c, cookingTime: v.replace(/[^0-9]/g, '') }));
                setErrors((prev) => ({ ...prev, cookingTime: null }));
              }}
              placeholder="Phút nấu *"
              keyboardType="number-pad"
              error={Boolean(errors.cookingTime)}
              errorText={errors.cookingTime}
              containerStyle={styles.halfInput}
            />
          </View>

          <Text style={styles.fieldTitle}>Ảnh món (tuỳ chọn)</Text>
          <Pressable style={styles.imagePickerButton} onPress={pickRecipeImage}>
            <Feather name="image" size={16} color={COLORS.blueDark} />
            <Text style={styles.imagePickerText}>{selectedImage?.fileName || 'Chọn ảnh từ thư viện'}</Text>
          </Pressable>
          {selectedImage?.uri ? <Image source={{ uri: selectedImage.uri }} style={styles.previewImage} /> : null}

          <View style={styles.helperRow}>
            <Text style={styles.helper}>Nguyên liệu: {ingredientCount} dòng</Text>
            <Text style={styles.helper}>Bước nấu: {stepsCount} dòng</Text>
          </View>

          <AppButton
            title="Gửi admin duyệt"
            onPress={submitRecipe}
            loading={submitting}
            fullWidth
          />
        </AppCard>

        <AppCard style={styles.card}>
          <Text style={styles.title}>Trạng thái công thức đã gửi</Text>
          {loadingList ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : submissions.length === 0 ? (
            <Text style={styles.emptyText}>Bạn chưa gửi công thức nào.</Text>
          ) : (
            submissions.map((item) => (
              <View key={item.submission_id} style={styles.statusItem}>
                <View style={styles.statusHeader}>
                  <Text style={styles.statusTitle}>{item.title}</Text>
                  <StatusBadge status={item.status} size="sm" />
                </View>
                <Text style={styles.statusMeta}>
                  Calories: {Number(item.total_calories) || 0} • {item.cooking_time || '--'} phút
                </Text>
                {String(item.status).toUpperCase() === 'REJECTED' && item.reject_reason ? (
                  <Text style={styles.rejectText}>Lý do từ chối: {item.reject_reason}</Text>
                ) : null}
              </View>
            ))
          )}
        </AppCard>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingTop: 12,
    gap: 12,
    paddingBottom: 28,
  },
  card: {
    gap: 10,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroIcon: {
    width: 36,
    height: 36,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  subTitle: {
    color: COLORS.textSubtle,
    fontSize: 13,
    marginTop: 4,
  },
  fieldGap: {
    marginBottom: 4,
  },
  fieldTitle: {
    marginTop: 2,
    color: COLORS.textBody,
    fontSize: 13.5,
    fontWeight: '700',
  },
  requiredMark: {
    color: COLORS.dangerDark,
  },
  fieldError: {
    color: COLORS.dangerDeep,
    fontSize: 12,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  halfInput: {
    flex: 1,
    marginBottom: 4,
  },
  helper: {
    color: COLORS.textSubtle,
    fontSize: 12,
  },
  helperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  imagePickerButton: {
    minHeight: 40,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: COLORS.infoBorderSoft,
    backgroundColor: COLORS.blueSoft,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  imagePickerText: {
    color: COLORS.blueDark,
    fontWeight: '700',
    fontSize: 13,
    flex: 1,
  },
  previewImage: {
    width: '100%',
    height: 170,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.divider,
    backgroundColor: COLORS.background,
  },
  emptyText: {
    color: COLORS.textSubtle,
  },
  statusItem: {
    borderWidth: 1,
    borderColor: COLORS.divider,
    borderRadius: THEME.radius.sm,
    padding: 10,
    gap: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  statusTitle: {
    flex: 1,
    fontWeight: '700',
    color: COLORS.text,
  },
  statusMeta: {
    color: COLORS.textSubtle,
    fontSize: 12,
  },
  rejectText: {
    color: COLORS.dangerDeep,
    fontSize: 12,
    fontWeight: '600',
  },
});
