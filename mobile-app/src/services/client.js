import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

const CLIENT_DEVICE_NAME = `${Platform.OS.toUpperCase()} (${Constants.deviceName || 'Mobile App'})`.slice(0, 100);
const DEVICE_ID_STORAGE_KEY = 'auth.deviceId';
const PRIVATE_IP_CACHE_TTL_MS = 2000;
let memoryDeviceId = null;
let cachedPrivateIp = null;
let cachedPrivateIpAt = 0;
let privateIpInFlight = null;
let cachedExpoNetworkModule;
let networkListenerAttached = false;

const getExpoNetworkModule = () => {
	if (cachedExpoNetworkModule !== undefined) {
		return cachedExpoNetworkModule;
	}
	try {
		cachedExpoNetworkModule = requireOptionalNativeModule('ExpoNetwork') || null;
		if (!cachedExpoNetworkModule) {
			// Fallback to package export if optional native lookup returned null.
			const pkg = require('expo-network');
			if (pkg?.getIpAddressAsync) {
				cachedExpoNetworkModule = pkg;
			}
		}
	} catch (_) {
		cachedExpoNetworkModule = null;
	}
	return cachedExpoNetworkModule;
};

const isPrivateDeviceIp = (ip) => {
	const clean = String(ip || '').replace(/^::ffff:/i, '').trim();
	if (!clean || clean === '0.0.0.0' || clean === '::') return false;
	if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') return true;
	if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
	if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
	if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
	if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
	if (/^192\.0\.0\.\d{1,3}$/.test(clean)) return true;
	if (/^(fc|fd)[0-9a-f]{2}:/i.test(clean) || /^fe80:/i.test(clean)) return true;
	return false;
};

const getDevicePrivateIp = async () => {
	if (Platform.OS === 'web') {
		return null;
	}

	const expoNetwork = getExpoNetworkModule();
	if (!expoNetwork?.getIpAddressAsync) {
		return null;
	}

	if (!networkListenerAttached && typeof expoNetwork.addListener === 'function') {
		networkListenerAttached = true;
		try {
			expoNetwork.addListener('onNetworkStateChanged', () => {
				cachedPrivateIp = null;
				cachedPrivateIpAt = 0;
			});
		} catch (_) {
			// Ignore listener registration failures on unsupported platforms.
		}
	}

	const now = Date.now();
	if (cachedPrivateIp && now - cachedPrivateIpAt < PRIVATE_IP_CACHE_TTL_MS) {
		return cachedPrivateIp;
	}

	if (!privateIpInFlight) {
		privateIpInFlight = Promise.resolve()
			.then(() => expoNetwork.getIpAddressAsync())
			.then((ip) => {
				const clean = String(ip || '').trim().slice(0, 50);
				if (isPrivateDeviceIp(clean)) {
					cachedPrivateIp = clean;
					cachedPrivateIpAt = Date.now();
					return clean;
				}
				return null;
			})
			.catch(() => null)
			.finally(() => {
				privateIpInFlight = null;
			});
	}

	return privateIpInFlight;
};

const getOrCreateDeviceId = async () => {
	if (memoryDeviceId) {
		return memoryDeviceId;
	}
	try {
		const stored = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
		if (stored) {
			memoryDeviceId = stored;
			return memoryDeviceId;
		}
		const generated = `${Platform.OS}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
		await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
		memoryDeviceId = generated;
		return memoryDeviceId;
	} catch (_) {
		if (!memoryDeviceId) {
			memoryDeviceId = `${Platform.OS}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
		}
		return memoryDeviceId;
	}
};

const buildClientDeviceHeaders = async () => {
	const [deviceId, privateIp] = await Promise.all([
		getOrCreateDeviceId(),
		getDevicePrivateIp(),
	]);
	return {
		'x-device-name': CLIENT_DEVICE_NAME,
		'x-device-id': deviceId,
		...(privateIp ? { 'x-private-ip': privateIp } : {}),
	};
};

