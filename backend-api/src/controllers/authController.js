'use strict';

const bcrypt = require('bcryptjs');
const axios = require('axios');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { prisma } = require('../config/db');
const AppError = require('../errors/AppError');
const { issueTokenPair, verifyPassword } = require('../middlewares/auth');
const { sanitizeUser, getUserRoles, ensureUserRoleAssigned } = require('../services/authService');
const { ensureAuthSecurityReady } = require('../services/dbSetupService');
const { sendOtpEmail } = require('../services/emailService');
const {
    getClientIp,
    extractDeviceName,
    detectLoginAnomaly,
    getUserSecurityAlerts,
} = require('../services/securityService');
const { LOGIN_EMAIL_REGEX, validateStrongPassword, requireBodyField } = require('../utils/recipeUtils');

const MAX_FAILED_LOGIN_ATTEMPTS = 10;
const WARNING_THRESHOLD = 5;
const OTP_EXPIRES_MS = 5 * 60 * 1000;

const isBcryptHash = (hash) => {
    const str = String(hash || '');
    return str.startsWith('$2a$') || str.startsWith('$2b$');
};

const recordLoginHistory = async ({ userId = null, email = null, req, isSuccess = false, failureReason = null }) => {
    try {
        await prisma.login_history.create({
            data: {
                user_id: userId ? Number(userId) : null,
                email: email ? String(email).slice(0, 100) : null,
                ip_address: getClientIp(req),
                device_info: extractDeviceName(req).slice(0, 150),
                is_success: Boolean(isSuccess),
                failure_reason: failureReason ? String(failureReason).slice(0, 255) : null,
            },
        });
    } catch (e) {
        console.error('Failed to record login history:', e.message);
    }
};

const createOtpForUser = async (userId, purpose) => {
    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await bcrypt.hash(otpCode, 8);
    const expiresAt = new Date(Date.now() + OTP_EXPIRES_MS);

    await prisma.otp_verification.updateMany({
        where: { user_id: Number(userId), purpose, is_used: false },
        data: { is_used: true },
    });

    await prisma.otp_verification.create({
        data: {
            user_id: Number(userId),
            purpose,
            code_hash: codeHash,
            expires_at: expiresAt,
            attempts: 0,
            is_used: false,
        },
    });

    return { otpCode, expiresInSeconds: Math.floor(OTP_EXPIRES_MS / 1000) };
};

const verifyOtpForUser = async (userId, purpose, otpInput) => {
    const normalizedOtp = String(otpInput || '').trim();
    if (!/^\d{6}$/.test(normalizedOtp)) {
        throw new AppError('Mã OTP phải gồm đúng 6 chữ số.', 400);
    }

    const row = await prisma.otp_verification.findFirst({
        where: {
            user_id: Number(userId),
            purpose,
            is_used: false,
            expires_at: { gt: new Date() },
        },
        orderBy: { created_at: 'desc' },
    });

    if (!row) {
        throw new AppError('Mã OTP không tồn tại hoặc đã hết hạn. Vui lòng gửi lại mã mới.', 400);
    }

    if ((row.attempts || 0) >= 5) {
        throw new AppError('Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu mã mới.', 400);
    }

    const matches = await bcrypt.compare(normalizedOtp, row.code_hash);
    if (!matches) {
        await prisma.otp_verification.update({
            where: { otp_id: row.otp_id },
            data: { attempts: (row.attempts || 0) + 1 },
        });
        throw new AppError('Mã OTP không chính xác.', 400);
    }

    await prisma.otp_verification.update({
        where: { otp_id: row.otp_id },
        data: { is_used: true },
    });
};

const verifyTotpCode = (secret, token) => {
    const normalized = String(token || '').trim();
    if (!/^\d{6}$/.test(normalized)) {
        throw new AppError('Mã xác thực Google Authenticator phải gồm đúng 6 chữ số.', 400);
    }
    if (!secret) {
        throw new AppError('Tài khoản chưa thiết lập khóa Google Authenticator. Vui lòng quét lại mã QR.', 400);
    }
    const isValid = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token: normalized,
        window: 1,
    });
    if (!isValid) {
        throw new AppError('Mã Google Authenticator không chính xác hoặc đã hết hạn.', 400);
    }
};

