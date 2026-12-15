// test/collaborativeRecommendService.test.js
const { Prisma } = require('../src/config/db');
const {
    recommendCollaborativeRecipesForUser,
    getAlsoLikedRecipesForRecipe,
    computeCollaborativeScoresForUser,
} = require('../src/services/collaborativeRecommendService');
const {
    createCollaborativeRecommendHandler,
    createAlsoLikedRecipesHandler,
} = require('../src/controllers/recipeRecommendController');

/**
 * Helper tạo mock Prisma cho kịch bản Collaborative Filtering từ bộ dữ liệu tương tác trong bộ nhớ.
 */
const createInMemoryPrismaMock = ({
    favorites = [],
    ratings = [],
    cookedItems = [],
    preferences = [],
    recipes = [],
} = {}) => {
    const matchesInOrNot = (val, cond) => {
        if (cond === undefined) return true;
        if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
            if ('in' in cond && !cond.in.includes(val)) return false;
            if ('not' in cond) {
                if (cond.not === null) {
                    if (val === null || val === undefined) return false;
                } else if (val === cond.not) {
                    return false;
                }
            }
            if ('gte' in cond && !(Number(val) >= cond.gte)) return false;
            return true;
        }
        return val === cond;
    };

    return {
        favorite_recipe: {
            findMany: jest.fn(async ({ where = {} } = {}) =>
                favorites.filter(
                    (f) =>
                        matchesInOrNot(f.user_id, where.user_id) &&
                        matchesInOrNot(f.recipe_id, where.recipe_id)
                )
            ),
        },
        rating: {
            findMany: jest.fn(async ({ where = {} } = {}) =>
                ratings.filter(
                    (r) =>
                        matchesInOrNot(r.user_id, where.user_id) &&
                        matchesInOrNot(r.recipe_id, where.recipe_id) &&
                        matchesInOrNot(r.score, where.score)
                )
            ),
        },
        meal_plan_item: {
            findMany: jest.fn(async ({ where = {} } = {}) =>
                cookedItems
                    .filter((item) => {
                        if (where.is_cooked !== undefined && item.is_cooked !== where.is_cooked) {
                            return false;
                        }
                        if (!matchesInOrNot(item.recipe_id, where.recipe_id)) return false;
                        if (where.meal_plan?.user_id !== undefined) {
                            return matchesInOrNot(item.user_id, where.meal_plan.user_id);
                        }
                        return true;
                    })
                    .map((item) => ({
                        recipe_id: item.recipe_id,
                        meal_plan: { user_id: item.user_id },
                    }))
            ),
        },
        user_preference: {
            findUnique: jest.fn(async ({ where = {} } = {}) =>
                preferences.find((p) => p.user_id === where.user_id) || null
            ),
        },
        recipe: {
            findMany: jest.fn(async ({ where = {} } = {}) =>
                recipes
                    .filter((r) => {
                        if (!matchesInOrNot(r.recipe_id, where.recipe_id)) return false;
                        if (where.status && r.status !== where.status) return false;
                        return true;
                    })
                    .map((r) => ({
                        ...r,
                        app_user: r.app_user || { full_name: 'NutriChef' },
                        ratings: r.ratings || [],
                        _count: r._count || { favorite_recipes: 0 },
                    }))
            ),
        },
    };
};