const API_PORT = '3000';
//Tự lấy IP LAN của máy chạy Expo Go để kết nối đến backend khi đang ở chế độ development, tránh lỗi kết nối đến localhost hoặc IP không đúng
const resolveExpoHost = () => {
	const hostUri =
		Constants.expoConfig?.hostUri ||
		Constants.expoGoConfig?.debuggerHost ||
		Constants.manifest2?.extra?.expoClient?.hostUri ||
		'';

	if (!hostUri) {
		return '';
	}

	return String(hostUri).split(':')[0];
};

const configBaseUrl = 'https://nutrichef-0lpm.onrender.com';
const resolvedExpoHost = resolveExpoHost();
// In Expo Go dev mode, Metro's host shares the computer running the API.
// For production/EAS Update/EAS Build (__DEV__ === false), always use the deployed backend URL.
const expoHostBaseUrl = __DEV__ && resolvedExpoHost ? `http://${resolvedExpoHost}:${API_PORT}` : '';
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || expoHostBaseUrl || configBaseUrl).replace(/\/$/, '');

const ACCESS_TOKEN_KEY = 'auth.accessToken';
const REFRESH_TOKEN_KEY = 'auth.refreshToken';

let memoryAccessToken = null;
let memoryRefreshToken = null;
let refreshInFlight = null;
let persistAuthSession = true;
const authExpiredListeners = new Set();

export const onAuthSessionExpired = (listener) => {
	if (typeof listener !== 'function') {
		return () => {};
	}
	authExpiredListeners.add(listener);
	return () => {
		authExpiredListeners.delete(listener);
	};
};

const notifyAuthSessionExpired = () => {
	authExpiredListeners.forEach((listener) => {
		try {
			listener();
		} catch {
			// Ignore listener errors during session cleanup.
		}
	});
};

const decodeBase64Url = (input) => {
	const normalized = String(input || '').replace(/-/g, '+').replace(/_/g, '/');
	const padLength = (4 - (normalized.length % 4)) % 4;
	const padded = normalized + '='.repeat(padLength);
	const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
	let bytes = [];

	for (let i = 0; i < padded.length; i += 4) {
		const c1 = alphabet.indexOf(padded[i]);
		const c2 = alphabet.indexOf(padded[i + 1]);
		const c3 = padded[i + 2] === '=' ? -1 : alphabet.indexOf(padded[i + 2]);
		const c4 = padded[i + 3] === '=' ? -1 : alphabet.indexOf(padded[i + 3]);

		if (c1 < 0 || c2 < 0) {
			return null;
		}

		const triplet = (c1 << 18) | (c2 << 12) | ((c3 >= 0 ? c3 : 0) << 6) | (c4 >= 0 ? c4 : 0);
		bytes.push((triplet >> 16) & 0xff);
		if (c3 >= 0) bytes.push((triplet >> 8) & 0xff);
		if (c4 >= 0) bytes.push(triplet & 0xff);
	}

	let output = '';
	for (let i = 0; i < bytes.length; i += 1) {
		output += String.fromCharCode(bytes[i]);
	}
	return output;
};

const isJwtExpiredOrExpiringSoon = (token, bufferMs = 10000) => {
	if (!token || typeof token !== 'string') {
		return true;
	}

	const parts = token.split('.');
	if (parts.length !== 3) {
		return false;
	}

	try {
		const rawJson = decodeBase64Url(parts[1]);
		if (!rawJson) {
			return false;
		}
		const payload = JSON.parse(rawJson);
		if (typeof payload?.exp !== 'number') {
			return false;
		}
		return payload.exp * 1000 <= Date.now() + bufferMs;
	} catch {
		return false;
	}
};

const createUnauthorizedError = () => {
	const error = new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
	error.status = 401;
	return error;
};

const readStoredTokens = async () => {
	if (memoryAccessToken && memoryRefreshToken) {
		return { accessToken: memoryAccessToken, refreshToken: memoryRefreshToken };
	}

	const [accessToken, refreshToken] = await Promise.all([
		AsyncStorage.getItem(ACCESS_TOKEN_KEY),
		AsyncStorage.getItem(REFRESH_TOKEN_KEY),
	]);

	memoryAccessToken = accessToken;
	memoryRefreshToken = refreshToken;
	return { accessToken, refreshToken };
};