// POST /api/auth/register
const register = async (req, res) => {
    const { email, password, fullName } = req.body || {};

    if (!email || !password || !fullName) {
        throw new AppError('Vui lòng điền đủ Họ tên, Email và Mật khẩu', 400);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const plainPassword = String(password);

    if (!LOGIN_EMAIL_REGEX.test(normalizedEmail)) {
        throw new AppError('Email không hợp lệ', 400);
    }

    const pwCheck = validateStrongPassword(plainPassword);
    if (!pwCheck.valid) {
        throw new AppError(pwCheck.message, 400);
    }

    await ensureAuthSecurityReady();

    try {
        const newUserId = await prisma.$transaction(async (tx) => {
            // 1. Kiểm tra email tồn tại
            const existing = await tx.app_user.findFirst({
                where: {
                    email: { equals: normalizedEmail, mode: 'insensitive' },
                },
                select: { user_id: true },
            });
            if (existing) {
                throw new AppError('Email đã được sử dụng', 400);
            }

            // 2. Mã hóa mật khẩu
            const hashedPassword = await bcrypt.hash(plainPassword, 10);

            // 3. Tạo User và lấy ID thực tế vừa được sinh ra
            const createdUser = await tx.app_user.create({
                data: {
                    email: normalizedEmail,
                    password_hash: hashedPassword,
                    full_name: fullName,
                    status: 'ACTIVE',
                    password_updated_at: new Date(),
                    failed_login_attempts: 0,
                    two_factor_enabled: false,
                },
                select: { user_id: true },
            });

            // 4. Lấy Role ID cho 'USER'
            let roleRecord = await tx.role.findFirst({
                where: {
                    role_name: { equals: 'USER', mode: 'insensitive' },
                },
                select: { role_id: true },
            });

            if (!roleRecord) {
                roleRecord = await tx.role.create({
                    data: { role_name: 'USER' },
                    select: { role_id: true },
                });
            }

            // 5. Gán Role dựa trên ID vừa lấy được
            await tx.user_role.createMany({
                data: [
                    {
                        user_id: createdUser.user_id,
                        role_id: roleRecord.role_id,
                    },
                ],
                skipDuplicates: true,
            });

            return createdUser.user_id;
        });

        res.status(201).json({
            status: 'success',
            message: 'Đăng ký tài khoản thành công',
            user: {
                userId: newUserId,
                email: normalizedEmail,
                fullName: fullName,
            },
        });
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }
        if (error.code === 'P2002' || error.code === '23505') {
            throw new AppError('Email này đã được đăng ký. Vui lòng dùng email khác.', 400);
        }
        console.error('❌ Lỗi đăng ký:', error);
        throw new AppError('Không thể đăng ký tài khoản lúc này. Vui lòng thử lại sau.', 500);
    }
};

