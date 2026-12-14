import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppButton, AppInput, AppModal, COLORS, THEME } from '../root';
import {
  createGroceryOrder,
  fetchGhnDistricts,
  fetchGhnProvinces,
  fetchGhnWards,
  fetchGroceryOrderDetail,
  fetchGroceryOrderInvoice,
  fetchGroceryOrders,
  fetchSupermarketProducts,
  quoteGroceryOrder,
} from '../services/groceryApi';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

const formatCurrency = (val) => `${Math.round(Number(val || 0)).toLocaleString('vi-VN')}đ`;

const DEFAULT_FALLBACK_ADDRESS = {
  province: { ProvinceID: 201, ProvinceName: 'Hà Nội' },
  district: { DistrictID: 1482, DistrictName: 'Quận Bắc Từ Liêm' },
  ward: { WardCode: '11001', WardName: 'Phường Cổ Nhuế 1' },
};

const getDefaultAddressKey = (userId) => `grocery.defaultAddress.${userId || 'guest'}`;
const getDraftCartKey = (userId) => `grocery.draftCart.${userId || 'guest'}`;

const CATEGORY_FILTERS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'MEAT', label: 'Thịt & Cá' },
  { key: 'VEGETABLE', label: 'Rau củ' },
  { key: 'FRUIT', label: 'Trái cây' },
  { key: 'SPICE', label: 'Gia vị' },
  { key: 'STARCH', label: 'Tinh bột' },
  { key: 'OTHER', label: 'Khác' },
];

const INVOICE_STATUS_LABELS = {
  PROVISIONAL: 'Tạm tính (chờ chốt)',
  FINALIZED: 'Đã chốt hóa đơn',
  CANCELLED: 'Đã hủy',
};

const PAYMENT_STATUS_LABELS = {
  UNPAID: 'Chưa thanh toán (COD)',
  PAID: 'Đã thanh toán',
  CANCELLED: 'Đã hủy',
};

const EVENT_SOURCE_LABELS = {
  NUTRICHEF: 'NutriChef',
  SIEUTHIVIET: 'Siêu Thị Việt',
  GHN_WEBHOOK: 'GHN',
  GHN_POLL: 'GHN',
};

const STATUS_LABELS = {
  PENDING_CHECK: { label: 'Chờ siêu thị kiểm hàng', bg: '#fef3c7', color: '#b45309' },
  STORE_CONFIRMED: { label: 'Siêu thị đã chốt hàng', bg: '#dbeafe', color: '#1d4ed8' },
  DISPATCHED_TO_CARRIER: { label: 'Đã tạo vận đơn GHN', bg: '#e0e7ff', color: '#4338ca' },
  FINDING_SHIPPER: { label: 'Đang tìm tài xế', bg: '#ede9fe', color: '#6d28d9' },
  SHIPPER_ASSIGNED: { label: 'Tài xế đã nhận đơn', bg: '#fae8ff', color: '#a21caf' },
  SHIPPING: { label: 'Đang giao hàng', bg: '#ffedd5', color: '#c2410c' },
  COMPLETED: { label: 'Giao thành công', bg: '#dcfce7', color: '#15803d' },
  DELIVERY_FAILED: { label: 'Giao thất bại', bg: '#fee2e2', color: '#b91c1c' },
  CANCELLED: { label: 'Đã hủy', bg: '#f3f4f6', color: '#4b5563' },
};

