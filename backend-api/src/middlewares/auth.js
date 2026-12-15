'use strict';

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { prisma } = require('../config/db');

const ACCESS_TOKEN_SECRET = String(process.env.JWT_ACCESS_SECRET || '').trim();
const REFRESH_TOKEN_SECRET = String(process.env.JWT_REFRESH_SECRET || '').trim();
const ACCESS_TOKEN_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_TOKEN_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '30d';

const toMs = (expiresIn) => {
    const value = String(expiresIn).trim();
    const match = /^(\d+)([smhd])$/.exec(value);
    if (!match) {
        return 30 * 24 * 60 * 60 * 1000;
    }

    const amount = Number(match[1]);
    const unit = match[2];
    const factors = {
        s: 1000,
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
    };

    return amount * factors[unit];
};

const refreshTokenExpiresMs = toMs(REFRESH_TOKEN_EXPIRES_IN);

// --- TOKEN HELPERS ---
const getBearerToken = (req) => {
    const authHeader = String(req.headers.authorization || '');
    if (!authHeader.startsWith('Bearer ')) {
        return null;
    }

    return authHeader.slice('Bearer '.length).trim() || null;
};

const buildTokenPayload = (user, sessionId = null) => ({
    sub: user.user_id,
    email: user.email,
    fullName: user.full_name,
    ...(sessionId ? { sid: sessionId } : {}),
});

const issueAccessToken = (user, sessionId = null) => jwt.sign(buildTokenPayload(user, sessionId), ACCESS_TOKEN_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
});

const issueRefreshToken = (user) => jwt.sign(
    {
        sub: user.user_id,
        tokenType: 'refresh',
    },
    REFRESH_TOKEN_SECRET,
    {
        expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    }
);

const { getPrivateIp, getPreferredIp, extractDeviceName } = require('../services/securityService');

const saveRefreshToken = async (userId, refreshToken, req, options = {}) => {
    const expiredAt = new Date(Date.now() + refreshTokenExpiresMs);
    const rawDeviceName = String(req.headers?.['x-device-name'] || '').trim();
    const deviceInfo = (rawDeviceName || options.fallbackDeviceInfo || extractDeviceName(req)).slice(0, 100);
    const resolvedPrivateIp = getPrivateIp(req);
    const ipAddress = String(resolvedPrivateIp || options.fallbackPrivateIp || getPreferredIp(req) || 'unknown').slice(0, 50);
    const deviceId =
        String(req.headers?.['x-device-id'] || options.fallbackDeviceId || '').trim().slice(0, 120) || null;

    const created = await prisma.refresh_token.create({
        data: {
            user_id: Number(userId),
            token: refreshToken,
            expired_at: expiredAt,
            device_info: deviceInfo,
            ip_address: ipAddress,
            is_revoked: false,
        },
        select: { token_id: true },
    });

    if (deviceId && created?.token_id) {
        await prisma.$executeRawUnsafe(
            `UPDATE refresh_token
             SET is_revoked = TRUE
             WHERE user_id = $1
               AND token_id <> $3
               AND is_revoked = FALSE
               AND (
                   device_id = $2
                   OR (
                       device_id IS NULL
                       AND (
                           device_info = $4
                           OR device_info LIKE 'okhttp/%'
                           OR device_info LIKE 'CFNetwork/%'
                           OR device_info LIKE 'Expo/%'
                           OR device_info = 'unknown'
                       )
                   )
               )`,
            Number(userId),
            deviceId,
            Number(created.token_id),
            deviceInfo
        ).catch(() => {});
        await prisma.$executeRawUnsafe(
            `UPDATE refresh_token SET device_id = $1, last_seen_at = NOW() WHERE token_id = $2`,
            deviceId,
            Number(created.token_id)
        ).catch(() => {});
    }

    return created;
};

const issueTokenPair = async (user, req, options = {}) => {
    const refreshToken = issueRefreshToken(user);
    const session = await saveRefreshToken(user.user_id, refreshToken, req, options);
    const accessToken = issueAccessToken(user, session?.token_id || null);

    return {
        accessToken,
        refreshToken,
        tokenType: 'Bearer',
        expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    };
};

const verifyPassword = async (plainPassword, storedPasswordHash) => {
    if (!storedPasswordHash) {
        return false;
    }

    // Hỗ trợ dữ liệu cũ đang lưu plain-text trong file seed.
    if (storedPasswordHash.startsWith('$2a$') || storedPasswordHash.startsWith('$2b$')) {
        return bcrypt.compare(plainPassword, storedPasswordHash);
    }

    return plainPassword === storedPasswordHash;
};

