import { authRequest, request } from './client';

const jsonHeaders = {
	'Content-Type': 'application/json',
};

export const fetchSupermarketProducts = async ({ q = '', type = '', common = '', sort = 'featured' } = {}) => {
	const params = new URLSearchParams();
	if (q) params.set('q', q);
	if (type) params.set('type', type);
	if (common) params.set('common', common);
	if (sort) params.set('sort', sort);
	const qs = params.toString();
	return request(`/api/grocery/products${qs ? `?${qs}` : ''}`, { method: 'GET' });
};

export const fetchGhnProvinces = async () => {
	return request('/api/grocery/locations/provinces', { method: 'GET' });
};

export const fetchGhnDistricts = async (provinceId) => {
	return request(`/api/grocery/locations/districts?provinceId=${encodeURIComponent(provinceId)}`, {
		method: 'GET',
	});
};

export const fetchGhnWards = async (districtId) => {
	return request(`/api/grocery/locations/wards?districtId=${encodeURIComponent(districtId)}`, {
		method: 'GET',
	});
};

export const quoteGroceryOrder = async ({ items, toDistrictId, toWardCode, promo_code = '' }) => {
	return request('/api/grocery/quote', {
		method: 'POST',
		headers: jsonHeaders,
		body: JSON.stringify({
			items,
			toDistrictId,
			toWardCode,
			promo_code,
		}),
	});
};

export const createGroceryOrder = async (payload) => {
	return authRequest('/api/grocery/orders', {
		method: 'POST',
		headers: jsonHeaders,
		body: JSON.stringify(payload),
	});
};

export const fetchGroceryOrders = async () => {
	return authRequest('/api/grocery/orders', { method: 'GET' });
};

export const fetchGroceryOrderDetail = async (orderId) => {
	return authRequest(`/api/grocery/orders/${orderId}`, { method: 'GET' });
};

export const fetchGroceryOrderInvoice = async (orderId) => {
	return authRequest(`/api/grocery/orders/${orderId}/invoice`, { method: 'GET' });
};
