import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { authRequest } from '../services/client';
import {
  AppCard,
  COLORS,
  EmptyState,
  LoadingState,
  PageHeader,
  ScreenShell,
  SearchBar,
  StatusBadge,
} from '../root';

const TransactionItem = ({ item }) => (
  <AppCard style={styles.transactionCard}>
    <View style={styles.cardHeader}>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.user_name}</Text>
        <Text style={styles.userEmail}>{item.user_email}</Text>
      </View>
      <StatusBadge status={item.status} size="sm" />
    </View>

    <View style={styles.cardDivider} />

    <View style={styles.cardBody}>
      <View style={styles.infoRow}>
        <MaterialCommunityIcons name="package-variant-closed" size={16} color={COLORS.textMuted} />
        <Text style={styles.infoLabel}>Gói nâng cấp:</Text>
        <Text style={styles.infoValue}>{item.plan_name}</Text>
      </View>

      <View style={styles.infoRow}>
        <MaterialCommunityIcons name="currency-usd" size={16} color={COLORS.textMuted} />
        <Text style={styles.infoLabel}>Số tiền:</Text>
        <Text style={styles.priceValue}>
          {new Intl.NumberFormat('vi-VN').format(item.amount)} VNĐ
        </Text>
      </View>

      <View style={styles.infoRow}>
        <Feather name="calendar" size={14} color={COLORS.textMuted} />
        <Text style={styles.infoLabel}>Ngày tạo:</Text>
        <Text style={styles.infoValue}>
          {new Date(item.create_at).toLocaleString('vi-VN')}
        </Text>
      </View>
    </View>

    <Text style={styles.txCode}>Mã: {item.transaction_code || item.payment_id}</Text>
  </AppCard>
);

export default function AdminTransactionsScreen({
  user,
  onLogout,
  onNavigateOverview,
  onNavigateIngredients,
  onNavigateRecipeReview,
  onNavigateUsers,
}) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');

  const fetchTransactions = useCallback(async () => {
    try {
      setLoading(true);
      const response = await authRequest('/api/admin/payments');
      setTransactions(Array.isArray(response.payments) ? response.payments : []);
    } catch (error) {
      Alert.alert('Lỗi', 'Không thể tải danh sách giao dịch.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const filteredTransactions = useMemo(() => {
    if (!searchText.trim()) return transactions;
    const query = searchText.toLowerCase();
    return transactions.filter(
      (t) =>
        t.user_name?.toLowerCase().includes(query) ||
        t.user_email?.toLowerCase().includes(query) ||
        String(t.transaction_code || '').toLowerCase().includes(query) ||
        String(t.payment_id).includes(query)
    );
  }, [transactions, searchText]);

  return (
    <ScreenShell
      role="admin"
      activeKey="transactions"
      isGuest={false}
      user={user}
      onLogout={onLogout}
      navHandlers={{
        overview: onNavigateOverview,
        ingredients: onNavigateIngredients,
        recipes: onNavigateRecipeReview,
        users: onNavigateUsers,
        profile: onLogout,
      }}
    >
      <View style={styles.container}>
        <PageHeader
          title="Quản lý giao dịch"
          rightIcon="refresh-cw"
          rightIconColor={COLORS.admin}
          rightButtonBg={COLORS.blueSoft}
          onRightPress={fetchTransactions}
        />

        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Tìm theo tên, email, mã giao dịch..."
          style={styles.searchBar}
        />

        {loading ? (
          <LoadingState color={COLORS.admin} />
        ) : (
          <FlatList
            data={filteredTransactions}
            keyExtractor={(item) => item.payment_id.toString()}
            renderItem={({ item }) => <TransactionItem item={item} />}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <EmptyState
                icon="swap-horizontal"
                iconFamily={MaterialCommunityIcons}
                iconSize={64}
                title={searchText ? 'Không tìm thấy giao dịch nào' : 'Chưa có giao dịch nào'}
              />
            }
          />
        )}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  searchBar: { marginBottom: 16, borderRadius: 16, height: 50 },
  listContent: { paddingBottom: 20, flexGrow: 1 },
  transactionCard: {
    borderRadius: 20,
    marginBottom: 16,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  userInfo: { flex: 1, marginRight: 10 },
  userName: { fontSize: 16, fontWeight: '800', color: COLORS.textHeading },
  userEmail: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  cardDivider: { height: 1, backgroundColor: COLORS.borderSubtle, marginVertical: 12 },
  cardBody: { gap: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoLabel: { fontSize: 13, color: COLORS.textMuted, width: 100 },
  infoValue: { fontSize: 13, color: COLORS.textBody, fontWeight: '600', flex: 1 },
  priceValue: { fontSize: 14, color: COLORS.text, fontWeight: '800', flex: 1 },
  txCode: {
    fontSize: 10,
    color: COLORS.textPlaceholder,
    marginTop: 12,
    textAlign: 'right',
    fontStyle: 'italic',
  },
});
