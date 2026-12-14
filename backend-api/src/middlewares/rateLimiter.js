'use strict';

const { prisma } = require('../config/db');

const DDOS_WINDOW_MS = 60 * 1000; // 1 minute
const DDOS_MAX_REQUESTS = 100; // >= 100 req/min triggers temporary ban
const DDOS_BAN_DURATION_MS = 15 * 60 * 1000; // 15 minutes

const requestWindows = new Map();
const ddosCounters = new Map();
const bannedClients = new Map();
const systemSecurityEvents = [];

const isPrivateIp = (ip) => {
    const clean = String(ip || '')
        .replace(/^::ffff:/i, '')
        .split('%')[0]
        .trim();
    if (!clean) return false;
    if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') return true;
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
    if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
    if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
    if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
    if (/^192\.0\.0\.\d{1,3}$/.test(clean)) return true;
    if (/^(fc|fd)[0-9a-f]{2}:/i.test(clean) || /^fe80:/i.test(clean)) return true;
    return false;
};

const getClientIp = (req) => {
    const forwarded = req.headers?.['x-forwarded-for'];
    if (forwarded) {
        const first = String(forwarded).split(',')[0].trim();
        if (first) return first.slice(0, 50);
    }
    return String(req.ip || req.connection?.remoteAddress || 'unknown').slice(0, 50);
};

const getPrivateIp = (req) => {
    const headerPrivateIp = String(req.headers?.['x-private-ip'] || '').trim().slice(0, 50);
    if (headerPrivateIp && isPrivateIp(headerPrivateIp)) {
        return headerPrivateIp;
    }
    const reqIp = getClientIp(req);
    if (isPrivateIp(reqIp)) {
        return reqIp;
    }
    return null;
};

const getPreferredIp = (req) => getPrivateIp(req) || getClientIp(req);

const getDeviceId = (req) => {
    const explicitId = req.headers?.['x-device-id'];
    if (explicitId) return String(explicitId).trim().slice(0, 100);
    return null;
};

const getDeviceIdentifier = (req) => {
    return (
        getDeviceId(req) ||
        String(req.headers?.['x-device-name'] || req.headers?.['user-agent'] || 'unknown')
            .trim()
            .slice(0, 100)
    );
};

// Never ban shared public Wi-Fi IP globally; target device ID or private IP first.
const getBanKeys = (req) => {
    const keys = [];
    const deviceId = getDeviceId(req);
    const privateIp = getPrivateIp(req);

    if (deviceId) {
        keys.push(`dev:${deviceId}`);
    }
    if (privateIp) {
        keys.push(`pip:${privateIp}`);
    }
    if (keys.length === 0) {
        const publicIp = getClientIp(req);
        const ua = String(req.headers?.['user-agent'] || 'unknown').trim().slice(0, 40);
        keys.push(`client:${publicIp}:${ua}`);
    }
    return keys;
};

const getTrackingKey = (req) => getBanKeys(req)[0];

const persistSystemEvent = async (event) => {
    try {
        if (prisma?.system_security_log?.create) {
            await prisma.system_security_log.create({
                data: {
                    event_type: String(event.type || 'SECURITY_EVENT').slice(0, 50),
                    ip_address: event.ip ? String(event.ip).slice(0, 50) : null,
                    device_info: event.device ? String(event.device).slice(0, 150) : null,
                    path: event.path ? String(event.path).slice(0, 255) : null,
                    detail: event.detail || null,
                },
            });
        }
    } catch (_) {
        // Ignore DB logging errors so middleware never blocks normal requests
    }
};

const persistBan = async (banInfo) => {
    try {
        if (prisma?.security_ban?.upsert) {
            await prisma.security_ban.upsert({
                where: { client_key: banInfo.key },
                update: {
                    ip_address: banInfo.ip,
                    device_info: banInfo.device,
                    reason: banInfo.reason,
                    request_count: banInfo.requestCount,
                    banned_at: new Date(banInfo.bannedAt),
                    expires_at: new Date(banInfo.expiresAt),
                    is_active: true,
                },
                create: {
                    client_key: banInfo.key,
                    ip_address: banInfo.ip,
                    device_info: banInfo.device,
                    reason: banInfo.reason,
                    request_count: banInfo.requestCount,
                    banned_at: new Date(banInfo.bannedAt),
                    expires_at: new Date(banInfo.expiresAt),
                    is_active: true,
                },
            });
        }
    } catch (_) {
        // Ignore DB persistence errors
    }
};

const recordSystemEvent = (event) => {
    systemSecurityEvents.unshift({
        ...event,
        timestamp: new Date().toISOString(),
    });
    if (systemSecurityEvents.length > 50) {
        systemSecurityEvents.length = 50;
    }
    void persistSystemEvent(event);
};

const hydrateBansFromDb = async () => {
    try {
        if (!prisma?.security_ban?.findMany) return;
        const activeRows = await prisma.security_ban.findMany({
            where: {
                is_active: true,
                expires_at: { gt: new Date() },
            },
        });
        for (const row of activeRows) {
            bannedClients.set(row.client_key, {
                key: row.client_key,
                ip: row.ip_address || 'unknown',
                device: row.device_info || 'unknown',
                reason: row.reason || 'Vượt ngưỡng request',
                bannedAt: row.banned_at ? new Date(row.banned_at).toISOString() : new Date().toISOString(),
                expiresAt: new Date(row.expires_at).getTime(),
                requestCount: row.request_count || 0,
            });
        }
    } catch (_) {
        // Safe no-op if tables aren't ready yet
    }
};

