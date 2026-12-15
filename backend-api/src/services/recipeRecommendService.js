// src/services/recipeRecommendService.js
// Recommendation system: ingredient matching + personalization từ user_preference + rating boost + collaborative filtering

const { normalizePrismaResult } = require('../config/db');
const {
    splitCsv,
    filterRecipesByPreference,
    computeCollaborativeScoresForUser,
} = require('./collaborativeRecommendService');

const normalizeIngredientIds = (ingredientIds) => {
    if (!Array.isArray(ingredientIds) || ingredientIds.length === 0) return null;
    const normalized = ingredientIds
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0);
    if (normalized.length === 0) return null;
    return [...new Set(normalized)];
};

// Tính score tổng hợp cho mỗi recipe sau khi có match_count và match_ratio
const computeScore = (
    recipe,
    preference,
    preferredDishTypes = new Set(),
    favoriteIds = new Set(),
    collabScoreMap = new Map()
) => {
    const matchCount  = Number(recipe.match_count)  || 0;
    const matchRatio  = Number(recipe.match_ratio)  || 0;
    const avgRating   = Number(recipe.avg_rating)   || 0;
    const calories    = Number(recipe.total_calories) || 0;

    // Base score: 60% match_ratio + 30% match_count (chuẩn hóa về 0-1 với tối đa 10 nguyên liệu) + 10% rating
    let score = matchRatio * 0.6
        + Math.min(matchCount / 10, 1) * 0.3
        + (avgRating / 5) * 0.1;

    if (favoriteIds.has(Number(recipe.recipe_id))) {
        score += 0.06;
    }
    const dishTypeKey = String(recipe.dish_type || '').trim().toLowerCase();
    if (dishTypeKey && preferredDishTypes.has(dishTypeKey)) {
        score += 0.05;
    }

    // Collaborative Filtering boost: cộng thêm điểm nếu nhiều người cùng gu thích món này
    const collabMeta = collabScoreMap.get(Number(recipe.recipe_id));
    if (collabMeta && collabMeta.score > 0) {
        score += Math.min(collabMeta.score / 3, 1) * 0.12;
    }

    if (!preference) return score;

    const goal = String(preference.current_goal || '').toUpperCase();

    // Bonus nhỏ khi calorie phù hợp mục tiêu
    if (goal === 'LOSE_WEIGHT' && calories > 0 && calories < 450) score += 0.05;
    if (goal === 'GAIN_WEIGHT' && calories > 600) score += 0.05;
    if (goal === 'MAINTAIN' && calories >= 400 && calories <= 700) score += 0.03;

    return score;
};

