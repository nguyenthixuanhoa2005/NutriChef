'use strict';

jest.mock('../src/config/db', () => ({
    prisma: {
        app_user: {
            findFirst: jest.fn(),
            findUnique: jest.fn(),
            update: jest.fn(),
        },
        user_role: {
            findMany: jest.fn(),
        },
        refresh_token: {
            create: jest.fn(),
            findFirst: jest.fn(),
            findMany: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
        },
        login_history: {
            create: jest.fn(),
            findMany: jest.fn(),
        },
        otp_verification: {
            updateMany: jest.fn(),
            create: jest.fn(),
            findFirst: jest.fn(),
            update: jest.fn(),
        },
        security_ban: {
            findMany: jest.fn(),
            upsert: jest.fn(),
            updateMany: jest.fn(),
        },
        system_security_log: {
            create: jest.fn(),
            findMany: jest.fn(),
        },
        $queryRawUnsafe: jest.fn().mockResolvedValue([]),
        $executeRawUnsafe: jest.fn().mockResolvedValue(0),
        $transaction: jest.fn(async (arg) => (Array.isArray(arg) ? Promise.all(arg) : arg({}))),
    },
}));

jest.mock('../src/services/dbSetupService', () => ({
    ensureAuthSecurityReady: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../src/services/emailService', () => ({
    sendOtpEmail: jest.fn().mockResolvedValue(undefined),
    isSmtpConfigured: jest.fn().mockReturnValue(true),
}));

const speakeasy = require('speakeasy');
const { sendOtpEmail } = require('../src/services/emailService');

process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

const { prisma } = require('../src/config/db');
const { validateStrongPassword } = require('../src/utils/recipeUtils');
const authController = require('../src/controllers/authController');
const adminUserController = require('../src/controllers/admin/adminUserController');
const {
    ddosProtection,
    createRateLimiter,
    getSecurityMonitorSnapshot,
    unbanClientKey,
    resetRateLimiterState,
} = require('../src/middlewares/rateLimiter');

const createRes = () => {
    const res = {
        statusCode: 200,
        body: null,
        status: jest.fn((code) => {
            res.statusCode = code;
            return res;
        }),
        json: jest.fn((data) => {
            res.body = data;
            return res;
        }),
    };
    return res;
};

