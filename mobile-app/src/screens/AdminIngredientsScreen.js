import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { authRequest } from '../services/client';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import {
  AppButton,
  AppCard,
  AppInput,
  AppModal,
  COLORS,
  EmptyState,
  FilterChips,
  LoadingState,
  PageHeader,
  ScreenShell,
  SearchBar,
  THEME,
} from '../root';

const CATEGORIES = [
  { key: 'MEAT', label: 'Thịt' },
  { key: 'VEGETABLE', label: 'Rau củ' },
  { key: 'SPICE', label: 'Gia vị' },
  { key: 'FRUIT', label: 'Trái cây' },
  { key: 'STARCH', label: 'Tinh bột' },
  { key: 'OTHER', label: 'Khác' },
];

const FILTER_CHIPS = [
  { key: 'ALL', label: 'Tất cả' },
  ...CATEGORIES,
];

const emptyForm = {
  id: null,
  name: '',
  category: 'MEAT',
  imageUrl: null,
  popular: false,
  keywords: '',
};

const mapIngredient = (row) => ({
  id: row.ingredient_id,
  name: row.name,
  category: row.type,
  imageUrl: row.image_url || null,
  popular: Boolean(row.is_common),
  keywords: row.keywords || '',
});

const categoryLabel = (categoryKey) =>
  CATEGORIES.find((item) => item.key === categoryKey)?.label || 'Khác';

