'use strict';

const bcrypt = require('bcryptjs');
const { prisma } = require('../../config/db');
const AppError = require('../../errors/AppError');
const { ensureAdminRole } = require('../../middlewares/auth');
const { ensureAuthSecurityReady } = require('../../services/dbSetupService');
const { getSecurityMonitorSnapshot, unbanClientKey } = require('../../middlewares/rateLimiter');

// GET /api/admin/users
const listUsers = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;
    await ensureAuthSecurityReady();

    const rows = await prisma.app_user.findMany({
        where: { NOT: { status: 'DELETED' } },
        include: {
            user_roles: {
                include: {
                    role: {
                        select: { role_name: true },
                    },
                },
            },
        },
        orderBy: { create_at: 'desc' },
    });

    const users = rows.map((u) => {
        const roles = u.user_roles.map((ur) => ur.role?.role_name).filter(Boolean);
        return {
            id: u.user_id,
            email: u.email,
            full_name: u.full_name,
            avatar: u.avatar_url,
            status: u.status,
            created_at: u.create_at,
            failed_login_attempts: u.failed_login_attempts || 0,
            last_failed_login_at: u.last_failed_login_at || null,
            locked_at: u.locked_at || null,
            locked_reason: u.locked_reason || null,
            two_factor_enabled: Boolean(u.two_factor_enabled),
            password_updated_at: u.password_updated_at || u.create_at || null,
            is_anomalous: u.status === 'BLOCKED' || (u.failed_login_attempts || 0) >= 5,
            roles,
            role: roles.includes('ADMIN') ? 'admin' : 'user',
        };
    });

    res.json(users);
};

// GET /api/admin/users/:id/recipes
const getUserRecipes = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;

    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new AppError('ID người dùng không hợp lệ', 400);
    }

    const user = await prisma.app_user.findUnique({
        where: { user_id: userId },
        select: {
            user_id: true,
            full_name: true,
            email: true,
            status: true,
            create_at: true,
        },
    });

    if (!user) {
        throw new AppError('Người dùng không tồn tại', 404);
    }

    const [recipes, submissions] = await Promise.all([
        prisma.recipe.findMany({
            where: {
                author_id: userId,
                OR: [{ status: null }, { NOT: { status: 'HIDDEN' } }],
            },
            select: {
                recipe_id: true,
                title: true,
                status: true,
                created_at: true,
            },
        }),
        prisma.recipe_submission.findMany({
            where: { submitter_id: userId },
            select: {
                submission_id: true,
                title: true,
                status: true,
                created_at: true,
            },
        }),
    ]);

    const combined = [
        ...recipes.map((r) => ({
            item_id: String(r.recipe_id),
            title: r.title,
            status: r.status || 'APPROVED',
            created_at: r.created_at,
            source: 'recipe',
        })),
        ...submissions.map((rs) => ({
            item_id: String(rs.submission_id),
            title: rs.title,
            status: rs.status || 'PENDING',
            created_at: rs.created_at,
            source: 'submission',
        })),
    ].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

    res.json({
        status: 'success',
        user,
        recipes: combined,
    });
};

// POST /api/admin/users
const createUser = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;

    // Log để debug
    console.log('📦 Nhận request POST /api/admin/users');
    console.log('Headers:', req.headers['content-type']);
    console.log('Body:', req.body);

    if (!req.body || Object.keys(req.body).length === 0) {
        throw new AppError('Vui lòng nhập đầy đủ thông tin.', 400);
    }

    const body = req.body || {};
    const { email, password, full_name, role } = body;
    if (!email || !password || !full_name) {
        throw new AppError('Vui lòng điền đủ Họ tên, Email và Mật khẩu', 400);
    }

    const targetRole = String(role || 'USER').toUpperCase();

    const createdUser = await prisma.$transaction(async (tx) => {
        const existing = await tx.app_user.findFirst({
            where: { email },
            select: { user_id: true },
        });
        if (existing) throw new AppError('Email đã được sử dụng', 400);

        const hashedPassword = await bcrypt.hash(password, 10);
        const userRow = await tx.app_user.create({
            data: {
                email,
                password_hash: hashedPassword,
                full_name,
                status: 'ACTIVE',
            },
            select: {
                user_id: true,
                email: true,
                full_name: true,
                create_at: true,
            },
        });

        let roleRecord = await tx.role.findFirst({
            where: { role_name: targetRole },
            select: { role_id: true },
        });
        if (!roleRecord) {
            roleRecord = await tx.role.create({
                data: { role_name: targetRole },
                select: { role_id: true },
            });
        }

        await tx.user_role.create({
            data: {
                user_id: userRow.user_id,
                role_id: roleRecord.role_id,
            },
        });

        return userRow;
    });

    res.status(201).json({
        status: 'success',
        user: { ...createdUser, role: targetRole.toLowerCase() },
    });
};