const recommendRecipesByIngredientIds = async (prismaClient, ingredientIds, userId = null) => {
    const normalizedIngredientIds = normalizeIngredientIds(ingredientIds);
    if (!normalizedIngredientIds) {
        const error = new Error('Danh sách nguyên liệu không hợp lệ');
        error.statusCode = 400;
        throw error;
    }

    // 1. Lấy preference, lịch sử yêu thích và điểm Collaborative Filtering nếu có userId
    let preference = null;
    const favoriteIds = new Set();
    const preferredDishTypes = new Set();
    let collabScoreMap = new Map();
    if (userId) {
        if (prismaClient.user_preference?.findUnique) {
            preference = await prismaClient.user_preference.findUnique({
                where: { user_id: Number(userId) },
            });
        }
        if (prismaClient.favorite_recipe?.findMany) {
            const favs = await prismaClient.favorite_recipe.findMany({
                where: { user_id: Number(userId) },
                select: {
                    recipe_id: true,
                    recipe: { select: { dish_type: true } },
                },
            });
            favs.forEach((f) => {
                if (f.recipe_id) favoriteIds.add(Number(f.recipe_id));
                const dt = String(f.recipe?.dish_type || '').trim().toLowerCase();
                if (dt) preferredDishTypes.add(dt);
            });
        }
        if (prismaClient.meal_plan_item?.findMany) {
            const cooked = await prismaClient.meal_plan_item.findMany({
                where: {
                    is_cooked: true,
                    recipe_id: { not: null },
                    meal_plan: { user_id: Number(userId) },
                },
                select: {
                    recipe_id: true,
                    recipe: { select: { dish_type: true } },
                },
                take: 30,
            });
            cooked.forEach((c) => {
                const dt = String(c.recipe?.dish_type || '').trim().toLowerCase();
                if (dt) preferredDishTypes.add(dt);
            });
        }

        try {
            const collabResult = await computeCollaborativeScoresForUser(
                prismaClient,
                Number(userId),
                { includeInteracted: false }
            );
            collabScoreMap = collabResult.candidateScores;
        } catch {
            collabScoreMap = new Map();
        }
    }

    // 2. Lấy danh sách recipe_id user đã thấy gần đây (tránh lặp)
    let seenRecipeIds = new Set();
    if (userId && prismaClient.recommendation_log?.findMany) {
        const recentLogs = await prismaClient.recommendation_log.findMany({
            where: { user_id: Number(userId) },
            orderBy: { created_at: 'desc' },
            take: 5,
            select: { result: true },
        });
        for (const log of recentLogs) {
            const result = log.result;
            if (Array.isArray(result)) {
                result.forEach((r) => {
                    const id = Number(r?.recipe_id);
                    if (id > 0) seenRecipeIds.add(id);
                });
            }
        }
    }

    // 3. Query: ingredient match + avg rating trong 1 lần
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
            COUNT(DISTINCT CASE
                WHEN rim.ingredient_id = ANY(${normalizedIngredientIds}::int[]) THEN rim.ingredient_id
            END)::int AS match_count,
            COUNT(DISTINCT rim.ingredient_id)::int AS total_ingredients,
            ROUND(
                COUNT(DISTINCT CASE
                    WHEN rim.ingredient_id = ANY(${normalizedIngredientIds}::int[]) THEN rim.ingredient_id
                END)::numeric
                / NULLIF(COUNT(DISTINCT rim.ingredient_id), 0),
                4
            ) AS match_ratio,
            COALESCE(ROUND(AVG(rat.score)::numeric, 2), 0) AS avg_rating,
            COUNT(rat.rating_id)::int AS rating_count,
            ARRAY_AGG(DISTINCT i.name)
                FILTER (WHERE rim.ingredient_id = ANY(${normalizedIngredientIds}::int[]))
                AS matched_ingredient_names
        FROM recipe r
        INNER JOIN recipe_ingredient_map rim ON r.recipe_id = rim.recipe_id
        INNER JOIN ingredient i ON i.ingredient_id = rim.ingredient_id
        LEFT JOIN rating rat ON rat.recipe_id = r.recipe_id
        WHERE r.status = 'APPROVED'
          AND r.recipe_id IN (
              SELECT recipe_id FROM recipe_ingredient_map
              WHERE ingredient_id = ANY(${normalizedIngredientIds}::int[])
          )
        GROUP BY
            r.recipe_id, r.title, r.description, r.ingredients_json, r.steps_json,
            r.dish_type, r.image_url, r.total_calories, r.cooking_time, r.difficulty, r.status
        LIMIT 60
    `;

    let results = normalizePrismaResult(rows);

    // 4. Filter cứng: loại nguyên liệu dị ứng / không thích / chế độ ăn chay
    results = filterRecipesByPreference(results, preference);

    // 5. Loại công thức user đã thấy gần đây (nếu còn đủ kết quả)
    const filtered = seenRecipeIds.size > 0
        ? results.filter((r) => !seenRecipeIds.has(Number(r.recipe_id)))
        : results;
    // Nếu sau khi lọc còn ít hơn 3 món thì giữ nguyên (không lọc seen)
    const finalPool = filtered.length >= 3 ? filtered : results;

    // 6. Tính score và sắp xếp
    finalPool.forEach((recipe) => {
        recipe._score = computeScore(
            recipe,
            preference,
            preferredDishTypes,
            favoriteIds,
            collabScoreMap
        );
    });
    finalPool.sort((a, b) => b._score - a._score);

    // 7. Lấy top 20 và gắn match_label để frontend hiển thị badge
    const top20 = finalPool.slice(0, 20).map((recipe) => {
        const { _score, ...rest } = recipe;
        const ratio = Number(rest.match_ratio) || 0;
        const matchPct = Math.round(ratio * 100);
        const collabMeta = collabScoreMap.get(Number(rest.recipe_id));
        const baseItem = {
            ...rest,
            match_percent: matchPct,
            is_perfect_match: ratio >= 1,
            is_personalized: Boolean(preference || collabScoreMap.size > 0),
        };
        if (collabMeta && collabMeta.score > 0) {
            baseItem.collab_score = collabMeta.score;
            baseItem.similar_users_count = collabMeta.similarUsersCount;
            baseItem.recommend_reason = `${collabMeta.similarUsersCount} người có gu giống bạn cũng thích`;
        }
        return baseItem;
    });

    return top20;
};

module.exports = {
    normalizeIngredientIds,
    splitCsv,
    recommendRecipesByIngredientIds,
};
