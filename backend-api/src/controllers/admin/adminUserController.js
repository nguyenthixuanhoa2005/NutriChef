'use strict';

const bcrypt = require('bcryptjs');
const { prisma } = require('../../config/db');
const AppError = require('../../errors/AppError');
const { ensureAdminRole } = require('../../middlewares/auth');

// GET /api/admin/users
const listUsers = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;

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
        throw new AppError('Dữ liệu gửi lên trống (req.body undefined)', 400);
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

module.exports = { listUsers, getUserRecipes, createUser, updateUser, deleteUser };
