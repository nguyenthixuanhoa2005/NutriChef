'use strict';

const { prisma } = require('../config/db');
const { isPrivateIp, getClientIp, getPrivateIp, getPreferredIp } = require('../middlewares/rateLimiter');

const PASSWORD_ROTATION_DAYS = 90;

const extractDeviceName = (req) => {
    const customDevice = req?.headers?.['x-device-name'];
    if (customDevice) {
        return String(customDevice).trim().slice(0, 100);
    }
    return String(req?.headers?.['user-agent'] || 'unknown').trim().slice(0, 100);
};

const detectLoginAnomaly = async ({ userId, ipAddress, deviceInfo }) => {
    if (!userId) return { isAnomalous: false, alertMessage: null };

    const recentSuccessLogins = await prisma.login_history.findMany({
        where: {
            user_id: Number(userId),
            is_success: true,
        },
        orderBy: { created_at: 'desc' },
        take: 15,
        select: {
            ip_address: true,
            device_info: true,
        },
    });

    // First login ever -> not anomalous
    if (recentSuccessLogins.length === 0) {
        return { isAnomalous: false, alertMessage: null };
    }

    const knownDevices = new Set(recentSuccessLogins.map((l) => l.device_info).filter(Boolean));
    const knownIps = new Set(recentSuccessLogins.map((l) => l.ip_address).filter(Boolean));

    const isNewDevice = deviceInfo && !knownDevices.has(deviceInfo);
    const isNewIp = ipAddress && !knownIps.has(ipAddress);

    if (isNewDevice && isNewIp) {
        return {
            isAnomalous: true,
            alertMessage: `Phát hiện đăng nhập từ thiết bị mới (${deviceInfo}) và địa chỉ IP lạ (${ipAddress}). Nếu không phải bạn, hãy đổi mật khẩu và đăng xuất thiết bị khác ngay!`,
        };
    }

    if (isNewDevice) {
        return {
            isAnomalous: true,
            alertMessage: `Phát hiện đăng nhập từ thiết bị mới (${deviceInfo}). Nếu không phải bạn, hãy kiểm tra mục Thiết bị đăng nhập ngay!`,
        };
    }

    if (isNewIp) {
        return {
            isAnomalous: true,
            alertMessage: `Phát hiện đăng nhập từ địa chỉ IP mới (${ipAddress}).`,
        };
    }

    return { isAnomalous: false, alertMessage: null };
};

const getUserSecurityAlerts = async (userId) => {
    const uid = Number(userId);
    const [user, logs] = await Promise.all([
        prisma.app_user.findUnique({
            where: { user_id: uid },
            select: {
                failed_login_attempts: true,
                last_failed_login_at: true,
                two_factor_enabled: true,
                password_updated_at: true,
                create_at: true,
            },
        }),
        prisma.login_history.findMany({
            where: { user_id: uid },
            orderBy: { created_at: 'desc' },
            take: 20,
        }),
    ]);

    const alerts = [];
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const recentFailed24h = logs.filter(
        (l) => !l.is_success && l.created_at && new Date(l.created_at).getTime() >= oneDayAgo
    );

    if ((user?.failed_login_attempts || 0) > 0) {
        alerts.push({
            level: user.failed_login_attempts >= 5 ? 'danger' : 'warning',
            code: 'FAILED_ATTEMPTS',
            title: `Có ${user.failed_login_attempts} lần đăng nhập sai mật khẩu gần đây`,
            detail: 'Nếu không phải bạn thực hiện, hãy đổi mật khẩu và bật xác thực 2 bước (OTP).',
        });
    } else if (recentFailed24h.length > 0) {
        alerts.push({
            level: 'warning',
            code: 'RECENT_FAILED_24H',
            title: `Phát hiện ${recentFailed24h.length} lần đăng nhập thất bại trong 24 giờ qua`,
            detail: `Gần nhất từ IP ${recentFailed24h[0].ip_address || 'không xác định'}.`,
        });
    }

    const successLogs = logs.filter((l) => l.is_success);
    const distinctDevices = new Set(successLogs.map((l) => l.device_info).filter(Boolean));
    const distinctIps = new Set(successLogs.map((l) => l.ip_address).filter(Boolean));

    if (distinctDevices.size >= 2 || distinctIps.size >= 3) {
        alerts.push({
            level: 'warning',
            code: 'MULTIPLE_DEVICES_IPS',
            title: `Tài khoản đăng nhập từ ${distinctDevices.size} thiết bị / ${distinctIps.size} IP khác nhau`,
            detail: 'Kiểm tra danh sách thiết bị bên dưới và đăng xuất thiết bị lạ nếu cần.',
        });
    }

    if (!user?.two_factor_enabled) {
        alerts.push({
            level: 'info',
            code: 'NO_2FA',
            title: 'Chưa bật xác thực 2 bước (O2Auth / OTP)',
            detail: 'Bật xác thực 2 bước để bảo vệ tài khoản khi bị lộ mật khẩu.',
        });
    }

    const refDate = user?.password_updated_at || user?.create_at;
    if (refDate) {
        const ageDays = Math.floor((Date.now() - new Date(refDate).getTime()) / (24 * 60 * 60 * 1000));
        if (ageDays >= PASSWORD_ROTATION_DAYS) {
            alerts.push({
                level: 'warning',
                code: 'PASSWORD_ROTATION',
                title: `Đã ${ageDays} ngày chưa đổi mật khẩu`,
                detail: 'Khuyến nghị đổi mật khẩu định kỳ mỗi 90 ngày.',
            });
        }
    }

    try {
        if (prisma?.system_security_log?.findMany && (distinctIps.size > 0 || distinctDevices.size > 0)) {
            const orFilters = [];
            if (distinctIps.size > 0) {
                orFilters.push({ ip_address: { in: Array.from(distinctIps) } });
            }
            if (distinctDevices.size > 0) {
                orFilters.push({ device_info: { in: Array.from(distinctDevices) } });
            }
            const sysEvents = await prisma.system_security_log.findMany({
                where: {
                    created_at: { gte: new Date(oneDayAgo) },
                    OR: orFilters,
                },
                orderBy: { created_at: 'desc' },
                take: 5,
            });
            if (sysEvents.length > 0) {
                alerts.push({
                    level: 'danger',
                    code: 'SYSTEM_SECURITY_ANOMALY',
                    title: `Hệ thống ghi nhận ${sysEvents.length} cảnh báo bất thường (Rate Limit / DDoS) từ IP hoặc thiết bị của bạn`,
                    detail: sysEvents[0].detail || `Sự kiện gần nhất: ${sysEvents[0].event_type}`,
                });
            }
        }
    } catch (_) {
        // Ignore if system_security_log is unavailable
    }

    return {
        alerts,
        recentLogins: logs.slice(0, 10),
    };
};

module.exports = {
    isPrivateIp,
    getClientIp,
    getPrivateIp,
    getPreferredIp,
    extractDeviceName,
    detectLoginAnomaly,
    getUserSecurityAlerts,
};