// POST /api/auth/login
const login = async (req, res) => {
    try {
        await ensureAuthSecurityReady();

        const { email, password } = req.body || {};

        requireBodyField(email, 'Email và mật khẩu là bắt buộc');
        requireBodyField(password, 'Email và mật khẩu là bắt buộc');

        const normalizedEmail = String(email).trim().toLowerCase();
        const plainPassword = String(password);

        if (!LOGIN_EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({
                status: 'error',
                message: 'Email không hợp lệ',
            });
        }

        const user = await prisma.app_user.findFirst({
            where: {
                email: { equals: normalizedEmail, mode: 'insensitive' },
            },
            select: {
                user_id: true,
                email: true,
                password_hash: true,
                full_name: true,
                avatar_url: true,
                status: true,
                equipped_title: true,
                failed_login_attempts: true,
                locked_reason: true,
                password_updated_at: true,
                create_at: true,
                two_factor_enabled: true,
                two_factor_secret: true,
                deleted_at: true,
            },
        });

        if (!user || user.deleted_at) {
            await recordLoginHistory({
                userId: null,
                email: normalizedEmail,
                req,
                isSuccess: false,
                failureReason: 'Tài khoản không tồn tại',
            });
            return res.status(401).json({
                status: 'error',
                message: 'Sai email hoặc mật khẩu',
            });
        }

        if (user.status === 'BLOCKED') {
            await recordLoginHistory({
                userId: user.user_id,
                email: normalizedEmail,
                req,
                isSuccess: false,
                failureReason: 'Cố đăng nhập vào tài khoản đang bị khóa',
            });
            return res.status(423).json({
                status: 'error',
                accountLocked: true,
                message: user.locked_reason || 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên để mở khóa.',
            });
        }

        if (user.status !== 'ACTIVE') {
            return res.status(401).json({
                status: 'error',
                message: 'Tài khoản hiện không hoạt động',
            });
        }

        const passwordValid = await verifyPassword(plainPassword, user.password_hash);
        if (!passwordValid) {
            const nextAttempts = (user.failed_login_attempts || 0) + 1;
            const remaining = Math.max(0, MAX_FAILED_LOGIN_ATTEMPTS - nextAttempts);

            if (nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
                await prisma.app_user.update({
                    where: { user_id: user.user_id },
                    data: {
                        failed_login_attempts: nextAttempts,
                        last_failed_login_at: new Date(),
                        status: 'BLOCKED',
                        locked_at: new Date(),
                        locked_reason: 'Đăng nhập sai mật khẩu quá 10 lần liên tiếp',
                    },
                });
                await prisma.refresh_token.updateMany({
                    where: { user_id: user.user_id, is_revoked: false },
                    data: { is_revoked: true },
                });
                await recordLoginHistory({
                    userId: user.user_id,
                    email: normalizedEmail,
                    req,
                    isSuccess: false,
                    failureReason: 'Sai mật khẩu lần 10 - Tự động khóa tài khoản',
                });
                return res.status(423).json({
                    status: 'error',
                    accountLocked: true,
                    failedAttempts: nextAttempts,
                    remainingAttempts: 0,
                    message: 'Bạn đã nhập sai mật khẩu 10 lần liên tiếp. Tài khoản đã bị khóa! Vui lòng liên hệ quản trị viên để mở khóa.',
                });
            }

            await prisma.app_user.update({
                where: { user_id: user.user_id },
                data: {
                    failed_login_attempts: nextAttempts,
                    last_failed_login_at: new Date(),
                },
            });
            await recordLoginHistory({
                userId: user.user_id,
                email: normalizedEmail,
                req,
                isSuccess: false,
                failureReason: `Sai mật khẩu (lần ${nextAttempts}/${MAX_FAILED_LOGIN_ATTEMPTS})`,
            });

            const warnText = nextAttempts >= WARNING_THRESHOLD
                ? ` Cảnh báo: Bạn còn ${remaining} lần thử trước khi tài khoản bị khóa!`
                : '';

            return res.status(401).json({
                status: 'error',
                failedAttempts: nextAttempts,
                remainingAttempts: remaining,
                message: `Sai email hoặc mật khẩu.${warnText}`,
            });
        }

        // Auto-hash legacy plaintext password on successful login
        const updateData = {};
        if (!isBcryptHash(user.password_hash)) {
            updateData.password_hash = await bcrypt.hash(plainPassword, 10);
            updateData.password_updated_at = new Date();
            user.password_updated_at = updateData.password_updated_at;
        }
        if ((user.failed_login_attempts || 0) > 0) {
            updateData.failed_login_attempts = 0;
            updateData.last_failed_login_at = null;
        }
        if (Object.keys(updateData).length > 0) {
            await prisma.app_user.update({
                where: { user_id: user.user_id },
                data: updateData,
            });
        }

        // O2Auth / 2FA check if enabled
        if (user.two_factor_enabled) {
            if (user.two_factor_secret) {
                await recordLoginHistory({
                    userId: user.user_id,
                    email: normalizedEmail,
                    req,
                    isSuccess: true,
                    failureReason: 'Chờ xác thực O2Auth (Google Authenticator)',
                });
                return res.json({
                    status: 'otp_required',
                    requiresOtp: true,
                    twoFactorMethod: 'totp',
                    email: user.email,
                    message: 'Tài khoản đang bật xác thực 2 bước (Google Authenticator). Vui lòng mở Google Authenticator và nhập mã 6 số.',
                });
            }

            const { otpCode, expiresInSeconds } = await createOtpForUser(user.user_id, 'LOGIN_2FA');
            await sendOtpEmail({
                to: user.email,
                otpCode,
                purpose: 'LOGIN_2FA',
                fullName: user.full_name,
            });
            await recordLoginHistory({
                userId: user.user_id,
                email: normalizedEmail,
                req,
                isSuccess: true,
                failureReason: 'Chờ xác thực OTP Email 2FA',
            });
            return res.json({
                status: 'otp_required',
                requiresOtp: true,
                twoFactorMethod: 'email',
                email: user.email,
                expiresInSeconds,
                message: `Tài khoản đang bật xác thực 2 bước. Mã OTP 6 số đã được gửi tới email ${user.email}.`,
            });
        }

        const anomaly = await detectLoginAnomaly({
            userId: user.user_id,
            ipAddress: getClientIp(req),
            deviceInfo: extractDeviceName(req),
        });

        await recordLoginHistory({
            userId: user.user_id,
            email: normalizedEmail,
            req,
            isSuccess: true,
            failureReason: null,
        });

        const tokens = await issueTokenPair(user, req);
        const roles = await getUserRoles(user.user_id);
        return res.json({
            status: 'success',
            user: sanitizeUser(user, roles),
            ...(anomaly.isAnomalous ? { securityAlert: anomaly.alertMessage } : {}),
            ...tokens,
        });
    } catch (error) {
        if (error instanceof AppError) {
            return res.status(error.statusCode || 400).json({
                status: 'error',
                message: error.message,
                ...(error.details ? { details: error.details } : {}),
            });
        }

        console.error('❌ Lỗi login:', error.message);
        return res.status(500).json({
            status: 'error',
            message: 'Lỗi server khi đăng nhập',
        });
    }
};

