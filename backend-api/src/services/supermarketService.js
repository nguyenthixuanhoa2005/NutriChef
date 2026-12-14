'use strict';

const axios = require('axios');
const AppError = require('../errors/AppError');

const getBaseUrl = () => String(process.env.SIEUTHIVIET_BASE_URL || 'http://127.0.0.1:8000').trim().replace(/\/+$/, '');
const getTimeoutMs = () => Number(process.env.GROCERY_TIMEOUT_MS || 30000);

const createClient = () => axios.create({
    baseURL: getBaseUrl(),
    timeout: getTimeoutMs(),
    headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
    },
});

const wrapUpstreamError = (error, fallbackMessage) => {
    if (error instanceof AppError) return error;
    const status = Number(error?.response?.status);
    const data = error?.response?.data;
    const detail = data?.message || data?.error || data?.detail || error?.message || '';
    if (Number.isInteger(status) && status >= 400 && status < 500) {
        return new AppError(detail || fallbackMessage, status);
    }
    return new AppError(
        `${fallbackMessage}${detail ? `: ${detail}` : ''}`,
        502
    );
};

const getProducts = async ({ q = '', type = '', common = '', sort = 'featured' } = {}) => {
    try {
        const params = {};
        if (q) params.q = String(q).trim();
        if (type) params.type = String(type).trim().toUpperCase();
        if (common) params.common = String(common);
        if (sort) params.sort = String(sort);

        const res = await createClient().get('/api/products', { params });
        return Array.isArray(res.data?.products) ? res.data.products : [];
    } catch (error) {
        throw wrapUpstreamError(error, 'Không thể tải danh sách sản phẩm từ Siêu Thị Việt');
    }
};

const getQuote = async ({ items, distance_km = 3.5, promo_code = '' }) => {
    try {
        const res = await createClient().post('/api/partner/quote', {
            items,
            distance_km: Number(distance_km) || 3.5,
            promo_code: String(promo_code || ''),
        });
        return res.data?.quote || res.data || null;
    } catch (error) {
        throw wrapUpstreamError(error, 'Không thể tính báo giá từ Siêu Thị Việt');
    }
};

const createPartnerOrder = async (payload) => {
    try {
        const res = await createClient().post('/api/partner/orders', {
            source: 'NUTRICHEF',
            ...payload,
        });
        return res.data;
    } catch (error) {
        throw wrapUpstreamError(error, 'Không thể tạo đơn hàng sang Siêu Thị Việt');
    }
};

const getPartnerOrder = async (orderId) => {
    try {
        const res = await createClient().get(`/api/partner/orders/${orderId}`);
        return res.data?.order || null;
    } catch (error) {
        throw wrapUpstreamError(error, 'Không thể đồng bộ trạng thái đơn từ Siêu Thị Việt');
    }
};

const updatePartnerShipping = async (orderId, payload) => {
    try {
        const res = await createClient().put(`/api/partner/orders/${orderId}/shipping`, payload);
        return res.data?.order || null;
    } catch (error) {
        throw wrapUpstreamError(error, 'Không thể cập nhật thông tin vận chuyển về Siêu Thị Việt');
    }
};

const getPartnerInvoice = async (orderId) => {
    try {
        const res = await createClient().get(`/api/partner/orders/${orderId}/invoice`);
        return res.data?.invoice || null;
    } catch (error) {
        throw wrapUpstreamError(error, 'Không thể lấy hóa đơn từ Siêu Thị Việt');
    }
};

module.exports = {
    getProducts,
    getQuote,
    createPartnerOrder,
    getPartnerOrder,
    updatePartnerShipping,
    getPartnerInvoice,
};
