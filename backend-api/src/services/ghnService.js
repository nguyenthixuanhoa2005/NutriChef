'use strict';

const axios = require('axios');
const AppError = require('../errors/AppError');

const getGhnConfig = () => ({
    baseUrl: String(process.env.GHN_BASE_URL || 'https://dev-online-gateway.ghn.vn').trim().replace(/\/+$/, ''),
    token: String(process.env.GHN_TOKEN || '').trim(),
    shopId: Number(process.env.GHN_SHOP_ID || 0),
    fromDistrictId: Number(process.env.GHN_FROM_DISTRICT_ID || 1444),
    fromWardCode: String(process.env.GHN_FROM_WARD_CODE || '1A0607').trim(),
    timeoutMs: Number(process.env.GROCERY_TIMEOUT_MS || 30000),
});

let cachedShopPickup = null;

const createGhnClient = ({ includeShopId = true } = {}) => {
    const cfg = getGhnConfig();
    if (!cfg.token || (includeShopId && !cfg.shopId)) {
        throw new AppError('Chưa cấu hình GHN_TOKEN hoặc GHN_SHOP_ID trong backend-api/.env.', 503);
    }
    const headers = {
        'Content-Type': 'application/json',
        Token: cfg.token,
    };
    if (includeShopId) {
        headers.ShopId = String(cfg.shopId);
    }
    return axios.create({
        baseURL: cfg.baseUrl,
        timeout: cfg.timeoutMs,
        headers,
    });
};

const wrapGhnError = (error, fallbackMessage) => {
    if (error instanceof AppError) return error;
    const data = error?.response?.data;
    const detail = data?.message || data?.code_message || error?.message || '';
    const status = Number(error?.response?.status);
    if (Number.isInteger(status) && status >= 400 && status < 500) {
        return new AppError(`${fallbackMessage}${detail ? `: ${detail}` : ''}`, status);
    }
    return new AppError(`${fallbackMessage}${detail ? `: ${detail}` : ''}`, 502);
};