// POST /api/auth/refresh
const refresh = async (req, res) => {
    try {
        const jwt = require('jsonwebtoken');
        const { REFRESH_TOKEN_SECRET } = require('../middlewares/auth');
        const { refreshToken } = req.body || {};
        if (!refreshToken) {
            return res.status(400).json({
                status: 'error',
                message: 'Thiếu refresh token',
            });
        }

        let payload;
        try {
            payload = jwt.verify(refreshToken, REFRESH_TOKEN_SECRET);
        } catch (error) {
            return res.status(401).json({
                status: 'error',
                message: 'Refresh token không hợp lệ hoặc đã hết hạn',
            });
        }

        if (payload.tokenType !== 'refresh' || !payload.sub) {
            return res.status(401).json({
                status: 'error',
                message: 'Refresh token không hợp lệ',
            });
        }

        const tokenRow = await prisma.refresh_token.findFirst({
            where: { token: refreshToken },
            select: {
                token_id: true,
                user_id: true,
                is_revoked: true,
                expired_at: true,
            },
        });

        if (!tokenRow || tokenRow.is_revoked || new Date(tokenRow.expired_at) <= new Date()) {
            return res.status(401).json({
                status: 'error',
                message: 'Refresh token đã bị thu hồi hoặc hết hạn',
            });
        }

        if (Number(tokenRow.user_id) !== Number(payload.sub)) {
            return res.status(401).json({
                status: 'error',
                message: 'Refresh token không khớp người dùng',
            });
        }

        const userId = Number(payload.sub);
        const user = Number.isInteger(userId) && userId > 0
            ? await prisma.app_user.findUnique({
                  where: { user_id: userId },
                  select: {
                      user_id: true,
                      email: true,
                      password_hash: true,
                      full_name: true,
                      avatar_url: true,
                      status: true,
                      equipped_title: true,
                      two_factor_enabled: true,
                      password_updated_at: true,
                      create_at: true,
                      deleted_at: true,
                  },
              })
            : null;

        if (!user || user.status !== 'ACTIVE' || user.deleted_at) {
            return res.status(401).json({
                status: 'error',
                message: 'Tài khoản không hợp lệ',
            });
        }

        await prisma.refresh_token.update({
            where: { token_id: tokenRow.token_id },
            data: { is_revoked: true },
        });

        const tokens = await issueTokenPair(user, req);
        const roles = await getUserRoles(user.user_id);
        return res.json({
            status: 'success',
            user: sanitizeUser(user, roles),
            ...tokens,
        });
    } catch (error) {
        console.error('❌ Lỗi refresh token:', error.message);
        return res.status(500).json({
            status: 'error',
            message: 'Lỗi server khi refresh token',
        });
    }
};

// POST /api/auth/logout
const logout = async (req, res) => {
    try {
        const { refreshToken } = req.body || {};
        if (refreshToken) {
            await prisma.refresh_token.updateMany({
                where: { token: refreshToken },
                data: { is_revoked: true },
            });
        }

        return res.json({
            status: 'success',
            message: 'Đăng xuất thành công',
        });
    } catch (error) {
        console.error('❌ Lỗi logout:', error.message);
        return res.status(500).json({
            status: 'error',
            message: 'Lỗi server khi đăng xuất',
        });
    }
};