export const setAuthTokens = async ({ accessToken, refreshToken, persist = true }) => {
	persistAuthSession = Boolean(persist);
	memoryAccessToken = accessToken || null;
	memoryRefreshToken = refreshToken || null;

	if (!persistAuthSession) {
		await Promise.all([
			AsyncStorage.removeItem(ACCESS_TOKEN_KEY),
			AsyncStorage.removeItem(REFRESH_TOKEN_KEY),
		]);
		return;
	}

	const tasks = [];
	if (accessToken) {
		tasks.push(AsyncStorage.setItem(ACCESS_TOKEN_KEY, accessToken));
	} else {
		tasks.push(AsyncStorage.removeItem(ACCESS_TOKEN_KEY));
	}

	if (refreshToken) {
		tasks.push(AsyncStorage.setItem(REFRESH_TOKEN_KEY, refreshToken));
	} else {
		tasks.push(AsyncStorage.removeItem(REFRESH_TOKEN_KEY));
	}

	await Promise.all(tasks);
};

export const clearAuthTokens = async () => {
	memoryAccessToken = null;
	memoryRefreshToken = null;
	persistAuthSession = true;
	await Promise.all([
		AsyncStorage.removeItem(ACCESS_TOKEN_KEY),
		AsyncStorage.removeItem(REFRESH_TOKEN_KEY),
	]);
};

export const getAuthTokens = async () => readStoredTokens();

const parseResponse = async (response) => {
	const text = await response.text();
	let data;
	try {
		data = text ? JSON.parse(text) : null;
	} catch (e) {
		const snippet = text ? text.slice(0, 160) : '(empty)';
		console.error('Lỗi phân giải JSON từ Server:', {
			status: response.status,
			contentType: response.headers?.get?.('content-type') || 'unknown',
			url: response.url || 'unknown',
			body: snippet,
		});
		const error = new Error('Hệ thống đang bận, vui lòng thử lại sau.');
		error.status = response.status;
		throw error;
	}

	if (!response.ok) {
		const rawMessage = data?.message || data?.error || '';
		const safeMessage = getFriendlyErrorMessage(
			{ message: rawMessage, status: response.status },
			response.status === 401
				? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
				: 'Không thể thực hiện yêu cầu lúc này. Vui lòng thử lại sau.'
		);
		const error = new Error(safeMessage);
		error.status = response.status;
		error.data = data;
		throw error;
	}

	return data;
};

const withNetworkHint = (error) => {
	const message = String(error?.message || '').toLowerCase();
	if (
		message.includes('network request failed') ||
		message.includes('failed to fetch') ||
		message.includes('timeout')
	) {
		const wrapped = new Error('Không thể kết nối mạng. Vui lòng kiểm tra Wi-Fi hoặc 4G và thử lại.');
		wrapped.cause = error;
		return wrapped;
	}

	return error;
};

const doRefreshToken = async () => {
	const { refreshToken } = await readStoredTokens();
	if (!refreshToken) {
		throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
	}

	const deviceHeaders = await buildClientDeviceHeaders();
	let response;
	try {
		response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				'ngrok-skip-browser-warning': 'true',
				...deviceHeaders,
			},
			body: JSON.stringify({ refreshToken }),
		});
	} catch (error) {
		throw withNetworkHint(error);
	}

	const data = await parseResponse(response);
	await setAuthTokens({
		accessToken: data.accessToken,
		refreshToken: data.refreshToken,
		persist: persistAuthSession,
	});

	return data;
};

const refreshIfNeeded = async () => {
	if (!refreshInFlight) {
		refreshInFlight = doRefreshToken()
			.catch(async (error) => {
				await clearAuthTokens();
				notifyAuthSessionExpired();
				throw error;
			})
			.finally(() => {
				refreshInFlight = null;
			});
	}

	return refreshInFlight;
};

const sendFormDataXhr = (url, method, formData, headers = {}) =>
	new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		xhr.open(method || 'POST', url);

		Object.entries(headers || {}).forEach(([key, value]) => {
			const lower = String(key).toLowerCase();
			if (value !== undefined && value !== null && lower !== 'content-type' && lower !== 'accept') {
				xhr.setRequestHeader(key, String(value));
			}
		});

		xhr.timeout = 45000;

		xhr.onload = () => {
			const responseText = xhr.responseText || '';
			const status = xhr.status || 0;
			resolve({
				ok: status >= 200 && status < 300,
				status,
				text: async () => responseText,
			});
		};

		xhr.onerror = () => {
			reject(new Error('Network request failed'));
		};

		xhr.ontimeout = () => {
			reject(new Error('Upload timeout'));
		};

		xhr.send(formData);
	});

