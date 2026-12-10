'use strict';

const AppError = require('../errors/AppError');

const VALID_INGREDIENT_TYPES = ['MEAT', 'VEGETABLE', 'SPICE', 'FRUIT', 'STARCH', 'OTHER'];
const INGREDIENT_STATUS_ACTIVE = 'ACTIVE';

/**
 * Thêm nguyên liệu mới vào DB bằng Prisma.
 * @param {object} prismaClient - đối tượng PrismaClient (có model ingredient)
 * @param {object} fields - { name, type, image_url, is_common, keywords }
 * @returns {Promise<object>} - hàng nguyên liệu vừa được tạo
 */
async function addIngredient(prismaClient, { name, type, image_url, is_common, keywords } = {}) {
    if (!name || !type) throw new AppError('Ten va loai nguyen lieu la bat buoc', 400);
    if (!VALID_INGREDIENT_TYPES.includes(type)) throw new AppError('Loai nguyen lieu khong hop le', 400);

    const normalizedName = String(name).trim();

    // Kiểm tra trùng tên (không phân biệt hoa thường, chỉ xét các nguyên liệu đang ACTIVE)
    const existing = await prismaClient.ingredient.findFirst({
        where: {
            name: { equals: normalizedName, mode: 'insensitive' },
            status: INGREDIENT_STATUS_ACTIVE,
        },
        select: { ingredient_id: true },
    });

    if (existing) {
        throw new AppError(`Nguyen lieu "${normalizedName}" da ton tai trong he thong`, 400);
    }

    return prismaClient.ingredient.create({
        data: {
            name: normalizedName,
            type,
            image_url: image_url || null,
            is_common: Boolean(is_common),
            keywords: keywords ? String(keywords).trim() : null,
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
}

module.exports = {
    addIngredient,
    VALID_INGREDIENT_TYPES,
    INGREDIENT_STATUS_ACTIVE,
};
