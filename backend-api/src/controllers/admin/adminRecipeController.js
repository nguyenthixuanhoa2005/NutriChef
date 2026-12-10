'use strict';

const { prisma, normalizePrismaResult } = require('../../config/db');
const AppError = require('../../errors/AppError');
const { ensureAdminRole } = require('../../middlewares/auth');
const {
    capitalizeWords,
    normalizeDishType,
    normalizeDifficulty,
    parsePositiveNumber,
    parsePositiveInteger,
    normalizeIngredientsJson,
    enrichIngredientsWithIds,
    normalizeStepsJson,
    safeUnlink,
} = require('../../utils/recipeUtils');
const {
    ensureRecipeSubmissionTableReady,
} = require('../../services/dbSetupService');
const {
    updateAchievementProgress,
} = require('../../services/achievementService');
const {
    uploadImageFromPath,
} = require('../../services/cloudinaryService');

// GET /api/admin/recipes
const listRecipes = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) {
        return;
    }

    const rows = await prisma.recipe.findMany({
        where: { NOT: { status: 'HIDDEN' } },
        include: {
            app_user: {
                select: { full_name: true },
            },
            _count: {
                select: {
                    meal_set_recipes: true,
                    favorite_recipes: true,
                },
            },
        },
        orderBy: [
            { created_at: 'desc' },
            { recipe_id: 'desc' },
        ],
    });

    const recipes = rows.map((r) =>
        normalizePrismaResult({
            recipe_id: r.recipe_id,
            title: r.title,
            description: r.description,
            ingredients_json: r.ingredients_json,
            steps_json: r.steps_json,
            image_url: r.image_url,
            total_calories: r.total_calories,
            cooking_time: r.cooking_time,
            difficulty: r.difficulty,
            dish_type: r.dish_type,
            status: r.status,
            created_at: r.created_at,
            author_name: r.app_user?.full_name || 'NutriChef',
            in_meal_set_count: r._count?.meal_set_recipes || 0,
            favorite_count: r._count?.favorite_recipes || 0,
        })
    );

    res.json({ status: 'success', recipes });
};

// POST /api/admin/recipes
const createRecipe = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) {
        return;
    }

    const {
        title,
        description,
        ingredients_json,
        steps_json,
        dish_type,
        image_url,
        total_calories,
        cooking_time,
        difficulty,
    } = req.body || {};

    const normalizedTitle = capitalizeWords(title || '');
    if (!normalizedTitle) {
        throw new AppError('Tên công thức là bắt buộc', 400);
    }

    const normalizedIngredients = normalizeIngredientsJson(ingredients_json);
    if (normalizedIngredients.length === 0) {
        throw new AppError('Danh sách nguyên liệu là bắt buộc', 400);
    }

    const normalizedSteps = normalizeStepsJson(steps_json);
    if (normalizedSteps.length === 0) {
        throw new AppError('Các bước thực hiện là bắt buộc', 400);
    }

    const normalizedDishType = normalizeDishType(dish_type);
    if (!normalizedDishType) {
        throw new AppError('Loại món phải là MAIN_DISH, SIDE_DISH hoặc DESSERT', 400);
    }

    const normalizedDifficulty = normalizeDifficulty(difficulty);
    if (!normalizedDifficulty) {
        throw new AppError('Độ khó phải là EASY, MEDIUM hoặc HARD', 400);
    }

    const normalizedTotalCalories = parsePositiveNumber(total_calories);
    if (normalizedTotalCalories === null) {
        throw new AppError('Calories phải là số lớn hơn 0', 400);
    }

    const normalizedCookingTime = parsePositiveInteger(cooking_time);
    if (normalizedCookingTime === null) {
        throw new AppError('Thời gian nấu phải là số nguyên lớn hơn 0 (phút)', 400);
    }

    const insertedRecipe = await prisma.$transaction(async (tx) => {
        const normalizedIngredientsWithIds = await enrichIngredientsWithIds(tx, normalizedIngredients);

        const inserted = await tx.recipe.create({
            data: {
                author_id: req.authUser.user_id,
                title: normalizedTitle,
                description: String(description || '').trim() || null,
                ingredients_json: normalizedIngredientsWithIds,
                steps_json: normalizedSteps,
                dish_type: normalizedDishType,
                image_url: image_url || null,
                total_calories: normalizedTotalCalories,
                cooking_time: normalizedCookingTime,
                difficulty: normalizedDifficulty,
                status: 'APPROVED',
                created_at: new Date(),
            },
            select: {
                recipe_id: true,
                title: true,
                description: true,
                image_url: true,
                total_calories: true,
                cooking_time: true,
                difficulty: true,
                dish_type: true,
                created_at: true,
            },
        });

        const ingredientIds = [...new Set(
            normalizedIngredientsWithIds
                .map((item) => Number(item?.id || item?.ingredient_id))
                .filter((id) => Number.isInteger(id) && id > 0)
        )];

        if (ingredientIds.length > 0) {
            await tx.recipe_ingredient_map.createMany({
                data: ingredientIds.map((ingredientId) => ({
                    recipe_id: inserted.recipe_id,
                    ingredient_id: ingredientId,
                })),
                skipDuplicates: true,
            });
        }

        return inserted;
    });

    res.status(201).json({ status: 'success', recipe: normalizePrismaResult(insertedRecipe) });
};

