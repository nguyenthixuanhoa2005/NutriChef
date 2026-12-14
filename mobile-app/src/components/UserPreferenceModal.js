import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { authRequest } from '../services/client';
import { COLORS, FONT_BOLD, FONT_MEDIUM, FONT_REGULAR } from '../root';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

const GOAL_OPTIONS = [
  { key: 'LOSE_WEIGHT', label: 'Giảm cân', icon: 'trending-down', desc: 'Ưu tiên món ít calo, thanh đạm' },
  { key: 'MAINTAIN', label: 'Bình thường', icon: 'scale-balance', desc: 'Cân bằng dinh dưỡng hàng ngày' },
  { key: 'GAIN_WEIGHT', label: 'Tăng cân', icon: 'trending-up', desc: 'Ưu tiên món giàu năng lượng, đạm' },
];

const DIET_OPTIONS = ['Bình thường', 'Eat Clean', 'Ăn chay', 'Ít tinh bột', 'Giàu đạm'];
const COMMON_ALLERGIES = ['Hải sản', 'Đậu phộng', 'Sữa', 'Trứng', 'Đậu nành'];

const toggleCsvItem = (csv, item) => {
  const list = String(csv || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const idx = list.findIndex((x) => x.toLowerCase() === item.toLowerCase());
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.push(item);
  }
  return list.join(', ');
};