// POST /api/auth/social/google
const socialGoogle = async (req, res) => {
    try {
        const { idToken, accessToken } = req.body || {};

        const verifyGoogleToken = async ({ googleIdToken, googleAccessToken }) => {
            const tokenInfoParams = googleIdToken
                ? { id_token: googleIdToken }
                : { access_token: googleAccessToken };

            const response = await axios.get('https://oauth2.googleapis.com/tokeninfo', {
                params: tokenInfoParams,
                timeout: 8000,
            });

            const payload = response.data || {};
            const emailVerified = String(payload.email_verified).toLowerCase() === 'true';
            if (!payload.email || !emailVerified) {
                throw new Error('Google token hợp lệ nhưng email chưa xác thực');
            }

            return {
                email: payload.email,
                fullName: payload.name || null,
                avatarUrl: payload.picture || null,
            };
        };

        if (!idToken && !accessToken) {
            return res.status(400).json({
                status: 'error',
                message: 'Thiếu token từ Google',
            });
        }

        let socialProfile;
        try {
            socialProfile = await verifyGoogleToken({
                googleIdToken: idToken,
                googleAccessToken: accessToken,
            });
        } catch (error) {
            return res.status(401).json({
                status: 'error',
                message: 'Google token không hợp lệ hoặc đã hết hạn',
            });
        }

        const normalizedEmail = String(socialProfile.email).trim().toLowerCase();
        const provider = 'google';
        let user = await prisma.app_user.findFirst({
            where: {
                email: { equals: normalizedEmail, mode: 'insensitive' },
            },
            select: {
                user_id: true,
                email: true,
                password_hash: true,
                full_name: true,
                avatar_url: true,
                status: true,
                equipped_title: true,
                deleted_at: true,
            },
        });

        if (!user) {
            return res.status(404).json({
                status: 'error',
                code: 'SOCIAL_ACCOUNT_NOT_REGISTERED',
                message: 'Tài khoản chưa tồn tại. Vui lòng đăng ký tài khoản',
            });
        }

        const updateData = {};
        if (socialProfile.fullName !== null && socialProfile.fullName !== undefined) {
            updateData.full_name = socialProfile.fullName;
        }
        if (socialProfile.avatarUrl !== null && socialProfile.avatarUrl !== undefined) {
            updateData.avatar_url = socialProfile.avatarUrl;
        }

        if (Object.keys(updateData).length > 0) {
            user = await prisma.app_user.update({
                where: { user_id: user.user_id },
                data: updateData,
                select: {
                    user_id: true,
                    email: true,
                    password_hash: true,
                    full_name: true,
                    avatar_url: true,
                    status: true,
                    equipped_title: true,
                    deleted_at: true,
                },
            });
        }

        await ensureUserRoleAssigned(user.user_id, 'USER');

        if (user.status !== 'ACTIVE' || user.deleted_at) {
            return res.status(401).json({
                status: 'error',
                message: 'Tài khoản đã bị khóa',
            });
        }

        const tokens = await issueTokenPair(user, req);
        const roles = await getUserRoles(user.user_id);
        return res.json({
            status: 'success',
            provider,
            user: sanitizeUser(user, roles),
            ...tokens,
        });
    } catch (error) {
        console.error('❌ Lỗi social login google:', error.message);
        return res.status(500).json({
            status: 'error',
            message: 'Lỗi server khi đăng nhập google',
        });
    }
};

// GET /api/auth/me
const getMe = async (req, res) => {
    try {
        const roles = await getUserRoles(req.authUser.user_id);

        // Lấy thông tin gói Premium hiện tại (nếu có)
        const activePremium = await prisma.user_premium_history.findFirst({
            where: {
                user_id: req.authUser.user_id,
                end_date: { gt: new Date() },
            },
            include: {
                premium_plan: {
                    select: { plan_name: true },
                },
            },
            orderBy: { end_date: 'desc' },
        });

        const user = sanitizeUser(req.authUser, roles);
        if (activePremium) {
            user.premium = {
                planName: activePremium.premium_plan?.plan_name || null,
                expiryDate: activePremium.end_date,
            };
        }

        return res.json({
            status: 'success',
            user: user,
        });
    } catch (error) {
        console.error('❌ Lỗi lấy thông tin phiên:', error.message);
        return res.status(500).json({
            status: 'error',
            message: 'Lỗi server khi lấy thông tin tài khoản',
        });
    }
};

// POST /api/auth/verify-login-otp
const verifyLoginOtp = async (req, res) => {
    await ensureAuthSecurityReady();
    const { email, otp } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !otp) {
        throw new AppError('Vui lòng nhập email và mã OTP.', 400);
    }

    const user = await prisma.app_user.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        select: {
            user_id: true,
            email: true,
            full_name: true,
            avatar_url: true,
            status: true,
            equipped_title: true,
            two_factor_enabled: true,
            two_factor_secret: true,
            password_updated_at: true,
            create_at: true,
            deleted_at: true,
        },
    });

    if (!user || user.deleted_at || user.status !== 'ACTIVE') {
        throw new AppError('Tài khoản không tồn tại hoặc đã bị khóa.', 401);
    }

    if (user.two_factor_secret) {
        verifyTotpCode(user.two_factor_secret, otp);
    } else {
        await verifyOtpForUser(user.user_id, 'LOGIN_2FA', otp);
    }
    const anomaly = await detectLoginAnomaly({
        userId: user.user_id,
        ipAddress: getClientIp(req),
        deviceInfo: extractDeviceName(req),
    });
    await recordLoginHistory({
        userId: user.user_id,
        email: normalizedEmail,
        req,
        isSuccess: true,
        failureReason: null,
    });

    const tokens = await issueTokenPair(user, req);
    const roles = await getUserRoles(user.user_id);
    return res.json({
        status: 'success',
        user: sanitizeUser(user, roles),
        ...(anomaly.isAnomalous ? { securityAlert: anomaly.alertMessage } : {}),
        ...tokens,
    });
};

