'use strict';

const { prisma } = require('../../config/db');
const AppError = require('../../errors/AppError');
const {
    ensureIngredientSoftDeleteReady,
    INGREDIENT_STATUS_ACTIVE,
    INGREDIENT_STATUS_HIDDEN,
} = require('../../services/dbSetupService');
const { addIngredient } = require('../../services/adminIngredientService');

// GET /api/admin/ingredients
const listIngredients = async (req, res) => {
    await ensureIngredientSoftDeleteReady();
    const ingredients = await prisma.ingredient.findMany({
        where: { status: INGREDIENT_STATUS_ACTIVE },
        select: {
            ingredient_id: true,
            name: true,
            type: true,
            image_url: true,
            is_common: true,
            keywords: true,
            status: true,
        },
        orderBy: { ingredient_id: 'asc' },
    });
    console.log(`✅ Lấy danh sách nguyên liệu: ${ingredients.length} items`);
    res.json({ status: 'success', ingredients });
};

// POST /api/admin/ingredients
const createIngredient = async (req, res) => {
    await ensureIngredientSoftDeleteReady();
    try {
        console.log('📥 POST /api/admin/ingredients - Received body:', JSON.stringify(req.body));
        const ingredient = await addIngredient(prisma, req.body || {});
        console.log(`✅ Thêm nguyên liệu mới: ID ${ingredient.ingredient_id} - ${ingredient.name}`);
        res.status(201).json({ status: 'success', ingredient });
    } catch (error) {
        console.error('❌ Lỗi thêm nguyên liệu:', error.message, error);
        throw error;
    }
};

// PUT /api/admin/ingredients/:id
const updateIngredient = async (req, res) => {
    await ensureIngredientSoftDeleteReady();
    const id = Number(req.params.id);
    console.log(`📥 PUT /api/admin/ingredients/${id} - ID:`, id, ', Body:', JSON.stringify(req.body));

    if (!Number.isInteger(id) || id <= 0) {
        console.warn(`❌ Sửa nguyên liệu: ID không hợp lệ - ${id}`);
        throw new AppError('ID nguyen lieu khong hop le', 400);
    }

    const { name, type, image_url, is_common, keywords } = req.body || {};
    console.log(`   Fields - name: "${name}", type: "${type}", is_common: ${is_common}, keywords: "${keywords}"`);

    if (!name || !type) {
        console.warn(`❌ Sửa nguyên liệu ${id}: Thiếu name hoặc type`);
        throw new AppError('Ten va loai nguyen lieu la bat buoc', 400);
    }

    const VALID_TYPES = ['MEAT', 'VEGETABLE', 'SPICE', 'FRUIT', 'STARCH', 'OTHER'];
    if (!VALID_TYPES.includes(type)) {
        console.warn(`❌ Sửa nguyên liệu ${id}: Type không hợp lệ - ${type}`);
        throw new AppError('Loai nguyen lieu khong hop le', 400);
    }

    const existing = await prisma.ingredient.findUnique({
        where: { ingredient_id: id },
        select: { ingredient_id: true, status: true },
    });

    if (!existing || existing.status !== INGREDIENT_STATUS_ACTIVE) {
        console.warn(`❌ Sửa nguyên liệu: Không tìm thấy ID ${id} với status ACTIVE`);
        if (!existing) {
            console.warn(`   → Ingredient ${id} không tồn tại trong DB`);
        } else {
            console.warn(`   → Ingredient ${id} tồn tại nhưng status = ${existing.status}`);
        }
        throw new AppError('Nguyen lieu khong ton tai', 404);
    }

    const updated = await prisma.ingredient.update({
        where: { ingredient_id: id },
        data: {
            name: String(name).trim(),
            type,
            image_url: image_url || null,
            is_common: Boolean(is_common),
            keywords: keywords ? String(keywords).trim() : null,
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

    console.log(`✅ Sửa nguyên liệu ${id} thành công`);
    res.json({ status: 'success', ingredient: updated });
};

// DELETE /api/admin/ingredients/:id
const deleteIngredient = async (req, res) => {
    await ensureIngredientSoftDeleteReady();
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new AppError('ID nguyen lieu khong hop le', 400);

    const existing = await prisma.ingredient.findFirst({
        where: {
            ingredient_id: id,
            status: INGREDIENT_STATUS_ACTIVE,
        },
        select: { ingredient_id: true },
    });

    if (!existing) throw new AppError('Nguyen lieu khong ton tai', 404);

    const updated = await prisma.ingredient.update({
        where: { ingredient_id: id },
        data: { status: INGREDIENT_STATUS_HIDDEN },
        select: {
            ingredient_id: true,
            status: true,
        },
    });

    res.json({
        status: 'success',
        ingredientId: updated.ingredient_id,
        ingredientStatus: updated.status,
    });
};

module.exports = { listIngredients, createIngredient, updateIngredient, deleteIngredient };
