'use strict';

const { prisma } = require('../config/db');

/**
 * Lấy danh sách thành tựu và tiến độ của người dùng
 */
const getUserAchievements = async (userId) => {
    try {
        console.log(`[AchievementService] Fetching achievements for user ${userId}...`);
        const achievements = await prisma.achievement.findMany({
            include: {
                user_achievements: {
                    where: { user_id: Number(userId) },
                },
            },
            orderBy: { achievement_id: 'asc' },
        });

        const rows = achievements.map((a) => {
            const ua = a.user_achievements?.[0] || null;
            return {
                achievement_id: a.achievement_id,
                name: a.name,
                description: a.description,
                criteria_type: a.criteria_type,
                criteria_value: a.criteria_value,
                title_reward: a.title_reward,
                icon_url: a.icon_url,
                progress: ua?.progress ?? 0,
                is_completed: ua?.is_completed ?? false,
                completed_at: ua?.completed_at ?? null,
            };
        });

        console.log(`[AchievementService] Found ${rows.length} achievements.`);
        return rows;
    } catch (error) {
        console.error('❌ Lỗi getUserAchievements:', error.message);
        // Trả về mảng rỗng thay vì crash nếu bảng chưa sẵn sàng
        if (
            error?.code === 'P2021' ||
            String(error?.message || '').includes('relation "achievement" does not exist')
        ) {
            console.warn('[AchievementService] Table "achievement" does not exist yet.');
            return [];
        }
        throw error;
    }
};

/**
 * Cập nhật tiến độ thành tựu cho người dùng
 * @param {number} userId
 * @param {string} criteriaType RECIPE_COUNT, REVIEW_COUNT, FAVORITE_COUNT, MEAL_SET_COUNT
 */
const updateAchievementProgress = async (userId, criteriaType) => {
    const normalizedUserId = Number(userId);
    // 1. Lấy tất cả các thành tựu thuộc loại criteriaType
    const achievements = await prisma.achievement.findMany({
        where: { criteria_type: criteriaType },
        select: {
            achievement_id: true,
            criteria_value: true,
            title_reward: true,
        },
    });

    if (achievements.length === 0) return;

    // 2. Đếm số lượng thực tế từ các bảng liên quan
    let actualCount = 0;
    switch (criteriaType) {
        case 'RECIPE_COUNT':
            actualCount = await prisma.recipe.count({
                where: { author_id: normalizedUserId, status: 'APPROVED' },
            });
            break;
        case 'REVIEW_COUNT':
            actualCount = await prisma.rating.count({
                where: { user_id: normalizedUserId },
            });
            break;
        case 'FAVORITE_COUNT':
            actualCount = await prisma.favorite_recipe.count({
                where: { user_id: normalizedUserId },
            });
            break;
        case 'MEAL_SET_COUNT':
            actualCount = await prisma.favorite_meal_set.count({
                where: { user_id: normalizedUserId },
            });
            break;
    }

    // 3. Cập nhật bảng user_achievement cho từng thành tựu
    for (const achievement of achievements) {
        const isCompleted = actualCount >= achievement.criteria_value;
        const key = {
            user_id: normalizedUserId,
            achievement_id: achievement.achievement_id,
        };

        const existing = await prisma.user_achievement.findUnique({
            where: { user_id_achievement_id: key },
            select: { is_completed: true, completed_at: true },
        });

        const completedAt = existing
            ? (isCompleted && !existing.is_completed ? new Date() : existing.completed_at)
            : (isCompleted ? new Date() : null);

        await prisma.user_achievement.upsert({
            where: { user_id_achievement_id: key },
            create: {
                user_id: normalizedUserId,
                achievement_id: achievement.achievement_id,
                progress: actualCount,
                is_completed: isCompleted,
                completed_at: completedAt,
            },
            update: {
                progress: actualCount,
                is_completed: isCompleted,
                completed_at: completedAt,
            },
        });
    }
};

/**
 * Đặt danh hiệu cho người dùng
 */
const equipTitle = async (userId, title) => {
    const normalizedUserId = Number(userId);
    if (title !== null) {
        const unlocked = await prisma.user_achievement.findFirst({
            where: {
                user_id: normalizedUserId,
                is_completed: true,
                achievement: {
                    title_reward: title,
                },
            },
            select: { achievement_id: true },
        });

        if (!unlocked) {
            throw new Error('Bạn chưa mở khóa danh hiệu này');
        }
    }

    await prisma.app_user.update({
        where: { user_id: normalizedUserId },
        data: { equipped_title: title },
    });
};

module.exports = {
    getUserAchievements,
    updateAchievementProgress,
    equipTitle,
};
