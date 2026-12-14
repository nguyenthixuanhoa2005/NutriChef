const { prisma } = require('../src/config/db');
const {
    addPlanItem,
    upsertUserPreference,
    upsertReminderByDate,
    togglePlanItemCooked,
    markRecipeCookedInPlan,
    getSlotSuggestions,
} = require('../src/controllers/mealPlanController');

const createResMock = () => {
    const res = {
        status: jest.fn(),
        json: jest.fn(),
    };
    res.status.mockReturnValue(res);
    return res;
};

describe('mealPlanController', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('upsertUserPreference lưu đúng goal, diet_type, allergy, dislike_ingredient', async () => {
        const upsertSpy = jest.fn().mockResolvedValue({
            user_id: 7,
            diet_type: 'Eat Clean',
            allergy: 'Hải sản',
            dislike_ingredient: 'Hành tây',
            current_goal: 'LOSE_WEIGHT',
            target_calories: 1600,
        });
        prisma.user_preference = { upsert: upsertSpy };

        const req = {
            authUser: { user_id: 7 },
            body: {
                diet_type: 'Eat Clean',
                allergy: 'Hải sản',
                dislike_ingredient: 'Hành tây',
                current_goal: 'lose_weight',
                target_calories: 1600,
            },
        };
        const res = createResMock();

        await upsertUserPreference(req, res);

        expect(upsertSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { user_id: 7 },
                create: expect.objectContaining({
                    user_id: 7,
                    current_goal: 'LOSE_WEIGHT',
                    diet_type: 'Eat Clean',
                    allergy: 'Hải sản',
                }),
            })
        );
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({ status: 'success' })
        );
    });

    test('upsertReminderByDate trả 400 nếu giờ nhắc sai định dạng', async () => {
        const req = {
            authUser: { user_id: 7 },
            body: { plan_date: '2026-12-12', reminder_time: '99:abc' },
        };
        const res = createResMock();

        await upsertReminderByDate(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
    });

    test('togglePlanItemCooked cập nhật trạng thái đã nấu', async () => {
        prisma.meal_plan_item = {
            findUnique: jest.fn().mockResolvedValue({
                item_id: 10,
                is_cooked: false,
                meal_plan: { user_id: 7 },
            }),
            update: jest.fn().mockResolvedValue({
                item_id: 10,
                is_cooked: true,
                cooked_at: new Date(),
                recipe: { recipe_id: 2, title: 'Salad ức gà' },
                meal_set: null,
            }),
        };

        const req = {
            authUser: { user_id: 7 },
            params: { itemId: '10' },
            body: { is_cooked: true },
        };
        const res = createResMock();

        await togglePlanItemCooked(req, res);

        expect(prisma.meal_plan_item.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { item_id: 10 },
                data: expect.objectContaining({ is_cooked: true }),
            })
        );
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'success',
                item: expect.objectContaining({ item_id: 10, is_cooked: true }),
            })
        );
    });

    test('getSlotSuggestions lọc dị ứng và ưu tiên món hợp gu quá khứ', async () => {
        prisma.user_preference = {
            findUnique: jest.fn().mockResolvedValue({
                user_id: 7,
                diet_type: 'Bình thường',
                allergy: 'tôm',
                dislike_ingredient: 'hành tây',
                current_goal: 'LOSE_WEIGHT',
                target_calories: 1500,
            }),
        };
        prisma.meal_plan_item = {
            findMany: jest.fn()
                .mockResolvedValueOnce([{ recipe_id: 99, recipe: { dish_type: 'Canh' } }])
                .mockResolvedValueOnce([{ recipe_id: 2, recipe: { dish_type: 'Salad', ingredients_json: [{ name: 'Ức gà' }] } }]),
        };
        prisma.favorite_recipe = {
            findMany: jest.fn().mockResolvedValue([
                { recipe_id: 2, recipe: { dish_type: 'Salad', ingredients_json: [{ name: 'Ức gà' }] } },
            ]),
        };
        prisma.rating = {
            findMany: jest.fn().mockResolvedValue([]),
        };
        prisma.recipe = {
            findMany: jest.fn().mockResolvedValue([
                {
                    recipe_id: 1,
                    title: 'Canh tôm rau cải',
                    total_calories: 350,
                    dish_type: 'Canh',
                    ingredients_json: [{ name: 'Tôm sú' }, { name: 'Rau cải' }],
                },
                {
                    recipe_id: 2,
                    title: 'Salad ức gà',
                    total_calories: 420,
                    dish_type: 'Salad',
                    ingredients_json: [{ name: 'Ức gà' }, { name: 'Xà lách' }],
                },
                {
                    recipe_id: 3,
                    title: 'Bò xào hành tây',
                    total_calories: 480,
                    dish_type: 'Xào',
                    ingredients_json: [{ name: 'Thịt bò' }, { name: 'Hành tây' }],
                },
            ]),
        };

        const req = {
            authUser: { user_id: 7 },
            query: { meal_time: 'lunch', date: '2026-12-12' },
        };
        const res = createResMock();

        await getSlotSuggestions(req, res);

        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'success',
                is_personalized: true,
                suggestions: [
                    expect.objectContaining({
                        recipe_id: 2,
                        title: 'Salad ức gà',
                        suggestion_reason: 'Món bạn đã từng nấu & yêu thích',
                    }),
                ],
            })
        );
    });

    test('upsertReminderByDate chuẩn hóa giờ 7:30 thành 07:30', async () => {
        prisma.meal_plan = {
            upsert: jest.fn().mockResolvedValue({
                plan_id: 12,
                plan_date: new Date('2026-12-12T00:00:00Z'),
                reminder_time: '07:30',
            }),
        };

        const req = {
            authUser: { user_id: 7 },
            body: { plan_date: '2026-12-12', reminder_time: '7:30' },
        };
        const res = createResMock();

        await upsertReminderByDate(req, res);

        expect(prisma.meal_plan.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                create: expect.objectContaining({ reminder_time: '07:30' }),
                update: expect.objectContaining({ reminder_time: '07:30' }),
            })
        );
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'success',
                plan: expect.objectContaining({ reminder_time: '07:30' }),
            })
        );
    });

    test('markRecipeCookedInPlan tự động đánh dấu đã nấu cho món trong lịch', async () => {
        prisma.meal_plan_item = {
            findMany: jest.fn().mockResolvedValue([{ item_id: 10 }, { item_id: 11 }]),
            updateMany: jest.fn().mockResolvedValue({ count: 2 }),
        };

        const req = {
            authUser: { user_id: 7 },
            params: { recipeId: '2' },
            body: { plan_date: '2026-12-12' },
        };
        const res = createResMock();

        await markRecipeCookedInPlan(req, res);

        expect(prisma.meal_plan_item.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { item_id: { in: [10, 11] } },
                data: expect.objectContaining({ is_cooked: true }),
            })
        );
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'success',
                updatedCount: 2,
                alreadyInPlan: true,
                itemIds: [10, 11],
            })
        );
    });

    test('markRecipeCookedInPlan trả alreadyInPlan=false khi món chưa có trong lịch hôm đó', async () => {
        prisma.meal_plan_item = {
            findMany: jest.fn().mockResolvedValue([]),
            updateMany: jest.fn(),
        };

        const req = {
            authUser: { user_id: 7 },
            params: { recipeId: '5' },
            body: { plan_date: '2026-12-14' },
        };
        const res = createResMock();

        await markRecipeCookedInPlan(req, res);

        expect(prisma.meal_plan_item.updateMany).not.toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'success',
                updatedCount: 0,
                alreadyInPlan: false,
                itemIds: [],
            })
        );
    });

    test('addPlanItem hỗ trợ tạo món mới với is_cooked=true khi user vừa nấu xong', async () => {
        prisma.meal_plan = {
            upsert: jest.fn().mockResolvedValue({ plan_id: 33 }),
        };
        prisma.meal_plan_item = {
            aggregate: jest.fn().mockResolvedValue({ _max: { position: 0 } }),
            create: jest.fn().mockResolvedValue({
                item_id: 99,
                plan_id: 33,
                meal_time: 'dinner',
                recipe_id: 5,
                is_cooked: true,
            }),
        };

        const req = {
            authUser: { user_id: 7 },
            body: {
                plan_date: '2026-12-14',
                meal_time: 'dinner',
                recipe_id: 5,
                is_cooked: true,
            },
        };
        const res = createResMock();

        await addPlanItem(req, res);

        expect(prisma.meal_plan_item.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    plan_id: 33,
                    meal_time: 'dinner',
                    recipe_id: 5,
                    is_cooked: true,
                    cooked_at: expect.any(Date),
                }),
            })
        );
        expect(res.status).toHaveBeenCalledWith(201);
    });
});
