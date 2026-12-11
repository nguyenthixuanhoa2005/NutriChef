'use strict';

const bcrypt = require('bcryptjs');
const axios = require('axios');
const { prisma } = require('../config/db');
const AppError = require('../errors/AppError');
const { issueTokenPair, verifyPassword } = require('../middlewares/auth');
const { sanitizeUser, getUserRoles, ensureUserRoleAssigned } = require('../services/authService');
const { LOGIN_EMAIL_REGEX, LOGIN_PASSWORD_POLICY_REGEX, requireBodyField } = require('../utils/recipeUtils');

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

    if (!LOGIN_PASSWORD_POLICY_REGEX.test(plainPassword)) {
        throw new AppError('Mật khẩu phải có ít nhất 6 ký tự, gồm 1 chữ hoa, 1 chữ số và 1 ký tự đặc biệt', 400);
    }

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

        if (!LOGIN_PASSWORD_POLICY_REGEX.test(plainPassword)) {
            return res.status(400).json({
                status: 'error',
                message: 'Mật khẩu phải có ít nhất 6 ký tự, gồm 1 chữ hoa, 1 chữ số và 1 ký tự đặc biệt',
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
                deleted_at: true,
            },
        });

        if (!user || user.deleted_at || user.status !== 'ACTIVE') {
            return res.status(401).json({
                status: 'error',
                message: 'Tài khoản không tồn tại hoặc đã bị khóa',
            });
        }

        const passwordValid = await verifyPassword(plainPassword, user.password_hash);
        if (!passwordValid) {
            return res.status(401).json({
                status: 'error',
                message: 'Sai email hoặc mật khẩu',
            });
        }

        const tokens = await issueTokenPair(user, req);

        const roles = await getUserRoles(user.user_id);
        return res.json({
            status: 'success',
            user: sanitizeUser(user, roles),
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

module.exports = { register, login, refresh, logout, socialGoogle, getMe };
