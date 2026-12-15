const {
    recommendRecipesByIngredientIds,
} = require('../services/recipeRecommendService');
const {
    recommendCollaborativeRecipesForUser,
    getAlsoLikedRecipesForRecipe,
} = require('../services/collaborativeRecommendService');
const { prisma } = require('../config/db');

const createRecipeRecommendHandler = (dbClient, recommendFn = recommendRecipesByIngredientIds) => {
    return async (req, res) => {
        try {
            const { ingredient_ids } = req.body || {};
            const userId = req.authUser?.user_id || null;

            const rows = await recommendFn(dbClient, ingredient_ids, userId);

            // Ghi log để tránh lặp lần sau (fire-and-forget)
            if (userId && rows.length > 0) {
                prisma.recommendation_log.create({
                    data: {
                        user_id: userId,
                        input_type: 'INGREDIENT',
                        input_data: { ingredient_ids: ingredient_ids || [] },
                        result: rows.map((r) => ({ recipe_id: r.recipe_id, title: r.title })),
                    },
                }).catch(() => {});
            }

            return res.json({
                status: 'success',
                total_found: rows.length,
                is_personalized: rows[0]?.is_personalized || false,
                recipes: rows,
            });
        } catch (error) {
            if (error?.statusCode === 400) {
                return res.status(400).json({ error: error.message });
            }
            console.error('❌ Lỗi API Gợi ý:', error?.message || error);
            return res.status(500).json({ error: 'Lỗi truy vấn món ăn' });
        }
    };
};

const createCollaborativeRecommendHandler = (
    dbClient,
    collabFn = recommendCollaborativeRecipesForUser
) => {
    return async (req, res) => {
        try {
            const userId = req.authUser?.user_id || null;
            if (!userId) {
                return res.status(401).json({ error: 'Yêu cầu đăng nhập để nhận gợi ý theo gu' });
            }

            const limit = req.query?.limit ? Number(req.query.limit) : 15;
            const data = await collabFn(dbClient, userId, { limit });

            return res.json({
                status: 'success',
                strategy: data.strategy,
                based_on_count: data.based_on_count,
                total_found: data.recipes.length,
                recipes: data.recipes,
            });
        } catch (error) {
            if (error?.statusCode === 400) {
                return res.status(400).json({ error: error.message });
            }
            console.error('❌ Lỗi API Gợi ý Collaborative:', error?.message || error);
            return res.status(500).json({ error: 'Lỗi truy vấn gợi ý theo cộng đồng' });
        }
    };
};

const createAlsoLikedRecipesHandler = (
    dbClient,
    alsoLikedFn = getAlsoLikedRecipesForRecipe
) => {
    return async (req, res) => {
        try {
            const recipeId = req.params?.id;
            const userId = req.authUser?.user_id || null;
            const limit = req.query?.limit ? Number(req.query.limit) : 10;

            const data = await alsoLikedFn(dbClient, recipeId, userId, { limit });

            return res.json({
                status: 'success',
                recipe_id: data.recipe_id,
                total_seed_users: data.total_seed_users,
                total_found: data.recipes.length,
                recipes: data.recipes,
            });
        } catch (error) {
            if (error?.statusCode === 400) {
                return res.status(400).json({ error: error.message });
            }
            console.error('❌ Lỗi API Also-Liked:', error?.message || error);
            return res.status(500).json({ error: 'Lỗi truy vấn món liên quan' });
        }
    };
};

module.exports = {
    createRecipeRecommendHandler,
    createCollaborativeRecommendHandler,
    createAlsoLikedRecipesHandler,
};