export default function AdminIngredientsScreen({
  onLogout,
  user,
  isActive = true,
  onNavigateOverview,
  onNavigateRecipeReview,
  onNavigateUsers,
  onNavigateTransactions,
}) {
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchText, setSearchText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [form, setForm] = useState(emptyForm);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const hasLoadedRef = useRef(false);
  const wasActiveRef = useRef(isActive);

  const filteredIngredients = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    const shouldFilterByText = query.length >= 2;

    return ingredients.filter((item) => {
      const matchesQuery =
        !shouldFilterByText ||
        item.name.toLowerCase().includes(query) ||
        (item.keywords || '').toLowerCase().includes(query);

      const matchesFilter = activeFilter === 'ALL' || item.category === activeFilter;
      return matchesQuery && matchesFilter;
    });
  }, [ingredients, searchText, activeFilter]);

  const openCreateModal = () => {
    setModalMode('create');
    setForm(emptyForm);
    setCategoryPickerOpen(false);
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setModalMode('edit');
    setForm(item);
    setCategoryPickerOpen(false);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setCategoryPickerOpen(false);
  };

  const pickAndUploadImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Không có quyền', 'Cần cấp quyền truy cập thư viện ảnh.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('image', {
        uri: asset.uri,
        name: asset.fileName || 'ingredient.jpg',
        type: asset.mimeType || 'image/jpeg',
      });

      const data = await authRequest('/api/admin/upload/ingredient-image', {
        method: 'POST',
        body: formData,
      });
      setForm((current) => ({ ...current, imageUrl: data.imageUrl }));
      Alert.alert('Thành công', 'Tải ảnh lên thành công');
    } catch (error) {
      console.error('❌ Lỗi upload ảnh:', error.message);
      Alert.alert('Không thể tải ảnh', getFriendlyErrorMessage(error, 'Không thể tải ảnh lên. Vui lòng thử lại.'));
    } finally {
      setUploading(false);
    }
  };

  const fetchIngredients = useCallback(async (silent = false, isPull = false) => {
    try {
      if (isPull) {
        setRefreshing(true);
      } else if (!silent && !hasLoadedRef.current) {
        setLoading(true);
      }
      const data = await authRequest('/api/admin/ingredients');
      setIngredients((data.ingredients || []).map(mapIngredient));
      hasLoadedRef.current = true;
    } catch (error) {
      if (!silent) {
        Alert.alert('Không thể tải dữ liệu', getFriendlyErrorMessage(error, 'Không thể tải danh sách nguyên liệu.'));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchIngredients();
  }, [fetchIngredients]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive && hasLoadedRef.current) {
      fetchIngredients(true);
    }
  }, [fetchIngredients, isActive]);

  const selectCategory = (categoryKey) => {
    setForm((current) => ({ ...current, category: categoryKey }));
    setCategoryPickerOpen(false);
  };

  const submitForm = async () => {
    const normalizedName = form.name.trim();
    if (!normalizedName) {
      Alert.alert('Thiếu dữ liệu', 'Tên nguyên liệu là bắt buộc.');
      return;
    }

    const payload = {
      name: normalizedName,
      type: form.category,
      image_url: form.imageUrl || null,
      is_common: form.popular,
      keywords: form.keywords.trim() || null,
    };

    try {
      setSubmitting(true);
      if (modalMode === 'create') {
        await authRequest('/api/admin/ingredients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        await authRequest(`/api/admin/ingredients/${form.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
      closeModal();
      await fetchIngredients();
      Alert.alert('Thành công', modalMode === 'create' ? 'Đã thêm nguyên liệu thành công.' : 'Đã sửa nguyên liệu thành công.');
    } catch (error) {
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể lưu nguyên liệu.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteIngredient = (item) => {
    Alert.alert(
      'Xác nhận xóa',
      `Bạn có chắc muốn xóa nguyên liệu "${item.name}" không?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            try {
              await authRequest(`/api/admin/ingredients/${item.id}`, { method: 'DELETE' });
              await fetchIngredients();
              Alert.alert('Thành công', 'Đã xóa nguyên liệu thành công.');
            } catch (error) {
              Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể xóa nguyên liệu.'));
            }
          },
        },
      ]
    );
  };

  return (
    <ScreenShell
      role="admin"
      activeKey="ingredients"
      isGuest={false}
      user={user}
      onLogout={onLogout}
      navHandlers={{
        overview: onNavigateOverview,
        recipes: onNavigateRecipeReview,
        users: onNavigateUsers,
        transactions: onNavigateTransactions,
        profile: onLogout,
      }}
    >
      <View style={styles.content}>
        <PageHeader
          title="Quản lý nguyên liệu"
          subtitle={`${ingredients.length} nguyên liệu • ${filteredIngredients.length} hiển thị`}
          rightIcon="plus"
          rightIconColor={COLORS.white}
          rightButtonBg={COLORS.admin}
          onRightPress={openCreateModal}
        />

        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Tìm kiếm nguyên liệu..."
          style={styles.searchBar}
        />

        <View style={styles.statRow}>
          <AppCard style={styles.statCard}>
            <Text style={styles.statLabel}>Tổng số</Text>
            <Text style={styles.statValue}>{ingredients.length}</Text>
          </AppCard>
          <AppCard style={[styles.statCard, styles.statCardAdmin]}>
            <Text style={styles.statLabelAccent}>Đang hiển thị</Text>
            <Text style={styles.statValueAccent}>{filteredIngredients.length}</Text>
          </AppCard>
        </View>

        <FilterChips
          options={FILTER_CHIPS}
          selectedKey={activeFilter}
          onSelect={setActiveFilter}
          variant="admin"
          style={styles.chipScroller}
        />

        {loading && ingredients.length === 0 ? (
          <LoadingState color={COLORS.admin} />
        ) : (
          <ScrollView
            style={styles.listWrap}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => fetchIngredients(false, true)}
                tintColor={COLORS.admin}
                colors={[COLORS.admin]}
              />
            }
          >
            {filteredIngredients.length === 0 ? (
              <EmptyState icon="inbox" iconSize={26} title="Không có nguyên liệu phù hợp." />
            ) : (
              filteredIngredients.map((item) => (
                <AppCard key={item.id} style={styles.itemCard}>
                  <View style={styles.itemCardInner}>
                    {item.imageUrl ? (
                      <Image source={{ uri: item.imageUrl }} style={styles.cardThumb} />
                    ) : (
                      <View style={[styles.cardThumb, styles.cardThumbPlaceholder]}>
                        <Feather name="image" size={16} color={COLORS.textDisabled} />
                      </View>
                    )}
                    <View style={styles.itemBody}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemName}>{item.name}</Text>
                        {item.popular ? (
                          <View style={styles.popularBadge}>
                            <Ionicons name="star" size={14} color={COLORS.warningBright} />
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.itemMeta}>{categoryLabel(item.category)}</Text>
                      <Text numberOfLines={1} style={styles.itemKeywords}>
                        {item.keywords || 'Chưa có từ khóa'}
                      </Text>
                      <View style={styles.itemActions}>
                        <Pressable
                          style={[styles.ghostAction, styles.deleteAction]}
                          onPress={() => handleDeleteIngredient(item)}
                        >
                          <Feather name="trash-2" size={14} color={COLORS.dangerDark} />
                          <Text style={styles.deleteActionText}>Xóa</Text>
                        </Pressable>
                        <Pressable style={styles.ghostAction} onPress={() => openEditModal(item)}>
                          <Feather name="edit-2" size={14} color={COLORS.adminDark} />
                          <Text style={styles.ghostActionText}>Sửa</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </AppCard>
              ))
            )}
          </ScrollView>
        )}
      </View>

      <AppModal
        visible={modalOpen}
        onClose={closeModal}
        title={modalMode === 'edit' ? 'Sửa nguyên liệu' : 'Thêm nguyên liệu'}
        scrollable
        footer={
          <View style={styles.modalActions}>
            <AppButton
              title="Hủy"
              variant="outline"
              onPress={closeModal}
              style={styles.modalBtn}
            />
            <AppButton
              title={submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
              variant="admin"
              onPress={submitForm}
              disabled={submitting}
              style={styles.modalBtn}
            />
          </View>
        }
      >
        <AppInput
          label="Tên nguyên liệu"
          required
          value={form.name}
          onChangeText={(value) => setForm((current) => ({ ...current, name: value }))}
          placeholder="Ức gà"
        />

        <Text style={styles.fieldLabel}>Danh mục *</Text>
        <Pressable
          style={styles.selectInput}
          onPress={() => setCategoryPickerOpen((prev) => !prev)}
          hitSlop={10}
        >
          <Text style={styles.selectText}>{categoryLabel(form.category)}</Text>
          <Feather
            name={categoryPickerOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.textPlaceholder}
          />
        </Pressable>

        {categoryPickerOpen ? (
          <View style={styles.inlinePickerCard}>
            {CATEGORIES.map((item) => {
              const active = item.key === form.category;
              return (
                <Pressable
                  key={item.key}
                  style={[styles.pickerOption, active && styles.pickerOptionActive]}
                  onPress={() => selectCategory(item.key)}
                >
                  <Text style={[styles.pickerOptionText, active && styles.pickerOptionTextActive]}>
                    {item.label}
                  </Text>
                  {active ? <Feather name="check" size={16} color={COLORS.admin} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <Text style={styles.fieldLabel}>Hình ảnh nguyên liệu</Text>
        <View style={styles.uploadRow}>
          <View style={styles.previewBox}>
            {form.imageUrl ? (
              <Image source={{ uri: form.imageUrl }} style={styles.previewImage} />
            ) : (
              <Feather name="image" size={20} color={COLORS.textPlaceholder} />
            )}
          </View>
          <Pressable
            style={[styles.uploadButton, uploading && styles.uploadButtonDisabled]}
            onPress={pickAndUploadImage}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator size="small" color={COLORS.textPlaceholder} />
            ) : (
              <>
                <Feather name="upload-cloud" size={15} color={COLORS.textPlaceholder} />
                <Text style={styles.uploadButtonText}>Tải ảnh lên</Text>
              </>
            )}
          </Pressable>
        </View>

        <AppInput
          label="Từ khóa tìm kiếm"
          value={form.keywords}
          onChangeText={(value) => setForm((current) => ({ ...current, keywords: value }))}
          placeholder="VD: ức gà, thịt gà, chicken breast..."
          containerStyle={styles.keywordsInput}
        />

        <Text style={styles.fieldLabel}>Tùy chọn</Text>
        <View style={styles.statusRow}>
          <Pressable
            style={styles.checkboxRow}
            onPress={() => setForm((current) => ({ ...current, popular: !current.popular }))}
          >
            <View style={[styles.checkbox, form.popular && styles.checkboxActive]}>
              {form.popular ? <Feather name="check" size={13} color={COLORS.white} /> : null}
            </View>
            <Text style={styles.checkboxLabel}>Phổ biến</Text>
          </Pressable>
        </View>
        <View style={{ height: 12 }} />
      </AppModal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  searchBar: {
    marginBottom: 0,
  },
  statRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: THEME.radius.md,
    borderColor: COLORS.borderSubtle,
    padding: 12,
  },
  statCardAdmin: {
    backgroundColor: COLORS.adminSoft,
    borderColor: COLORS.adminBorder,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSubtle,
  },
  statValue: {
    marginTop: 2,
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  statLabelAccent: {
    fontSize: 12,
    color: COLORS.adminDark,
    fontWeight: '600',
  },
  statValueAccent: {
    marginTop: 2,
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.admin,
  },
  chipScroller: {
    marginTop: 12,
  },
  listWrap: {
    marginTop: 6,
    flex: 1,
  },
  listContent: {
    paddingTop: 10,
    paddingBottom: 24,
  },
  itemCard: {
    borderRadius: THEME.radius.md,
    borderColor: COLORS.borderSubtle,
    padding: 12,
    marginBottom: 12,
  },
  itemCardInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardThumb: {
    width: 54,
    height: 54,
    borderRadius: THEME.radius.sm,
  },
  cardThumbPlaceholder: {
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: {
    flex: 1,
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
  },
  popularBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemMeta: {
    marginTop: 4,
    fontSize: 13,
    color: COLORS.textSubtle,
  },
  itemKeywords: {
    marginTop: 4,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  itemActions: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  ghostAction: {
    minHeight: 30,
    borderRadius: THEME.radius.xs,
    borderWidth: 1,
    borderColor: COLORS.adminBorder,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    backgroundColor: COLORS.adminSoft,
  },
  ghostActionText: {
    color: COLORS.adminDark,
    fontSize: 13,
    fontWeight: '700',
  },
  deleteAction: {
    borderColor: COLORS.dangerBorder,
    backgroundColor: COLORS.dangerTint,
  },
  deleteActionText: {
    color: COLORS.dangerDark,
    fontSize: 13,
    fontWeight: '700',
  },
  fieldLabel: {
    marginTop: 6,
    marginBottom: 7,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  keywordsInput: {
    marginTop: 10,
  },
  selectInput: {
    minHeight: 46,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    marginBottom: 8,
  },
  selectText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '500',
  },
  uploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  previewBox: {
    width: 54,
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.divider,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  previewImage: {
    width: 52,
    height: 52,
    borderRadius: 11,
  },
  uploadButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
  },
  uploadButtonDisabled: {
    opacity: 0.5,
  },
  uploadButtonText: {
    color: COLORS.textMuted,
    fontSize: 15,
    fontWeight: '600',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    borderColor: COLORS.admin,
    backgroundColor: COLORS.admin,
  },
  checkboxLabel: {
    color: COLORS.textBody,
    fontWeight: '700',
    fontSize: 15,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtn: {
    flex: 1,
  },
  inlinePickerCard: {
    marginTop: 6,
    marginBottom: 8,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 6,
    gap: 4,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  pickerCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 10,
  },
  pickerOption: {
    minHeight: 44,
    borderRadius: THEME.radius.sm,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerOptionActive: {
    backgroundColor: COLORS.adminSoft,
    borderWidth: 1,
    borderColor: COLORS.adminBorder,
  },
  pickerOptionText: {
    color: COLORS.textBody,
    fontSize: 15,
    fontWeight: '600',
  },
  pickerOptionTextActive: {
    color: COLORS.adminDark,
  },
  pickerCancelButton: {
    marginTop: 8,
  },
});