// PUT /api/admin/recipes/:id
const updateRecipe = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) {
        return;
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new AppError('ID không hợp lệ', 400);

    const {
        title,
        description,
        ingredients_json,
        steps_json,
        dish_type,
        image_url,
        total_calories,
        cooking_time,
        difficulty,
    } = req.body || {};

    const normalizedTitle = capitalizeWords(title || '');
    if (!normalizedTitle) throw new AppError('Tên công thức là bắt buộc', 400);

    const normalizedIngredients = normalizeIngredientsJson(ingredients_json);
    const normalizedSteps = normalizeStepsJson(steps_json);
    const normalizedDishType = normalizeDishType(dish_type);
    const normalizedDifficulty = normalizeDifficulty(difficulty);
    const normalizedTotalCalories = parsePositiveNumber(total_calories);
    const normalizedCookingTime = parsePositiveInteger(cooking_time);

    await prisma.$transaction(async (tx) => {
        const existing = await tx.recipe.findUnique({
            where: { recipe_id: id },
            select: { recipe_id: true },
        });

        if (!existing) {
            throw new AppError('Công thức không tồn tại', 404);
        }

        const normalizedIngredientsWithIds = await enrichIngredientsWithIds(tx, normalizedIngredients);

        await tx.recipe.update({
            where: { recipe_id: id },
            data: {
                title: normalizedTitle,
                description: description || null,
                ingredients_json: normalizedIngredientsWithIds,
                steps_json: normalizedSteps,
                dish_type: normalizedDishType,
                image_url: image_url || null,
                total_calories: normalizedTotalCalories,
                cooking_time: normalizedCookingTime,
                difficulty: normalizedDifficulty,
            },
        });

        await tx.recipe_ingredient_map.deleteMany({
            where: { recipe_id: id },
        });

        const ingredientIds = [...new Set(
            normalizedIngredientsWithIds
                .map((item) => Number(item?.id || item?.ingredient_id))
                .filter((ingId) => Number.isInteger(ingId) && ingId > 0)
        )];

        if (ingredientIds.length > 0) {
            await tx.recipe_ingredient_map.createMany({
                data: ingredientIds.map((ingredientId) => ({
                    recipe_id: id,
                    ingredient_id: ingredientId,
                })),
                skipDuplicates: true,
            });
        }
    });

    res.json({ status: 'success', recipeId: id });
};

// DELETE /api/admin/recipes/:id
const deleteRecipe = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) {
        return;
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new AppError('ID không hợp lệ', 400);

    const result = await prisma.recipe.updateMany({
        where: { recipe_id: id },
        data: { status: 'HIDDEN' },
    });

    if (result.count === 0) {
        throw new AppError('Công thức không tồn tại', 404);
    }

    res.json({ status: 'success', message: 'Đã ẩn công thức' });
};

