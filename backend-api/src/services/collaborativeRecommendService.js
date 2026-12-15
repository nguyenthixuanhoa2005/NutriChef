// src/services/collaborativeRecommendService.js
// Collaborative Filtering (Lọc cộng tác):
// 1. User-based CF: Người 1 thích món A, Người B cũng thích món A & món C -> gợi ý món C cho Người 1.
// 2. Item-based CF: Những người thích món A cũng thường thích món C -> "Người thích món này cũng thích".

const { normalizePrismaResult } = require('../config/db');

const VEGETARIAN_EXCLUDES = [
    'thịt', 'bò', 'heo', 'lợn', 'gà', 'vịt', 'cá', 'tôm', 'cua', 'mực',
    'hải sản', 'sườn', 'ba chỉ', 'xúc xích', 'giò',
];

const WEIGHT_FAVORITE = 3.0;
const WEIGHT_RATING_5 = 3.0;
const WEIGHT_RATING_4 = 2.0;
const WEIGHT_COOKED = 1.5;
const MAX_INTERACTION_WEIGHT = 5.0;

// Tách chuỗi CSV thành mảng lowercase đã trim
const splitCsv = (str) =>
    String(str || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

const buildBlockedIngredientKeywords = (preference) => {
    if (!preference) return [];
    const dietLower = String(preference.diet_type || '').toLowerCase();
    const isVegetarian =
        dietLower.includes('chay') ||
        dietLower.includes('vegetarian') ||
        dietLower.includes('vegan');

    return [
        ...splitCsv(preference.allergy),
        ...splitCsv(preference.dislike_ingredient),
        ...(isVegetarian ? VEGETARIAN_EXCLUDES : []),
    ];
};

const filterRecipesByPreference = (recipes, preference) => {
    if (!Array.isArray(recipes) || recipes.length === 0) return [];
    const blocked = buildBlockedIngredientKeywords(preference);
    if (blocked.length === 0) return recipes;

    return recipes.filter((recipe) => {
        const ings = Array.isArray(recipe.ingredients_json) ? recipe.ingredients_json : [];
        return !ings.some((ing) => {
            const ingName = String(ing?.name || '').toLowerCase();
            return blocked.some((keyword) => ingName.includes(keyword));
        });
    });
};

const addInteractionWeight = (targetMap, recipeId, weight) => {
    const id = Number(recipeId);
    if (!Number.isInteger(id) || id <= 0 || weight <= 0) return;
    const prev = targetMap.get(id) || 0;
    targetMap.set(id, Math.min(prev + weight, MAX_INTERACTION_WEIGHT));
};

const addPeerInteraction = (peerMap, userId, recipeId, weight) => {
    const uid = Number(userId);
    const rid = Number(recipeId);
    if (!Number.isInteger(uid) || uid <= 0 || !Number.isInteger(rid) || rid <= 0 || weight <= 0) {
        return;
    }
    if (!peerMap.has(uid)) {
        peerMap.set(uid, new Map());
    }
    addInteractionWeight(peerMap.get(uid), rid, weight);
};

const getRatingWeight = (score) => {
    const num = Number(score);
    if (num >= 5) return WEIGHT_RATING_5;
    if (num >= 4) return WEIGHT_RATING_4;
    return 0;
};

/**
 * Thu thập lịch sử tương tác tích cực của 1 user:
 * favorite_recipe + rating (>= 4 sao) + meal_plan_item (is_cooked = true)
 */
const getUserTasteProfile = async (prismaClient, userId) => {
    const uid = Number(userId);
    const weights = new Map();
    if (!prismaClient || !Number.isInteger(uid) || uid <= 0) {
        return weights;
    }

    const [favs, highRatings, cookedItems] = await Promise.all([
        prismaClient.favorite_recipe?.findMany
            ? prismaClient.favorite_recipe.findMany({
                where: { user_id: uid },
                select: { recipe_id: true },
            })
            : Promise.resolve([]),
        prismaClient.rating?.findMany
            ? prismaClient.rating.findMany({
                where: { user_id: uid, score: { gte: 4 }, recipe_id: { not: null } },
                select: { recipe_id: true, score: true },
            })
            : Promise.resolve([]),
        prismaClient.meal_plan_item?.findMany
            ? prismaClient.meal_plan_item.findMany({
                where: {
                    is_cooked: true,
                    recipe_id: { not: null },
                    meal_plan: { user_id: uid },
                },
                select: { recipe_id: true },
                take: 100,
            })
            : Promise.resolve([]),
    ]);

    for (const row of favs || []) {
        addInteractionWeight(weights, row.recipe_id, WEIGHT_FAVORITE);
    }
    for (const row of highRatings || []) {
        addInteractionWeight(weights, row.recipe_id, getRatingWeight(row.score));
    }
    for (const row of cookedItems || []) {
        addInteractionWeight(weights, row.recipe_id, WEIGHT_COOKED);
    }

    return weights;
};

/**
 * Tìm những user khác có tương tác ít nhất 1 món trong targetRecipeIds
 */
const findPeerUserIds = async (prismaClient, targetUserId, targetRecipeIds) => {
    if (!prismaClient || targetRecipeIds.length === 0) return [];

    const [favPeers, ratingPeers, cookedPeers] = await Promise.all([
        prismaClient.favorite_recipe?.findMany
            ? prismaClient.favorite_recipe.findMany({
                where: {
                    recipe_id: { in: targetRecipeIds },
                    user_id: { not: targetUserId },
                },
                select: { user_id: true },
                take: 500,
            })
            : Promise.resolve([]),
        prismaClient.rating?.findMany
            ? prismaClient.rating.findMany({
                where: {
                    recipe_id: { in: targetRecipeIds },
                    score: { gte: 4 },
                    user_id: { not: null },
                },
                select: { user_id: true },
                take: 500,
            })
            : Promise.resolve([]),
        prismaClient.meal_plan_item?.findMany
            ? prismaClient.meal_plan_item.findMany({
                where: {
                    recipe_id: { in: targetRecipeIds },
                    is_cooked: true,
                    meal_plan: { user_id: { not: targetUserId } },
                },
                select: { meal_plan: { select: { user_id: true } } },
                take: 500,
            })
            : Promise.resolve([]),
    ]);

    const peerIds = new Set();
    for (const row of favPeers || []) {
        const pid = Number(row.user_id);
        if (Number.isInteger(pid) && pid > 0 && pid !== targetUserId) peerIds.add(pid);
    }
    for (const row of ratingPeers || []) {
        const pid = Number(row.user_id);
        if (Number.isInteger(pid) && pid > 0 && pid !== targetUserId) peerIds.add(pid);
    }
    for (const row of cookedPeers || []) {
        const pid = Number(row.meal_plan?.user_id);
        if (Number.isInteger(pid) && pid > 0 && pid !== targetUserId) peerIds.add(pid);
    }

    return [...peerIds];
};

/**
 * Lấy toàn bộ tương tác tích cực của nhóm peer users
 */
const getPeerTasteProfiles = async (prismaClient, targetUserId, peerUserIds) => {
    const peerMap = new Map();
    if (!prismaClient || peerUserIds.length === 0) return peerMap;

    const [favs, ratings, cooked] = await Promise.all([
        prismaClient.favorite_recipe?.findMany
            ? prismaClient.favorite_recipe.findMany({
                where: { user_id: { in: peerUserIds } },
                select: { user_id: true, recipe_id: true },
                take: 2000,
            })
            : Promise.resolve([]),
        prismaClient.rating?.findMany
            ? prismaClient.rating.findMany({
                where: {
                    user_id: { in: peerUserIds },
                    score: { gte: 4 },
                    recipe_id: { not: null },
                },
                select: { user_id: true, recipe_id: true, score: true },
                take: 2000,
            })
            : Promise.resolve([]),
        prismaClient.meal_plan_item?.findMany
            ? prismaClient.meal_plan_item.findMany({
                where: {
                    is_cooked: true,
                    recipe_id: { not: null },
                    meal_plan: { user_id: { in: peerUserIds } },
                },
                select: {
                    recipe_id: true,
                    meal_plan: { select: { user_id: true } },
                },
                take: 2000,
            })
            : Promise.resolve([]),
    ]);

    for (const row of favs || []) {
        const uid = Number(row.user_id);
        if (uid !== targetUserId) {
            addPeerInteraction(peerMap, uid, row.recipe_id, WEIGHT_FAVORITE);
        }
    }
    for (const row of ratings || []) {
        const uid = Number(row.user_id);
        if (uid !== targetUserId) {
            addPeerInteraction(peerMap, uid, row.recipe_id, getRatingWeight(row.score));
        }
    }
    for (const row of cooked || []) {
        const uid = Number(row.meal_plan?.user_id);
        if (uid !== targetUserId) {
            addPeerInteraction(peerMap, uid, row.recipe_id, WEIGHT_COOKED);
        }
    }

    return peerMap;
};

const computeVectorNorm = (weightMap) => {
    let sumSq = 0;
    for (const w of weightMap.values()) {
        sumSq += w * w;
    }
    return Math.sqrt(sumSq);
};

/**
 * User-based Collaborative Filtering (Cosine Similarity):
 * Trả về Map<recipeId, { score, similarUsersCount, topSharedRecipeIds }>
 */
const computeCollaborativeScoresForUser = async (
    prismaClient,
    userId,
    { includeInteracted = false } = {}
) => {
    const candidateScores = new Map();
    const uid = Number(userId);
    if (!prismaClient || !Number.isInteger(uid) || uid <= 0) {
        return { candidateScores, targetWeights: new Map() };
    }

    const targetWeights = await getUserTasteProfile(prismaClient, uid);
    if (targetWeights.size === 0) {
        return { candidateScores, targetWeights };
    }

    const targetRecipeIds = [...targetWeights.keys()];
    const peerUserIds = await findPeerUserIds(prismaClient, uid, targetRecipeIds);
    if (peerUserIds.length === 0) {
        return { candidateScores, targetWeights };
    }

    const peerProfiles = await getPeerTasteProfiles(prismaClient, uid, peerUserIds);
    const targetNorm = computeVectorNorm(targetWeights);
    if (targetNorm <= 0) {
        return { candidateScores, targetWeights };
    }

    for (const [peerId, peerWeights] of peerProfiles.entries()) {
        let dotProduct = 0;
        const sharedRecipeIds = [];

        for (const [recipeId, targetWeight] of targetWeights.entries()) {
            const peerWeight = peerWeights.get(recipeId);
            if (peerWeight) {
                dotProduct += targetWeight * peerWeight;
                sharedRecipeIds.push(recipeId);
            }
        }

        if (dotProduct <= 0 || sharedRecipeIds.length === 0) continue;

        const peerNorm = computeVectorNorm(peerWeights);
        if (peerNorm <= 0) continue;

        const similarity = dotProduct / (targetNorm * peerNorm);
        if (similarity <= 0) continue;

        for (const [candidateRecipeId, peerWeight] of peerWeights.entries()) {
            if (!includeInteracted && targetWeights.has(candidateRecipeId)) {
                continue;
            }

            if (!candidateScores.has(candidateRecipeId)) {
                candidateScores.set(candidateRecipeId, {
                    score: 0,
                    similarUserIds: new Set(),
                    sharedRecipeFreq: new Map(),
                });
            }

            const entry = candidateScores.get(candidateRecipeId);
            entry.score += similarity * peerWeight;
            entry.similarUserIds.add(peerId);
            for (const sharedId of sharedRecipeIds) {
                entry.sharedRecipeFreq.set(
                    sharedId,
                    (entry.sharedRecipeFreq.get(sharedId) || 0) + similarity
                );
            }
        }
    }

    // Chuẩn hóa output map
    const normalized = new Map();
    for (const [recipeId, entry] of candidateScores.entries()) {
        const topSharedRecipeIds = [...entry.sharedRecipeFreq.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 2)
            .map(([id]) => id);

        normalized.set(recipeId, {
            score: Number(entry.score.toFixed(4)),
            similarUsersCount: entry.similarUserIds.size,
            topSharedRecipeIds,
        });
    }

    return { candidateScores: normalized, targetWeights };
};

const formatRecipeSummary = (recipe) => {
    const ratingList = Array.isArray(recipe.ratings) ? recipe.ratings : [];
    const ratingCount = ratingList.length;
    const avgRating = ratingCount > 0
        ? Number((ratingList.reduce((acc, r) => acc + (Number(r.score) || 0), 0) / ratingCount).toFixed(2))
        : 0;
    const likeCount = Number(recipe._count?.favorite_recipes || 0);

    const { ratings, _count, app_user, ...rest } = recipe;
    return {
        ...normalizePrismaResult(rest),
        author_name: app_user?.full_name || 'NutriChef',
        avg_rating: avgRating,
        rating_count: ratingCount,
        like_count: likeCount,
    };
};

/**
 * API chính cho User-based Collaborative Filtering:
 * Gợi ý món cho userId dựa trên những người có cùng gu thích/đánh giá/nấu ăn.
 */
const recommendCollaborativeRecipesForUser = async (
    prismaClient,
    userId,
    { limit = 15 } = {}
) => {
    const uid = Number(userId);
    if (!Number.isInteger(uid) || uid <= 0) {
        const error = new Error('Người dùng không hợp lệ');
        error.statusCode = 400;
        throw error;
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 15, 1), 50);

    const [{ candidateScores, targetWeights }, preference] = await Promise.all([
        computeCollaborativeScoresForUser(prismaClient, uid, { includeInteracted: false }),
        prismaClient.user_preference?.findUnique
            ? prismaClient.user_preference.findUnique({ where: { user_id: uid } })
            : Promise.resolve(null),
    ]);

    if (candidateScores.size === 0) {
        return {
            strategy: targetWeights.size === 0 ? 'cold_start' : 'collaborative',
            based_on_count: targetWeights.size,
            recipes: [],
        };
    }

    const rankedCandidates = [...candidateScores.entries()]
        .sort((a, b) => b[1].score - a[1].score)
        .slice(0, 60);

    const candidateIds = rankedCandidates.map(([id]) => id);
    const allSharedIds = [
        ...new Set(rankedCandidates.flatMap(([, meta]) => meta.topSharedRecipeIds)),
    ];

    const [candidateRecipesRaw, sharedTitlesRaw] = await Promise.all([
        prismaClient.recipe.findMany({
            where: {
                recipe_id: { in: candidateIds },
                status: 'APPROVED',
            },
            include: {
                app_user: { select: { full_name: true } },
                ratings: { select: { score: true } },
                _count: { select: { favorite_recipes: true } },
            },
        }),
        allSharedIds.length > 0
            ? prismaClient.recipe.findMany({
                where: { recipe_id: { in: allSharedIds } },
                select: { recipe_id: true, title: true },
            })
            : Promise.resolve([]),
    ]);

    const titleById = new Map(
        (sharedTitlesRaw || []).map((r) => [Number(r.recipe_id), r.title])
    );

    const filtered = filterRecipesByPreference(candidateRecipesRaw || [], preference);

    const enriched = filtered
        .map((recipe) => {
            const meta = candidateScores.get(Number(recipe.recipe_id));
            if (!meta) return null;

            const summary = formatRecipeSummary(recipe);
            const matchedTitles = meta.topSharedRecipeIds
                .map((id) => titleById.get(id))
                .filter(Boolean);

            const reason = matchedTitles.length > 0
                ? `${meta.similarUsersCount} người cùng thích ${matchedTitles[0]} cũng thích`
                : `${meta.similarUsersCount} người có gu giống bạn cũng thích`;

            return {
                ...summary,
                collab_score: meta.score,
                similar_users_count: meta.similarUsersCount,
                matched_recipe_titles: matchedTitles,
                recommend_reason: reason,
            };
        })
        .filter(Boolean)
        .sort((a, b) => {
            if (b.collab_score !== a.collab_score) return b.collab_score - a.collab_score;
            if (b.similar_users_count !== a.similar_users_count) {
                return b.similar_users_count - a.similar_users_count;
            }
            return b.avg_rating - a.avg_rating;
        })
        .slice(0, safeLimit);

    return {
        strategy: 'collaborative',
        based_on_count: targetWeights.size,
        recipes: enriched,
    };
};

