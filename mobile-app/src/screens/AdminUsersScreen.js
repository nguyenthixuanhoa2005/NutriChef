import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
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
  StatusBadge,
} from '../root';

const ROLE_FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'admin', label: 'Quản trị' },
  { key: 'user', label: 'Thành viên' },
];

const UserCard = ({ user, onPress, onEdit, onDelete }) => (
  <AppCard padded={false} style={styles.userCard}>
    <Pressable style={styles.userCardMain} onPress={() => onPress(user)}>
      <View style={styles.userAvatar}>
        <View
          style={[
            styles.avatarPlaceholder,
            { backgroundColor: user.role === 'admin' ? COLORS.dangerBorder : COLORS.border },
          ]}
        >
          <Text
            style={[
              styles.avatarText,
              { color: user.role === 'admin' ? COLORS.danger : COLORS.textMuted },
            ]}
          >
            {user.full_name?.charAt(0).toUpperCase() || 'U'}
          </Text>
        </View>
        {user.role === 'admin' ? (
          <View style={styles.adminBadge}>
            <Feather name="shield" size={10} color={COLORS.white} />
          </View>
        ) : null}
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.userName} numberOfLines={1}>{user.full_name}</Text>
        <Text style={styles.userEmail} numberOfLines={1}>{user.email}</Text>
        <View style={styles.userMeta}>
          <Text style={styles.userRole}>{user.role === 'admin' ? 'Quản trị' : 'Thành viên'}</Text>
          <Text style={styles.dot}>•</Text>
          <Text style={styles.userDate}>{new Date(user.created_at).toLocaleDateString('vi-VN')}</Text>
        </View>
      </View>
    </Pressable>

    <View style={styles.userActions}>
      <Pressable style={[styles.actionBtn, styles.editBtnBg]} onPress={() => onEdit(user)} hitSlop={15}>
        <Feather name="edit-2" size={16} color={COLORS.adminDark} />
      </Pressable>
      <Pressable style={[styles.actionBtn, styles.deleteBtnBg]} onPress={() => onDelete(user.id)} hitSlop={15}>
        <Feather name="trash-2" size={16} color={COLORS.dangerDark} />
      </Pressable>
    </View>
  </AppCard>
);

