'use strict';

process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_access_secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_refresh_secret';

const { Prisma, normalizePrismaResult, toNumber } = require('../src/config/db');

jest.mock('../src/config/db', () => {
    const actual = jest.requireActual('../src/config/db');
    const mockPrisma = {
        $queryRaw: jest.fn(),
        $executeRawUnsafe: jest.fn(),
        $transaction: jest.fn(),
        app_user: {
            findFirst: jest.fn(),
            findUnique: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
            count: jest.fn(),
            findMany: jest.fn(),
        },
        role: {
            findFirst: jest.fn(),
            create: jest.fn(),
        },
        user_role: {
            findMany: jest.fn(),
            create: jest.fn(),
            createMany: jest.fn(),
            deleteMany: jest.fn(),
        },
        refresh_token: {
            findFirst: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
        },
        premium_plan: {
            findMany: jest.fn(),
            findFirst: jest.fn(),
            findUnique: jest.fn(),
        },
        payment: {
            create: jest.fn(),
            findFirst: jest.fn(),
            findMany: jest.fn(),
            update: jest.fn(),
        },
        user_premium_history: {
            findFirst: jest.fn(),
            createMany: jest.fn(),
        },
        ingredient: {
            findMany: jest.fn(),
            findFirst: jest.fn(),
            findUnique: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
            count: jest.fn(),
        },
        recipe: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
            count: jest.fn(),
        },
        recipe_ingredient_map: {
            createMany: jest.fn(),
            deleteMany: jest.fn(),
        },
        rating: {
            findMany: jest.fn(),
            findFirst: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            aggregate: jest.fn(),
            count: jest.fn(),
        },
        meal_set: {
            create: jest.fn(),
            findUnique: jest.fn(),
        },
        meal_set_recipe: {
            createMany: jest.fn(),
            findMany: jest.fn(),
        },
        favorite_recipe: {
            findUnique: jest.fn(),
            createMany: jest.fn(),
            deleteMany: jest.fn(),
            count: jest.fn(),
        },
        favorite_meal_set: {
            upsert: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            count: jest.fn(),
        },
        achievement: {
            findMany: jest.fn(),
            count: jest.fn(),
            createMany: jest.fn(),
        },
        user_achievement: {
            findUnique: jest.fn(),
            findFirst: jest.fn(),
            upsert: jest.fn(),
        },
        recipe_submission: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            count: jest.fn(),
        },
    };

    mockPrisma.$transaction.mockImplementation(async (callback) => callback(mockPrisma));

    return {
        ...actual,
        prisma: mockPrisma,
    };
});

const { prisma } = require('../src/config/db');
const authController = require('../src/controllers/authController');
const paymentController = require('../src/controllers/paymentController');
const mealSetController = require('../src/controllers/mealSetController');
const recipeController = require('../src/controllers/recipeController');
const adminStatsController = require('../src/controllers/admin/adminStatsController');
const adminPaymentController = require('../src/controllers/admin/adminPaymentController');
const adminUserController = require('../src/controllers/admin/adminUserController');
const adminRecipeController = require('../src/controllers/admin/adminRecipeController');
const achievementService = require('../src/services/achievementService');

const createRes = () => {
    const res = {
        statusCode: 200,
        body: null,
        status: jest.fn(),
        json: jest.fn(),
    };
    res.status.mockImplementation((code) => {
        res.statusCode = code;
        return res;
    });
    res.json.mockImplementation((payload) => {
        res.body = payload;
        return res;
    });
    return res;
};

