'use strict';

const { prisma } = require('../../config/db');
const { ensureAdminRole } = require('../../middlewares/auth');

// GET /api/admin/stats
const getStats = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) {
        return;
    }

    const [totalUsers, totalRecipes, pendingSubmissions, totalIngredients, recentRecipes] = await Promise.all([
        prisma.app_user.count({
            where: { NOT: { status: 'DELETED' } },
        }),
        prisma.recipe.count({
            where: { NOT: { status: 'HIDDEN' } },
        }),
        prisma.recipe_submission.count({
            where: { status: 'PENDING' },
        }),
        prisma.ingredient.count({
            where: { status: 'ACTIVE' },
        }),
        prisma.recipe.findMany({
            where: { NOT: { status: 'HIDDEN' } },
            select: {
                title: true,
                created_at: true,
                app_user: {
                    select: { full_name: true },
                },
            },
            orderBy: { created_at: 'desc' },
            take: 5,
        }),
    ]);

    const recentActivities = recentRecipes.map((r) => ({
        title: r.title,
        created_at: r.created_at,
        author_name: r.app_user?.full_name || 'NutriChef',
    }));

    res.json({
        status: 'success',
        stats: {
            totalUsers,
            totalRecipes,
            pendingSubmissions,
            totalIngredients,
        },
        recentActivities,
    });
};

module.exports = { getStats };