// PUT /api/admin/users/:id
const updateUser = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;

    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new AppError('ID người dùng không hợp lệ', 400);
    }
    if (!req.body || Object.keys(req.body).length === 0) {
        throw new AppError('Dữ liệu cập nhật trống', 400);
    }
    const body = req.body || {};
    const { email, full_name, role, password } = body;

    await prisma.$transaction(async (tx) => {
        const existing = await tx.app_user.findUnique({
            where: { user_id: userId },
            select: { user_id: true },
        });
        if (!existing) throw new AppError('Người dùng không tồn tại', 404);

        const updateData = {
            email,
            full_name,
        };

        if (password && password.trim() !== '') {
            updateData.password_hash = await bcrypt.hash(password, 10);
        }

        await tx.app_user.update({
            where: { user_id: userId },
            data: updateData,
        });

        if (role) {
            const targetRole = String(role).toUpperCase();
            const roleRecord = await tx.role.findFirst({
                where: { role_name: targetRole },
                select: { role_id: true },
            });
            if (roleRecord) {
                await tx.user_role.deleteMany({
                    where: { user_id: userId },
                });
                await tx.user_role.create({
                    data: {
                        user_id: userId,
                        role_id: roleRecord.role_id,
                    },
                });
            }
        }
    });

    res.json({ status: 'success', message: 'Cập nhật thành công' });
};

// DELETE /api/admin/users/:id
const deleteUser = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;

    const userId = Number(req.params.id);
    const authUserId = Number(req.authUser?.user_id);
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new AppError('ID người dùng không hợp lệ', 400);
    }

    // Ngăn admin tự xóa mình
    if (Number.isInteger(authUserId) && userId === authUserId) {
        throw new AppError('Bạn không thể tự xóa tài khoản của mình', 400);
    }

    const updated = await prisma.app_user.updateMany({
        where: { user_id: userId },
        data: {
            status: 'DELETED',
            deleted_at: new Date(),
        },
    });

    if (updated.count === 0) throw new AppError('Người dùng không tồn tại', 404);

    res.json({ status: 'success', message: 'Đã xóa người dùng' });
};

// GET /api/admin/users/:id/security
const getUserSecurity = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;
    await ensureAuthSecurityReady();

    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new AppError('ID người dùng không hợp lệ', 400);
    }

    const user = await prisma.app_user.findUnique({
        where: { user_id: userId },
        select: {
            user_id: true,
            email: true,
            full_name: true,
            status: true,
            failed_login_attempts: true,
            last_failed_login_at: true,
            locked_at: true,
            locked_reason: true,
            two_factor_enabled: true,
            password_updated_at: true,
            create_at: true,
        },
    });

    if (!user) {
        throw new AppError('Người dùng không tồn tại', 404);
    }

    const logs = await prisma.login_history.findMany({
        where: { user_id: userId },
        orderBy: { created_at: 'desc' },
        take: 20,
    });

    const anomalies = [];
    if (user.status === 'BLOCKED') {
        anomalies.push(user.locked_reason || 'Tài khoản đang bị khóa');
    }
    if ((user.failed_login_attempts || 0) >= 5) {
        anomalies.push(`Đăng nhập sai liên tiếp ${user.failed_login_attempts}/10 lần`);
    }
    const recentFailed = logs.filter((l) => !l.is_success).length;
    if (recentFailed >= 5) {
        anomalies.push(`${recentFailed} lần đăng nhập thất bại trong 20 lượt gần nhất`);
    }
    const distinctIps = new Set(logs.map((l) => l.ip_address).filter(Boolean));
    if (distinctIps.size >= 3) {
        anomalies.push(`Đăng nhập từ ${distinctIps.size} địa chỉ IP khác nhau gần đây`);
    }

    res.json({
        status: 'success',
        security: {
            user_id: user.user_id,
            status: user.status,
            failed_login_attempts: user.failed_login_attempts || 0,
            last_failed_login_at: user.last_failed_login_at,
            locked_at: user.locked_at,
            locked_reason: user.locked_reason,
            two_factor_enabled: Boolean(user.two_factor_enabled),
            password_updated_at: user.password_updated_at || user.create_at,
        },
        anomalies,
        logs,
    });
};