describe('Prisma migration verification', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        prisma.$transaction.mockImplementation(async (callback) => callback(prisma));
    });

    describe('normalizePrismaResult & toNumber', () => {
        test('Chuyển đổi Decimal, BigInt, giữ nguyên Date và cấu trúc lồng nhau', () => {
            const now = new Date('2026-01-01T00:00:00.000Z');
            const input = {
                id: 1,
                count: BigInt(15),
                price: new Prisma.Decimal('49000.00'),
                calories: new Prisma.Decimal('325.5'),
                created_at: now,
                nested: [
                    { rating: new Prisma.Decimal('4.5'), likes: BigInt(7) },
                ],
                empty: null,
            };

            const normalized = normalizePrismaResult(input);
            expect(normalized).toEqual({
                id: 1,
                count: 15,
                price: 49000,
                calories: 325.5,
                created_at: now,
                nested: [{ rating: 4.5, likes: 7 }],
                empty: null,
            });
            expect(() => JSON.stringify(normalized)).not.toThrow();
            expect(toNumber(new Prisma.Decimal('12.34'))).toBe(12.34);
            expect(toNumber(null, 0)).toBe(0);
        });
    });

    describe('authController', () => {
        test('register tạo user mới và gán role USER trong transaction', async () => {
            prisma.app_user.findFirst.mockResolvedValue(null);
            prisma.app_user.create.mockResolvedValue({ user_id: 99 });
            prisma.role.findFirst.mockResolvedValue({ role_id: 2 });
            prisma.user_role.createMany.mockResolvedValue({ count: 1 });

            const req = {
                body: {
                    email: 'NewUser@Example.com',
                    password: 'Password@1',
                    fullName: 'Nguyen Van A',
                },
            };
            const res = createRes();

            await authController.register(req, res);

            expect(prisma.$transaction).toHaveBeenCalledTimes(1);
            expect(prisma.app_user.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        email: 'newuser@example.com',
                        full_name: 'Nguyen Van A',
                        status: 'ACTIVE',
                    }),
                })
            );
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.body).toEqual({
                status: 'success',
                message: 'Đăng ký tài khoản thành công',
                user: {
                    userId: 99,
                    email: 'newuser@example.com',
                    fullName: 'Nguyen Van A',
                },
            });
        });

        test('getMe trả về thông tin user và gói premium hiện tại', async () => {
            prisma.user_role.findMany.mockResolvedValue([{ role: { role_name: 'PREMIUM_USER' } }]);
            prisma.user_premium_history.findFirst.mockResolvedValue({
                end_date: new Date('2027-01-01T00:00:00.000Z'),
                premium_plan: { plan_name: 'Pro Monthly' },
            });

            const req = {
                authUser: {
                    user_id: 5,
                    email: 'vip@example.com',
                    full_name: 'VIP User',
                    avatar_url: null,
                    status: 'ACTIVE',
                    equipped_title: 'Vua đầu bếp',
                },
            };
            const res = createRes();

            await authController.getMe(req, res);

            expect(res.body.status).toBe('success');
            expect(res.body.user.roles).toEqual(['PREMIUM_USER']);
            expect(res.body.user.premium.planName).toBe('Pro Monthly');
        });
    });

    describe('paymentController', () => {
        test('getPremiumPlans chuẩn hóa price Decimal thành number', async () => {
            prisma.premium_plan.findMany.mockResolvedValue([
                {
                    plan_id: 1,
                    plan_name: '1 Tháng',
                    price: new Prisma.Decimal('49000.00'),
                    duration_days: 30,
                    description: 'Gói cơ bản',
                },
            ]);

            const res = createRes();
            await paymentController.getPremiumPlans({}, res);

            expect(res.body).toEqual({
                status: 'success',
                plans: [
                    {
                        plan_id: 1,
                        plan_name: '1 Tháng',
                        price: 49000,
                        duration_days: 30,
                        description: 'Gói cơ bản',
                    },
                ],
            });
        });
    });

    describe('mealSetController', () => {
        test('saveFavoriteMealSet lưu mâm cơm và trả về calories đã chuẩn hóa', async () => {
            prisma.recipe.count.mockResolvedValue(2);
            prisma.meal_set.create.mockResolvedValue({ meal_set_id: 12 });
            prisma.meal_set_recipe.createMany.mockResolvedValue({ count: 2 });
            prisma.favorite_meal_set.upsert.mockResolvedValue({});
            prisma.achievement.findMany.mockResolvedValue([]);
            prisma.meal_set.findUnique.mockResolvedValue({
                meal_set_id: 12,
                name: 'Bữa trưa healthy',
                target_calories: new Prisma.Decimal('600.00'),
                total_calories: new Prisma.Decimal('580.50'),
                meal_type: 'LUNCH',
                goal_type: 'LOSE_WEIGHT',
                image_url: null,
                created_at: new Date('2026-01-01T00:00:00.000Z'),
            });

            const req = {
                authUser: { user_id: 1 },
                body: {
                    name: 'Bữa trưa healthy',
                    targetCalories: 600,
                    mealType: 'LUNCH',
                    goalType: 'LOSE',
                    recipeIds: [1, 2],
                },
            };
            const res = createRes();

            await mealSetController.saveFavoriteMealSet(req, res);

            expect(res.body.status).toBe('success');
            expect(res.body.recipeCount).toBe(2);
            expect(res.body.mealSet.total_calories).toBe(580.5);
            expect(res.body.mealSet.target_calories).toBe(600);
        });
    });

    describe('recipeController & achievementService', () => {
        test('submitRating tính lại avg_rating và rating_count chính xác', async () => {
            prisma.rating.findFirst.mockResolvedValue(null);
            prisma.rating.create.mockResolvedValue({ rating_id: 10 });
            prisma.achievement.findMany.mockResolvedValue([]);
            prisma.rating.aggregate.mockResolvedValue({
                _avg: { score: 4.6666 },
                _count: { _all: 3 },
            });

            const req = {
                params: { id: '7' },
                authUser: { user_id: 2 },
                body: { score: 5, comment: 'Rất ngon' },
            };
            const res = createRes();

            await recipeController.submitRating(req, res);

            expect(res.body).toEqual({
                status: 'success',
                message: 'Đánh giá thành công',
                avg_rating: 4.7,
                rating_count: 3,
            });
        });

        test('getUserAchievements trả về tiến độ mặc định khi user chưa có record', async () => {
            prisma.achievement.findMany.mockResolvedValue([
                {
                    achievement_id: 1,
                    name: 'Người mới vào bếp',
                    description: 'Đăng 1 món',
                    criteria_type: 'RECIPE_COUNT',
                    criteria_value: 1,
                    title_reward: 'Tập sự đầu bếp',
                    icon_url: null,
                    user_achievements: [],
                },
            ]);

            const result = await achievementService.getUserAchievements(3);
            expect(result).toEqual([
                {
                    achievement_id: 1,
                    name: 'Người mới vào bếp',
                    description: 'Đăng 1 món',
                    criteria_type: 'RECIPE_COUNT',
                    criteria_value: 1,
                    title_reward: 'Tập sự đầu bếp',
                    icon_url: null,
                    progress: 0,
                    is_completed: false,
                    completed_at: null,
                },
            ]);
        });
    });

    describe('Admin controllers', () => {
        test('adminStatsController.getStats trả về đúng số lượng và recentActivities', async () => {
            prisma.user_role.findMany.mockResolvedValue([{ role: { role_name: 'ADMIN' } }]);
            prisma.app_user.count.mockResolvedValue(10);
            prisma.recipe.count.mockResolvedValue(25);
            prisma.recipe_submission.count.mockResolvedValue(3);
            prisma.ingredient.count.mockResolvedValue(40);
            prisma.recipe.findMany.mockResolvedValue([
                {
                    title: 'Phở bò',
                    created_at: new Date('2026-01-01T00:00:00.000Z'),
                    app_user: { full_name: null },
                },
            ]);

            const req = { authUser: { user_id: 1 } };
            const res = createRes();

            await adminStatsController.getStats(req, res);

            expect(res.body).toEqual({
                status: 'success',
                stats: {
                    totalUsers: 10,
                    totalRecipes: 25,
                    pendingSubmissions: 3,
                    totalIngredients: 40,
                },
                recentActivities: [
                    {
                        title: 'Phở bò',
                        created_at: new Date('2026-01-01T00:00:00.000Z'),
                        author_name: 'NutriChef',
                    },
                ],
            });
        });

        test('adminPaymentController.listPayments chuẩn hóa amount từ Decimal', async () => {
            prisma.user_role.findMany.mockResolvedValue([{ role: { role_name: 'ADMIN' } }]);
            prisma.payment.findMany.mockResolvedValue([
                {
                    payment_id: 1,
                    user_id: 2,
                    plan_id: 1,
                    amount: new Prisma.Decimal('199000.00'),
                    status: 'SUCCESS',
                    transaction_code: 'SEPAY123',
                    paid_at: null,
                    create_at: new Date('2026-01-01T00:00:00.000Z'),
                    app_user: { full_name: 'User A', email: 'a@test.com' },
                    premium_plan: { plan_name: 'Yearly' },
                },
            ]);

            const res = createRes();
            await adminPaymentController.listPayments({ authUser: { user_id: 1 } }, res);

            expect(res.body.payments[0].amount).toBe(199000);
            expect(res.body.payments[0].user_name).toBe('User A');
            expect(res.body.payments[0].plan_name).toBe('Yearly');
        });

        test('adminUserController.listUsers map đúng roles và role chính', async () => {
            prisma.user_role.findMany.mockResolvedValue([{ role: { role_name: 'ADMIN' } }]);
            prisma.app_user.findMany.mockResolvedValue([
                {
                    user_id: 1,
                    email: 'admin@test.com',
                    full_name: 'Admin',
                    avatar_url: null,
                    status: 'ACTIVE',
                    create_at: new Date('2026-01-01T00:00:00.000Z'),
                    user_roles: [{ role: { role_name: 'ADMIN' } }, { role: { role_name: 'USER' } }],
                },
            ]);

            const res = createRes();
            await adminUserController.listUsers({ authUser: { user_id: 1 } }, res);

            expect(res.body).toEqual([
                {
                    id: 1,
                    email: 'admin@test.com',
                    full_name: 'Admin',
                    avatar: null,
                    status: 'ACTIVE',
                    created_at: new Date('2026-01-01T00:00:00.000Z'),
                    failed_login_attempts: 0,
                    last_failed_login_at: null,
                    locked_at: null,
                    locked_reason: null,
                    two_factor_enabled: false,
                    password_updated_at: new Date('2026-01-01T00:00:00.000Z'),
                    is_anomalous: false,
                    roles: ['ADMIN', 'USER'],
                    role: 'admin',
                },
            ]);
        });

        test('adminRecipeController.listRecipes trả về count và total_calories kiểu number', async () => {
            prisma.user_role.findMany.mockResolvedValue([{ role: { role_name: 'ADMIN' } }]);
            prisma.recipe.findMany.mockResolvedValue([
                {
                    recipe_id: 11,
                    title: 'Canh Chua',
                    description: 'Món canh',
                    ingredients_json: [],
                    steps_json: [],
                    image_url: null,
                    total_calories: new Prisma.Decimal('180.00'),
                    cooking_time: 20,
                    difficulty: 'EASY',
                    dish_type: 'SIDE_DISH',
                    status: 'APPROVED',
                    created_at: new Date('2026-01-01T00:00:00.000Z'),
                    app_user: { full_name: 'Chef' },
                    _count: { meal_set_recipes: 2, favorite_recipes: 5 },
                },
            ]);

            const res = createRes();
            await adminRecipeController.listRecipes({ authUser: { user_id: 1 } }, res);

            expect(res.body.recipes[0].total_calories).toBe(180);
            expect(res.body.recipes[0].in_meal_set_count).toBe(2);
            expect(res.body.recipes[0].favorite_count).toBe(5);
        });
    });

    describe('Route & module loading', () => {
        test('Tất cả routes load sạch không lỗi', () => {
            expect(() => require('../src/routes/index')).not.toThrow();
        });
    });
});
