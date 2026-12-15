'use strict';

const { prisma } = require('../config/db');

const PASSWORD_ROTATION_DAYS = 90;

const sanitizeUser = (row, roles = []) => {
    const passwordRefDate = row.password_updated_at || row.create_at || null;
    const passwordAgeDays = passwordRefDate
        ? Math.floor((Date.now() - new Date(passwordRefDate).getTime()) / (24 * 60 * 60 * 1000))
        : 0;

    return {
        userId: row.user_id,
        email: row.email,
        fullName: row.full_name,
        avatarUrl: row.avatar_url,
        status: row.status,
        equippedTitle: row.equipped_title || null,
        twoFactorEnabled: Boolean(row.two_factor_enabled),
        passwordUpdatedAt: passwordRefDate,
        passwordAgeDays,
        passwordChangeRecommended: passwordAgeDays >= PASSWORD_ROTATION_DAYS,
        roles,
        primaryRole: roles[0] || 'USER',
    };
};

const getUserRoles = async (userId) => {
    const userRoles = await prisma.user_role.findMany({
        where: { user_id: Number(userId) },
        include: {
            role: {
                select: { role_name: true },
            },
        },
        orderBy: {
            role: {
                role_name: 'asc',
            },
        },
    });

    return userRoles
        .map((ur) => String(ur.role?.role_name || '').toUpperCase())
        .filter(Boolean);
};

const ensureUserRoleAssigned = async (userId, roleName) => {
    const normalizedRole = String(roleName).toUpperCase();
    let roleRecord = await prisma.role.findFirst({
        where: {
            role_name: {
                equals: normalizedRole,
                mode: 'insensitive',
            },
        },
        select: { role_id: true },
    });

    if (!roleRecord) {
        roleRecord = await prisma.role.create({
            data: { role_name: normalizedRole },
            select: { role_id: true },
        });
    }

    await prisma.user_role.createMany({
        data: [
            {
                user_id: Number(userId),
                role_id: roleRecord.role_id,
            },
        ],
        skipDuplicates: true,
    });
};

const getActivePremium = async (userId) => {
    if (!prisma.user_premium_history?.findFirst) {
        return null;
    }

    const activePremium = await prisma.user_premium_history.findFirst({
        where: {
            user_id: Number(userId),
            end_date: { gt: new Date() },
        },
        include: {
            premium_plan: {
                select: { plan_name: true },
            },
        },
        orderBy: { end_date: 'desc' },
    });

    if (!activePremium) {
        return null;
    }

    return {
        planName: activePremium.premium_plan?.plan_name || null,
        expiryDate: activePremium.end_date,
    };
};

const buildAuthenticatedUser = async (row) => {
    const [roles, premium] = await Promise.all([
        getUserRoles(row.user_id),
        getActivePremium(row.user_id),
    ]);
    const user = sanitizeUser(row, roles);
    if (premium) {
        user.premium = premium;
    }
    return user;
};

module.exports = {
    sanitizeUser,
    getUserRoles,
    getActivePremium,
    buildAuthenticatedUser,
    ensureUserRoleAssigned,
};