// --- MIDDLEWARES ---
const authenticateAccessToken = async (req, res, next) => {
    try {
        const token = getBearerToken(req);
        if (!token) {
            return res.status(401).json({
                status: 'error',
                message: 'Thiếu access token',
            });
        }

        let payload;
        try {
            payload = jwt.verify(token, ACCESS_TOKEN_SECRET);
        } catch (error) {
            return res.status(401).json({
                status: 'error',
                message: 'Access token không hợp lệ hoặc đã hết hạn',
            });
        }

        const userId = Number(payload.sub);
        const sessionId = Number(payload.sid);
        const hasValidUserId = Number.isInteger(userId) && userId > 0;
        const hasValidSessionId = Number.isInteger(sessionId) && sessionId > 0;

        const [user, activeSession] = await Promise.all([
            hasValidUserId
                ? prisma.app_user.findUnique({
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
                          two_factor_secret: true,
                          two_factor_temp_secret: true,
                          password_updated_at: true,
                          create_at: true,
                          deleted_at: true,
                      },
                  })
                : Promise.resolve(null),
            hasValidUserId && hasValidSessionId
                ? prisma.refresh_token.findFirst({
                      where: {
                          token_id: sessionId,
                          user_id: userId,
                          is_revoked: false,
                          expired_at: { gt: new Date() },
                      },
                      select: { token_id: true },
                  })
                : Promise.resolve(null),
        ]);

        if (!user || user.status !== 'ACTIVE' || user.deleted_at) {
            return res.status(401).json({
                status: 'error',
                message: 'Phiên đăng nhập không còn hợp lệ',
            });
        }

        if (hasValidSessionId) {
            if (!activeSession) {
                return res.status(401).json({
                    status: 'error',
                    code: 'SESSION_REVOKED',
                    message: 'Phiên đăng nhập đã bị đăng xuất hoặc thu hồi. Vui lòng đăng nhập lại.',
                });
            }
            req.authSessionId = sessionId;
        }

        req.authUser = user;
        next();
    } catch (error) {
        console.error('❌ Lỗi authenticateAccessToken:', error.message);
        return res.status(500).json({
            status: 'error',
            message: 'Lỗi server khi xác thực phiên',
        });
    }
};

// Giống authenticateAccessToken nhưng không reject — dùng cho endpoint vừa public vừa personalized
const optionalAuthenticateAccessToken = async (req, res, next) => {
    try {
        const token = getBearerToken(req);
        if (!token) {
            req.authUser = null;
            return next();
        }

        let payload;
        try {
            payload = jwt.verify(token, ACCESS_TOKEN_SECRET);
        } catch {
            req.authUser = null;
            return next();
        }

        const userId = Number(payload.sub);
        const user = Number.isInteger(userId) && userId > 0
            ? await prisma.app_user.findUnique({
                  where: { user_id: userId },
                  select: {
                      user_id: true,
                      email: true,
                      full_name: true,
                      status: true,
                      deleted_at: true,
                  },
              })
            : null;

        req.authUser = (user && user.status === 'ACTIVE' && !user.deleted_at) ? user : null;
        next();
    } catch {
        req.authUser = null;
        next();
    }
};

/**
 * Helper kiểm tra quyền ADMIN. Trả về true nếu hợp lệ, false nếu đã gửi 403.
 * Dùng trong controllers: if (!(await ensureAdminRole(req, res))) return;
 */
const ensureAdminRole = async (req, res) => {
    const { getUserRoles } = require('../services/authService');
    const roles = await getUserRoles(req.authUser.user_id);
    const isAdmin = roles.includes('ADMIN');
    if (!isAdmin) {
        res.status(403).json({
            status: 'error',
            message: 'Bạn không có quyền thực hiện thao tác này',
        });
        return false;
    }

    return true;
};

module.exports = {
    ACCESS_TOKEN_SECRET,
    REFRESH_TOKEN_SECRET,
    ACCESS_TOKEN_EXPIRES_IN,
    REFRESH_TOKEN_EXPIRES_IN,
    getBearerToken,
    buildTokenPayload,
    issueAccessToken,
    issueRefreshToken,
    saveRefreshToken,
    issueTokenPair,
    verifyPassword,
    authenticateAccessToken,
    optionalAuthenticateAccessToken,
    ensureAdminRole,
};