describe('collaborativeRecommendService', () => {
    test('Kịch bản A-B-C: Người 1 thích món A, Người B thích món A và C -> gợi ý món C cho Người 1 (không lặp lại món A)', async () => {
        const prismaMock = createInMemoryPrismaMock({
            favorites: [
                { user_id: 1, recipe_id: 10 }, // Người 1 thích món A (10)
                { user_id: 2, recipe_id: 10 }, // Người B thích món A (10)
                { user_id: 2, recipe_id: 30 }, // Người B thích món C (30)
            ],
            recipes: [
                {
                    recipe_id: 10,
                    title: 'Phở bò (Món A)',
                    status: 'APPROVED',
                    total_calories: new Prisma.Decimal('480.00'),
                    ingredients_json: [{ name: 'Thịt bò' }],
                },
                {
                    recipe_id: 30,
                    title: 'Bún bò Huế (Món C)',
                    status: 'APPROVED',
                    total_calories: new Prisma.Decimal('520.00'),
                    ingredients_json: [{ name: 'Thịt bò' }, { name: 'Sả' }],
                    ratings: [{ score: 5 }],
                    _count: { favorite_recipes: 1 },
                },
            ],
        });

        const result = await recommendCollaborativeRecipesForUser(prismaMock, 1);

        expect(result.strategy).toBe('collaborative');
        expect(result.based_on_count).toBe(1);
        expect(result.recipes).toHaveLength(1);
        expect(result.recipes[0]).toMatchObject({
            recipe_id: 30,
            title: 'Bún bò Huế (Món C)',
            total_calories: 520,
            similar_users_count: 1,
            matched_recipe_titles: ['Phở bò (Món A)'],
            recommend_reason: '1 người cùng thích Phở bò (Món A) cũng thích',
        });
        expect(result.recipes[0].collab_score).toBeGreaterThan(0);
    });

    test('Tính tương đồng đa người dùng: món được nhiều người giống gu thích sẽ xếp cao hơn và bỏ qua rating < 4 sao', async () => {
        const prismaMock = createInMemoryPrismaMock({
            favorites: [
                { user_id: 1, recipe_id: 1 },
                { user_id: 2, recipe_id: 1 },
                { user_id: 2, recipe_id: 2 },
                { user_id: 3, recipe_id: 1 },
                { user_id: 3, recipe_id: 2 },
            ],
            ratings: [
                { user_id: 2, recipe_id: 3, score: 2 }, // Rating thấp -> không được xem là thích
                { user_id: 4, recipe_id: 1, score: 5 }, // User 4 rate 5★ món 1 -> giống gu User 1
                { user_id: 4, recipe_id: 4, score: 4 }, // User 4 rate 4★ món 4
            ],
            recipes: [
                { recipe_id: 1, title: 'Món A', status: 'APPROVED', ingredients_json: [] },
                { recipe_id: 2, title: 'Món C1', status: 'APPROVED', ingredients_json: [] },
                { recipe_id: 3, title: 'Món bị chê', status: 'APPROVED', ingredients_json: [] },
                { recipe_id: 4, title: 'Món C2', status: 'APPROVED', ingredients_json: [] },
            ],
        });

        const result = await recommendCollaborativeRecipesForUser(prismaMock, 1);
        const ids = result.recipes.map((r) => r.recipe_id);

        expect(ids).toEqual([2, 4]);
        expect(ids).not.toContain(3);
        expect(result.recipes[0].similar_users_count).toBe(2);
    });

    test('Lọc cứng món chứa nguyên liệu dị ứng / không thích / không chay theo user_preference', async () => {
        const prismaMock = createInMemoryPrismaMock({
            favorites: [
                { user_id: 1, recipe_id: 1 },
                { user_id: 2, recipe_id: 1 },
                { user_id: 2, recipe_id: 2 }, // Có tôm (dị ứng)
                { user_id: 2, recipe_id: 3 }, // Hợp lệ
            ],
            preferences: [
                {
                    user_id: 1,
                    allergy: 'Tôm, cua',
                    dislike_ingredient: '',
                    diet_type: '',
                },
            ],
            recipes: [
                { recipe_id: 1, title: 'Canh rau', status: 'APPROVED', ingredients_json: [{ name: 'Rau cải' }] },
                { recipe_id: 2, title: 'Tôm hấp bia', status: 'APPROVED', ingredients_json: [{ name: 'Tôm sú' }] },
                { recipe_id: 3, title: 'Đậu hũ sốt cà', status: 'APPROVED', ingredients_json: [{ name: 'Đậu hũ' }] },
            ],
        });

        const result = await recommendCollaborativeRecipesForUser(prismaMock, 1);
        expect(result.recipes.map((r) => r.recipe_id)).toEqual([3]);
    });

    test('Cold-start: user chưa có lịch sử thích/đánh giá/nấu trả về danh sách rỗng an toàn', async () => {
        const prismaMock = createInMemoryPrismaMock();
        const result = await recommendCollaborativeRecipesForUser(prismaMock, 99);

        expect(result).toEqual({
            strategy: 'cold_start',
            based_on_count: 0,
            recipes: [],
        });
    });

    test('Lỗi 400 khi userId không hợp lệ', async () => {
        const prismaMock = createInMemoryPrismaMock();
        await expect(recommendCollaborativeRecipesForUser(prismaMock, 'abc')).rejects.toMatchObject({
            statusCode: 400,
        });
    });

    test('Item-based CF (getAlsoLikedRecipesForRecipe): người thích món A cũng thích món C', async () => {
        const prismaMock = createInMemoryPrismaMock({
            favorites: [
                { user_id: 1, recipe_id: 10 },
                { user_id: 2, recipe_id: 10 },
                { user_id: 1, recipe_id: 20 },
                { user_id: 2, recipe_id: 20 },
                { user_id: 2, recipe_id: 30 },
            ],
            cookedItems: [
                { user_id: 3, recipe_id: 10, is_cooked: true },
                { user_id: 3, recipe_id: 20, is_cooked: true },
            ],
            recipes: [
                { recipe_id: 10, title: 'Món A', status: 'APPROVED', ingredients_json: [] },
                { recipe_id: 20, title: 'Món C phổ biến cùng A', status: 'APPROVED', ingredients_json: [] },
                { recipe_id: 30, title: 'Món D ít chung hơn', status: 'APPROVED', ingredients_json: [] },
            ],
        });

        const result = await getAlsoLikedRecipesForRecipe(prismaMock, 10, null, { limit: 5 });

        expect(result.recipe_id).toBe(10);
        expect(result.total_seed_users).toBe(3);
        expect(result.recipes.map((r) => r.recipe_id)).toEqual([20, 30]);
        expect(result.recipes[0]).toMatchObject({
            co_like_count: 3,
            recommend_reason: '3 người thích món này cũng thích',
        });
    });

    test('computeCollaborativeScoresForUser trả về Map rỗng khi user chưa tương tác', async () => {
        const prismaMock = createInMemoryPrismaMock();
        const { candidateScores, targetWeights } = await computeCollaborativeScoresForUser(prismaMock, 1);
        expect(candidateScores.size).toBe(0);
        expect(targetWeights.size).toBe(0);
    });
});