const pruneExpiredBans = (now) => {
    for (const [key, info] of bannedClients.entries()) {
        if (info.expiresAt <= now) {
            bannedClients.delete(key);
        }
    }
};

const ddosProtection = (req, res, next) => {
    const now = Date.now();
    pruneExpiredBans(now);

    const banKeys = getBanKeys(req);
    const trackingKey = banKeys[0];
    const privateIp = getPrivateIp(req);
    const device = getDeviceIdentifier(req);

    const activeBan = banKeys.map((k) => bannedClients.get(k)).find((b) => b && b.expiresAt > now);
    if (activeBan) {
        const remainMinutes = Math.max(1, Math.ceil((activeBan.expiresAt - now) / 60000));
        return res.status(429).json({
            status: 'error',
            code: 'DDOS_TEMP_BANNED',
            message: `Phát hiện lưu lượng bất thường (${activeBan.reason}). Thiết bị/IP nội bộ bị tạm chặn trong ${remainMinutes} phút.`,
        });
    }

    const entry = ddosCounters.get(trackingKey);
    if (!entry || entry.resetAt <= now) {
        ddosCounters.set(trackingKey, { count: 1, resetAt: now + DDOS_WINDOW_MS });
        return next();
    }

    entry.count += 1;
    if (entry.count >= DDOS_MAX_REQUESTS) {
        const ipLabel = privateIp || `public:${getClientIp(req)}`;
        for (const key of banKeys) {
            const banInfo = {
                key,
                ip: ipLabel,
                device,
                reason: `Vượt ngưỡng ${DDOS_MAX_REQUESTS} request/phút`,
                bannedAt: new Date(now).toISOString(),
                expiresAt: now + DDOS_BAN_DURATION_MS,
                requestCount: entry.count,
            };
            bannedClients.set(key, banInfo);
            void persistBan(banInfo);
        }
        ddosCounters.delete(trackingKey);
        recordSystemEvent({
            type: 'DDOS_BAN',
            ip: ipLabel,
            device,
            path: req.originalUrl || req.url,
            detail: `Tự động chặn thiết bị/private IP (${banKeys.join(', ')}) 15 phút do gửi ${entry.count} requests trong 1 phút`,
        });

        return res.status(429).json({
            status: 'error',
            code: 'DDOS_TEMP_BANNED',
            message: 'Phát hiện lưu lượng bất thường (DDoS/Flood). Thiết bị/IP nội bộ của bạn tạm thời bị chặn trong 15 phút.',
        });
    }

    return next();
};

const createRateLimiter = ({
    windowMs = 60 * 1000,
    max = 60,
    keyPrefix = 'api',
    message = 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
} = {}) => {
    return (req, res, next) => {
        const now = Date.now();
        const trackingKey = getTrackingKey(req);
        const key = `${keyPrefix}:${trackingKey}`;
        const entry = requestWindows.get(key);

        if (!entry || entry.resetAt <= now) {
            requestWindows.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }

        entry.count += 1;
        if (entry.count > max) {
            const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
            res.setHeader('Retry-After', String(retryAfterSeconds));
            if (entry.count === max + 1) {
                recordSystemEvent({
                    type: 'RATE_LIMIT',
                    ip: getPrivateIp(req) || getClientIp(req),
                    device: getDeviceIdentifier(req),
                    path: req.originalUrl || req.url,
                    detail: `Vượt giới hạn ${max} req/${Math.round(windowMs / 1000)}s tại ${keyPrefix} (${trackingKey})`,
                });
            }
            return res.status(429).json({
                status: 'error',
                code: 'RATE_LIMIT_EXCEEDED',
                retryAfterSeconds,
                message,
            });
        }

        return next();
    };
};


//RATE LIMIT
//API: 80 req/min
//AUTH: 20 req/min
const apiRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 80,
    keyPrefix: 'global',
    message: 'Quá nhiều yêu cầu từ thiết bị của bạn. Vui lòng chờ 1 phút rồi thử lại.',
});

const authRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 20,
    keyPrefix: 'auth',
    message: 'Bạn đã gửi quá nhiều yêu cầu xác thực. Vui lòng thử lại sau 1 phút.',
});

const getSecurityMonitorSnapshot = async () => {
    const now = Date.now();
    pruneExpiredBans(now);

    let dbEvents = [];
    try {
        if (prisma?.system_security_log?.findMany) {
            dbEvents = await prisma.system_security_log.findMany({
                orderBy: { created_at: 'desc' },
                take: 30,
            });
        }
    } catch (_) {}

    return {
        bannedClients: Array.from(bannedClients.values()),
        recentEvents: dbEvents.length > 0 ? dbEvents : systemSecurityEvents.slice(0, 30),
    };
};

const unbanClientKey = async (key) => {
    const normalized = String(key || '').trim();
    const removedMemory = bannedClients.delete(normalized);
    let removedDb = false;
    try {
        if (prisma?.security_ban?.updateMany) {
            const res = await prisma.security_ban.updateMany({
                where: { client_key: normalized, is_active: true },
                data: { is_active: false },
            });
            removedDb = res.count > 0;
        }
    } catch (_) {}
    return removedMemory || removedDb;
};

const resetRateLimiterState = () => {
    requestWindows.clear();
    ddosCounters.clear();
    bannedClients.clear();
    systemSecurityEvents.length = 0;
};

module.exports = {
    isPrivateIp,
    getClientIp,
    getPrivateIp,
    getPreferredIp,
    getDeviceIdentifier,
    ddosProtection,
    createRateLimiter,
    apiRateLimiter,
    authRateLimiter,
    hydrateBansFromDb,
    getSecurityMonitorSnapshot,
    unbanClientKey,
    resetRateLimiterState,
};
