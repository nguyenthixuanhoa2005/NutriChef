'use strict';

const { prisma, normalizePrismaResult } = require('../config/db');
const { updateAchievementProgress } = require('../services/achievementService');

// POST /api/meal-sets/favorite
const saveFavoriteMealSet = async (req, res) => {
    try {
        const {
            name,
            targetCalories,
            mealType,
            goalType,
            imageUrl,
            recipeIds,
        } = req.body || {};

        const normalizedRecipeIds = [...new Set(
            (Array.isArray(recipeIds) ? recipeIds : [])
                .map((id) => Number(id))
                .filter((id) => Number.isInteger(id) && id > 0)
        )];

        if (normalizedRecipeIds.length === 0) {
            return res.status(400).json({
                status: 'error',
                message: 'Danh sách món ăn không hợp lệ',
            });
        }

        const normalizedGoalInput = String(goalType || '').trim().toUpperCase();
        const goalTypeMap = {
            LOSE: 'LOSE_WEIGHT',
            LOSE_WEIGHT: 'LOSE_WEIGHT',
            MAINTAIN: 'MAINTAIN',
            GAIN: 'GAIN_WEIGHT',
            GAIN_WEIGHT: 'GAIN_WEIGHT',
        };
        const dbGoalType = goalTypeMap[normalizedGoalInput] || 'MAINTAIN';

        const targetCaloriesValue = Number(targetCalories);
        const sanitizedTargetCalories = Number.isFinite(targetCaloriesValue)
            ? Math.max(0, Math.round(targetCaloriesValue * 100) / 100)
            : null;

        const txResult = await prisma.$transaction(async (tx) => {
            const matchedCount = await tx.recipe.count({
                where: {
                    recipe_id: { in: normalizedRecipeIds },
                },
            });

            if (matchedCount !== normalizedRecipeIds.length) {
                return { errorStatus: 400, errorMessage: 'Có món ăn không tồn tại trong hệ thống' };
            }

            const createdMealSet = await tx.meal_set.create({
                data: {
                    name: String(name || '').trim() || 'Mâm cơm yêu thích',
                    target_calories: sanitizedTargetCalories,
                    meal_type: String(mealType || '').trim() || null,
                    user_id: req.authUser.user_id,
                    image_url: String(imageUrl || '').trim() || null,
                    goal_type: dbGoalType,
                },
                select: { meal_set_id: true },
            });

            const mealSetId = createdMealSet.meal_set_id;

            await tx.meal_set_recipe.createMany({
                data: normalizedRecipeIds.map((recipeId) => ({
                    meal_set_id: mealSetId,
                    recipe_id: recipeId,
                })),
                skipDuplicates: true,
            });

            await tx.favorite_meal_set.upsert({
                where: {
                    user_id_meal_set_id: {
                        user_id: req.authUser.user_id,
                        meal_set_id: mealSetId,
                    },
                },
                create: {
                    user_id: req.authUser.user_id,
                    meal_set_id: mealSetId,
                },
                update: {
                    saved_at: new Date(),
                },
            });

            return { mealSetId };
        });

        if (txResult.errorStatus) {
            return res.status(txResult.errorStatus).json({
                status: 'error',
                message: txResult.errorMessage,
            });
        }

        // Hook cập nhật thành tựu (sau khi commit thành công)
        updateAchievementProgress(req.authUser.user_id, 'MEAL_SET_COUNT').catch(console.error);

        const finalMealSet = await prisma.meal_set.findUnique({
            where: { meal_set_id: txResult.mealSetId },
            select: {
                meal_set_id: true,
                name: true,
                target_calories: true,
                total_calories: true,
                meal_type: true,
                goal_type: true,
                image_url: true,
                created_at: true,
            },
        });

        return res.json({
            status: 'success',
            message: 'Đã lưu mâm cơm yêu thích',
            mealSet: normalizePrismaResult(finalMealSet),
            recipeCount: normalizedRecipeIds.length,
        });
    } catch (error) {
        console.error('❌ Lỗi API lưu meal set yêu thích:', error.message);
        return res.status(500).json({
            status: 'error',
            message: 'Lỗi lưu mâm cơm yêu thích',
        });
    }
};

// GET /api/meal-sets/favorites
const getFavoriteMealSets = async (req, res) => {
    try {
        const favorites = await prisma.favorite_meal_set.findMany({
            where: { user_id: req.authUser.user_id },
            include: {
                meal_set: {
                    include: {
                        _count: {
                            select: { meal_set_recipes: true },
                        },
                    },
                },
            },
        });

        const mealSets = favorites
            .map((fms) => {
                const ms = fms.meal_set;
                return normalizePrismaResult({
                    meal_set_id: ms.meal_set_id,
                    name: ms.name,
                    meal_type: ms.meal_type,
                    goal_type: ms.goal_type,
                    target_calories: ms.target_calories,
                    total_calories: ms.total_calories,
                    image_url: ms.image_url,
                    created_at: ms.created_at,
                    saved_at: fms.saved_at,
                    recipe_count: ms._count?.meal_set_recipes || 0,
                });
            })
            .sort((a, b) => {
                const dateA = new Date(a.saved_at || a.created_at || 0).getTime();
                const dateB = new Date(b.saved_at || b.created_at || 0).getTime();
                return dateB - dateA;
            });

        return res.json({
            status: 'success',
            mealSets,
        });
    } catch (error) {
        console.error('❌ Lỗi API meal-sets/favorites:', error.message);
        return res.status(500).json({ error: 'Lỗi truy vấn mâm cơm yêu thích' });
    }
};

// GET /api/meal-sets/:id/recipes
const getMealSetRecipes = async (req, res) => {
    try {
        const mealSetId = Number(req.params.id);
        if (!Number.isInteger(mealSetId) || mealSetId <= 0) {
            return res.status(400).json({ error: 'ID mâm cơm không hợp lệ' });
        }

        const favorite = await prisma.favorite_meal_set.findUnique({
            where: {
                user_id_meal_set_id: {
                    user_id: req.authUser.user_id,
                    meal_set_id: mealSetId,
                },
            },
            select: { meal_set_id: true },
        });

        if (!favorite) {
            return res.status(404).json({ error: 'Không tìm thấy mâm cơm yêu thích' });
        }

        const items = await prisma.meal_set_recipe.findMany({
            where: { meal_set_id: mealSetId },
            include: {
                recipe: {
                    select: {
                        recipe_id: true,
                        title: true,
                        image_url: true,
                        total_calories: true,
                        cooking_time: true,
                        difficulty: true,
                        ingredients_json: true,
                    },
                },
            },
            orderBy: { recipe_id: 'desc' },
        });

        const recipes = items.map((item) => normalizePrismaResult(item.recipe));

        return res.json({
            status: 'success',
            recipes,
        });
    } catch (error) {
        console.error('❌ Lỗi API meal-sets/:id/recipes:', error.message);
        return res.status(500).json({ error: 'Lỗi truy vấn món trong mâm cơm yêu thích' });
    }
};

module.exports = { saveFavoriteMealSet, getFavoriteMealSets, getMealSetRecipes };