// PATCH /api/admin/users/:id/lock-status
const updateUserLockStatus = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;
    await ensureAuthSecurityReady();

    const userId = Number(req.params.id);
    const authUserId = Number(req.authUser?.user_id);
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new AppError('ID người dùng không hợp lệ', 400);
    }

    const action = String(req.body?.action || '').trim().toUpperCase();
    if (action !== 'LOCK' && action !== 'UNLOCK') {
        throw new AppError('Hành động không hợp lệ (chỉ chấp nhận LOCK hoặc UNLOCK)', 400);
    }

    if (action === 'LOCK' && Number.isInteger(authUserId) && userId === authUserId) {
        throw new AppError('Bạn không thể tự khóa tài khoản của chính mình', 400);
    }

    const existing = await prisma.app_user.findUnique({
        where: { user_id: userId },
        select: { user_id: true, status: true },
    });
    if (!existing || existing.status === 'DELETED') {
        throw new AppError('Người dùng không tồn tại', 404);
    }

    if (action === 'UNLOCK') {
        await prisma.app_user.update({
            where: { user_id: userId },
            data: {
                status: 'ACTIVE',
                failed_login_attempts: 0,
                last_failed_login_at: null,
                locked_at: null,
                locked_reason: null,
            },
        });
        return res.json({
            status: 'success',
            message: 'Đã mở khóa tài khoản thành công',
            userStatus: 'ACTIVE',
        });
    }

    const reason = String(req.body?.reason || '').trim() || 'Tài khoản bị khóa bởi quản trị viên';
    await prisma.$transaction([
        prisma.app_user.update({
            where: { user_id: userId },
            data: {
                status: 'BLOCKED',
                locked_at: new Date(),
                locked_reason: reason,
            },
        }),
        prisma.refresh_token.updateMany({
            where: { user_id: userId, is_revoked: false },
            data: { is_revoked: true },
        }),
    ]);

    return res.json({
        status: 'success',
        message: 'Đã khóa tài khoản thành công',
        userStatus: 'BLOCKED',
    });
};

// GET /api/admin/users/security/system-logs
const getSystemSecurityLogs = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;
    const snapshot = await getSecurityMonitorSnapshot();
    res.json({
        status: 'success',
        ...snapshot,
    });
};

// POST /api/admin/users/security/unban
const unbanSystemClient = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;
    const key = String(req.body?.key || '').trim();
    if (!key) {
        throw new AppError('Thiếu khóa IP/thiết bị cần gỡ chặn', 400);
    }
    const removed = await unbanClientKey(key);
    res.json({
        status: 'success',
        removed,
        message: removed ? 'Đã gỡ chặn IP/thiết bị thành công' : 'IP/thiết bị này không có trong danh sách chặn',
    });
};

module.exports = {
    listUsers,
    getUserRecipes,
    getUserSecurity,
    updateUserLockStatus,
    getSystemSecurityLogs,
    unbanSystemClient,
    createUser,
    updateUser,
    deleteUser,
};