const hasCsvItem = (csv, item) =>
  String(csv || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .includes(item.toLowerCase());

export default function UserPreferenceModal({ visible, onClose, onSaved }) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const scrollRef = useRef(null);

  const scrollToEndSoon = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 140);
  };
  const [currentGoal, setCurrentGoal] = useState('MAINTAIN');
  const [dietType, setDietType] = useState('Bình thường');
  const [targetCalories, setTargetCalories] = useState('');
  const [allergy, setAllergy] = useState('');
  const [dislikeIngredient, setDislikeIngredient] = useState('');

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    authRequest('/api/user-preferences')
      .then((data) => {
        if (!active) return;
        const pref = data?.preference;
        if (pref) {
          setCurrentGoal(pref.current_goal || 'MAINTAIN');
          setDietType(pref.diet_type || 'Bình thường');
          setTargetCalories(pref.target_calories ? String(Math.round(Number(pref.target_calories))) : '');
          setAllergy(pref.allergy || '');
          setDislikeIngredient(pref.dislike_ingredient || '');
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const calVal = targetCalories.trim() ? Number(targetCalories.trim()) : null;
      const data = await authRequest('/api/user-preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_goal: currentGoal,
          diet_type: dietType.trim() || 'Bình thường',
          target_calories: Number.isFinite(calVal) && calVal > 0 ? calVal : null,
          allergy: allergy.trim() || null,
          dislike_ingredient: dislikeIngredient.trim() || null,
        }),
      });
      onSaved?.(data?.preference || null);
      onClose?.();
    } catch (err) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(err, 'Không thể lưu sở thích cá nhân.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={ss.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
      >
        <View style={ss.header}>
          <Text style={ss.headerTitle}>Cá nhân hóa gợi ý</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Feather name="x" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        {loading ? (
          <View style={ss.centered}>
            <ActivityIndicator color={COLORS.primary} />
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={ss.body}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            <Text style={ss.sectionTitle}>Mục tiêu dinh dưỡng</Text>
            <View style={ss.goalList}>
              {GOAL_OPTIONS.map((g) => {
                const selected = currentGoal === g.key;
                return (
                  <Pressable
                    key={g.key}
                    onPress={() => setCurrentGoal(g.key)}
                    style={[ss.goalCard, selected && ss.goalCardActive]}
                  >
                    <MaterialCommunityIcons
                      name={g.icon}
                      size={22}
                      color={selected ? COLORS.primary : COLORS.textMuted}
                    />
                    <View style={ss.goalTextWrap}>
                      <Text style={[ss.goalLabel, selected && ss.goalLabelActive]}>{g.label}</Text>
                      <Text style={ss.goalDesc}>{g.desc}</Text>
                    </View>
                    {selected ? <Feather name="check-circle" size={18} color={COLORS.primary} /> : null}
                  </Pressable>
                );
              })}
            </View>

            <Text style={ss.sectionTitle}>Chế độ ăn uống</Text>
            <View style={ss.chipRow}>
              {DIET_OPTIONS.map((d) => {
                const active = dietType.toLowerCase() === d.toLowerCase();
                return (
                  <Pressable
                    key={d}
                    onPress={() => setDietType(d)}
                    style={[ss.chip, active && ss.chipActive]}
                  >
                    <Text style={[ss.chipText, active && ss.chipTextActive]}>{d}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={ss.sectionTitle}>Calo mục tiêu / ngày (tuỳ chọn)</Text>
            <TextInput
              style={ss.input}
              value={targetCalories}
              onChangeText={setTargetCalories}
              placeholder="Ví dụ: 1800"
              placeholderTextColor={COLORS.textPlaceholder}
              keyboardType="numeric"
              maxLength={5}
            />
            {targetCalories.trim() && Number(targetCalories.trim()) > 0 ? (
              <Text style={{ fontSize: 12, color: Number(targetCalories.trim()) < 800 ? COLORS.danger : COLORS.textMuted, marginTop: 4 }}>
                {Number(targetCalories.trim()) < 800
                  ? `Lưu ý: ${Math.round(Number(targetCalories.trim()))} kcal/ngày khá thấp (thông thường 1.200–2.800 kcal/ngày).`
                  : `Phân bổ gợi ý: Sáng ~${Math.round(Number(targetCalories.trim()) * 0.25)} · Trưa ~${Math.round(Number(targetCalories.trim()) * 0.4)} · Tối ~${Math.round(Number(targetCalories.trim()) * 0.35)} kcal`}
              </Text>
            ) : null}

            <Text style={ss.sectionTitle}>Dị ứng thực phẩm</Text>
            <View style={ss.chipRow}>
              {COMMON_ALLERGIES.map((item) => {
                const active = hasCsvItem(allergy, item);
                return (
                  <Pressable
                    key={item}
                    onPress={() => setAllergy((prev) => toggleCsvItem(prev, item))}
                    style={[ss.chip, active && ss.chipDangerActive]}
                  >
                    <Text style={[ss.chipText, active && ss.chipDangerText]}>{item}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              style={ss.input}
              value={allergy}
              onChangeText={setAllergy}
              onFocus={scrollToEndSoon}
              placeholder="Hoặc nhập thêm, cách nhau bởi dấu phẩy..."
              placeholderTextColor={COLORS.textPlaceholder}
            />

            <Text style={ss.sectionTitle}>Nguyên liệu không thích</Text>
            <TextInput
              style={ss.input}
              value={dislikeIngredient}
              onChangeText={setDislikeIngredient}
              onFocus={scrollToEndSoon}
              placeholder="Ví dụ: hành tây, mướp đắng, nội tạng"
              placeholderTextColor={COLORS.textPlaceholder}
            />

            <Pressable
              style={[ss.saveBtn, saving && ss.saveBtnDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={ss.saveBtnText}>Lưu thiết lập</Text>
              )}
            </Pressable>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const ss = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontFamily: FONT_BOLD, fontSize: 17, color: COLORS.text },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, gap: 12, paddingBottom: 40 },
  sectionTitle: { fontFamily: FONT_BOLD, fontSize: 14, color: COLORS.textHeading, marginTop: 6 },
  goalList: { gap: 8 },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  goalCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  goalTextWrap: { flex: 1 },
  goalLabel: { fontFamily: FONT_BOLD, fontSize: 14, color: COLORS.text },
  goalLabelActive: { color: COLORS.primaryDeep },
  goalDesc: { fontFamily: FONT_REGULAR, fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  chipText: { fontFamily: FONT_MEDIUM, fontSize: 13, color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primaryDeep },
  chipDangerActive: { backgroundColor: '#fef2f2', borderColor: '#ef4444' },
  chipDangerText: { color: '#b91c1c' },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONT_REGULAR,
    fontSize: 14,
    color: COLORS.text,
  },
  saveBtn: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: { fontFamily: FONT_BOLD, fontSize: 15, color: COLORS.white },
});
