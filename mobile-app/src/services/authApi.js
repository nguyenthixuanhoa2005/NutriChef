import {
	authRequest,
	clearAuthTokens,
	getAuthTokens,
	request,
	setAuthTokens,
} from './client';

const defaultHeaders = {
	'Content-Type': 'application/json',
};

export const loginWithEmail = async ({ email, password, rememberLogin = false }) => {
	const data = await request('/api/auth/login', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ email, password }),
	});

	if (data?.accessToken) {
		await setAuthTokens({
			accessToken: data.accessToken,
			refreshToken: data.refreshToken,
			persist: rememberLogin,
		});
	}

	return data;
};

export const verifyLoginOtp = async ({ email, otp, rememberLogin = false }) => {
	const data = await request('/api/auth/verify-login-otp', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ email, otp }),
	});

	if (data?.accessToken) {
		await setAuthTokens({
			accessToken: data.accessToken,
			refreshToken: data.refreshToken,
			persist: rememberLogin,
		});
	}

	return data;
};

export const requestSecurityOtp = async (purpose = 'CHANGE_PASSWORD', extraPayload = {}) => {
	return authRequest('/api/auth/request-otp', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ purpose, ...extraPayload }),
	});
};

export const verifyCurrentPassword = async (currentPassword) => {
	return authRequest('/api/auth/verify-current-password', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ currentPassword }),
	});
};

export const changePassword = async ({ currentPassword, newPassword, otp }) => {
	return authRequest('/api/auth/change-password', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ currentPassword, newPassword, otp }),
	});
};

export const requestForgotPasswordOtp = async (email) => {
	return request('/api/auth/forgot-password/request-otp', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ email }),
	});
};

export const resetForgotPassword = async ({ email, otp, newPassword }) => {
	return request('/api/auth/forgot-password/reset', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ email, otp, newPassword }),
	});
};

export const setupTwoFactor = async () => {
	return authRequest('/api/auth/security/2fa/setup', {
		method: 'POST',
	});
};

export const toggleTwoFactor = async ({ enabled, otp }) => {
	return authRequest('/api/auth/security/2fa', {
		method: 'PATCH',
		headers: defaultHeaders,
		body: JSON.stringify({ enabled, otp }),
	});
};

export const fetchSecurityAlerts = async () => {
	return authRequest('/api/auth/security/alerts', {
		method: 'GET',
	});
};

export const fetchActiveSessions = async () => {
	const { refreshToken } = await getAuthTokens();
	return authRequest('/api/auth/sessions', {
		method: 'GET',
		headers: refreshToken ? { 'x-refresh-token': refreshToken } : {},
	});
};

export const revokeSession = async (tokenId) => {
	return authRequest(`/api/auth/sessions/${tokenId}`, {
		method: 'DELETE',
	});
};

export const revokeOtherSessions = async () => {
	const { refreshToken } = await getAuthTokens();
	return authRequest('/api/auth/sessions/revoke-others', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ currentRefreshToken: refreshToken || '' }),
	});
};

export const register = async ({ email, password, fullName }) => {
	const data = await request('/api/auth/register', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ email, password, fullName }),
	});

	return data;
};

export const fetchCurrentUser = async () => {
	const data = await authRequest('/api/auth/me', {
		method: 'GET',
	});

	return data?.user || null;
};

export const bootstrapAuthSession = async () => {
	const { accessToken, refreshToken } = await getAuthTokens();
	if (!accessToken && !refreshToken) {
		return null;
	}

	try {
		const user = await fetchCurrentUser();
		return user;
	} catch (error) {
		await clearAuthTokens();
		return null;
	}
};

export const loginWithGoogle = async ({ idToken, accessToken, rememberLogin = false }) => {
	const data = await request('/api/auth/social/google', {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ idToken, accessToken }),
	});

	if (data?.accessToken) {
		await setAuthTokens({
			accessToken: data.accessToken,
			refreshToken: data.refreshToken,
			persist: rememberLogin,
		});
	}

	return data;
};

export const checkLoginApprovalStatus = async ({ requestToken, rememberLogin = false }) => {
	const data = await request(`/api/auth/login-approvals/${encodeURIComponent(requestToken)}/status`, {
		method: 'GET',
	});

	if (data?.status === 'approved' && data?.accessToken) {
		await setAuthTokens({
			accessToken: data.accessToken,
			refreshToken: data.refreshToken,
			persist: rememberLogin,
		});
	}

	return data;
};

export const fetchPendingLoginApprovals = async () => {
	return authRequest('/api/auth/login-approvals/pending', {
		method: 'GET',
	});
};

export const respondLoginApproval = async ({ requestToken, action }) => {
	return authRequest(`/api/auth/login-approvals/${encodeURIComponent(requestToken)}/respond`, {
		method: 'POST',
		headers: defaultHeaders,
		body: JSON.stringify({ action }),
	});
};

export const logout = async () => {
	const { refreshToken } = await getAuthTokens();
	try {
		await request('/api/auth/logout', {
			method: 'POST',
			headers: defaultHeaders,
			body: JSON.stringify({ refreshToken }),
		});
	} finally {
		await clearAuthTokens();
	}
};
