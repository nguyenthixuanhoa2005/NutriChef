// Unit test cho adminIngredientService — chức năng thêm nguyên liệu (admin) với Prisma
const {
    addIngredient,
    VALID_INGREDIENT_TYPES,
    INGREDIENT_STATUS_ACTIVE,
} = require('../src/services/adminIngredientService');

const createPrismaMock = ({ existing = null, created = null, error = null } = {}) => ({
    ingredient: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create: error
            ? jest.fn().mockRejectedValue(error)
            : jest.fn().mockResolvedValue(created),
    },
});

describe('adminIngredientService', () => {
    describe('addIngredient', () => {
        // ─── Kiểm tra validation ───────────────────────────────────────────────

        test('Lỗi 400 khi thiếu name', async () => {
            const prismaMock = createPrismaMock();

            await expect(addIngredient(prismaMock, { type: 'VEGETABLE' })).rejects.toMatchObject({
                statusCode: 400,
                message: 'Ten va loai nguyen lieu la bat buoc',
            });

            expect(prismaMock.ingredient.findFirst).not.toHaveBeenCalled();
            expect(prismaMock.ingredient.create).not.toHaveBeenCalled();
        });

        test('Lỗi 400 khi thiếu type', async () => {
            const prismaMock = createPrismaMock();

            await expect(addIngredient(prismaMock, { name: 'Cà rốt' })).rejects.toMatchObject({
                statusCode: 400,
                message: 'Ten va loai nguyen lieu la bat buoc',
            });

            expect(prismaMock.ingredient.findFirst).not.toHaveBeenCalled();
            expect(prismaMock.ingredient.create).not.toHaveBeenCalled();
        });

        test('Lỗi 400 khi thiếu cả name lẫn type', async () => {
            const prismaMock = createPrismaMock();

            await expect(addIngredient(prismaMock, {})).rejects.toMatchObject({
                statusCode: 400,
                message: 'Ten va loai nguyen lieu la bat buoc',
            });

            expect(prismaMock.ingredient.findFirst).not.toHaveBeenCalled();
            expect(prismaMock.ingredient.create).not.toHaveBeenCalled();
        });

        test('Lỗi 400 khi type không nằm trong danh sách hợp lệ', async () => {
            const prismaMock = createPrismaMock();

            await expect(
                addIngredient(prismaMock, { name: 'Cà rốt', type: 'INVALID_TYPE' })
            ).rejects.toMatchObject({
                statusCode: 400,
                message: 'Loai nguyen lieu khong hop le',
            });

            expect(prismaMock.ingredient.findFirst).not.toHaveBeenCalled();
            expect(prismaMock.ingredient.create).not.toHaveBeenCalled();
        });

        test('Lỗi 400 khi nguyên liệu đã tồn tại (ACTIVE)', async () => {
            const prismaMock = createPrismaMock({ existing: { ingredient_id: 5 } });

            await expect(
                addIngredient(prismaMock, { name: '  Cà rốt  ', type: 'VEGETABLE' })
            ).rejects.toMatchObject({
                statusCode: 400,
                message: 'Nguyen lieu "Cà rốt" da ton tai trong he thong',
            });

            expect(prismaMock.ingredient.findFirst).toHaveBeenCalledTimes(1);
            expect(prismaMock.ingredient.create).not.toHaveBeenCalled();
        });

        // ─── Kiểm tra gọi DB khi input hợp lệ ────────────────────────────────

        test('Thêm nguyên liệu thành công với đầy đủ thông tin', async () => {
            const newIngredient = {
                ingredient_id: 10,
                name: 'Cà rốt',
                type: 'VEGETABLE',
                image_url: 'https://example.com/carrot.jpg',
                is_common: true,
                keywords: 'carrot,ca rot',
                status: INGREDIENT_STATUS_ACTIVE,
            };

            const prismaMock = createPrismaMock({ existing: null, created: newIngredient });

            const result = await addIngredient(prismaMock, {
                name: '  Cà rốt  ',
                type: 'VEGETABLE',
                image_url: 'https://example.com/carrot.jpg',
                is_common: true,
                keywords: '  carrot,ca rot  ',
            });

            expect(prismaMock.ingredient.findFirst).toHaveBeenCalledWith({
                where: {
                    name: { equals: 'Cà rốt', mode: 'insensitive' },
                    status: INGREDIENT_STATUS_ACTIVE,
                },
                select: { ingredient_id: true },
            });

            expect(prismaMock.ingredient.create).toHaveBeenCalledWith({
                data: {
                    name: 'Cà rốt',
                    type: 'VEGETABLE',
                    image_url: 'https://example.com/carrot.jpg',
                    is_common: true,
                    keywords: 'carrot,ca rot',
                    status: INGREDIENT_STATUS_ACTIVE,
                },
                select: {
                    ingredient_id: true,
                    name: true,
                    type: true,
                    image_url: true,
                    is_common: true,
                    keywords: true,
                    status: true,
                },
            });

            expect(result).toEqual(newIngredient);
        });

        test('Thêm nguyên liệu thành công chỉ với name và type (các trường khác là null/false)', async () => {
            const newIngredient = {
                ingredient_id: 11,
                name: 'Muối',
                type: 'SPICE',
                image_url: null,
                is_common: false,
                keywords: null,
                status: INGREDIENT_STATUS_ACTIVE,
            };

            const prismaMock = createPrismaMock({ existing: null, created: newIngredient });

            const result = await addIngredient(prismaMock, { name: 'Muối', type: 'SPICE' });

            expect(prismaMock.ingredient.create).toHaveBeenCalledWith({
                data: {
                    name: 'Muối',
                    type: 'SPICE',
                    image_url: null,
                    is_common: false,
                    keywords: null,
                    status: INGREDIENT_STATUS_ACTIVE,
                },
                select: {
                    ingredient_id: true,
                    name: true,
                    type: true,
                    image_url: true,
                    is_common: true,
                    keywords: true,
                    status: true,
                },
            });

            expect(result).toEqual(newIngredient);
        });

        // ─── Kiểm tra toàn bộ các type hợp lệ ────────────────────────────────

        test.each(VALID_INGREDIENT_TYPES)(
            'Type "%s" là hợp lệ và gọi prisma.ingredient.create thành công',
            async (type) => {
                const prismaMock = createPrismaMock({
                    existing: null,
                    created: { ingredient_id: 1, name: 'Test', type, status: INGREDIENT_STATUS_ACTIVE },
                });

                await expect(
                    addIngredient(prismaMock, { name: 'Test', type })
                ).resolves.toBeDefined();

                expect(prismaMock.ingredient.create).toHaveBeenCalledTimes(1);
            }
        );

        // ─── Kiểm tra lỗi từ DB được ném ra đúng ─────────────────────────────

        test('Ném lỗi khi prisma.ingredient.create thất bại (ví dụ: trùng tên)', async () => {
            const dbError = new Error('unique constraint violated');
            const prismaMock = createPrismaMock({ existing: null, error: dbError });

            await expect(
                addIngredient(prismaMock, { name: 'Cà rốt', type: 'VEGETABLE' })
            ).rejects.toThrow('unique constraint violated');

            expect(prismaMock.ingredient.create).toHaveBeenCalledTimes(1);
        });
    });
});