// POST /api/auth/request-otp
const requestOtp = async (req, res) => {
    await ensureAuthSecurityReady();
    const purpose = String(req.body?.purpose || 'CHANGE_PASSWORD').trim().toUpperCase();
    const allowedPurposes = ['CHANGE_PASSWORD', 'ENABLE_2FA', 'DISABLE_2FA'];
    if (!allowedPurposes.includes(purpose)) {
        throw new AppError('Mục đích OTP không hợp lệ.', 400);
    }

    if (purpose === 'CHANGE_PASSWORD') {
        const { currentPassword, newPassword } = req.body || {};
        if (!currentPassword) {
            throw new AppError('Vui lòng nhập mật khẩu hiện tại trước khi lấy mã OTP.', 400);
        }
        const validCurrent = await verifyPassword(String(currentPassword), req.authUser.password_hash);
        if (!validCurrent) {
            throw new AppError('Mật khẩu hiện tại không đúng.', 400);
        }
        if (!newPassword) {
            throw new AppError('Vui lòng nhập mật khẩu mới trước khi lấy mã OTP.', 400);
        }
        if (String(currentPassword) === String(newPassword)) {
            throw new AppError('Mật khẩu mới phải khác mật khẩu hiện tại.', 400);
        }
        const pwCheck = validateStrongPassword(String(newPassword));
        if (!pwCheck.valid) {
            throw new AppError(pwCheck.message, 400);
        }
    }

    const { otpCode, expiresInSeconds } = await createOtpForUser(req.authUser.user_id, purpose);
    await sendOtpEmail({
        to: req.authUser.email,
        otpCode,
        purpose,
        fullName: req.authUser.full_name,
    });
    return res.json({
        status: 'success',
        purpose,
        expiresInSeconds,
        message: `Đã gửi mã OTP xác thực đến email ${req.authUser.email} (hiệu lực 5 phút).`,
    });
};

// POST /api/auth/verify-current-password
const verifyCurrentPassword = async (req, res) => {
    await ensureAuthSecurityReady();
    const { currentPassword } = req.body || {};
    if (!currentPassword) {
        throw new AppError('Vui lòng nhập mật khẩu hiện tại.', 400);
    }
    const validCurrent = await verifyPassword(String(currentPassword), req.authUser.password_hash);
    if (!validCurrent) {
        throw new AppError('Mật khẩu hiện tại không đúng.', 400);
    }
    return res.json({
        status: 'success',
        valid: true,
    });
};

// POST /api/auth/change-password
const changePassword = async (req, res) => {
    await ensureAuthSecurityReady();
    const { currentPassword, newPassword, otp } = req.body || {};

    if (!currentPassword) {
        throw new AppError('Vui lòng nhập mật khẩu hiện tại.', 400);
    }

    const validCurrent = await verifyPassword(String(currentPassword), req.authUser.password_hash);
    if (!validCurrent) {
        throw new AppError('Mật khẩu hiện tại không đúng.', 400);
    }

    if (!newPassword) {
        throw new AppError('Vui lòng nhập mật khẩu mới.', 400);
    }

    if (String(currentPassword) === String(newPassword)) {
        throw new AppError('Mật khẩu mới phải khác mật khẩu hiện tại.', 400);
    }

    const pwCheck = validateStrongPassword(String(newPassword));
    if (!pwCheck.valid) {
        throw new AppError(pwCheck.message, 400);
    }

    if (!otp) {
        throw new AppError('Vui lòng nhập mã OTP xác thực.', 400);
    }

    await verifyOtpForUser(req.authUser.user_id, 'CHANGE_PASSWORD', otp);

    const hashedPassword = await bcrypt.hash(String(newPassword), 10);
    const now = new Date();
    await prisma.app_user.update({
        where: { user_id: req.authUser.user_id },
        data: {
            password_hash: hashedPassword,
            password_updated_at: now,
        },
    });

    return res.json({
        status: 'success',
        message: 'Đổi mật khẩu thành công!',
        passwordUpdatedAt: now,
    });
};