/**
 * Item-based Collaborative Filtering:
 * "Người thích món A cũng thích món C"
 */
const getAlsoLikedRecipesForRecipe = async (
    prismaClient,
    recipeId,
    userId = null,
    { limit = 10 } = {}
) => {
    const rid = Number(recipeId);
    if (!Number.isInteger(rid) || rid <= 0) {
        const error = new Error('ID công thức không hợp lệ');
        error.statusCode = 400;
        throw error;
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 30);

    // 1. Lấy những user đã thích / đánh giá >= 4 / đã nấu món `rid`
    const [seedFavs, seedRatings, seedCooked, preference] = await Promise.all([
        prismaClient.favorite_recipe?.findMany
            ? prismaClient.favorite_recipe.findMany({
                where: { recipe_id: rid },
                select: { user_id: true },
                take: 500,
            })
            : Promise.resolve([]),
        prismaClient.rating?.findMany
            ? prismaClient.rating.findMany({
                where: { recipe_id: rid, score: { gte: 4 }, user_id: { not: null } },
                select: { user_id: true, score: true },
                take: 500,
            })
            : Promise.resolve([]),
        prismaClient.meal_plan_item?.findMany
            ? prismaClient.meal_plan_item.findMany({
                where: { recipe_id: rid, is_cooked: true },
                select: { meal_plan: { select: { user_id: true } } },
                take: 500,
            })
            : Promise.resolve([]),
        userId && prismaClient.user_preference?.findUnique
            ? prismaClient.user_preference.findUnique({ where: { user_id: Number(userId) } })
            : Promise.resolve(null),
    ]);

    const seedUserWeights = new Map();
    for (const row of seedFavs || []) {
        addInteractionWeight(seedUserWeights, row.user_id, WEIGHT_FAVORITE);
    }
    for (const row of seedRatings || []) {
        addInteractionWeight(seedUserWeights, row.user_id, getRatingWeight(row.score));
    }
    for (const row of seedCooked || []) {
        addInteractionWeight(seedUserWeights, row.meal_plan?.user_id, WEIGHT_COOKED);
    }

    const seedUserIds = [...seedUserWeights.keys()];
    if (seedUserIds.length === 0) {
        return {
            recipe_id: rid,
            total_seed_users: 0,
            recipes: [],
        };
    }

    // 2. Lấy các món khác mà nhóm user này cũng thích / đánh giá cao / nấu
    const [otherFavs, otherRatings, otherCooked] = await Promise.all([
        prismaClient.favorite_recipe?.findMany
            ? prismaClient.favorite_recipe.findMany({
                where: { user_id: { in: seedUserIds }, recipe_id: { not: rid } },
                select: { user_id: true, recipe_id: true },
                take: 2000,
            })
            : Promise.resolve([]),
        prismaClient.rating?.findMany
            ? prismaClient.rating.findMany({
                where: {
                    user_id: { in: seedUserIds },
                    score: { gte: 4 },
                    recipe_id: { not: null },
                },
                select: { user_id: true, recipe_id: true, score: true },
                take: 2000,
            })
            : Promise.resolve([]),
        prismaClient.meal_plan_item?.findMany
            ? prismaClient.meal_plan_item.findMany({
                where: {
                    is_cooked: true,
                    recipe_id: { not: null },
                    meal_plan: { user_id: { in: seedUserIds } },
                },
                select: { recipe_id: true, meal_plan: { select: { user_id: true } } },
                take: 2000,
            })
            : Promise.resolve([]),
    ]);

    // Map<otherRecipeId, Map<userId, weight>>
    const coOccurrenceByRecipe = new Map();
    const recordOther = (otherRidRaw, uidRaw, weight) => {
        const otherRid = Number(otherRidRaw);
        const uid = Number(uidRaw);
        if (!Number.isInteger(otherRid) || otherRid <= 0 || otherRid === rid) return;
        if (!seedUserWeights.has(uid) || weight <= 0) return;

        if (!coOccurrenceByRecipe.has(otherRid)) {
            coOccurrenceByRecipe.set(otherRid, new Map());
        }
        addInteractionWeight(coOccurrenceByRecipe.get(otherRid), uid, weight);
    };

    for (const row of otherFavs || []) {
        recordOther(row.recipe_id, row.user_id, WEIGHT_FAVORITE);
    }
    for (const row of otherRatings || []) {
        recordOther(row.recipe_id, row.user_id, getRatingWeight(row.score));
    }
    for (const row of otherCooked || []) {
        recordOther(row.recipe_id, row.meal_plan?.user_id, WEIGHT_COOKED);
    }

    if (coOccurrenceByRecipe.size === 0) {
        return {
            recipe_id: rid,
            total_seed_users: seedUserIds.length,
            recipes: [],
        };
    }

    const seedNorm = computeVectorNorm(seedUserWeights);
    const rankedCandidateIds = [...coOccurrenceByRecipe.entries()]
        .map(([candId, userWeights]) => {
            let dot = 0;
            for (const [uid, wOther] of userWeights.entries()) {
                dot += (seedUserWeights.get(uid) || 0) * wOther;
            }
            return {
                recipeId: candId,
                coUsers: userWeights.size,
                dot,
            };
        })
        .sort((a, b) => b.dot - a.dot || b.coUsers - a.coUsers)
        .slice(0, 50)
        .map((item) => item.recipeId);

    const candidateRecipesRaw = await prismaClient.recipe.findMany({
        where: {
            recipe_id: { in: rankedCandidateIds },
            status: 'APPROVED',
        },
        include: {
            app_user: { select: { full_name: true } },
            ratings: { select: { score: true } },
            _count: { select: { favorite_recipes: true } },
        },
    });

    const filtered = filterRecipesByPreference(candidateRecipesRaw || [], preference);

    const scored = filtered
        .map((recipe) => {
            const candId = Number(recipe.recipe_id);
            const userWeights = coOccurrenceByRecipe.get(candId);
            if (!userWeights || userWeights.size === 0) return null;

            let dot = 0;
            for (const [uid, wOther] of userWeights.entries()) {
                dot += (seedUserWeights.get(uid) || 0) * wOther;
            }
            const summary = formatRecipeSummary(recipe);
            const estimatedPopularity = Math.max(
                userWeights.size,
                summary.like_count + summary.rating_count
            );
            const similarity = seedNorm > 0
                ? dot / (seedNorm * Math.sqrt(estimatedPopularity * 9))
                : 0;

            return {
                ...summary,
                co_like_count: userWeights.size,
                item_similarity_score: Number(similarity.toFixed(4)),
                recommend_reason: `${userWeights.size} người thích món này cũng thích`,
            };
        })
        .filter(Boolean)
        .sort((a, b) => {
            if (b.co_like_count !== a.co_like_count) return b.co_like_count - a.co_like_count;
            if (b.item_similarity_score !== a.item_similarity_score) {
                return b.item_similarity_score - a.item_similarity_score;
            }
            return b.avg_rating - a.avg_rating;
        })
        .slice(0, safeLimit);

    return {
        recipe_id: rid,
        total_seed_users: seedUserIds.length,
        recipes: scored,
    };
};

module.exports = {
    VEGETARIAN_EXCLUDES,
    splitCsv,
    buildBlockedIngredientKeywords,
    filterRecipesByPreference,
    getUserTasteProfile,
    computeCollaborativeScoresForUser,
    recommendCollaborativeRecipesForUser,
    getAlsoLikedRecipesForRecipe,
};
