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
  { key: 'locked', label: 'Bị khóa / Bất thường' },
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
          {user.status === 'BLOCKED' ? (
            <View style={styles.lockedBadge}>
              <Text style={styles.lockedBadgeText}>Đã khóa</Text>
            </View>
          ) : (user.failed_login_attempts || 0) >= 3 ? (
            <View style={styles.warnBadge}>
              <Text style={styles.warnBadgeText}>Sai {user.failed_login_attempts}/10</Text>
            </View>
          ) : null}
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
  const [userSecurity, setUserSecurity] = useState(null);
  const [userAnomalies, setUserAnomalies] = useState([]);
  const [userLoginLogs, setUserLoginLogs] = useState([]);
  const [lockSubmitting, setLockSubmitting] = useState(false);
  const [sysSecurityVisible, setSysSecurityVisible] = useState(false);
  const [loadingSysSecurity, setLoadingSysSecurity] = useState(false);
  const [bannedClients, setBannedClients] = useState([]);
  const [systemEvents, setSystemEvents] = useState([]);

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
    if (filterRole === 'locked') {
      result = result.filter((u) => u.status === 'BLOCKED' || u.is_anomalous || (u.failed_login_attempts || 0) >= 3);
    } else if (filterRole !== 'all') {
      result = result.filter((u) => u.role === filterRole);
    }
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

  const handleOpenSystemSecurity = async () => {
    try {
      setSysSecurityVisible(true);
      setLoadingSysSecurity(true);
      const res = await authRequest('/api/admin/users/security/system-logs');
      setBannedClients(Array.isArray(res?.bannedClients) ? res.bannedClients : []);
      setSystemEvents(Array.isArray(res?.recentEvents) ? res.recentEvents : []);
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể tải log bảo mật hệ thống.'));
    } finally {
      setLoadingSysSecurity(false);
    }
  };

  const handleUnbanClient = async (key) => {
    try {
      setLoadingSysSecurity(true);
      const res = await authRequest('/api/admin/users/security/unban', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key }),
      });
      Alert.alert('Thành công', res?.message || 'Đã gỡ chặn thành công.');
      await handleOpenSystemSecurity();
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể gỡ chặn IP/thiết bị.'));
      setLoadingSysSecurity(false);
    }
  };

  const handleOpenUserDetails = async (targetUser) => {
    setSelectedUser(targetUser);
    setIsDetailVisible(true);
    setLoadingRecipes(true);
    setUserSecurity(null);
    setUserAnomalies([]);
    setUserLoginLogs([]);
    try {
      const [recipesRes, securityRes] = await Promise.all([
        authRequest(`/api/admin/users/${targetUser.id}/recipes`),
        authRequest(`/api/admin/users/${targetUser.id}/security`).catch(() => null),
      ]);
      setUserRecipes(Array.isArray(recipesRes?.recipes) ? recipesRes.recipes : []);
      if (securityRes) {
        setUserSecurity(securityRes.security || null);
        setUserAnomalies(Array.isArray(securityRes.anomalies) ? securityRes.anomalies : []);
        setUserLoginLogs(Array.isArray(securityRes.logs) ? securityRes.logs : []);
      }
    } catch (error) {
      setUserRecipes([]);
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể tải thông tin người dùng.'));
    } finally {
      setLoadingRecipes(false);
    }
  };

  const handleToggleLockUser = async (targetUser) => {
    if (!targetUser) return;
    const isBlocked = (userSecurity?.status || targetUser.status) === 'BLOCKED';
    const action = isBlocked ? 'UNLOCK' : 'LOCK';

    try {
      setLockSubmitting(true);
      const res = await authRequest(`/api/admin/users/${targetUser.id}/lock-status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          reason: isBlocked ? undefined : 'Khóa tài khoản từ trang quản trị do phát hiện bất thường',
        }),
      });
      Alert.alert('Thành công', res?.message || 'Đã cập nhật trạng thái tài khoản.');
      await fetchUsers(true);
      const refreshedSec = await authRequest(`/api/admin/users/${targetUser.id}/security`).catch(() => null);
      if (refreshedSec) {
        setUserSecurity(refreshedSec.security || null);
        setUserAnomalies(Array.isArray(refreshedSec.anomalies) ? refreshedSec.anomalies : []);
        setUserLoginLogs(Array.isArray(refreshedSec.logs) ? refreshedSec.logs : []);
      }
      setSelectedUser((prev) => (prev ? { ...prev, status: isBlocked ? 'ACTIVE' : 'BLOCKED' } : prev));
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể thay đổi trạng thái khóa tài khoản.'));
    } finally {
      setLockSubmitting(false);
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

        <Pressable style={styles.sysSecurityBtn} onPress={handleOpenSystemSecurity}>
          <Feather name="shield" size={15} color={COLORS.adminDark} />
          <Text style={styles.sysSecurityBtnText}>Giám sát DDoS, Rate Limit & Log hệ thống</Text>
          <Feather name="chevron-right" size={16} color={COLORS.adminDark} />
        </Pressable>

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
        visible={sysSecurityVisible}
        onClose={() => setSysSecurityVisible(false)}
        title="Giám sát bảo mật hệ thống"
        variant="bottom"
        scrollable
      >
        {loadingSysSecurity ? (
          <LoadingState color={COLORS.admin} />
        ) : (
          <View style={styles.sysModalBody}>
            <Text style={styles.detailSectionTitle}>
              IP / Thiết bị đang bị chặn ({bannedClients.length})
            </Text>
            {bannedClients.length === 0 ? (
              <Text style={styles.securitySafeText}>Không có thiết bị hoặc IP nào đang bị chặn.</Text>
            ) : (
              bannedClients.map((b) => (
                <View key={b.key} style={styles.banRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.logReason}>{b.key}</Text>
                    <Text style={styles.logMeta}>
                      IP: {b.ip} • {b.reason} ({b.requestCount} req)
                    </Text>
                  </View>
                  <Pressable style={styles.unbanBtn} onPress={() => handleUnbanClient(b.key)}>
                    <Text style={styles.unbanBtnText}>Gỡ chặn</Text>
                  </Pressable>
                </View>
              ))
            )}

            <Text style={[styles.detailSectionTitle, { marginTop: 14 }]}>
              Log bất thường hệ thống ({systemEvents.length})
            </Text>
            {systemEvents.length === 0 ? (
              <Text style={styles.detailEmptyText}>Chưa ghi nhận sự kiện bất thường nào.</Text>
            ) : (
              systemEvents.map((ev, idx) => (
                <View key={ev.log_id || idx} style={styles.detailRecipeItem}>
                  <Text style={styles.detailRecipeTitle}>
                    [{ev.event_type || ev.type}] {ev.path || '--'}
                  </Text>
                  <Text style={styles.detailRecipeMeta}>{ev.detail || '--'}</Text>
                  <Text style={styles.logMeta}>
                    IP: {ev.ip_address || ev.ip || '--'} •{' '}
                    {ev.created_at || ev.timestamp
                      ? new Date(ev.created_at || ev.timestamp).toLocaleString('vi-VN')
                      : '--'}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}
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

        <View style={styles.securityBox}>
          <View style={styles.securityHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailSectionTitle}>Bảo mật & Bất thường</Text>
              <Text style={styles.securityMetaText}>
                Trạng thái: {(userSecurity?.status || selectedUser?.status) === 'BLOCKED' ? 'Đang bị khóa' : 'Hoạt động'}
                {' • '}Sai MK: {userSecurity?.failed_login_attempts ?? selectedUser?.failed_login_attempts ?? 0}/10
                {' • '}2FA: {(userSecurity?.two_factor_enabled ?? selectedUser?.two_factor_enabled) ? 'Bật' : 'Tắt'}
              </Text>
            </View>
            {selectedUser ? (
              <Pressable
                style={[
                  styles.lockToggleBtn,
                  (userSecurity?.status || selectedUser.status) === 'BLOCKED'
                    ? styles.unlockBtnBg
                    : styles.lockBtnBg,
                ]}
                onPress={() => handleToggleLockUser(selectedUser)}
                disabled={lockSubmitting}
              >
                <Feather
                  name={(userSecurity?.status || selectedUser.status) === 'BLOCKED' ? 'unlock' : 'lock'}
                  size={13}
                  color={COLORS.white}
                />
                <Text style={styles.lockToggleText}>
                  {lockSubmitting
                    ? 'Đang xử lý...'
                    : (userSecurity?.status || selectedUser.status) === 'BLOCKED'
                      ? 'Mở khóa'
                      : 'Khóa acc'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {userAnomalies.length > 0 ? (
            <View style={styles.anomalyList}>
              {userAnomalies.map((msg, idx) => (
                <Text key={`anom-${idx}`} style={styles.anomalyItem}>
                  • {msg}
                </Text>
              ))}
            </View>
          ) : (
            <Text style={styles.securitySafeText}>Không phát hiện bất thường.</Text>
          )}

          {userLoginLogs.length > 0 ? (
            <View style={styles.logsWrap}>
              <Text style={styles.logsTitle}>Lịch sử đăng nhập gần đây ({userLoginLogs.length})</Text>
              <ScrollView style={styles.logsScroll} nestedScrollEnabled>
                {userLoginLogs.slice(0, 8).map((log) => (
                  <View key={log.history_id} style={styles.logRow}>
                    <Text style={[styles.logStatus, log.is_success ? styles.logOk : styles.logFail]}>
                      {log.is_success ? '✓' : '✕'}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.logReason} numberOfLines={1}>
                        {log.failure_reason || 'Đăng nhập thành công'}
                      </Text>
                      <Text style={styles.logMeta} numberOfLines={1}>
                        IP: {log.ip_address || '--'} •{' '}
                        {log.created_at ? new Date(log.created_at).toLocaleString('vi-VN') : '--'}
                      </Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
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
  lockedBadge: {
    marginLeft: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#fee2e2',
  },
  lockedBadgeText: { fontSize: 10.5, fontWeight: '700', color: COLORS.danger },
  warnBadge: {
    marginLeft: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#fef3c7',
  },
  warnBadgeText: { fontSize: 10.5, fontWeight: '700', color: '#b45309' },
  securityBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  securityHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  securityMetaText: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2 },
  lockToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  lockBtnBg: { backgroundColor: COLORS.danger },
  unlockBtnBg: { backgroundColor: COLORS.success },
  lockToggleText: { fontSize: 11.5, fontWeight: '700', color: COLORS.white },
  anomalyList: {
    marginTop: 8,
    backgroundColor: '#fef2f2',
    borderRadius: 8,
    padding: 8,
    gap: 2,
  },
  anomalyItem: { fontSize: 11.5, color: COLORS.danger, fontWeight: '600' },
  securitySafeText: { fontSize: 11.5, color: COLORS.successDark || COLORS.success, marginTop: 6, fontWeight: '600' },
  logsWrap: { marginTop: 8, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6 },
  logsTitle: { fontSize: 11.5, fontWeight: '700', color: COLORS.textHeading, marginBottom: 4 },
  logsScroll: { maxHeight: 110 },
  logRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingVertical: 3 },
  logStatus: { fontSize: 12, fontWeight: '800', width: 14 },
  logOk: { color: COLORS.success },
  logFail: { color: COLORS.danger },
  logReason: { fontSize: 11.5, color: COLORS.textBody, fontWeight: '600' },
  logMeta: { fontSize: 10.5, color: COLORS.textMuted },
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
  sysSecurityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.adminSoft,
    borderWidth: 1,
    borderColor: COLORS.adminBorder || COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    gap: 8,
  },
  sysSecurityBtnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.adminDark,
  },
  sysModalBody: { paddingBottom: 16 },
  banRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
  },
  unbanBtn: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  unbanBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
});
