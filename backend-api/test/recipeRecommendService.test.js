// Hàm test cho file recipeRecommendService.js (Prisma)
const { Prisma } = require('../src/config/db');
const {
    normalizeIngredientIds,
    recommendRecipesByIngredientIds,
} = require('../src/services/recipeRecommendService');
const { createRecipeRecommendHandler } = require('../src/controllers/recipeRecommendController');

describe('recipeRecommendService', () => {
    describe('normalizeIngredientIds', () => {
        test('Trả về null khi đầu vào là rỗng hoặc không phải là mảng', () => {
            expect(normalizeIngredientIds()).toBeNull();
            expect(normalizeIngredientIds([])).toBeNull();
            expect(normalizeIngredientIds('1,2')).toBeNull();
        });

        test('Chuẩn hóa các id hợp lệ, lọc bỏ giá trị không hợp lệ và loại bỏ trùng lặp', () => {
            expect(normalizeIngredientIds([1, '2', 2, 0, -1, 'abc', 3])).toEqual([1, 2, 3]);
        });

        test('Trả về null khi toàn bộ giá trị không hợp lệ', () => {
            expect(normalizeIngredientIds([null, undefined, '', 'abc', 0, -3, 2.5, NaN, {}])).toBeNull();
        });

        test('Giữ lại số nguyên dương và bỏ số thực/chuỗi rỗng', () => {
            expect(normalizeIngredientIds(['01', ' 2 ', '3.1', 4.2, '0', ''])).toEqual([1, 2]);
        });

        test('Loại bỏ trùng lặp sau khi ép kiểu number', () => {
            expect(normalizeIngredientIds(['5', 5, '05', 5])).toEqual([5]);
        });
    });

    describe('recommendRecipesByIngredientIds', () => {
        test('Lỗi 400 khi danh sách nguyên liệu không hợp lệ', async () => {
            const prismaMock = { $queryRaw: jest.fn() };

            await expect(recommendRecipesByIngredientIds(prismaMock, [])).rejects.toMatchObject({
                statusCode: 400,
                message: 'Danh sách nguyên liệu không hợp lệ',
            });

            expect(prismaMock.$queryRaw).not.toHaveBeenCalled();
        });

        test('Gọi prisma.$queryRaw với các id đã được chuẩn hóa và chuẩn hóa Decimal/BigInt', async () => {
            const mockRows = [
                {
                    recipe_id: 1,
                    title: 'Trứng chiên hành',
                    total_calories: new Prisma.Decimal('250.50'),
                    match_count: BigInt(2),
                },
                {
                    recipe_id: 3,
                    title: 'Mì xào trứng',
                    total_calories: new Prisma.Decimal('400.00'),
                    match_count: BigInt(1),
                },
            ];

            const prismaMock = {
                $queryRaw: jest.fn().mockResolvedValue(mockRows),
            };

            const rows = await recommendRecipesByIngredientIds(prismaMock, ['1', 2, 2, '3']);

            expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(1);
            const [, interpolatedIds1, interpolatedIds2] = prismaMock.$queryRaw.mock.calls[0];
            expect(interpolatedIds1).toEqual([1, 2, 3]);
            expect(interpolatedIds2).toEqual([1, 2, 3]);

            expect(rows).toEqual([
                {
                    recipe_id: 1,
                    title: 'Trứng chiên hành',
                    total_calories: 250.5,
                    match_count: 2,
                    match_percent: 0,
                    is_perfect_match: false,
                    is_personalized: false,
                },
                {
                    recipe_id: 3,
                    title: 'Mì xào trứng',
                    total_calories: 400,
                    match_count: 1,
                    match_percent: 0,
                    is_perfect_match: false,
                    is_personalized: false,
                },
            ]);
        });

        test('Trả về mảng rỗng khi db không tìm thấy công thức phù hợp', async () => {
            const prismaMock = {
                $queryRaw: jest.fn().mockResolvedValue([]),
            };

            const rows = await recommendRecipesByIngredientIds(prismaMock, [1, 2]);

            expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(1);
            expect(rows).toEqual([]);
        });

        test('Ném lại lỗi khi prisma.$queryRaw thất bại', async () => {
            const dbError = new Error('database unavailable');
            const prismaMock = {
                $queryRaw: jest.fn().mockRejectedValue(dbError),
            };

            await expect(recommendRecipesByIngredientIds(prismaMock, [1, 2])).rejects.toThrow('database unavailable');
            expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(1);
        });

        test('Ưu tiên món có điểm Collaborative Filtering cao hơn khi userId được truyền vào', async () => {
            const mockRows = [
                {
                    recipe_id: 20,
                    title: 'Món chưa được peer thích',
                    match_count: BigInt(1),
                    match_ratio: new Prisma.Decimal('0.5000'),
                    avg_rating: new Prisma.Decimal('4.00'),
                    total_calories: new Prisma.Decimal('300.00'),
                },
                {
                    recipe_id: 30,
                    title: 'Món C được peer cùng gu thích',
                    match_count: BigInt(1),
                    match_ratio: new Prisma.Decimal('0.5000'),
                    avg_rating: new Prisma.Decimal('4.00'),
                    total_calories: new Prisma.Decimal('300.00'),
                },
            ];

            const prismaMock = {
                user_preference: { findUnique: jest.fn().mockResolvedValue(null) },
                favorite_recipe: {
                    findMany: jest.fn().mockImplementation(async ({ where = {} } = {}) => {
                        const allFavs = [
                            { user_id: 1, recipe_id: 10, recipe: { dish_type: 'MAIN_DISH' } },
                            { user_id: 2, recipe_id: 10, recipe: { dish_type: 'MAIN_DISH' } },
                            { user_id: 2, recipe_id: 30, recipe: { dish_type: 'MAIN_DISH' } },
                        ];
                        return allFavs.filter((f) => {
                            if (typeof where.user_id === 'number') return f.user_id === where.user_id;
                            if (where.user_id?.in) return where.user_id.in.includes(f.user_id);
                            if (where.user_id?.not !== undefined) {
                                return f.user_id !== where.user_id.not && (!where.recipe_id?.in || where.recipe_id.in.includes(f.recipe_id));
                            }
                            return true;
                        });
                    }),
                },
                recommendation_log: { findMany: jest.fn().mockResolvedValue([]) },
                $queryRaw: jest.fn().mockResolvedValue(mockRows),
            };

            const rows = await recommendRecipesByIngredientIds(prismaMock, [1], 1);

            expect(rows[0].recipe_id).toBe(30);
            expect(rows[0].similar_users_count).toBe(1);
            expect(rows[0].collab_score).toBeGreaterThan(0);
            expect(rows[0].is_personalized).toBe(true);
            expect(rows[1].recipe_id).toBe(20);
        });
    });

    describe('createRecipeRecommendHandler', () => {
        let consoleErrorSpy;

        beforeEach(() => {
            consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        });

        afterEach(() => {
            consoleErrorSpy.mockRestore();
        });

        const createResMock = () => {
            const res = {
                status: jest.fn(),
                json: jest.fn(),
            };

            res.status.mockReturnValue(res);
            return res;
        };

        test('Trả về success + total_found + recipes khi recommend thành công', async () => {
            const prismaMock = {};
            const recommendFn = jest.fn().mockResolvedValue([
                { recipe_id: 1, title: 'Trứng chiên hành' },
                { recipe_id: 2, title: 'Mì xào trứng' },
            ]);

            const handler = createRecipeRecommendHandler(prismaMock, recommendFn);
            const req = { body: { ingredient_ids: [1, 2] } };
            const res = createResMock();

            await handler(req, res);

            expect(recommendFn).toHaveBeenCalledWith(prismaMock, [1, 2], null);
            expect(res.status).not.toHaveBeenCalled();
            expect(res.json).toHaveBeenCalledWith({
                status: 'success',
                total_found: 2,
                is_personalized: false,
                recipes: [
                    { recipe_id: 1, title: 'Trứng chiên hành' },
                    { recipe_id: 2, title: 'Mì xào trứng' },
                ],
            });
        });

        test('Trả về success với total_found=0 khi không có kết quả', async () => {
            const prismaMock = {};
            const recommendFn = jest.fn().mockResolvedValue([]);

            const handler = createRecipeRecommendHandler(prismaMock, recommendFn);
            const req = { body: { ingredient_ids: [99] } };
            const res = createResMock();

            await handler(req, res);

            expect(res.status).not.toHaveBeenCalled();
            expect(res.json).toHaveBeenCalledWith({
                status: 'success',
                total_found: 0,
                is_personalized: false,
                recipes: [],
            });
        });

        test('Trả về 400 khi service ném lỗi validate input', async () => {
            const prismaMock = {};
            const badRequestError = new Error('Danh sách nguyên liệu không hợp lệ');
            badRequestError.statusCode = 400;

            const recommendFn = jest.fn().mockRejectedValue(badRequestError);
            const handler = createRecipeRecommendHandler(prismaMock, recommendFn);
            const req = { body: { ingredient_ids: [] } };
            const res = createResMock();

            await handler(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ error: 'Danh sách nguyên liệu không hợp lệ' });
        });

        test('Trả về 500 khi service ném lỗi không mong muốn', async () => {
            const prismaMock = {};
            const recommendFn = jest.fn().mockRejectedValue(new Error('db timeout'));

            const handler = createRecipeRecommendHandler(prismaMock, recommendFn);
            const req = { body: { ingredient_ids: [1, 2] } };
            const res = createResMock();

            await handler(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith({ error: 'Lỗi truy vấn món ăn' });
        });
    });
});
