// src/services/recipeRecommendService.js
// Đây là service gợi ý món ăn dựa trên danh sách ID nguyên liệu
// Sử dụng prisma.$queryRaw an toàn với parameterized query để giữ đúng logic đếm khớp & sắp xếp

const { normalizePrismaResult } = require('../config/db');

const normalizeIngredientIds = (ingredientIds) => {
    if (!Array.isArray(ingredientIds) || ingredientIds.length === 0) {
        return null;
    }

    const normalized = ingredientIds
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0);

    if (normalized.length === 0) {
        return null;
    }

    return [...new Set(normalized)];
};

const recommendRecipesByIngredientIds = async (prismaClient, ingredientIds) => {
    const normalizedIngredientIds = normalizeIngredientIds(ingredientIds);

    if (!normalizedIngredientIds) {
        const error = new Error('Danh sách nguyên liệu không hợp lệ');
        error.statusCode = 400;
        throw error;
    }

    const rows = await prismaClient.$queryRaw`
        SELECT
            r.recipe_id,
            r.title,
            r.description,
            r.ingredients_json,
            r.steps_json,
            r.dish_type,
            r.image_url,
            r.total_calories,
            r.cooking_time,
            r.difficulty,
            r.status,
            COUNT(DISTINCT rim.ingredient_id)::int AS match_count,
            ARRAY_AGG(DISTINCT i.name) FILTER (WHERE i.ingredient_id = ANY(${normalizedIngredientIds}::int[])) AS matched_ingredient_names
        FROM recipe r
        INNER JOIN recipe_ingredient_map rim ON r.recipe_id = rim.recipe_id
        INNER JOIN ingredient i ON i.ingredient_id = rim.ingredient_id
        WHERE rim.ingredient_id = ANY(${normalizedIngredientIds}::int[])
          AND r.status = 'APPROVED'
        GROUP BY
            r.recipe_id,
            r.title,
            r.description,
            r.ingredients_json,
            r.steps_json,
            r.dish_type,
            r.image_url,
            r.total_calories,
            r.cooking_time,
            r.difficulty,
            r.status
        ORDER BY match_count DESC, r.recipe_id DESC
        LIMIT 20
    `;

    return normalizePrismaResult(rows);
};

module.exports = {
    normalizeIngredientIds,
    recommendRecipesByIngredientIds,
};