// POST /api/auth/forgot-password/request-otp
const forgotPasswordRequestOtp = async (req, res) => {
    await ensureAuthSecurityReady();
    const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!LOGIN_EMAIL_REGEX.test(normalizedEmail)) {
        throw new AppError('Vui lòng nhập email hợp lệ.', 400);
    }

    const user = await prisma.app_user.findFirst({
        where: {
            email: { equals: normalizedEmail, mode: 'insensitive' },
            deleted_at: null,
        },
        select: {
            user_id: true,
            email: true,
            full_name: true,
            status: true,
        },
    });

    if (!user) {
        throw new AppError('Email này chưa được đăng ký tài khoản.', 404);
    }
    if (user.status === 'BLOCKED') {
        throw new AppError('Tài khoản này đang bị khóa. Vui lòng liên hệ quản trị viên để mở khóa.', 423);
    }
    if (user.status !== 'ACTIVE') {
        throw new AppError('Tài khoản hiện không hoạt động.', 400);
    }

    const { otpCode, expiresInSeconds } = await createOtpForUser(user.user_id, 'FORGOT_PASSWORD');
    await sendOtpEmail({
        to: user.email,
        otpCode,
        purpose: 'FORGOT_PASSWORD',
        fullName: user.full_name,
    });

    return res.json({
        status: 'success',
        email: user.email,
        expiresInSeconds,
        message: `Đã gửi mã OTP xác thực tới email ${user.email} (hiệu lực 5 phút).`,
    });
};

// POST /api/auth/forgot-password/reset
const forgotPasswordReset = async (req, res) => {
    await ensureAuthSecurityReady();
    const { email, otp, newPassword } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!LOGIN_EMAIL_REGEX.test(normalizedEmail)) {
        throw new AppError('Vui lòng nhập email hợp lệ.', 400);
    }

    const user = await prisma.app_user.findFirst({
        where: {
            email: { equals: normalizedEmail, mode: 'insensitive' },
            deleted_at: null,
        },
        select: {
            user_id: true,
            email: true,
            status: true,
        },
    });

    if (!user) {
        throw new AppError('Email này chưa được đăng ký tài khoản.', 404);
    }
    if (user.status !== 'ACTIVE') {
        throw new AppError('Tài khoản hiện không hoạt động hoặc đang bị khóa.', 403);
    }

    if (!newPassword) {
        throw new AppError('Vui lòng nhập mật khẩu mới.', 400);
    }
    const pwCheck = validateStrongPassword(String(newPassword));
    if (!pwCheck.valid) {
        throw new AppError(pwCheck.message, 400);
    }

    if (!otp) {
        throw new AppError('Vui lòng nhập mã OTP xác thực.', 400);
    }
    await verifyOtpForUser(user.user_id, 'FORGOT_PASSWORD', otp);

    const hashedPassword = await bcrypt.hash(String(newPassword), 10);
    const now = new Date();
    await prisma.$transaction([
        prisma.app_user.update({
            where: { user_id: user.user_id },
            data: {
                password_hash: hashedPassword,
                password_updated_at: now,
                failed_login_attempts: 0,
                last_failed_login_at: null,
            },
        }),
        prisma.refresh_token.updateMany({
            where: { user_id: user.user_id, is_revoked: false },
            data: { is_revoked: true },
        }),
    ]);

    return res.json({
        status: 'success',
        message: 'Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.',
    });
};

// POST /api/auth/security/2fa/setup
const setupTwoFactor = async (req, res) => {
    await ensureAuthSecurityReady();
    const secret = speakeasy.generateSecret({
        name: `AppGoiY (${req.authUser.email})`,
        issuer: 'AppGoiY',
        length: 20,
    });

    await prisma.app_user.update({
        where: { user_id: req.authUser.user_id },
        data: { two_factor_temp_secret: secret.base32 },
    });

    const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);
    return res.json({
        status: 'success',
        qrCodeDataUrl,
        manualEntryKey: secret.base32,
        otpauthUrl: secret.otpauth_url,
        message: 'Quét mã QR bằng Google Authenticator, sau đó nhập mã 6 số để bật xác thực 2 bước.',
    });
};

