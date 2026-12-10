'use strict';

const { prisma } = require('../config/db');

const sanitizeUser = (row, roles = []) => ({
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    status: row.status,
    equippedTitle: row.equipped_title || null,
    roles,
    primaryRole: roles[0] || 'USER',
});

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

module.exports = {
    sanitizeUser,
    getUserRoles,
    ensureUserRoleAssigned,
};