const getProvinces = async () => {
    try {
        const res = await createGhnClient({ includeShopId: false }).get('/shiip/public-api/master-data/province');
        return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch (error) {
        throw wrapGhnError(error, 'Không thể tải danh sách Tỉnh/Thành từ GHN');
    }
};

const getDistricts = async (provinceId) => {
    try {
        const res = await createGhnClient({ includeShopId: false }).post('/shiip/public-api/master-data/district', {
            province_id: Number(provinceId),
        });
        return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch (error) {
        throw wrapGhnError(error, 'Không thể tải danh sách Quận/Huyện từ GHN');
    }
};

const getWards = async (districtId) => {
    try {
        const res = await createGhnClient({ includeShopId: false }).post('/shiip/public-api/master-data/ward', {
            district_id: Number(districtId),
        });
        return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch (error) {
        throw wrapGhnError(error, 'Không thể tải danh sách Phường/Xã từ GHN');
    }
};

const getShopPickupInfo = async () => {
    const cfg = getGhnConfig();
    if (cachedShopPickup && cachedShopPickup.shopId === cfg.shopId) {
        return cachedShopPickup;
    }

    try {
        const res = await createGhnClient().post('/shiip/public-api/v2/shop/all', {
            offset: 0,
            limit: 50,
            client_phone: '',
        });
        const shops = Array.isArray(res.data?.data?.shops) ? res.data.data.shops : [];
        const matched = shops.find((s) => Number(s._id) === cfg.shopId) || shops[0];
        if (matched && matched.district_id && matched.ward_code) {
            cachedShopPickup = {
                shopId: cfg.shopId,
                districtId: Number(matched.district_id),
                wardCode: String(matched.ward_code),
                name: matched.name || 'Siêu Thị Việt',
                phone: matched.phone || '19006868',
                address: matched.address || '123 Nguyễn Trãi, Thanh Xuân, Hà Nội',
            };
            return cachedShopPickup;
        }
    } catch (_) {
        // Fallback to configured env defaults
    }

    cachedShopPickup = {
        shopId: cfg.shopId,
        districtId: cfg.fromDistrictId,
        wardCode: cfg.fromWardCode,
        name: 'Siêu Thị Việt',
        phone: '19006868',
        address: '123 Nguyễn Trãi, Thanh Xuân, Hà Nội',
    };
    return cachedShopPickup;
};

const calculateShippingFee = async ({
    toDistrictId,
    toWardCode,
    weightGrams = 1000,
    insuranceValue = 0,
}) => {
    try {
        const client = createGhnClient();
        const pickup = await getShopPickupInfo();

        const feeRes = await client.post('/shiip/public-api/v2/shipping-order/fee', {
            from_district_id: pickup.districtId,
            from_ward_code: pickup.wardCode,
            to_district_id: Number(toDistrictId),
            to_ward_code: String(toWardCode),
            service_type_id: 2,
            weight: Math.max(100, Number(weightGrams) || 1000),
            length: 25,
            width: 20,
            height: 15,
            insurance_value: Math.max(0, Math.round(Number(insuranceValue) || 0)),
        });

        let leadtime = null;
        try {
            const leadRes = await client.post('/shiip/public-api/v2/shipping-order/leadtime', {
                from_district_id: pickup.districtId,
                from_ward_code: pickup.wardCode,
                to_district_id: Number(toDistrictId),
                to_ward_code: String(toWardCode),
                service_id: 53320,
            });
            leadtime = leadRes.data?.data?.leadtime || null;
        } catch (_) {
            // Leadtime is optional
        }

        const feeData = feeRes.data?.data || {};
        return {
            totalFee: Number(feeData.total || 0),
            serviceFee: Number(feeData.service_fee || 0),
            insuranceFee: Number(feeData.insurance_fee || 0),
            leadtime,
        };
    } catch (error) {
        throw wrapGhnError(error, 'Không thể tính phí vận chuyển GHN');
    }
};

const createShippingOrder = async ({
    externalOrderCode,
    recipientName,
    phone,
    shippingAddress,
    toDistrictId,
    toWardCode,
    items = [],
    codAmount = 0,
    note = '',
    weightGrams = 1000,
}) => {
    try {
        const client = createGhnClient();
        const pickup = await getShopPickupInfo();

        const ghnItems = (Array.isArray(items) ? items : []).map((it) => ({
            name: String(it.product_name || it.name || 'Nguyên liệu').slice(0, 100),
            code: String(it.sku || it.product_id || ''),
            quantity: Math.max(1, Number(it.quantity || 1)),
            price: Math.max(0, Math.round(Number(it.unit_price || it.price || 0))),
            weight: 300,
        }));

        const res = await client.post('/shiip/public-api/v2/shipping-order/create', {
            payment_type_id: 2,
            note: String(note || 'Đơn đi chợ hộ NutriChef - Siêu Thị Việt').slice(0, 500),
            required_note: 'CHOTHUHANG',
            from_name: pickup.name,
            from_phone: pickup.phone,
            from_address: pickup.address,
            from_ward_code: pickup.wardCode,
            from_district_id: pickup.districtId,
            client_order_code: String(externalOrderCode || ''),
            to_name: String(recipientName).trim(),
            to_phone: String(phone).trim(),
            to_address: String(shippingAddress).trim(),
            to_ward_code: String(toWardCode).trim(),
            to_district_id: Number(toDistrictId),
            cod_amount: Math.max(0, Math.round(Number(codAmount) || 0)),
            content: 'Thực phẩm / nguyên liệu nấu ăn NutriChef',
            weight: Math.max(100, Number(weightGrams) || 1000),
            length: 25,
            width: 20,
            height: 15,
            service_type_id: 2,
            items: ghnItems,
        });

        const data = res.data?.data || {};
        return {
            orderCode: data.order_code,
            totalFee: Number(data.total_fee || 0),
            expectedDeliveryTime: data.expected_delivery_time ? new Date(data.expected_delivery_time) : null,
            raw: data,
        };
    } catch (error) {
        throw wrapGhnError(error, 'Không thể tạo vận đơn GHN');
    }
};

const getOrderDetail = async (ghnOrderCode) => {
    try {
        const res = await createGhnClient().post('/shiip/public-api/v2/shipping-order/detail', {
            order_code: String(ghnOrderCode),
        });
        return res.data?.data || null;
    } catch (error) {
        throw wrapGhnError(error, 'Không thể tra cứu vận đơn GHN');
    }
};

const mapGhnStatusToOrderStatus = (ghnStatus) => {
    const s = String(ghnStatus || '').trim().toLowerCase();
    if (!s) return null;
    if (['ready_to_pick', 'picking', 'money_collect_picking'].includes(s)) {
        return 'DISPATCHED_TO_CARRIER';
    }
    if (['picked', 'storing', 'transporting', 'sorting', 'delivering', 'money_collect_delivering'].includes(s)) {
        return 'SHIPPING';
    }
    if (s === 'delivered') {
        return 'COMPLETED';
    }
    if (s === 'cancel') {
        return 'CANCELLED';
    }
    if ([
        'delivery_fail',
        'waiting_to_return',
        'return',
        'return_transporting',
        'return_sorting',
        'returning',
        'return_fail',
        'returned',
        'exception',
        'damage',
        'lost',
    ].includes(s)) {
        return 'DELIVERY_FAILED';
    }
    return null;
};

module.exports = {
    getGhnConfig,
    getProvinces,
    getDistricts,
    getWards,
    getShopPickupInfo,
    calculateShippingFee,
    createShippingOrder,
    getOrderDetail,
    mapGhnStatusToOrderStatus,
};