// PATCH /api/auth/security/2fa
const toggleTwoFactor = async (req, res) => {
    await ensureAuthSecurityReady();
    const enabled = Boolean(req.body?.enabled);
    const otp = req.body?.otp;

    if (!otp) {
        throw new AppError('Vui lòng nhập mã 6 số từ Google Authenticator để xác nhận.', 400);
    }

    let nextSecret = req.authUser.two_factor_secret || null;
    if (enabled) {
        const tempSecret = req.authUser.two_factor_temp_secret;
        verifyTotpCode(tempSecret, otp);
        nextSecret = tempSecret;
    } else if (req.authUser.two_factor_secret) {
        verifyTotpCode(req.authUser.two_factor_secret, otp);
        nextSecret = null;
    } else {
        await verifyOtpForUser(req.authUser.user_id, 'DISABLE_2FA', otp);
        nextSecret = null;
    }

    const updated = await prisma.app_user.update({
        where: { user_id: req.authUser.user_id },
        data: {
            two_factor_enabled: enabled,
            two_factor_secret: nextSecret,
            two_factor_temp_secret: null,
        },
        select: {
            user_id: true,
            email: true,
            full_name: true,
            avatar_url: true,
            status: true,
            equipped_title: true,
            two_factor_enabled: true,
            password_updated_at: true,
            create_at: true,
        },
    });

    const roles = await getUserRoles(req.authUser.user_id);
    return res.json({
        status: 'success',
        message: enabled ? 'Đã bật xác thực 2 bước (Google Authenticator).' : 'Đã tắt xác thực 2 bước.',
        user: sanitizeUser(updated, roles),
    });
};

// GET /api/auth/sessions
const getActiveSessions = async (req, res) => {
    const currentRefreshToken = String(req.headers['x-refresh-token'] || req.query?.currentRefreshToken || '').trim();
    const rows = await prisma.refresh_token.findMany({
        where: {
            user_id: req.authUser.user_id,
            is_revoked: false,
            expired_at: { gt: new Date() },
        },
        orderBy: { create_at: 'desc' },
        select: {
            token_id: true,
            token: true,
            device_info: true,
            ip_address: true,
            create_at: true,
            expired_at: true,
        },
    });

    const sessions = rows.map((row) => ({
        tokenId: row.token_id,
        deviceInfo: row.device_info || 'Thiết bị không xác định',
        ipAddress: row.ip_address || '--',
        createdAt: row.create_at,
        expiresAt: row.expired_at,
        isCurrent: Boolean(
            (req.authSessionId && row.token_id === req.authSessionId) ||
            (currentRefreshToken && row.token === currentRefreshToken)
        ),
    }));

    return res.json({
        status: 'success',
        sessions,
    });
};

// DELETE /api/auth/sessions/:tokenId
const revokeSession = async (req, res) => {
    const tokenId = Number(req.params.tokenId);
    if (!Number.isInteger(tokenId) || tokenId <= 0) {
        throw new AppError('ID phiên đăng nhập không hợp lệ.', 400);
    }

    const updated = await prisma.refresh_token.updateMany({
        where: {
            token_id: tokenId,
            user_id: req.authUser.user_id,
            is_revoked: false,
        },
        data: { is_revoked: true },
    });

    if (updated.count === 0) {
        throw new AppError('Phiên đăng nhập không tồn tại hoặc đã bị thu hồi.', 404);
    }

    return res.json({
        status: 'success',
        message: 'Đã đăng xuất thiết bị này thành công.',
    });
};

// POST /api/auth/sessions/revoke-others
const revokeOtherSessions = async (req, res) => {
    const currentRefreshToken = String(req.body?.currentRefreshToken || req.headers['x-refresh-token'] || '').trim();
    const excludeClause = req.authSessionId
        ? { NOT: { token_id: req.authSessionId } }
        : currentRefreshToken
            ? { NOT: { token: currentRefreshToken } }
            : {};
    const whereClause = {
        user_id: req.authUser.user_id,
        is_revoked: false,
        ...excludeClause,
    };

    const result = await prisma.refresh_token.updateMany({
        where: whereClause,
        data: { is_revoked: true },
    });

    return res.json({
        status: 'success',
        revokedCount: result.count,
        message: `Đã đăng xuất ${result.count} thiết bị khác.`,
    });
};

// GET /api/auth/security/alerts
const getSecurityAlerts = async (req, res) => {
    await ensureAuthSecurityReady();
    const data = await getUserSecurityAlerts(req.authUser.user_id);
    return res.json({
        status: 'success',
        ...data,
    });
};

module.exports = {
    register,
    login,
    verifyLoginOtp,
    requestOtp,
    verifyCurrentPassword,
    changePassword,
    forgotPasswordRequestOtp,
    forgotPasswordReset,
    setupTwoFactor,
    toggleTwoFactor,
    getActiveSessions,
    revokeSession,
    revokeOtherSessions,
    getSecurityAlerts,
    refresh,
    logout,
    socialGoogle,
    getMe,
};