export default function GroceryOrderModal({
  visible,
  onClose,
  user,
  isGuest = false,
  shoppingItems = [],
  onRequireLogin,
  onOrderCreated,
}) {
  const [activeTab, setActiveTab] = useState('create'); // 'create' | 'orders'
  const [step, setStep] = useState(1); // 1: match items, 2: address & quote

  // Catalog & selected cart
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [visibleCount, setVisibleCount] = useState(25);
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState([]); // [{ product_id, sku, name, unit, price, stock, quantity }]
  const [cartHydrated, setCartHydrated] = useState(false);
  const [unmatchedNames, setUnmatchedNames] = useState([]);

  // Address & GHN master data
  const [recipientName, setRecipientName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [note, setNote] = useState('');
  const [promoCode, setPromoCode] = useState('');

  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [wards, setWards] = useState([]);
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [selectedWard, setSelectedWard] = useState(null);
  const [locationPickerType, setLocationPickerType] = useState(null); // 'province' | 'district' | 'ward'
  const [locationSearch, setLocationSearch] = useState('');

  // Quote & Order submission
  const [quoteData, setQuoteData] = useState(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Orders & tracking
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(null);
  const [orderEvents, setOrderEvents] = useState([]);
  const [invoiceData, setInvoiceData] = useState(null);
  const [syncingOrderId, setSyncingOrderId] = useState(null);

  const loadOrders = useCallback(async (silent = false) => {
    if (isGuest) return;
    try {
      if (!silent) setLoadingOrders(true);
      const res = await fetchGroceryOrders();
      setOrders(Array.isArray(res?.orders) ? res.orders : []);
    } catch (_) {
      // Ignore silent load errors
    } finally {
      if (!silent) setLoadingOrders(false);
    }
  }, [isGuest]);

  // Auto-poll every 5s while viewing Orders tab so STORE_CONFIRMED -> GHN happens automatically
  useEffect(() => {
    if (!visible || activeTab !== 'orders' || isGuest) return;
    const timer = setInterval(() => {
      loadOrders(true);
      if (selectedOrderDetail?.grocery_order_id) {
        fetchGroceryOrderDetail(selectedOrderDetail.grocery_order_id)
          .then((res) => {
            if (res?.order) setSelectedOrderDetail(res.order);
            if (Array.isArray(res?.events)) setOrderEvents(res.events);
          })
          .catch(() => {});
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [visible, activeTab, isGuest, loadOrders, selectedOrderDetail?.grocery_order_id]);

  const bootstrapFromShoppingList = useCallback(async () => {
    try {
      setLoadingCatalog(true);
      const res = await fetchSupermarketProducts({ sort: 'featured' });
      const allProducts = Array.isArray(res?.products) ? res.products : [];
      setCatalogProducts(allProducts);

      let savedDraft = null;
      try {
        const rawDraft = await AsyncStorage.getItem(getDraftCartKey(user?.userId || user?.user_id));
        if (rawDraft !== null) {
          const parsed = JSON.parse(rawDraft);
          if (Array.isArray(parsed)) {
            savedDraft = parsed;
          }
        }
      } catch (_) {}

      const unchecked = (Array.isArray(shoppingItems) ? shoppingItems : []).filter((it) => !it.checked);
      const matchedMap = new Map();
      const missed = [];

      if (savedDraft !== null) {
        savedDraft.forEach((item) => {
          if (item?.product_id) {
            matchedMap.set(item.product_id, item);
          }
        });
      }

      unchecked.forEach((item) => {
        const kw = String(item.name || '').trim().toLowerCase();
        if (!kw) return;
        const found = allProducts.find((p) => {
          const pName = String(p.name || '').toLowerCase();
          return pName === kw || pName.includes(kw) || kw.includes(pName);
        });
        if (found) {
          if (savedDraft === null) {
            const existing = matchedMap.get(found.product_id);
            if (existing) {
              existing.quantity += 1;
            } else {
              matchedMap.set(found.product_id, {
                product_id: found.product_id,
                sku: found.sku,
                name: found.name,
                unit: found.unit,
                price: Number(found.price || 0),
                stock: Number(found.stock || 0),
                quantity: 1,
              });
            }
          }
        } else {
          missed.push(item.name);
        }
      });

      setSelectedProducts(Array.from(matchedMap.values()));
      setUnmatchedNames(missed);
      setCartHydrated(true);
    } catch (error) {
      Alert.alert('Lỗi kết nối Siêu Thị Việt', getFriendlyErrorMessage(error, 'Không thể tải sản phẩm Siêu Thị Việt.'));
    } finally {
      setLoadingCatalog(false);
    }
  }, [shoppingItems, user?.userId, user?.user_id]);

  const loadDefaultAddress = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(getDefaultAddressKey(user?.userId || user?.user_id));
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.recipientName) setRecipientName(saved.recipientName);
        else setRecipientName(user?.fullName || '');
        if (saved.phone !== undefined) setPhone(saved.phone);
        if (saved.shippingAddress !== undefined) setShippingAddress(saved.shippingAddress);
        if (saved.province) {
          setSelectedProvince(saved.province);
          fetchGhnDistricts(saved.province.ProvinceID)
            .then((r) => setDistricts(Array.isArray(r?.districts) ? r.districts : []))
            .catch(() => {});
        }
        if (saved.district) {
          setSelectedDistrict(saved.district);
          fetchGhnWards(saved.district.DistrictID)
            .then((r) => setWards(Array.isArray(r?.wards) ? r.wards : []))
            .catch(() => {});
        }
        if (saved.ward) setSelectedWard(saved.ward);
        return;
      }
    } catch (_) {}

    // First-time default area so shipping & total calculate immediately on Step 2
    setRecipientName((prev) => prev || user?.fullName || '');
    setSelectedProvince(DEFAULT_FALLBACK_ADDRESS.province);
    setSelectedDistrict(DEFAULT_FALLBACK_ADDRESS.district);
    setSelectedWard(DEFAULT_FALLBACK_ADDRESS.ward);
    fetchGhnDistricts(DEFAULT_FALLBACK_ADDRESS.province.ProvinceID)
      .then((r) => setDistricts(Array.isArray(r?.districts) ? r.districts : []))
      .catch(() => {});
    fetchGhnWards(DEFAULT_FALLBACK_ADDRESS.district.DistrictID)
      .then((r) => setWards(Array.isArray(r?.wards) ? r.wards : []))
      .catch(() => {});
  }, [user?.userId, user?.user_id, user?.fullName]);

  const saveDefaultAddress = useCallback(async (silent = false) => {
    try {
      const payload = {
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        shippingAddress: shippingAddress.trim(),
        province: selectedProvince,
        district: selectedDistrict,
        ward: selectedWard,
      };
      await AsyncStorage.setItem(getDefaultAddressKey(user?.userId || user?.user_id), JSON.stringify(payload));
      if (!silent) {
        Alert.alert('Đã lưu', 'Đã lưu địa chỉ giao hàng mặc định cho các lần đặt tiếp theo.');
      }
    } catch (_) {}
  }, [user?.userId, user?.user_id, recipientName, phone, shippingAddress, selectedProvince, selectedDistrict, selectedWard]);

  useEffect(() => {
    if (!cartHydrated) return;
    AsyncStorage.setItem(
      getDraftCartKey(user?.userId || user?.user_id),
      JSON.stringify(selectedProducts)
    ).catch(() => {});
  }, [selectedProducts, cartHydrated, user?.userId, user?.user_id]);

  useEffect(() => {
    if (visible) {
      setCartHydrated(false);
      setStep(1);
      setQuoteData(null);
      setSelectedOrderDetail(null);
      setInvoiceData(null);
      loadDefaultAddress();
      bootstrapFromShoppingList();
      fetchGhnProvinces()
        .then((res) => setProvinces(Array.isArray(res?.provinces) ? res.provinces : []))
        .catch(() => {});
      if (!isGuest) {
        loadOrders();
      }
    }
  }, [visible, isGuest, loadDefaultAddress, bootstrapFromShoppingList, loadOrders]);

  // Auto-calculate product subtotal + GHN shipping fee whenever entering Step 2 or changing address/items
  useEffect(() => {
    if (!visible || activeTab !== 'create' || step !== 2) return;
    if (selectedProducts.length === 0 || !selectedDistrict || !selectedWard) return;

    let cancelled = false;
    const runAutoQuote = async () => {
      try {
        setLoadingQuote(true);
        const res = await quoteGroceryOrder({
          items: selectedProducts.map((p) => ({ product_id: p.product_id, quantity: p.quantity })),
          toDistrictId: selectedDistrict.DistrictID,
          toWardCode: selectedWard.WardCode,
          promo_code: promoCode.trim(),
        });
        if (!cancelled) {
          setQuoteData(res?.quote || null);
        }
      } catch (_) {
        // User can still press manual quote button if needed
      } finally {
        if (!cancelled) {
          setLoadingQuote(false);
        }
      }
    };

    runAutoQuote();
    return () => {
      cancelled = true;
    };
  }, [visible, activeTab, step, selectedProducts, selectedDistrict, selectedWard, promoCode]);

  const handleSearchCatalog = async () => {
    try {
      setLoadingCatalog(true);
      const res = await fetchSupermarketProducts({ q: searchQuery.trim() });
      setCatalogProducts(Array.isArray(res?.products) ? res.products : []);
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể tìm sản phẩm.'));
    } finally {
      setLoadingCatalog(false);
    }
  };

  const addOrIncrementProduct = (prod) => {
    setQuoteData(null);
    setSelectedProducts((prev) => {
      const idx = prev.findIndex((p) => p.product_id === prod.product_id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          product_id: prod.product_id,
          sku: prod.sku,
          name: prod.name,
          unit: prod.unit,
          price: Number(prod.price || 0),
          stock: Number(prod.stock || 0),
          quantity: 1,
        },
      ];
    });
  };

  const updateProductQty = (productId, delta) => {
    setQuoteData(null);
    setSelectedProducts((prev) =>
      prev
        .map((p) => (p.product_id === productId ? { ...p, quantity: p.quantity + delta } : p))
        .filter((p) => p.quantity > 0)
    );
  };

  const handleSelectProvince = async (prov) => {
    setSelectedProvince(prov);
    setSelectedDistrict(null);
    setSelectedWard(null);
    setWards([]);
    setLocationPickerType(null);
    setLocationSearch('');
    setQuoteData(null);
    try {
      const res = await fetchGhnDistricts(prov.ProvinceID);
      setDistricts(Array.isArray(res?.districts) ? res.districts : []);
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể tải Quận/Huyện.'));
    }
  };

  const handleSelectDistrict = async (dist) => {
    setSelectedDistrict(dist);
    setSelectedWard(null);
    setLocationPickerType(null);
    setLocationSearch('');
    setQuoteData(null);
    try {
      const res = await fetchGhnWards(dist.DistrictID);
      setWards(Array.isArray(res?.wards) ? res.wards : []);
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể tải Phường/Xã.'));
    }
  };

  const handleSelectWard = (ward) => {
    setSelectedWard(ward);
    setLocationPickerType(null);
    setLocationSearch('');
    setQuoteData(null);
  };

  const handleGetQuote = async () => {
    if (selectedProducts.length === 0) {
      Alert.alert('Giỏ trống', 'Vui lòng chọn ít nhất 1 sản phẩm.');
      return;
    }
    if (!selectedDistrict || !selectedWard) {
      Alert.alert('Thiếu địa chỉ GHN', 'Vui lòng chọn Tỉnh/Thành, Quận/Huyện và Phường/Xã để tính phí GHN.');
      return;
    }
    try {
      setLoadingQuote(true);
      const res = await quoteGroceryOrder({
        items: selectedProducts.map((p) => ({ product_id: p.product_id, quantity: p.quantity })),
        toDistrictId: selectedDistrict.DistrictID,
        toWardCode: selectedWard.WardCode,
        promo_code: promoCode.trim(),
      });
      setQuoteData(res?.quote || null);
    } catch (error) {
      Alert.alert('Lỗi báo giá', getFriendlyErrorMessage(error, 'Không thể tính báo giá đơn đi chợ hộ.'));
    } finally {
      setLoadingQuote(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (isGuest) {
      Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để đặt đơn đi chợ hộ.', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => { onClose?.(); onRequireLogin?.(); } },
      ]);
      return;
    }
    if (recipientName.trim().length < 2 || phone.trim().length < 8 || shippingAddress.trim().length < 5) {
      Alert.alert('Thiếu thông tin nhận hàng', 'Vui lòng nhập đầy đủ Tên người nhận, SĐT (>= 8 số) và Địa chỉ chi tiết.');
      return;
    }
    if (!selectedDistrict || !selectedWard) {
      Alert.alert('Thiếu khu vực GHN', 'Vui lòng chọn đầy đủ Tỉnh/Thành, Quận/Huyện và Phường/Xã.');
      return;
    }

    const fullAddress = `${shippingAddress.trim()}, ${selectedWard.WardName}, ${selectedDistrict.DistrictName}, ${selectedProvince?.ProvinceName || ''}`;
    try {
      setSubmittingOrder(true);
      const res = await createGroceryOrder({
        items: selectedProducts.map((p) => ({ product_id: p.product_id, quantity: p.quantity })),
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        shippingAddress: fullAddress,
        toDistrictId: selectedDistrict.DistrictID,
        toWardCode: selectedWard.WardCode,
        note: note.trim(),
        promoCode: promoCode.trim(),
        ghnShippingFee: quoteData?.ghn_shipping_fee,
      });

      const createdOrder = res?.order;
      saveDefaultAddress(true);
      setSelectedProducts([]);
      AsyncStorage.removeItem(getDraftCartKey(user?.userId || user?.user_id)).catch(() => {});
      Alert.alert(
        'Đặt đi chợ hộ thành công!',
        `Mã đơn: ${createdOrder?.external_order_code || '--'}\nSiêu Thị Việt đang kiểm hàng (PENDING_CHECK).`
      );
      if (typeof onOrderCreated === 'function') {
        onOrderCreated(selectedProducts);
      }
      await loadOrders();
      setActiveTab('orders');
      if (createdOrder?.grocery_order_id) {
        handleOpenOrderDetail(createdOrder.grocery_order_id);
      }
    } catch (error) {
      Alert.alert('Không thể đặt đơn', getFriendlyErrorMessage(error, 'Vui lòng thử lại sau.'));
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleOpenOrderDetail = async (orderId) => {
    try {
      setSyncingOrderId(orderId);
      setInvoiceData(null);
      const res = await fetchGroceryOrderDetail(orderId);
      setSelectedOrderDetail(res?.order || null);
      setOrderEvents(Array.isArray(res?.events) ? res.events : []);
      await loadOrders();
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Không thể đồng bộ chi tiết đơn hàng.'));
    } finally {
      setSyncingOrderId(null);
    }
  };

  const handleLoadInvoice = async (orderId) => {
    try {
      setSyncingOrderId(orderId);
      const res = await fetchGroceryOrderInvoice(orderId);
      setInvoiceData(res?.invoice || null);
    } catch (error) {
      Alert.alert('Lỗi', getFriendlyErrorMessage(error, 'Chưa thể tải hóa đơn.'));
    } finally {
      setSyncingOrderId(null);
    }
  };

  const uncheckedShoppingCount = useMemo(
    () => (Array.isArray(shoppingItems) ? shoppingItems.filter((it) => !it.checked).length : 0),
    [shoppingItems]
  );

  const missingMatchedCount = useMemo(() => {
    if (uncheckedShoppingCount === 0 || catalogProducts.length === 0) return 0;
    const selectedIds = new Set(selectedProducts.map((p) => p.product_id));
    const missingIds = new Set();
    shoppingItems
      .filter((it) => !it.checked)
      .forEach((item) => {
        const kw = String(item.name || '').trim().toLowerCase();
        if (!kw) return;
        const found = catalogProducts.find((p) => {
          const pName = String(p.name || '').toLowerCase();
          const pKw = String(p.keywords || '').toLowerCase();
          return pName === kw || pName.includes(kw) || kw.includes(pName) || pKw.includes(kw);
        });
        if (found && !selectedIds.has(found.product_id)) {
          missingIds.add(found.product_id);
        }
      });
    return missingIds.size;
  }, [shoppingItems, uncheckedShoppingCount, catalogProducts, selectedProducts]);

  const handleQuickAddMissingIngredients = () => {
    const unchecked = (Array.isArray(shoppingItems) ? shoppingItems : []).filter((it) => !it.checked);
    if (unchecked.length === 0) {
      Alert.alert('Không có nguyên liệu thiếu', 'Giỏ đi chợ hiện không có nguyên liệu nào chưa mua.');
      return;
    }
    if (catalogProducts.length === 0) {
      Alert.alert('Đang tải', 'Vui lòng chờ danh sách sản phẩm Siêu Thị Việt tải xong.');
      return;
    }

    const existingIds = new Set(selectedProducts.map((p) => p.product_id));
    const addedList = [];
    const missed = [];
    const nextMap = new Map(selectedProducts.map((p) => [p.product_id, { ...p }]));

    unchecked.forEach((item) => {
      const kw = String(item.name || '').trim().toLowerCase();
      if (!kw) return;
      const found = catalogProducts.find((p) => {
        const pName = String(p.name || '').toLowerCase();
        const pKw = String(p.keywords || '').toLowerCase();
        return pName === kw || pName.includes(kw) || kw.includes(pName) || pKw.includes(kw);
      });
      if (found) {
        if (!nextMap.has(found.product_id)) {
          const entry = {
            product_id: found.product_id,
            sku: found.sku,
            name: found.name,
            unit: found.unit,
            price: Number(found.price || 0),
            stock: Number(found.stock || 0),
            quantity: 1,
          };
          nextMap.set(found.product_id, entry);
          if (!existingIds.has(found.product_id)) {
            addedList.push(found.name);
          }
        }
      } else {
        missed.push(item.name);
      }
    });

    setQuoteData(null);
    setSelectedProducts(Array.from(nextMap.values()));
    setUnmatchedNames(missed);

    if (addedList.length > 0) {
      Alert.alert(
        'Đã thêm nhanh nguyên liệu',
        `Đã thêm ${addedList.length} sản phẩm còn thiếu vào đơn: ${addedList.join(', ')}.`
      );
    } else if (missed.length > 0) {
      Alert.alert(
        'Thông báo',
        `Các nguyên liệu khớp đã có sẵn trong đơn. Còn ${missed.length} món chưa tự ghép được (${missed.join(', ')}).`
      );
    } else {
      Alert.alert('Đã đủ', 'Tất cả nguyên liệu còn thiếu đều đã có trong đơn đi chợ hộ.');
    }
  };

  const estimatedCartSubtotal = useMemo(
    () => selectedProducts.reduce((sum, p) => sum + Number(p.price || 0) * Number(p.quantity || 1), 0),
    [selectedProducts]
  );

  const selectedQtyMap = useMemo(() => {
    const m = new Map();
    selectedProducts.forEach((p) => m.set(p.product_id, p.quantity));
    return m;
  }, [selectedProducts]);

  const categoryCounts = useMemo(() => {
    const counts = { ALL: catalogProducts.length };
    catalogProducts.forEach((p) => {
      const t = String(p.type || '').toUpperCase();
      counts[t] = (counts[t] || 0) + 1;
    });
    return counts;
  }, [catalogProducts]);

  const filteredCatalogProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogProducts.filter((prod) => {
      if (selectedCategory !== 'ALL' && String(prod.type || '').toUpperCase() !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = `${prod.name || ''} ${prod.keywords || ''} ${prod.sku || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [catalogProducts, selectedCategory, searchQuery]);

  const displayedCatalogProducts = useMemo(
    () => filteredCatalogProducts.slice(0, visibleCount),
    [filteredCatalogProducts, visibleCount]
  );

  const filteredLocationOptions = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    if (locationPickerType === 'province') {
      return provinces.filter((p) => String(p.ProvinceName || '').toLowerCase().includes(q));
    }
    if (locationPickerType === 'district') {
      return districts.filter((d) => String(d.DistrictName || '').toLowerCase().includes(q));
    }
    if (locationPickerType === 'ward') {
      return wards.filter((w) => String(w.WardName || '').toLowerCase().includes(q));
    }
    return [];
  }, [locationPickerType, locationSearch, provinces, districts, wards]);

  const handleModalScroll = useCallback(
    (event) => {
      if (activeTab !== 'create' || step !== 1) return;
      if (visibleCount >= filteredCatalogProducts.length) return;
      const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent || {};
      if (!layoutMeasurement || !contentOffset || !contentSize) return;
      if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 140) {
        setVisibleCount((c) => Math.min(filteredCatalogProducts.length, c + 25));
      }
    },
    [activeTab, step, visibleCount, filteredCatalogProducts.length]
  );

  return (
    <AppModal
      visible={visible}
      onClose={onClose}
      title="Đi chợ hộ (Siêu Thị Việt + GHN)"
      variant="bottom"
      scrollable
      onScroll={handleModalScroll}
      scrollEventThrottle={100}
    >
      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabBtn, activeTab === 'create' && styles.tabBtnActive]}
          onPress={() => setActiveTab('create')}
        >
          <MaterialCommunityIcons
            name="cart-outline"
            size={16}
            color={activeTab === 'create' ? COLORS.white : COLORS.textSecondary}
          />
          <Text style={[styles.tabText, activeTab === 'create' && styles.tabTextActive]}>
            Đặt đơn mới
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, activeTab === 'orders' && styles.tabBtnActive]}
          onPress={() => {
            setActiveTab('orders');
            loadOrders();
          }}
        >
          <Feather
            name="package"
            size={15}
            color={activeTab === 'orders' ? COLORS.white : COLORS.textSecondary}
          />
          <Text style={[styles.tabText, activeTab === 'orders' && styles.tabTextActive]}>
            Đơn của tôi ({orders.length})
          </Text>
        </Pressable>
      </View>

      {activeTab === 'create' ? (
        <View style={styles.scrollBody}>
          {step === 1 ? (
            <View>
              {uncheckedShoppingCount > 0 ? (
                <Pressable
                  style={[
                    styles.quickAddMissingBtn,
                    missingMatchedCount === 0 && styles.quickAddDoneBtn,
                  ]}
                  onPress={handleQuickAddMissingIngredients}
                  disabled={missingMatchedCount === 0}
                >
                  <MaterialCommunityIcons
                    name={missingMatchedCount > 0 ? 'lightning-bolt' : 'check-circle-outline'}
                    size={16}
                    color={missingMatchedCount > 0 ? COLORS.white : COLORS.successDark || COLORS.success}
                  />
                  <Text
                    style={[
                      styles.quickAddMissingText,
                      missingMatchedCount === 0 && styles.quickAddDoneText,
                    ]}
                  >
                    {missingMatchedCount > 0
                      ? `Thêm nhanh nguyên liệu còn thiếu (${missingMatchedCount} món)`
                      : 'Đã thêm đủ nguyên liệu từ giỏ đi chợ'}
                  </Text>
                </Pressable>
              ) : null}
              {unmatchedNames.length > 0 ? (
                <View style={styles.warnBanner}>
                  <Text style={styles.warnTitle}>Món chưa tự ghép được ({unmatchedNames.length}):</Text>
                  <Text style={styles.warnSub}>
                    {unmatchedNames.join(', ')} — Bạn có thể tìm và thêm ở danh sách sản phẩm bên dưới.
                  </Text>
                </View>
              ) : null}

              <Text style={styles.sectionTitle}>
                Sản phẩm đã chọn ({selectedProducts.length}) • Tạm tính: {formatCurrency(estimatedCartSubtotal)}
              </Text>
              {selectedProducts.length === 0 ? (
                <Text style={styles.emptyHint}>Chưa chọn sản phẩm nào. Hãy thêm từ danh sách Siêu Thị Việt bên dưới.</Text>
              ) : (
                selectedProducts.map((p) => (
                  <View key={p.product_id} style={styles.selectedRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.prodName}>{p.name}</Text>
                      <Text style={styles.prodMeta}>
                        {p.unit} • {formatCurrency(p.price)} • Kho: {p.stock}
                      </Text>
                    </View>
                    <View style={styles.qtyBox}>
                      <Pressable style={styles.qtyBtn} onPress={() => updateProductQty(p.product_id, -1)}>
                        <Text style={styles.qtyBtnText}>-</Text>
                      </Pressable>
                      <Text style={styles.qtyValue}>{p.quantity}</Text>
                      <Pressable style={styles.qtyBtn} onPress={() => updateProductQty(p.product_id, 1)}>
                        <Text style={styles.qtyBtnText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )}

              <AppButton
                title={`Tiếp tục (Đang chọn ${selectedProducts.length} nguyên liệu)`}
                onPress={() => {
                  if (selectedProducts.length === 0) {
                    Alert.alert('Chưa có sản phẩm', 'Vui lòng chọn ít nhất 1 sản phẩm trước khi tiếp tục.');
                    return;
                  }
                  setStep(2);
                }}
                fullWidth
                style={{ marginTop: 6, marginBottom: 14 }}
              />

              <Text style={styles.sectionTitle}>
                Danh sách sản phẩm Siêu Thị Việt ({filteredCatalogProducts.length})
              </Text>
              <View style={styles.searchRow}>
                <View style={{ flex: 1 }}>
                  <AppInput
                    placeholder="Tìm tên nguyên liệu (vd: thịt, cà chua, rau)..."
                    value={searchQuery}
                    onChangeText={(txt) => {
                      setSearchQuery(txt);
                      setVisibleCount(25);
                    }}
                    onSubmitEditing={handleSearchCatalog}
                  />
                </View>
                <Pressable style={styles.searchGoBtn} onPress={handleSearchCatalog}>
                  <Feather name="search" size={16} color={COLORS.white} />
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.catScroll}
                contentContainerStyle={styles.catScrollContent}
              >
                {CATEGORY_FILTERS.map((cat) => {
                  const active = selectedCategory === cat.key;
                  const count = categoryCounts[cat.key] || 0;
                  return (
                    <Pressable
                      key={cat.key}
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => {
                        setSelectedCategory(cat.key);
                        setVisibleCount(25);
                      }}
                    >
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                        {cat.label} ({count})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {loadingCatalog ? (
                <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 14 }} />
              ) : displayedCatalogProducts.length === 0 ? (
                <Text style={styles.emptyHint}>Không tìm thấy sản phẩm phù hợp.</Text>
              ) : (
                <>
                  {displayedCatalogProducts.map((prod) => {
                    const pickedQty = selectedQtyMap.get(prod.product_id) || 0;
                    return (
                      <View
                        key={prod.product_id}
                        style={[styles.catalogRow, pickedQty > 0 && styles.catalogRowPicked]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.prodName}>{prod.name}</Text>
                          <Text style={styles.prodMeta}>
                            [{prod.sku}] {prod.unit} • {formatCurrency(prod.price)} • Tồn: {prod.stock}
                          </Text>
                        </View>
                        {pickedQty > 0 ? (
                          <View style={styles.qtyBox}>
                            <Pressable
                              style={styles.qtyBtn}
                              onPress={() => updateProductQty(prod.product_id, -1)}
                            >
                              <Text style={styles.qtyBtnText}>-</Text>
                            </Pressable>
                            <Text style={styles.qtyValue}>{pickedQty}</Text>
                            <Pressable
                              style={styles.qtyBtn}
                              onPress={() => updateProductQty(prod.product_id, 1)}
                            >
                              <Text style={styles.qtyBtnText}>+</Text>
                            </Pressable>
                          </View>
                        ) : (
                          <Pressable style={styles.addProdBtn} onPress={() => addOrIncrementProduct(prod)}>
                            <Feather name="plus" size={16} color={COLORS.primaryDark} />
                            <Text style={styles.addProdText}>Thêm</Text>
                          </Pressable>
                        )}
                      </View>
                    );
                  })}

                  {visibleCount < filteredCatalogProducts.length ? (
                    <View style={{ paddingVertical: 12, alignItems: 'center' }}>
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    </View>
                  ) : null}
                </>
              )}
            </View>
          ) : (
            <View>
              <Pressable style={styles.backStepBtn} onPress={() => setStep(1)}>
                <Feather name="arrow-left" size={14} color={COLORS.primaryDark} />
                <Text style={styles.backStepText}>Quay lại chọn sản phẩm ({selectedProducts.length} món)</Text>
              </Pressable>

              <AppInput
                label="Tên người nhận"
                required
                placeholder="Nguyễn Văn A"
                value={recipientName}
                onChangeText={setRecipientName}
              />
              <AppInput
                label="Số điện thoại"
                required
                placeholder="0901234567"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />

              <Text style={styles.fieldLabel}>Khu vực giao hàng (GHN Staging) *</Text>
              <View style={styles.locRow}>
                <Pressable style={styles.locBtn} onPress={() => { setLocationSearch(''); setLocationPickerType('province'); }}>
                  <Text style={styles.locBtnText} numberOfLines={1}>
                    {selectedProvince ? selectedProvince.ProvinceName : 'Chọn Tỉnh/TP'}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.locBtn, !selectedProvince && styles.locBtnDisabled]}
                  onPress={() => {
                    if (!selectedProvince) return;
                    setLocationSearch('');
                    setLocationPickerType('district');
                  }}
                >
                  <Text style={styles.locBtnText} numberOfLines={1}>
                    {selectedDistrict ? selectedDistrict.DistrictName : 'Quận/Huyện'}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.locBtn, !selectedDistrict && styles.locBtnDisabled]}
                  onPress={() => {
                    if (!selectedDistrict) return;
                    setLocationSearch('');
                    setLocationPickerType('ward');
                  }}
                >
                  <Text style={styles.locBtnText} numberOfLines={1}>
                    {selectedWard ? selectedWard.WardName : 'Phường/Xã'}
                  </Text>
                </Pressable>
              </View>

              {locationPickerType ? (
                <View style={styles.locPickerBox}>
                  <AppInput
                    placeholder="Lọc nhanh..."
                    value={locationSearch}
                    onChangeText={setLocationSearch}
                  />
                  <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                    {filteredLocationOptions.map((opt, idx) => {
                      const label = opt.ProvinceName || opt.DistrictName || opt.WardName;
                      return (
                        <Pressable
                          key={`${locationPickerType}-${opt.ProvinceID || opt.DistrictID || opt.WardCode || 'loc'}-${idx}`}
                          style={styles.locOption}
                          onPress={() => {
                            if (locationPickerType === 'province') handleSelectProvince(opt);
                            else if (locationPickerType === 'district') handleSelectDistrict(opt);
                            else handleSelectWard(opt);
                          }}
                        >
                          <Text style={styles.locOptionText}>{label}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              <AppInput
                label="Số nhà, tên đường"
                required
                placeholder="120 Cầu Giấy"
                value={shippingAddress}
                onChangeText={setShippingAddress}
              />
              <AppInput
                label="Ghi chú cho siêu thị"
                placeholder="Chọn đồ tươi, giao trước 18h..."
                value={note}
                onChangeText={setNote}
              />

              <Pressable style={styles.saveAddrBtn} onPress={() => saveDefaultAddress(false)}>
                <Feather name="bookmark" size={14} color={COLORS.primaryDark} />
                <Text style={styles.saveAddrText}>Lưu thông tin này làm địa chỉ mặc định</Text>
              </Pressable>

              <View style={styles.quoteCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.quoteTitle}>Chi phí đơn hàng dự kiến</Text>
                  {loadingQuote ? <ActivityIndicator size="small" color={COLORS.primary} /> : null}
                </View>
                <View style={styles.quoteLine}>
                  <Text style={styles.quoteLbl}>Tiền hàng ({selectedProducts.length} món):</Text>
                  <Text style={styles.quoteVal}>
                    {formatCurrency(quoteData ? quoteData.estimated_subtotal : estimatedCartSubtotal)}
                  </Text>
                </View>
                <View style={styles.quoteLine}>
                  <Text style={styles.quoteLbl}>Phí vận chuyển GHN:</Text>
                  <Text style={styles.quoteVal}>
                    {quoteData ? formatCurrency(quoteData.ghn_shipping_fee) : (loadingQuote ? 'Đang tính...' : 'Chưa có')}
                  </Text>
                </View>
                {quoteData?.discount_amount > 0 ? (
                  <View style={styles.quoteLine}>
                    <Text style={styles.quoteLbl}>Giảm giá:</Text>
                    <Text style={styles.quoteVal}>-{formatCurrency(quoteData.discount_amount)}</Text>
                  </View>
                ) : null}
                <View style={[styles.quoteLine, styles.quoteTotalRow]}>
                  <Text style={styles.quoteTotalLbl}>Tổng dự kiến (COD):</Text>
                  <Text style={styles.quoteTotalVal}>
                    {formatCurrency(
                      quoteData
                        ? quoteData.estimated_total
                        : estimatedCartSubtotal
                    )}
                  </Text>
                </View>
              </View>

              <AppButton
                title="Xác nhận đặt đi chợ hộ"
                onPress={handlePlaceOrder}
                loading={submittingOrder}
                fullWidth
              />
            </View>
          )}
        </View>
      ) : (
        <View style={styles.scrollBody}>
          {isGuest ? (
            <View style={styles.guestBox}>
              <Text style={styles.emptyHint}>Đăng nhập để xem và theo dõi các đơn đi chợ hộ của bạn.</Text>
              <AppButton title="Đăng nhập ngay" onPress={() => { onClose?.(); onRequireLogin?.(); }} />
            </View>
          ) : selectedOrderDetail ? (
            <View>
              <Pressable style={styles.backStepBtn} onPress={() => setSelectedOrderDetail(null)}>
                <Feather name="arrow-left" size={14} color={COLORS.primaryDark} />
                <Text style={styles.backStepText}>Quay lại danh sách đơn</Text>
              </Pressable>

              <View style={styles.detailCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.orderCode}>{selectedOrderDetail.external_order_code}</Text>
                  <Pressable
                    style={styles.syncBtn}
                    onPress={() => handleOpenOrderDetail(selectedOrderDetail.grocery_order_id)}
                    disabled={syncingOrderId === selectedOrderDetail.grocery_order_id}
                  >
                    <Feather name="refresh-cw" size={13} color={COLORS.primaryDark} />
                    <Text style={styles.syncBtnText}>
                      {syncingOrderId === selectedOrderDetail.grocery_order_id ? 'Đang đồng bộ...' : 'Đồng bộ'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.orderMeta}>
                  Trạng thái: {STATUS_LABELS[selectedOrderDetail.status]?.label || selectedOrderDetail.status}
                </Text>
                <Text style={styles.orderMeta}>
                  Người nhận: {selectedOrderDetail.recipient_name} • {selectedOrderDetail.phone}
                </Text>
                <Text style={styles.orderMeta}>Địa chỉ: {selectedOrderDetail.shipping_address}</Text>
                <Text style={styles.orderMeta}>
                  Tổng tiền: {formatCurrency(selectedOrderDetail.total_amount)} (Ship:{' '}
                  {formatCurrency(selectedOrderDetail.actual_shipping_fee ?? selectedOrderDetail.estimated_shipping_fee)})
                </Text>
                {selectedOrderDetail.shipment?.ghn_order_code ? (
                  <View style={styles.ghnBadge}>
                    <Text style={styles.ghnBadgeText}>
                      Mã vận đơn GHN: {selectedOrderDetail.shipment.ghn_order_code} ({selectedOrderDetail.shipment.ghn_status || 'ready_to_pick'})
                    </Text>
                  </View>
                ) : null}

                {selectedOrderDetail.supermarket_order_id ? (
                  <AppButton
                    title="Xem hóa đơn điện tử"
                    size="sm"
                    variant="outline"
                    onPress={() => handleLoadInvoice(selectedOrderDetail.grocery_order_id)}
                    style={{ marginTop: 10 }}
                  />
                ) : null}
              </View>

              {invoiceData ? (
                <View style={styles.invoiceBox}>
                  <Text style={styles.sectionTitle}>Hóa đơn {invoiceData.invoice_code}</Text>
                  <Text style={styles.orderMeta}>
                    Trạng thái: {INVOICE_STATUS_LABELS[invoiceData.invoice_status] || invoiceData.invoice_status} • Thanh toán:{' '}
                    {PAYMENT_STATUS_LABELS[invoiceData.payment_status] || invoiceData.payment_status}
                  </Text>
                  <Text style={styles.orderMeta}>
                    Tiền hàng: {formatCurrency(invoiceData.subtotal)} • Ship GHN: {formatCurrency(invoiceData.shipping_fee)} • Tổng:{' '}
                    {formatCurrency(invoiceData.total_amount)}
                  </Text>
                </View>
              ) : null}

              <Text style={[styles.sectionTitle, { marginTop: 10 }]}>Lịch sử trạng thái ({orderEvents.length})</Text>
              {orderEvents.map((ev) => (
                <View key={ev.event_id} style={styles.eventRow}>
                  <Text style={styles.eventStatus}>
                    [{EVENT_SOURCE_LABELS[ev.source] || ev.source}] {STATUS_LABELS[ev.status]?.label || ev.status}
                  </Text>
                  <Text style={styles.eventNote}>{ev.note}</Text>
                  <Text style={styles.eventTime}>
                    {ev.created_at ? new Date(ev.created_at).toLocaleString('vi-VN') : '--'}
                  </Text>
                </View>
              ))}
            </View>
          ) : loadingOrders ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 20 }} />
          ) : orders.length === 0 ? (
            <Text style={styles.emptyHint}>Bạn chưa có đơn đi chợ hộ nào.</Text>
          ) : (
            orders.map((ord) => {
              const st = STATUS_LABELS[ord.status] || { label: ord.status, bg: '#f3f4f6', color: '#374151' };
              return (
                <Pressable
                  key={ord.grocery_order_id}
                  style={styles.orderCard}
                  onPress={() => handleOpenOrderDetail(ord.grocery_order_id)}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.orderCode}>{ord.external_order_code}</Text>
                    <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                      <Text style={[styles.statusPillText, { color: st.color }]}>{st.label}</Text>
                    </View>
                  </View>
                  <Text style={styles.orderMeta} numberOfLines={1}>
                    {ord.recipient_name} • {ord.shipping_address}
                  </Text>
                  <View style={styles.rowBetween}>
                    <Text style={styles.orderTotal}>{formatCurrency(ord.total_amount)}</Text>
                    <Text style={styles.orderLink}>
                      {ord.shipment?.ghn_order_code ? `GHN: ${ord.shipment.ghn_order_code}` : 'Bấm để đồng bộ →'}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      )}
    </AppModal>
  );
}

const styles = StyleSheet.create({
  tabBar: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  tabTextActive: { color: COLORS.white },
  scrollBody: { paddingBottom: 24 },
  quickAddMissingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.success,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  quickAddMissingText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  quickAddDoneBtn: {
    backgroundColor: COLORS.successSoft || '#dcfce7',
    borderWidth: 1,
    borderColor: COLORS.successBorder || '#86efac',
  },
  quickAddDoneText: {
    color: COLORS.successDark || COLORS.success,
  },
  warnBanner: {
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fcd34d',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  warnTitle: { fontSize: 12.5, fontWeight: '700', color: '#92400e' },
  warnSub: { fontSize: 12, color: '#78350f', marginTop: 2 },
  sectionTitle: {
    fontSize: 14,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: COLORS.textHeading,
    marginBottom: 8,
  },
  emptyHint: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginVertical: 16 },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  catalogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  catalogRowPicked: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  catScroll: { marginBottom: 10 },
  catScrollContent: { gap: 6, paddingRight: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  catChipText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  catChipTextActive: { color: COLORS.white, fontWeight: '700' },
  prodName: { fontSize: 13.5, fontWeight: '700', color: COLORS.textHeading },
  prodMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  qtyBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: { fontSize: 15, fontWeight: '700', color: COLORS.textHeading },
  qtyValue: { fontSize: 14, fontWeight: '700', minWidth: 18, textAlign: 'center' },
  searchRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  searchGoBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addProdBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  addProdText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  backStepBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  backStepText: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textHeading, marginBottom: 6 },
  locRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  locBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  locBtnDisabled: { opacity: 0.5 },
  locBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.textHeading },
  locPickerBox: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    padding: 8,
    marginBottom: 12,
  },
  locOption: { paddingVertical: 8, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  locOptionText: { fontSize: 13, color: COLORS.textBody },
  saveAddrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    marginBottom: 12,
  },
  saveAddrText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primaryDark },
  quoteCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 6,
  },
  quoteTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textHeading, marginBottom: 4 },
  quoteLine: { flexDirection: 'row', justifyContent: 'space-between' },
  quoteLbl: { fontSize: 13, color: COLORS.textSecondary },
  quoteVal: { fontSize: 13, fontWeight: '700', color: COLORS.textHeading },
  quoteTotalRow: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6, marginTop: 4 },
  quoteTotalLbl: { fontSize: 14, fontWeight: '700', color: COLORS.textHeading },
  quoteTotalVal: { fontSize: 15, fontWeight: '800', color: COLORS.primaryDark },
  guestBox: { alignItems: 'center', paddingVertical: 20, gap: 10 },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 4,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  orderCode: { fontSize: 14, fontWeight: '800', color: COLORS.textHeading },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  orderMeta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  orderTotal: { fontSize: 14, fontWeight: '800', color: COLORS.primaryDark },
  orderLink: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  detailCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  syncBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  ghnBadge: {
    backgroundColor: '#e0e7ff',
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
  },
  ghnBadgeText: { fontSize: 12.5, fontWeight: '700', color: '#3730a3' },
  invoiceBox: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
  },
  eventRow: {
    borderLeftWidth: 2,
    borderLeftColor: COLORS.primary,
    paddingLeft: 10,
    marginBottom: 8,
  },
  eventStatus: { fontSize: 12.5, fontWeight: '700', color: COLORS.textHeading },
  eventNote: { fontSize: 12, color: COLORS.textBody },
  eventTime: { fontSize: 11, color: COLORS.textMuted },
});
