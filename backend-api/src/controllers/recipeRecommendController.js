const {
    recommendRecipesByIngredientIds,
} = require('../services/recipeRecommendService');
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

module.exports = {
    createRecipeRecommendHandler,
};