// GET /api/admin/recipe-submissions
const listSubmissions = async (req, res) => {
    try {
        if (!(await ensureAdminRole(req, res))) {
            return;
        }

        await ensureRecipeSubmissionTableReady();

        const statusFilterRaw = String(req.query.status || 'ALL').trim().toUpperCase();
        const allowedStatuses = new Set(['ALL', 'PENDING', 'APPROVED', 'REJECTED']);
        const statusFilter = allowedStatuses.has(statusFilterRaw) ? statusFilterRaw : 'ALL';

        const rows = await prisma.recipe_submission.findMany({
            where: statusFilter === 'ALL' ? undefined : { status: statusFilter },
            include: {
                submitter: {
                    select: {
                        full_name: true,
                        email: true,
                    },
                },
            },
            orderBy: { created_at: 'desc' },
        });

        const submissions = rows.map((rs) =>
            normalizePrismaResult({
                submission_id: rs.submission_id,
                submitter_id: rs.submitter_id,
                title: rs.title,
                description: rs.description,
                ingredients_json: rs.ingredients_json,
                steps_json: rs.steps_json,
                dish_type: rs.dish_type,
                image_url: rs.image_url,
                total_calories: rs.total_calories,
                cooking_time: rs.cooking_time,
                difficulty: rs.difficulty,
                status: rs.status,
                reject_reason: rs.reject_reason,
                reviewed_by: rs.reviewed_by,
                reviewed_at: rs.reviewed_at,
                linked_recipe_id: rs.linked_recipe_id,
                created_at: rs.created_at,
                submitter_name: rs.submitter?.full_name || rs.submitter?.email || 'Người dùng',
            })
        );

        return res.json({ status: 'success', submissions });
    } catch (error) {
        console.error('❌ Lỗi lấy admin recipe submissions:', error.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi server khi tải danh sách chờ duyệt' });
    }
};

// PATCH /api/admin/recipe-submissions/:id/review
const reviewSubmission = async (req, res) => {
    try {
        if (!(await ensureAdminRole(req, res))) {
            return;
        }

        await ensureRecipeSubmissionTableReady();

        const submissionId = Number(req.params.id);
        if (!Number.isInteger(submissionId) || submissionId <= 0) {
            return res.status(400).json({ status: 'error', message: 'ID submission không hợp lệ' });
        }

        const action = String(req.body?.action || '').trim().toUpperCase();
        const rejectReason = String(req.body?.reject_reason || '').trim();

        if (!['APPROVE', 'REJECT'].includes(action)) {
            return res.status(400).json({ status: 'error', message: 'Action phải là APPROVE hoặc REJECT' });
        }

        const txResult = await prisma.$transaction(
            async (tx) => {
                const submission = await tx.recipe_submission.findUnique({
                    where: { submission_id: submissionId },
                });

                if (!submission) {
                    return { errorStatus: 404, errorMessage: 'Không tìm thấy submission' };
                }

                if (String(submission.status || '').toUpperCase() !== 'PENDING') {
                    return { errorStatus: 409, errorMessage: 'Submission đã được xử lý trước đó' };
                }

                const now = new Date();

                if (action === 'REJECT') {
                    const tempImageToDelete = submission.temp_image_path || null;
                    const rejected = await tx.recipe_submission.update({
                        where: { submission_id: submissionId },
                        data: {
                            status: 'REJECTED',
                            reject_reason: rejectReason || 'Không đạt yêu cầu kiểm duyệt',
                            reviewed_by: req.authUser.user_id,
                            reviewed_at: now,
                            temp_image_path: null,
                            updated_at: now,
                        },
                        select: {
                            submission_id: true,
                            status: true,
                            reject_reason: true,
                            reviewed_at: true,
                        },
                    });

                    return {
                        action: 'REJECT',
                        tempImageToDelete,
                        submission: rejected,
                    };
                }

                let approvedImageUrl = submission.image_url || null;
                if (submission.temp_image_path) {
                    const uploadedImage = await uploadImageFromPath({
                        filePath: submission.temp_image_path,
                        scope: 'recipes',
                        entityId: `submission-${submission.submission_id}`,
                        suffix: Date.now(),
                    });
                    approvedImageUrl = uploadedImage.imageUrl;
                }

                const approvedTitle = capitalizeWords(submission.title || '');
                const approvedIngredientsRaw = normalizeIngredientsJson(submission.ingredients_json);
                const approvedIngredients = await enrichIngredientsWithIds(tx, approvedIngredientsRaw);
                const approvedSteps = normalizeStepsJson(submission.steps_json);
                const approvedDishType = normalizeDishType(submission.dish_type);
                const approvedDifficulty = normalizeDifficulty(submission.difficulty);
                const approvedCalories = parsePositiveNumber(submission.total_calories);
                const approvedCookingTime = parsePositiveInteger(submission.cooking_time);

                // Allow approving legacy submissions that may miss optional metadata.
                if (!approvedTitle || approvedIngredients.length === 0 || approvedSteps.length === 0) {
                    throw new AppError('Submission thiếu tiêu đề, nguyên liệu hoặc bước nấu nên chưa thể duyệt.', 422);
                }

                const createdRecipe = await tx.recipe.create({
                    data: {
                        author_id: submission.submitter_id,
                        title: approvedTitle,
                        description: submission.description,
                        ingredients_json: approvedIngredients,
                        steps_json: approvedSteps,
                        dish_type: approvedDishType,
                        image_url: approvedImageUrl,
                        total_calories: approvedCalories,
                        cooking_time: approvedCookingTime,
                        difficulty: approvedDifficulty,
                        status: 'APPROVED',
                    },
                    select: { recipe_id: true },
                });

                const newRecipeId = createdRecipe.recipe_id;
                const ingredientIds = [...new Set(
                    approvedIngredients
                        .map((item) => Number(item?.id || item?.ingredient_id))
                        .filter((id) => Number.isInteger(id) && id > 0)
                )];

                if (ingredientIds.length > 0) {
                    await tx.recipe_ingredient_map.createMany({
                        data: ingredientIds.map((ingredientId) => ({
                            recipe_id: newRecipeId,
                            ingredient_id: ingredientId,
                        })),
                        skipDuplicates: true,
                    });
                }

                const approved = await tx.recipe_submission.update({
                    where: { submission_id: submissionId },
                    data: {
                        status: 'APPROVED',
                        reviewed_by: req.authUser.user_id,
                        reviewed_at: now,
                        linked_recipe_id: newRecipeId,
                        image_url: approvedImageUrl,
                        temp_image_path: null,
                        updated_at: now,
                    },
                    select: {
                        submission_id: true,
                        status: true,
                        linked_recipe_id: true,
                        reviewed_at: true,
                    },
                });

                return {
                    action: 'APPROVE',
                    tempImageToDelete: submission.temp_image_path || null,
                    submitterId: submission.submitter_id,
                    submission: approved,
                };
            },
            { maxWait: 10000, timeout: 30000 }
        );

        if (txResult.errorStatus) {
            return res.status(txResult.errorStatus).json({
                status: 'error',
                message: txResult.errorMessage,
            });
        }

        safeUnlink(txResult.tempImageToDelete);

        if (txResult.action === 'APPROVE') {
            // Hook cập nhật thành tựu (không đợi vì không muốn làm chậm response)
            updateAchievementProgress(txResult.submitterId, 'RECIPE_COUNT').catch(console.error);
        }

        return res.json({ status: 'success', submission: txResult.submission });
    } catch (error) {
        console.error('❌ Lỗi review recipe submission:', error.message);
        const statusCode = Number(error?.statusCode) || 500;
        return res.status(statusCode).json({
            status: 'error',
            message: statusCode >= 500 ? 'Lỗi server khi duyệt công thức' : (error.message || 'Không thể duyệt công thức'),
        });
    }
};

module.exports = { listRecipes, createRecipe, updateRecipe, deleteRecipe, listSubmissions, reviewSubmission };