describe('collaborativeRecommendControllers', () => {
    const createResMock = () => {
        const res = { status: jest.fn(), json: jest.fn() };
        res.status.mockReturnValue(res);
        return res;
    };

    test('createCollaborativeRecommendHandler trả về 401 nếu chưa đăng nhập', async () => {
        const handler = createCollaborativeRecommendHandler({}, jest.fn());
        const res = createResMock();
        await handler({ authUser: null }, res);

        expect(res.status).toHaveBeenCalledWith(401);
    });

    test('createCollaborativeRecommendHandler trả về danh sách gợi ý từ service', async () => {
        const collabFn = jest.fn().mockResolvedValue({
            strategy: 'collaborative',
            based_on_count: 2,
            recipes: [{ recipe_id: 30, title: 'Món C' }],
        });
        const handler = createCollaborativeRecommendHandler({}, collabFn);
        const res = createResMock();

        await handler({ authUser: { user_id: 1 }, query: { limit: '10' } }, res);

        expect(collabFn).toHaveBeenCalledWith({}, 1, { limit: 10 });
        expect(res.json).toHaveBeenCalledWith({
            status: 'success',
            strategy: 'collaborative',
            based_on_count: 2,
            total_found: 1,
            recipes: [{ recipe_id: 30, title: 'Món C' }],
        });
    });

    test('createAlsoLikedRecipesHandler trả về 200 với danh sách món liên quan', async () => {
        const alsoLikedFn = jest.fn().mockResolvedValue({
            recipe_id: 10,
            total_seed_users: 2,
            recipes: [{ recipe_id: 30, title: 'Món C' }],
        });
        const handler = createAlsoLikedRecipesHandler({}, alsoLikedFn);
        const res = createResMock();

        await handler({ params: { id: '10' }, authUser: { user_id: 1 }, query: { limit: '8' } }, res);

        expect(alsoLikedFn).toHaveBeenCalledWith({}, '10', 1, { limit: 8 });
        expect(res.json).toHaveBeenCalledWith({
            status: 'success',
            recipe_id: 10,
            total_seed_users: 2,
            total_found: 1,
            recipes: [{ recipe_id: 30, title: 'Món C' }],
        });
    });
});