describe('Auth security & password policy', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        resetRateLimiterState();
        prisma.user_role.findMany.mockResolvedValue([{ role: { role_name: 'USER' } }]);
        prisma.refresh_token.create.mockResolvedValue({});
        prisma.refresh_token.findMany.mockResolvedValue([]);
        prisma.refresh_token.update.mockResolvedValue({});
        prisma.refresh_token.updateMany.mockResolvedValue({ count: 0 });
        prisma.$queryRawUnsafe.mockResolvedValue([]);
        prisma.$executeRawUnsafe.mockResolvedValue(0);
        prisma.login_history.create.mockResolvedValue({});
        prisma.login_history.findMany.mockResolvedValue([]);
        prisma.security_ban.findMany.mockResolvedValue([]);
        prisma.security_ban.upsert.mockResolvedValue({});
        prisma.security_ban.updateMany.mockResolvedValue({ count: 1 });
        prisma.system_security_log.create.mockResolvedValue({});
        prisma.system_security_log.findMany.mockResolvedValue([]);
        prisma.app_user.update.mockResolvedValue({});
    });

    test('validateStrongPassword enforces 8 chars, upper, lower, digit, special, 4 unique chars', () => {
        expect(validateStrongPassword('Ab1!abcd').valid).toBe(true);
        expect(validateStrongPassword('Ab1!abc').valid).toBe(false); // 7 chars
        expect(validateStrongPassword('ab1!abcd').valid).toBe(false); // no upper
        expect(validateStrongPassword('AB1!ABCD').valid).toBe(false); // no lower
        expect(validateStrongPassword('Abc!efgh').valid).toBe(false); // no digit
        expect(validateStrongPassword('Abc1efgh').valid).toBe(false); // no special
        expect(validateStrongPassword('Aa1!Aa1!').valid).toBe(true);  // A, a, 1, ! = 4 unique
        expect(validateStrongPassword('Aa1!Aa1!'.slice(0, 3) + 'AAAAA').valid).toBe(false); // only 3 unique (A, a, 1)
    });

    test('login lazily hashes legacy plaintext password and omits password_hash from response', async () => {
        prisma.app_user.findFirst.mockResolvedValue({
            user_id: 10,
            email: 'legacy@test.com',
            password_hash: '123456', // legacy plaintext
            full_name: 'Legacy User',
            avatar_url: null,
            status: 'ACTIVE',
            equipped_title: null,
            failed_login_attempts: 0,
            locked_reason: null,
            password_updated_at: new Date('2026-01-01T00:00:00.000Z'),
            create_at: new Date('2026-01-01T00:00:00.000Z'),
            two_factor_enabled: false,
            deleted_at: null,
        });

        const req = { body: { email: 'legacy@test.com', password: '123456' }, headers: {}, ip: '127.0.0.1' };
        const res = createRes();

        await authController.login(req, res);

        expect(res.statusCode).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.user.password_hash).toBeUndefined();
        expect(prisma.app_user.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { user_id: 10 },
                data: expect.objectContaining({
                    password_hash: expect.stringMatching(/^\$2[ab]\$/),
                }),
            })
        );
    });

    test('login warns at 5th failed attempt and locks account at 10th failed attempt', async () => {
        prisma.app_user.findFirst.mockResolvedValue({
            user_id: 11,
            email: 'warn@test.com',
            password_hash: 'correct',
            full_name: 'Warn User',
            status: 'ACTIVE',
            failed_login_attempts: 4,
            deleted_at: null,
        });

        const resWarn = createRes();
        await authController.login(
            { body: { email: 'warn@test.com', password: 'wrong' }, headers: {}, ip: '127.0.0.1' },
            resWarn
        );
        expect(resWarn.statusCode).toBe(401);
        expect(resWarn.body.remainingAttempts).toBe(5);
        expect(resWarn.body.message).toContain('Cảnh báo');

        prisma.app_user.findFirst.mockResolvedValue({
            user_id: 11,
            email: 'warn@test.com',
            password_hash: 'correct',
            full_name: 'Warn User',
            status: 'ACTIVE',
            failed_login_attempts: 9,
            deleted_at: null,
        });

        const resLock = createRes();
        await authController.login(
            { body: { email: 'warn@test.com', password: 'wrong' }, headers: {}, ip: '127.0.0.1' },
            resLock
        );
        expect(resLock.statusCode).toBe(423);
        expect(resLock.body.accountLocked).toBe(true);
        expect(prisma.app_user.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { user_id: 11 },
                data: expect.objectContaining({ status: 'BLOCKED', failed_login_attempts: 10 }),
            })
        );
    });

    test('login returns otp_required with totp when Google Authenticator 2FA is enabled', async () => {
        const secret = speakeasy.generateSecret({ length: 20 });
        prisma.app_user.findFirst.mockResolvedValue({
            user_id: 12,
            email: '2fa@test.com',
            password_hash: 'secret',
            full_name: '2FA User',
            status: 'ACTIVE',
            failed_login_attempts: 0,
            two_factor_enabled: true,
            two_factor_secret: secret.base32,
            deleted_at: null,
        });

        const res = createRes();
        await authController.login(
            { body: { email: '2fa@test.com', password: 'secret' }, headers: {}, ip: '127.0.0.1' },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.requiresOtp).toBe(true);
        expect(res.body.status).toBe('otp_required');
        expect(res.body.twoFactorMethod).toBe('totp');
        expect(res.body.devOtp).toBeUndefined();

        const validTotp = speakeasy.totp({ secret: secret.base32, encoding: 'base32' });
        const verifyRes = createRes();
        await authController.verifyLoginOtp(
            { body: { email: '2fa@test.com', otp: validTotp }, headers: {}, ip: '127.0.0.1' },
            verifyRes
        );
        expect(verifyRes.statusCode).toBe(200);
        expect(verifyRes.body.status).toBe('success');
        expect(verifyRes.body.accessToken).toBeDefined();
    });

    test('requestOtp for CHANGE_PASSWORD requires valid currentPassword and strong newPassword before sending email OTP', async () => {
        prisma.otp_verification.updateMany.mockResolvedValue({ count: 0 });
        prisma.otp_verification.create.mockResolvedValue({});

        await expect(
            authController.requestOtp(
                {
                    authUser: { user_id: 12, email: 'user@test.com', full_name: 'Test User', password_hash: 'OldPass@123' },
                    body: { purpose: 'CHANGE_PASSWORD', currentPassword: 'WrongPass', newPassword: 'NewPass@123' },
                },
                createRes()
            )
        ).rejects.toThrow('Mật khẩu hiện tại không đúng.');
        expect(sendOtpEmail).not.toHaveBeenCalled();

        const res = createRes();
        await authController.requestOtp(
            {
                authUser: { user_id: 12, email: 'user@test.com', full_name: 'Test User', password_hash: 'OldPass@123' },
                body: { purpose: 'CHANGE_PASSWORD', currentPassword: 'OldPass@123', newPassword: 'NewPass@123' },
            },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.devOtp).toBeUndefined();
        expect(sendOtpEmail).toHaveBeenCalledWith(
            expect.objectContaining({
                to: 'user@test.com',
                purpose: 'CHANGE_PASSWORD',
                otpCode: expect.stringMatching(/^\d{6}$/),
            })
        );
    });

    test('setupTwoFactor and toggleTwoFactor enable Google Authenticator TOTP', async () => {
        const setupRes = createRes();
        await authController.setupTwoFactor(
            { authUser: { user_id: 12, email: '2fa@test.com' } },
            setupRes
        );

        expect(setupRes.statusCode).toBe(200);
        expect(setupRes.body.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
        expect(setupRes.body.manualEntryKey).toBeTruthy();

        const validTotp = speakeasy.totp({ secret: setupRes.body.manualEntryKey, encoding: 'base32' });
        prisma.app_user.update.mockResolvedValue({
            user_id: 12,
            email: '2fa@test.com',
            full_name: '2FA User',
            status: 'ACTIVE',
            two_factor_enabled: true,
        });

        const toggleRes = createRes();
        await authController.toggleTwoFactor(
            {
                authUser: {
                    user_id: 12,
                    email: '2fa@test.com',
                    two_factor_temp_secret: setupRes.body.manualEntryKey,
                },
                body: { enabled: true, otp: validTotp },
            },
            toggleRes
        );

        expect(toggleRes.statusCode).toBe(200);
        expect(toggleRes.body.user.twoFactorEnabled).toBe(true);
    });

    test('adminUserController.updateUserLockStatus unlocks and resets failed attempts', async () => {
        prisma.user_role.findMany.mockResolvedValue([{ role: { role_name: 'ADMIN' } }]);
        prisma.app_user.findUnique.mockResolvedValue({ user_id: 20, status: 'BLOCKED' });

        const res = createRes();
        await adminUserController.updateUserLockStatus(
            { authUser: { user_id: 1 }, params: { id: '20' }, body: { action: 'UNLOCK' } },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.userStatus).toBe('ACTIVE');
        expect(prisma.app_user.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { user_id: 20 },
                data: expect.objectContaining({ status: 'ACTIVE', failed_login_attempts: 0 }),
            })
        );
    });

    test('ddosProtection bans device/private IP without banning shared public Wi-Fi IP', async () => {
        const next = jest.fn();
        const floodReq = {
            headers: { 'x-device-id': 'dev-flood-1' },
            ip: '203.0.113.10', // shared public Wi-Fi IP
            originalUrl: '/api/recipes',
        };
        const otherUserSameWifiReq = {
            headers: { 'x-device-id': 'dev-clean-2' },
            ip: '203.0.113.10', // same public Wi-Fi IP
            originalUrl: '/api/recipes',
        };

        for (let i = 1; i < 100; i += 1) {
            const res = createRes();
            ddosProtection(floodReq, res, next);
            expect(res.statusCode).toBe(200);
        }
        expect(next).toHaveBeenCalledTimes(99);

        const blockedRes = createRes();
        ddosProtection(floodReq, blockedRes, next);
        expect(blockedRes.statusCode).toBe(429);
        expect(blockedRes.body.code).toBe('DDOS_TEMP_BANNED');
        expect(prisma.security_ban.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { client_key: 'dev:dev-flood-1' },
            })
        );
        expect(prisma.system_security_log.create).toHaveBeenCalled();

        // Another user on the same public Wi-Fi IP must NOT be affected
        const otherRes = createRes();
        ddosProtection(otherUserSameWifiReq, otherRes, next);
        expect(otherRes.statusCode).toBe(200);
        expect(next).toHaveBeenCalledTimes(100);

        const snapshot = await getSecurityMonitorSnapshot();
        expect(snapshot.bannedClients.length).toBe(1);
        expect(snapshot.bannedClients[0].key).toBe('dev:dev-flood-1');

        expect(await unbanClientKey('dev:dev-flood-1')).toBe(true);
    });

    test('createRateLimiter blocks requests over limit with 429', () => {
        const limiter = createRateLimiter({ windowMs: 60000, max: 2, keyPrefix: 'test' });
        const next = jest.fn();
        const req = { headers: {}, ip: '10.0.0.5', originalUrl: '/api/auth/login' };

        const res1 = createRes();
        res1.setHeader = jest.fn();
        limiter(req, res1, next);
        limiter(req, res1, next);
        expect(next).toHaveBeenCalledTimes(2);

        const resBlocked = createRes();
        resBlocked.setHeader = jest.fn();
        limiter(req, resBlocked, next);
        expect(resBlocked.statusCode).toBe(429);
        expect(resBlocked.body.code).toBe('RATE_LIMIT_EXCEEDED');
    });

    test('login detects new device/IP anomaly and returns securityAlert', async () => {
        prisma.app_user.findFirst.mockResolvedValue({
            user_id: 15,
            email: 'anom@test.com',
            password_hash: 'secret',
            full_name: 'Anom User',
            status: 'ACTIVE',
            failed_login_attempts: 0,
            two_factor_enabled: false,
            deleted_at: null,
        });
        prisma.login_history.findMany.mockResolvedValue([
            { ip_address: '192.168.1.10', device_info: 'ANDROID (Pixel)' },
        ]);

        const res = createRes();
        await authController.login(
            {
                body: { email: 'anom@test.com', password: 'secret' },
                headers: { 'x-device-name': 'IOS (iPhone 15)' },
                ip: '203.0.113.50',
            },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.securityAlert).toContain('thiết bị mới');
    });

    test('getActiveSessions and revokeSession manage user login devices', async () => {
        prisma.refresh_token.findMany.mockResolvedValue([
            {
                token_id: 101,
                token: 'tok-current',
                device_info: 'ANDROID (Pixel)',
                ip_address: '192.168.1.10',
                create_at: new Date('2026-01-01T00:00:00.000Z'),
                expired_at: new Date('2026-12-31T00:00:00.000Z'),
            },
            {
                token_id: 102,
                token: 'tok-other',
                device_info: 'WEB (Chrome)',
                ip_address: '1.2.3.4',
                create_at: new Date('2026-01-02T00:00:00.000Z'),
                expired_at: new Date('2026-12-31T00:00:00.000Z'),
            },
        ]);

        const resList = createRes();
        await authController.getActiveSessions(
            { authUser: { user_id: 15 }, headers: { 'x-refresh-token': 'tok-current' }, query: {} },
            resList
        );
        expect(resList.body.sessions).toHaveLength(2);
        expect(resList.body.sessions[0].isCurrent).toBe(true);
        expect(resList.body.sessions[0].token).toBeUndefined();

        prisma.refresh_token.updateMany.mockResolvedValue({ count: 1 });
        const resRevoke = createRes();
        await authController.revokeSession(
            { authUser: { user_id: 15 }, params: { tokenId: '102' } },
            resRevoke
        );
        expect(resRevoke.statusCode).toBe(200);
    });

    test('authenticateAccessToken rejects revoked session immediately (real-time logout)', async () => {
        const { issueAccessToken, authenticateAccessToken } = require('../src/middlewares/auth');
        const token = issueAccessToken({ user_id: 15, email: 'user@test.com', full_name: 'User' }, 102);

        prisma.app_user.findUnique.mockResolvedValue({
            user_id: 15,
            email: 'user@test.com',
            status: 'ACTIVE',
            deleted_at: null,
        });
        prisma.refresh_token.findFirst.mockResolvedValue(null);

        const req = { headers: { authorization: `Bearer ${token}` } };
        const res = createRes();
        const next = jest.fn();

        await authenticateAccessToken(req, res, next);

        expect(res.statusCode).toBe(401);
        expect(res.body.code).toBe('SESSION_REVOKED');
        expect(next).not.toHaveBeenCalled();
    });

    test('login uses x-private-ip instead of public network IP for session, history, and anomaly check', async () => {
        prisma.app_user.findFirst.mockResolvedValue({
            user_id: 16,
            email: 'privateip@test.com',
            password_hash: 'secret',
            full_name: 'Private IP User',
            status: 'ACTIVE',
            failed_login_attempts: 0,
            two_factor_enabled: false,
            deleted_at: null,
        });
        prisma.login_history.findMany.mockResolvedValue([
            { ip_address: '192.168.1.50', device_info: 'ANDROID (SM-A176B)' },
        ]);
        prisma.refresh_token.create.mockResolvedValue({ token_id: 501 });

        const res = createRes();
        await authController.login(
            {
                body: { email: 'privateip@test.com', password: 'secret' },
                headers: {
                    'x-device-name': 'ANDROID (SM-A176B)',
                    'x-device-id': 'android-dev-1',
                    'x-private-ip': '192.168.1.50',
                    'x-forwarded-for': '118.68.142.145',
                },
                ip: '118.68.142.145',
            },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.securityAlert).toBeUndefined();
        expect(prisma.login_history.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    ip_address: '192.168.1.50',
                    device_info: 'ANDROID (SM-A176B)',
                }),
            })
        );
        expect(prisma.refresh_token.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    ip_address: '192.168.1.50',
                    device_info: 'ANDROID (SM-A176B)',
                }),
            })
        );
    });

    test('refresh preserves device metadata and avoids creating orphan okhttp session', async () => {
        const { issueRefreshToken } = require('../src/middlewares/auth');
        const oldRefreshToken = issueRefreshToken({ user_id: 17 });

        prisma.refresh_token.findFirst.mockResolvedValue({
            token_id: 77,
            user_id: 17,
            device_info: 'ANDROID (SM-A176B)',
            ip_address: '192.168.1.50',
            is_revoked: false,
            expired_at: new Date('2030-01-01T00:00:00.000Z'),
        });
        prisma.$queryRawUnsafe.mockResolvedValue([{ device_id: 'android-dev-1' }]);
        prisma.app_user.findUnique.mockResolvedValue({
            user_id: 17,
            email: 'refresh@test.com',
            full_name: 'Refresh User',
            status: 'ACTIVE',
            two_factor_enabled: false,
            deleted_at: null,
        });
        prisma.refresh_token.create.mockResolvedValue({ token_id: 78 });

        const res = createRes();
        await authController.refresh(
            {
                body: { refreshToken: oldRefreshToken },
                headers: { 'user-agent': 'okhttp/4.12.0', 'x-private-ip': '192.168.1.50' },
                ip: '118.68.142.145',
            },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(prisma.refresh_token.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    device_info: 'ANDROID (SM-A176B)',
                    ip_address: '192.168.1.50',
                }),
            })
        );
        expect(prisma.$executeRawUnsafe).toHaveBeenCalledWith(
            expect.stringContaining('UPDATE refresh_token'),
            17,
            'android-dev-1',
            78,
            'ANDROID (SM-A176B)'
        );
    });

    test('getActiveSessions deduplicates same device_id and hides orphan okhttp row', async () => {
        prisma.refresh_token.findMany.mockResolvedValue([
            {
                token_id: 201,
                token: 'tok-android-new',
                device_info: 'ANDROID (SM-A176B)',
                ip_address: '192.168.1.50',
                create_at: new Date('2026-12-14T13:40:07.000Z'),
                expired_at: new Date('2027-01-14T13:40:07.000Z'),
            },
            {
                token_id: 200,
                token: 'tok-okhttp-old',
                device_info: 'okhttp/4.12.0',
                ip_address: '192.168.1.50',
                create_at: new Date('2026-12-14T13:38:51.000Z'),
                expired_at: new Date('2027-01-14T13:38:51.000Z'),
            },
            {
                token_id: 199,
                token: 'tok-android-dup',
                device_info: 'ANDROID (SM-A176B)',
                ip_address: '192.168.1.50',
                create_at: new Date('2026-12-14T13:35:00.000Z'),
                expired_at: new Date('2027-01-14T13:35:00.000Z'),
            },
            {
                token_id: 198,
                token: 'tok-ios',
                device_info: 'IOS (iPhone)',
                ip_address: '172.20.10.2',
                create_at: new Date('2026-12-14T13:31:35.000Z'),
                expired_at: new Date('2027-01-14T13:31:35.000Z'),
            },
        ]);
        prisma.$queryRawUnsafe.mockResolvedValue([
            { token_id: 201, device_id: 'dev-android' },
            { token_id: 199, device_id: 'dev-android' },
            { token_id: 198, device_id: 'dev-ios' },
        ]);

        const res = createRes();
        await authController.getActiveSessions(
            { authUser: { user_id: 17 }, authSessionId: 198, headers: {}, query: {} },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.sessions).toHaveLength(2);
        expect(res.body.sessions.map((s) => s.deviceInfo)).toEqual([
            'ANDROID (SM-A176B)',
            'IOS (iPhone)',
        ]);
        expect(res.body.sessions[1].isCurrent).toBe(true);
    });

    test('getActiveSessions updates stale public IP of current session to incoming x-private-ip', async () => {
        prisma.refresh_token.findMany.mockResolvedValue([
            {
                token_id: 301,
                token: 'tok-ios',
                device_info: 'IOS (iPhone)',
                ip_address: '27.66.83.26',
                create_at: new Date('2026-12-14T13:31:35.000Z'),
                expired_at: new Date('2027-01-14T13:31:35.000Z'),
            },
        ]);
        prisma.$queryRawUnsafe.mockResolvedValue([
            { token_id: 301, device_id: 'dev-ios' },
        ]);

        const res = createRes();
        await authController.getActiveSessions(
            {
                authUser: { user_id: 17 },
                authSessionId: 301,
                headers: { 'x-device-id': 'dev-ios', 'x-private-ip': '192.168.1.88' },
                ip: '27.66.83.26',
                query: {},
            },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.sessions).toHaveLength(1);
        expect(res.body.sessions[0].ipAddress).toBe('192.168.1.88');
        expect(prisma.refresh_token.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    token_id: 301,
                    user_id: 17,
                }),
                data: { ip_address: '192.168.1.88' },
            })
        );
    });

    test('respondLoginApproval records req.authSessionId as approved_by_token_id', async () => {
        prisma.$queryRawUnsafe.mockResolvedValue([{ request_id: 9 }]);

        const res = createRes();
        await authController.respondLoginApproval(
            {
                authUser: { user_id: 17 },
                authSessionId: 301,
                params: { requestToken: 'req-token-123' },
                body: { action: 'APPROVE' },
            },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.action).toBe('APPROVE');
        expect(prisma.$queryRawUnsafe).toHaveBeenCalledWith(
            expect.stringContaining('approved_by_token_id = $2'),
            'APPROVED',
            301,
            'req-token-123',
            17
        );
    });

    test('login reuses fresh PENDING device approval request instead of creating duplicate', async () => {
        prisma.app_user.findFirst.mockResolvedValue({
            user_id: 21,
            email: 'dup-approval@test.com',
            password_hash: 'secret',
            full_name: 'Dup User',
            status: 'ACTIVE',
            failed_login_attempts: 0,
            two_factor_enabled: false,
            deleted_at: null,
        });
        prisma.$queryRawUnsafe
            .mockResolvedValueOnce([]) // sameDeviceRows -> none
            .mockResolvedValueOnce([{ token_id: 401 }]) // otherActiveRows -> active on other device
            .mockResolvedValueOnce([
                {
                    request_token: 'existing-pending-token',
                    expires_at: new Date(Date.now() + 150 * 1000),
                },
            ]);

        const res = createRes();
        await authController.login(
            {
                body: { email: 'dup-approval@test.com', password: 'secret' },
                headers: { 'x-device-id': 'new-device-2', 'x-device-name': 'IOS (iPhone)' },
                ip: '127.0.0.1',
            },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.requiresDeviceApproval).toBe(true);
        expect(res.body.requestToken).toBe('existing-pending-token');
        expect(prisma.$executeRawUnsafe).not.toHaveBeenCalledWith(
            expect.stringContaining('INSERT INTO login_approval_request'),
            expect.anything(),
            expect.anything(),
            expect.anything(),
            expect.anything(),
            expect.anything(),
            expect.anything(),
            expect.anything()
        );
    });

    test('getPendingLoginApprovals deduplicates multiple pending rows from same device_id', async () => {
        prisma.$queryRawUnsafe.mockResolvedValue([
            {
                request_token: 'tok-newest',
                device_id: 'dev-b',
                device_info: 'ANDROID (Pixel)',
                ip_address: '192.168.1.20',
                login_method: 'PASSWORD',
                expires_at: new Date(Date.now() + 120000),
                created_at: new Date('2026-12-14T15:00:10.000Z'),
            },
            {
                request_token: 'tok-older',
                device_id: 'dev-b',
                device_info: 'ANDROID (Pixel)',
                ip_address: '192.168.1.20',
                login_method: 'PASSWORD',
                expires_at: new Date(Date.now() + 110000),
                created_at: new Date('2026-12-14T15:00:00.000Z'),
            },
            {
                request_token: 'tok-other-dev',
                device_id: 'dev-c',
                device_info: 'IOS (iPad)',
                ip_address: '192.168.1.21',
                login_method: 'GOOGLE',
                expires_at: new Date(Date.now() + 120000),
                created_at: new Date('2026-12-14T15:00:05.000Z'),
            },
        ]);

        const res = createRes();
        await authController.getPendingLoginApprovals(
            {
                authUser: { user_id: 21 },
                authSessionId: 401,
                headers: { 'x-device-id': 'dev-a' },
            },
            res
        );

        expect(res.statusCode).toBe(200);
        expect(res.body.requests).toHaveLength(2);
        expect(res.body.requests.map((r) => r.requestToken)).toEqual(['tok-newest', 'tok-other-dev']);
    });
});