export const uploadFormData = async (path, formData, options = {}) => {
	const deviceHeaders = await buildClientDeviceHeaders();
	const headers = {
		'ngrok-skip-browser-warning': 'true',
		...deviceHeaders,
		...(options.headers || {}),
	};

	let response;
	try {
		response = await sendFormDataXhr(`${API_BASE_URL}${path}`, options.method || 'POST', formData, headers);
	} catch (error) {
		throw withNetworkHint(error);
	}

	const rawText = await response.text();
	let data = {};
	try {
		data = rawText ? JSON.parse(rawText) : {};
	} catch (_) {
		throw new Error('Hệ thống đang bận, vui lòng thử lại sau.');
	}

	if (!response.ok) {
		const safeMessage = getFriendlyErrorMessage(
			{ message: data?.error || data?.message || '', status: response.status },
			'Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau.'
		);
		data = { ...data, error: safeMessage, message: safeMessage };
	}

	return {
		ok: response.ok,
		status: response.status,
		data,
		rawText,
	};
};

export const request = async (path, options = {}) => {
	const isFormData = options.body instanceof FormData;
	const deviceHeaders = await buildClientDeviceHeaders();
	let response;
	try {
		if (isFormData) {
			response = await sendFormDataXhr(`${API_BASE_URL}${path}`, options.method || 'POST', options.body, {
				'ngrok-skip-browser-warning': 'true',
				...deviceHeaders,
				...(options.headers || {}),
			});
		} else {
			response = await fetch(`${API_BASE_URL}${path}`, {
				...options,
				headers: {
					Accept: 'application/json',
					'ngrok-skip-browser-warning': 'true',
					...deviceHeaders,
					...(options.headers || {}),
				},
			});
		}
	} catch (error) {
		throw withNetworkHint(error);
	}

	return parseResponse(response);
};

export const authRequest = async (path, options = {}) => {
	const { accessToken, refreshToken } = await readStoredTokens();

	if (!accessToken && !refreshToken) {
		throw createUnauthorizedError();
	}

	let tokenToUse = accessToken;
	if (!tokenToUse || isJwtExpiredOrExpiringSoon(tokenToUse)) {
		if (!refreshToken) {
			await clearAuthTokens();
			notifyAuthSessionExpired();
			throw createUnauthorizedError();
		}
		const refreshed = await refreshIfNeeded();
		tokenToUse = refreshed?.accessToken || null;
	}

	if (!tokenToUse) {
		throw createUnauthorizedError();
	}

	// Kiểm tra nếu body là FormData (không thể retry sau khi gửi)
	const isFormData = options.body instanceof FormData;

	const doCall = async (token) => {
		const deviceHeaders = await buildClientDeviceHeaders();
		const headers = { 
			'ngrok-skip-browser-warning': 'true',
			...deviceHeaders,
			...(options.headers || {}) 
		};

		if (token) {
			headers.Authorization = `Bearer ${token}`;
		}

		let response;
		try {
			if (isFormData) {
				delete headers['Content-Type'];
				delete headers['content-type'];
				delete headers.Accept;
				delete headers.accept;
				response = await sendFormDataXhr(`${API_BASE_URL}${path}`, options.method || 'POST', options.body, headers);
			} else {
				headers.Accept = 'application/json';
				response = await fetch(`${API_BASE_URL}${path}`, {
					...options,
					headers,
				});
			}
		} catch (error) {
			throw withNetworkHint(error);
		}

		return response;
	};

	let response = await doCall(tokenToUse);
	if (response.status !== 401) {
		return parseResponse(response);
	}

	// FormData không thể retry vì stream đã bị tiêu thụ
	// Trả về lỗi 401 thay vì cố refresh token
	if (isFormData) {
		return parseResponse(response);
	}

	const refreshed = await refreshIfNeeded();
	response = await doCall(refreshed.accessToken);
	return parseResponse(response);
};