export default function AdminUsersScreen({
  user,
  isActive = true,
  onLogout,
  onNavigateOverview,
  onNavigateIngredients,
  onNavigateRecipeReview,
  onNavigateTransactions,
}) {
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState('all');

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isDetailVisible, setIsDetailVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userRecipes, setUserRecipes] = useState([]);
  const [loadingRecipes, setLoadingRecipes] = useState(false);

  const [formData, setFormData] = useState({ full_name: '', email: '', password: '', role: 'user' });
  const [errors, setErrors] = useState({});
  const hasLoadedRef = useRef(false);
  const wasActiveRef = useRef(isActive);

  const fetchUsers = useCallback(async (silent = false, isPull = false) => {
    try {
      if (isPull) {
        setRefreshing(true);
      } else if (!silent && !hasLoadedRef.current) {
        setLoading(true);
      }
      const response = await authRequest('/api/admin/users');
      const list = Array.isArray(response) ? response : [];
      setUsers(list);
      setFilteredUsers(list);
      hasLoadedRef.current = true;
    } catch (error) {
      if (!silent) {
        Alert.alert('Lỗi', 'Không thể tải danh sách người dùng.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const wasActive = wasActiveRef.current;
    wasActiveRef.current = isActive;
    if (isActive && !wasActive && hasLoadedRef.current) {
      fetchUsers(true);
    }
  }, [fetchUsers, isActive]);

  useEffect(() => {
    let result = users;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (u) => u.full_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
      );
    }
    if (filterRole !== 'all') result = result.filter((u) => u.role === filterRole);
    setFilteredUsers(result);
  }, [searchQuery, filterRole, users]);

  const validate = () => {
    const nextErrors = {};
    if (!formData.full_name?.trim()) nextErrors.full_name = true;
    if (!formData.email?.trim()) nextErrors.email = true;
    if (!editingUser && !formData.password?.trim()) nextErrors.password = true;
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: false }));
  };

  const handleOpenAddModal = () => {
    setEditingUser(null);
    setFormData({ full_name: '', email: '', password: '', role: 'user' });
    setErrors({});
    setIsModalVisible(true);
  };

  const handleOpenEditModal = (targetUser) => {
    setEditingUser(targetUser);
    setFormData({
      full_name: targetUser.full_name,
      email: targetUser.email,
      password: '',
      role: targetUser.role,
    });
    setErrors({});
    setIsModalVisible(true);
  };

  const handleDeleteUser = (id) => {
    Alert.alert('Xác nhận xóa', 'Bạn có chắc chắn muốn xóa người dùng này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa ngay',
        style: 'destructive',
        onPress: async () => {
          try {
            await authRequest(`/api/admin/users/${id}`, { method: 'DELETE' });
            Alert.alert('Thành công', 'Đã xóa người dùng.');
            fetchUsers();
          } catch {
            Alert.alert('Lỗi', 'Thao tác thất bại.');
          }
        },
      },
    ]);
  };

  const handleOpenUserDetails = async (targetUser) => {
    setSelectedUser(targetUser);
    setIsDetailVisible(true);
    setLoadingRecipes(true);
    try {
      const data = await authRequest(`/api/admin/users/${targetUser.id}/recipes`);
      setUserRecipes(Array.isArray(data?.recipes) ? data.recipes : []);
    } catch (error) {
      setUserRecipes([]);
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể tải công thức của người dùng.'));
    } finally {
      setLoadingRecipes(false);
    }
  };

  const handleSubmit = async () => {
    if (!validate()) {
      Alert.alert('Lỗi', 'Vui lòng nhập đầy đủ các thông tin có dấu (*)');
      return;
    }
    try {
      setSubmitting(true);
      if (editingUser) {
        await authRequest(`/api/admin/users/${editingUser.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
      } else {
        await authRequest('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
      }
      setIsModalVisible(false);
      Alert.alert('Thành công', 'Dữ liệu đã được cập nhật.');
      fetchUsers();
    } catch (error) {
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể lưu thông tin.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenShell
      role="admin"
      activeKey="users"
      isGuest={false}
      user={user}
      onLogout={onLogout}
      navHandlers={{
        overview: onNavigateOverview,
        ingredients: onNavigateIngredients,
        recipes: onNavigateRecipeReview,
        transactions: onNavigateTransactions,
        profile: onLogout,
      }}
    >
      <View style={styles.container}>
        <PageHeader
          title="Quản lý người dùng"
          subtitle={`${users.length} tài khoản trong hệ thống`}
          rightIcon="user-plus"
          rightIconColor={COLORS.white}
          rightButtonBg={COLORS.admin}
          onRightPress={handleOpenAddModal}
        />

        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Tìm theo tên hoặc email..."
          style={styles.searchBar}
        />

        <FilterChips
          options={ROLE_FILTERS}
          selectedKey={filterRole}
          onSelect={setFilterRole}
          variant="admin"
          style={styles.filterRow}
        />

        {loading && users.length === 0 ? (
          <LoadingState color={COLORS.admin} />
        ) : (
          <FlatList
            data={filteredUsers}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <UserCard
                user={item}
                onPress={handleOpenUserDetails}
                onEdit={handleOpenEditModal}
                onDelete={handleDeleteUser}
              />
            )}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            refreshing={refreshing}
            onRefresh={() => fetchUsers(false, true)}
            ListEmptyComponent={<EmptyState icon="users" title="Không tìm thấy người dùng nào" />}
          />
        )}
      </View>

      <AppModal
        visible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        title={editingUser ? 'Sửa người dùng' : 'Thêm người dùng'}
        variant="bottom"
        scrollable
        footer={
          <AppButton
            title="Lưu thay đổi"
            variant="admin"
            onPress={handleSubmit}
            loading={submitting}
            fullWidth
            size="lg"
          />
        }
      >
        <AppInput
          label="Họ và tên"
          required
          value={formData.full_name}
          onChangeText={(t) => updateField('full_name', t)}
          placeholder="Nhập họ tên"
          error={Boolean(errors.full_name)}
        />

        <AppInput
          label="Email"
          required
          value={formData.email}
          onChangeText={(t) => updateField('email', t)}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="example@gmail.com"
          error={Boolean(errors.email)}
        />

        <AppInput
          label={editingUser ? 'Mật khẩu (Để trống nếu giữ cũ)' : 'Mật khẩu'}
          required={!editingUser}
          value={formData.password}
          onChangeText={(t) => updateField('password', t)}
          secureTextEntry
          placeholder="Nhập mật khẩu"
          error={Boolean(errors.password)}
        />

        <View style={styles.rolePicker}>
          <Pressable
            style={[styles.roleOption, formData.role === 'user' && styles.roleOptionActive]}
            onPress={() => updateField('role', 'user')}
          >
            <Text style={[styles.roleText, formData.role === 'user' && styles.roleTextActive]}>Thành viên</Text>
          </Pressable>
          <Pressable
            style={[styles.roleOption, formData.role === 'admin' && styles.roleOptionActive]}
            onPress={() => updateField('role', 'admin')}
          >
            <Text style={[styles.roleText, formData.role === 'admin' && styles.roleTextActive]}>Quản trị</Text>
          </Pressable>
        </View>
        <View style={{ height: 16 }} />
      </AppModal>

      <AppModal
        visible={isDetailVisible}
        onClose={() => setIsDetailVisible(false)}
        title="Thông tin"
        variant="bottom"
        contentStyle={styles.detailModalContent}
      >
        <View style={styles.detailHeaderCard}>
          <Text style={styles.detailName}>{selectedUser?.full_name}</Text>
          <Text style={styles.detailEmail}>{selectedUser?.email}</Text>
          <Text style={styles.detailRoleText}>
            {selectedUser?.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}
          </Text>
          <Text style={styles.detailJoinText}>
            Ngày tạo: {selectedUser?.created_at ? new Date(selectedUser.created_at).toLocaleDateString('vi-VN') : '--'}
          </Text>
        </View>

        <View style={styles.detailSectionHeader}>
          <Text style={styles.detailSectionTitle}>Công thức đã đăng</Text>
          <Text style={styles.detailCount}>{userRecipes.length}</Text>
        </View>

        {loadingRecipes ? (
          <LoadingState color={COLORS.admin} />
        ) : (
          <ScrollView style={styles.detailRecipeList} contentContainerStyle={styles.detailRecipeListContent}>
            {userRecipes.length === 0 ? (
              <Text style={styles.detailEmptyText}>Người dùng này chưa đăng công thức nào.</Text>
            ) : (
              userRecipes.map((item) => (
                <View key={`${item.source}-${item.item_id}`} style={styles.detailRecipeItem}>
                  <View style={styles.detailRecipeTopRow}>
                    <Text style={styles.detailRecipeTitle} numberOfLines={1}>{item.title}</Text>
                    <StatusBadge status={item.status} size="sm" />
                  </View>
                  <Text style={styles.detailRecipeMeta}>
                    {item.source === 'submission' ? 'Bản gửi duyệt' : 'Đã vào kho'} •{' '}
                    {item.created_at ? new Date(item.created_at).toLocaleDateString('vi-VN') : '--'}
                  </Text>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </AppModal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  searchBar: { marginBottom: 12 },
  filterRow: { marginBottom: 14 },
  list: { flex: 1 },
  listContent: { paddingBottom: 20, flexGrow: 1 },
  userCard: {
    flexDirection: 'row',
    marginBottom: 12,
    borderColor: COLORS.borderSubtle,
    overflow: 'hidden',
  },
  userCardMain: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 12 },
  userAvatar: { position: 'relative' },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '800' },
  adminBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: COLORS.danger,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  userInfo: { flex: 1, marginLeft: 12 },
  userName: { fontSize: 16, fontWeight: '700', color: COLORS.textHeading },
  userEmail: { fontSize: 13, color: COLORS.textMuted },
  userMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  userRole: { fontSize: 11, fontWeight: '700', color: COLORS.admin },
  dot: { fontSize: 11, color: COLORS.borderStrong, marginHorizontal: 4 },
  userDate: { fontSize: 11, color: COLORS.textPlaceholder },
  userActions: { flexDirection: 'row', alignItems: 'center', paddingRight: 12, gap: 8 },
  actionBtn: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  editBtnBg: { backgroundColor: COLORS.adminSoft },
  deleteBtnBg: { backgroundColor: COLORS.dangerSoft },
  rolePicker: { flexDirection: 'row', gap: 12, marginTop: 4 },
  roleOption: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  roleOptionActive: { borderColor: COLORS.admin, backgroundColor: COLORS.adminSoft },
  roleText: { fontSize: 14, fontWeight: '700', color: COLORS.textMuted },
  roleTextActive: { color: COLORS.admin },
  detailModalContent: { height: '72%' },
  detailHeaderCard: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  detailName: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  detailEmail: { fontSize: 15, color: COLORS.textMuted, marginTop: 4 },
  detailRoleText: { fontSize: 12, fontWeight: '700', color: COLORS.admin, marginTop: 8 },
  detailJoinText: { fontSize: 12, color: COLORS.textPlaceholder, marginTop: 4 },
  detailSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailSectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textHeading },
  detailCount: { fontSize: 13, fontWeight: '800', color: COLORS.admin },
  detailRecipeList: { maxHeight: 260 },
  detailRecipeListContent: { paddingBottom: 12 },
  detailRecipeItem: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  detailRecipeTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  detailRecipeTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: COLORS.text },
  detailRecipeMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
  detailEmptyText: { textAlign: 'center', color: COLORS.textPlaceholder, marginTop: 24, fontSize: 13 },
});
