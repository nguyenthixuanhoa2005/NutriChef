'use strict';

const { prisma, normalizePrismaResult } = require('../config/db');

// ─── helpers ────────────────────────────────────────────────────────────────

const PLAN_ITEM_INCLUDE = {
    recipe: {
        select: {
            recipe_id: true,
            title: true,
            image_url: true,
            total_calories: true,
            cooking_time: true,
            dish_type: true,
            ingredients_json: true,
        },
    },
    meal_set: {
        select: {
            meal_set_id: true,
            name: true,
            image_url: true,
            total_calories: true,
            meal_type: true,
            goal_type: true,
            meal_set_recipes: {
                include: {
                    recipe: {
                        select: {
                            recipe_id: true,
                            title: true,
                            image_url: true,
                            total_calories: true,
                            cooking_time: true,
                            dish_type: true,
                            ingredients_json: true,
                        },
                    },
                },
            },
        },
    },
};

const VALID_MEAL_TIMES = ['breakfast', 'lunch', 'dinner'];

const parseDateParam = (value) => {
    const str = String(value || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    const d = new Date(`${str}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : d;
};

const toDateOnly = (d) => {
    if (!d) return null;
    const iso = d instanceof Date ? d.toISOString() : String(d);
    return iso.slice(0, 10);
};

const normalizeReminderTime = (value) => {
    if (!value) return null;
    const str = String(value).trim();
    const match = /^(\d{1,2}):(\d{2})$/.exec(str);
    if (!match) return null;
    const hh = Number(match[1]);
    const mm = Number(match[2]);
    if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
        return null;
    }
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

// ─── GET /api/meal-plans/week?start=YYYY-MM-DD ──────────────────────────────
const getWeekPlans = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const start = parseDateParam(req.query.start);
        if (!start) {
            return res.status(400).json({ status: 'error', message: 'Tham số start (YYYY-MM-DD) không hợp lệ' });
        }
        const end = new Date(start);
        end.setUTCDate(end.getUTCDate() + 6);
        end.setUTCHours(23, 59, 59, 999);

        const plans = await prisma.meal_plan.findMany({
            where: {
                user_id: userId,
                plan_date: { gte: start, lte: end },
            },
            include: {
                items: {
                    orderBy: [{ meal_time: 'asc' }, { position: 'asc' }],
                    include: PLAN_ITEM_INCLUDE,
                },
            },
            orderBy: { plan_date: 'asc' },
        });

        const normalized = plans.map((p) => ({
            ...normalizePrismaResult({
                plan_id: p.plan_id,
                plan_date: toDateOnly(p.plan_date),
                note: p.note,
                reminder_time: p.reminder_time,
            }),
            items: p.items.map((it) => normalizePrismaResult(it)),
        }));

        return res.json({ status: 'success', plans: normalized });
    } catch (err) {
        console.error('❌ getWeekPlans:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi truy vấn kế hoạch tuần' });
    }
};

// ─── POST /api/meal-plans/items ──────────────────────────────────────────────
// Add a recipe or meal-set to a day slot. Creates the day plan if missing.
const addPlanItem = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const { plan_date, meal_time, recipe_id, meal_set_id, note } = req.body || {};

        const date = parseDateParam(plan_date);
        if (!date) return res.status(400).json({ status: 'error', message: 'plan_date không hợp lệ (YYYY-MM-DD)' });
        if (!VALID_MEAL_TIMES.includes(String(meal_time || ''))) {
            return res.status(400).json({ status: 'error', message: 'meal_time phải là breakfast | lunch | dinner' });
        }

        const recipeIdN = recipe_id ? Number(recipe_id) : null;
        const mealSetIdN = meal_set_id ? Number(meal_set_id) : null;
        if (!recipeIdN && !mealSetIdN) {
            return res.status(400).json({ status: 'error', message: 'Cần truyền recipe_id hoặc meal_set_id' });
        }

        // Upsert the day plan, then append item
        const plan = await prisma.meal_plan.upsert({
            where: { user_id_plan_date: { user_id: userId, plan_date: date } },
            create: { user_id: userId, plan_date: date },
            update: { updated_at: new Date() },
            select: { plan_id: true },
        });

        const maxPos = await prisma.meal_plan_item.aggregate({
            where: { plan_id: plan.plan_id, meal_time: String(meal_time) },
            _max: { position: true },
        });
        let nextPos = (maxPos._max.position ?? -1) + 1;

        if (mealSetIdN && !recipeIdN && prisma.meal_set?.findUnique) {
            const mealSet = await prisma.meal_set.findUnique({
                where: { meal_set_id: mealSetIdN },
                include: {
                    meal_set_recipes: {
                        select: { recipe_id: true },
                    },
                },
            });
            const setRecipes = mealSet?.meal_set_recipes || [];
            if (setRecipes.length > 0) {
                const createdItems = [];
                for (const sr of setRecipes) {
                    const created = await prisma.meal_plan_item.create({
                        data: {
                            plan_id: plan.plan_id,
                            meal_time: String(meal_time),
                            recipe_id: sr.recipe_id,
                            meal_set_id: null,
                            position: nextPos,
                            note: note ? String(note).slice(0, 255) : (mealSet.name ? String(mealSet.name).slice(0, 255) : null),
                        },
                        include: PLAN_ITEM_INCLUDE,
                    });
                    nextPos += 1;
                    createdItems.push(normalizePrismaResult(created));
                }
                return res.status(201).json({
                    status: 'success',
                    item: createdItems[0],
                    items: createdItems,
                });
            }
        }

        const item = await prisma.meal_plan_item.create({
            data: {
                plan_id: plan.plan_id,
                meal_time: String(meal_time),
                recipe_id: recipeIdN,
                meal_set_id: mealSetIdN,
                position: nextPos,
                note: note ? String(note).slice(0, 255) : null,
            },
            include: PLAN_ITEM_INCLUDE,
        });

        return res.status(201).json({ status: 'success', item: normalizePrismaResult(item), items: [normalizePrismaResult(item)] });
    } catch (err) {
        console.error('❌ addPlanItem:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi thêm món vào kế hoạch' });
    }
};

// ─── DELETE /api/meal-plans/items/:itemId ────────────────────────────────────
const removePlanItem = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const itemId = Number(req.params.itemId);
        if (!Number.isInteger(itemId) || itemId <= 0) {
            return res.status(400).json({ status: 'error', message: 'itemId không hợp lệ' });
        }

        const item = await prisma.meal_plan_item.findUnique({
            where: { item_id: itemId },
            include: { meal_plan: { select: { user_id: true } } },
        });
        if (!item || item.meal_plan.user_id !== userId) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy mục cần xóa' });
        }

        await prisma.meal_plan_item.delete({ where: { item_id: itemId } });
        return res.json({ status: 'success', message: 'Đã xóa món khỏi kế hoạch' });
    } catch (err) {
        console.error('❌ removePlanItem:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi xóa món khỏi kế hoạch' });
    }
};

// ─── PATCH /api/meal-plans/items/:itemId/cooked ──────────────────────────────
const togglePlanItemCooked = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const itemId = Number(req.params.itemId);
        if (!Number.isInteger(itemId) || itemId <= 0) {
            return res.status(400).json({ status: 'error', message: 'itemId không hợp lệ' });
        }

        const existing = await prisma.meal_plan_item.findUnique({
            where: { item_id: itemId },
            include: { meal_plan: { select: { user_id: true } } },
        });
        if (!existing || existing.meal_plan.user_id !== userId) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy mục cần cập nhật' });
        }

        const nextCooked = typeof req.body?.is_cooked === 'boolean'
            ? req.body.is_cooked
            : !Boolean(existing.is_cooked);

        const updated = await prisma.meal_plan_item.update({
            where: { item_id: itemId },
            data: {
                is_cooked: nextCooked,
                cooked_at: nextCooked ? new Date() : null,
            },
            include: {
                recipe: { select: { recipe_id: true, title: true, image_url: true, total_calories: true, cooking_time: true, dish_type: true } },
                meal_set: { select: { meal_set_id: true, name: true, image_url: true, total_calories: true, meal_type: true, goal_type: true } },
            },
        });

        return res.json({ status: 'success', item: normalizePrismaResult(updated) });
    } catch (err) {
        console.error('❌ togglePlanItemCooked:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi cập nhật trạng thái đã nấu' });
    }
};

// ─── POST /api/meal-plans/recipes/:recipeId/cooked ───────────────────────────
// Marks uncooked meal_plan_item(s) matching recipeId on target date (default today) as cooked.
const markRecipeCookedInPlan = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const recipeId = Number(req.params.recipeId);
        if (!Number.isInteger(recipeId) || recipeId <= 0) {
            return res.status(400).json({ status: 'error', message: 'recipeId không hợp lệ' });
        }

        const todayIso = new Date().toISOString().slice(0, 10);
        const targetDate = parseDateParam(req.body?.plan_date || todayIso);
        if (!targetDate) {
            return res.status(400).json({ status: 'error', message: 'plan_date không hợp lệ (YYYY-MM-DD)' });
        }

        const matchingItems = await prisma.meal_plan_item.findMany({
            where: {
                recipe_id: recipeId,
                is_cooked: false,
                meal_plan: { user_id: userId, plan_date: targetDate },
            },
            select: { item_id: true },
        });

        if (matchingItems.length === 0) {
            return res.json({ status: 'success', updatedCount: 0, itemIds: [] });
        }

        const itemIds = matchingItems.map((it) => it.item_id);
        await prisma.meal_plan_item.updateMany({
            where: { item_id: { in: itemIds } },
            data: { is_cooked: true, cooked_at: new Date() },
        });

        return res.json({ status: 'success', updatedCount: itemIds.length, itemIds });
    } catch (err) {
        console.error('❌ markRecipeCookedInPlan:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi đánh dấu món đã nấu trong lịch' });
    }
};

// ─── PUT /api/meal-plans/reminder ───────────────────────────────────────────
// Upsert reminder_time by plan_date (works even before any dish is added)
const upsertReminderByDate = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const date = parseDateParam(req.body?.plan_date);
        if (!date) {
            return res.status(400).json({ status: 'error', message: 'plan_date không hợp lệ (YYYY-MM-DD)' });
        }
        const rawTime = req.body?.reminder_time;
        const reminderTime = normalizeReminderTime(rawTime);
        if (rawTime && String(rawTime).trim() && !reminderTime) {
            return res.status(400).json({ status: 'error', message: 'Giờ nhắc nhở phải có định dạng HH:MM' });
        }

        const updated = await prisma.meal_plan.upsert({
            where: { user_id_plan_date: { user_id: userId, plan_date: date } },
            create: { user_id: userId, plan_date: date, reminder_time: reminderTime },
            update: { reminder_time: reminderTime, updated_at: new Date() },
            select: { plan_id: true, plan_date: true, reminder_time: true },
        });
        return res.json({
            status: 'success',
            plan: normalizePrismaResult({ ...updated, plan_date: toDateOnly(updated.plan_date) }),
        });
    } catch (err) {
        console.error('❌ upsertReminderByDate:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi cập nhật nhắc nhở' });
    }
};

// ─── PATCH /api/meal-plans/:planId/reminder ──────────────────────────────────
const setReminder = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const planId = Number(req.params.planId);
        if (!Number.isInteger(planId) || planId <= 0) {
            return res.status(400).json({ status: 'error', message: 'planId không hợp lệ' });
        }
        const rawTime = req.body?.reminder_time;
        const reminderTime = normalizeReminderTime(rawTime);
        if (rawTime && String(rawTime).trim() && !reminderTime) {
            return res.status(400).json({ status: 'error', message: 'Giờ nhắc nhở phải có định dạng HH:MM' });
        }

        const plan = await prisma.meal_plan.findUnique({ where: { plan_id: planId }, select: { user_id: true } });
        if (!plan || plan.user_id !== userId) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy kế hoạch' });
        }

        const updated = await prisma.meal_plan.update({
            where: { plan_id: planId },
            data: { reminder_time: reminderTime, updated_at: new Date() },
            select: { plan_id: true, plan_date: true, reminder_time: true },
        });
        return res.json({ status: 'success', plan: normalizePrismaResult({ ...updated, plan_date: toDateOnly(updated.plan_date) }) });
    } catch (err) {
        console.error('❌ setReminder:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi cập nhật nhắc nhở' });
    }
};

// ─── GET /api/user-preferences ───────────────────────────────────────────────
const getUserPreference = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const pref = await prisma.user_preference.findUnique({ where: { user_id: userId } });
        return res.json({ status: 'success', preference: pref ? normalizePrismaResult(pref) : null });
    } catch (err) {
        console.error('❌ getUserPreference:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi lấy thông tin sở thích' });
    }
};

// ─── PUT /api/user-preferences ───────────────────────────────────────────────
const upsertUserPreference = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const { diet_type, allergy, dislike_ingredient, current_goal, target_calories } = req.body || {};

        const VALID_GOALS = ['LOSE_WEIGHT', 'MAINTAIN', 'GAIN_WEIGHT'];
        const goalVal = String(current_goal || '').toUpperCase();
        const sanitizedGoal = VALID_GOALS.includes(goalVal) ? goalVal : 'MAINTAIN';

        const calNum = Number(target_calories);
        const sanitizedCal = Number.isFinite(calNum) && calNum > 0 ? Math.round(calNum * 100) / 100 : null;

        const data = {
            diet_type: diet_type ? String(diet_type).slice(0, 50) : null,
            allergy: allergy ? String(allergy).slice(0, 500) : null,
            dislike_ingredient: dislike_ingredient ? String(dislike_ingredient).slice(0, 500) : null,
            current_goal: sanitizedGoal,
            target_calories: sanitizedCal,
        };

        const pref = await prisma.user_preference.upsert({
            where: { user_id: userId },
            create: { user_id: userId, ...data },
            update: data,
        });

        return res.json({ status: 'success', preference: normalizePrismaResult(pref) });
    } catch (err) {
        console.error('❌ upsertUserPreference:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi lưu thông tin sở thích' });
    }
};

const VEGETARIAN_EXCLUDES = ['thịt', 'bò', 'heo', 'lợn', 'gà', 'vịt', 'cá', 'tôm', 'cua', 'mực', 'hải sản', 'sườn', 'ba chỉ', 'xúc xích', 'giò'];

const resolvePerMealCalorieTarget = (preference) => {
    const rawTarget = Number(preference?.target_calories);
    if (Number.isFinite(rawTarget) && rawTarget > 0) {
        return rawTarget >= 1000 ? rawTarget / 3 : rawTarget;
    }
    const goal = String(preference?.current_goal || '').toUpperCase();
    if (goal === 'LOSE_WEIGHT') return 420;
    if (goal === 'GAIN_WEIGHT') return 750;
    return 580;
};

const GOAL_REASON_MAP = {
    LOSE_WEIGHT: 'Phù hợp mục tiêu giảm cân',
    GAIN_WEIGHT: 'Phù hợp mục tiêu tăng cân',
    MAINTAIN: 'Cân bằng dinh dưỡng',
};

// ─── GET /api/meal-plans/suggestions?date=YYYY-MM-DD&meal_time=lunch ─────────
// Returns personalized recipe suggestions for a slot based on user preference,
// past favorites/high ratings, and past plan history (avoids recent repeats).
const getSlotSuggestions = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const mealTime = String(req.query.meal_time || 'lunch');
        if (!VALID_MEAL_TIMES.includes(mealTime)) {
            return res.status(400).json({ status: 'error', message: 'meal_time không hợp lệ' });
        }

        const since7 = new Date();
        since7.setUTCDate(since7.getUTCDate() - 7);
        const since30 = new Date();
        since30.setUTCDate(since30.getUTCDate() - 30);

        const [preference, recentItems, cookedHistory, favRecipes, highRatings] = await Promise.all([
            prisma.user_preference.findUnique({ where: { user_id: userId } }),
            prisma.meal_plan_item.findMany({
                where: {
                    meal_time: mealTime,
                    meal_plan: { user_id: userId, plan_date: { gte: since7 } },
                },
                select: {
                    recipe_id: true,
                    recipe: { select: { dish_type: true } },
                },
            }),
            prisma.meal_plan_item.findMany({
                where: {
                    is_cooked: true,
                    recipe_id: { not: null },
                    meal_plan: { user_id: userId, plan_date: { gte: since30 } },
                },
                select: {
                    recipe_id: true,
                    recipe: { select: { dish_type: true, ingredients_json: true } },
                },
                take: 50,
            }),
            prisma.favorite_recipe.findMany({
                where: { user_id: userId },
                select: {
                    recipe_id: true,
                    recipe: { select: { dish_type: true, ingredients_json: true } },
                },
            }),
            prisma.rating.findMany({
                where: { user_id: userId, score: { gte: 4 } },
                select: {
                    recipe_id: true,
                    recipe: { select: { dish_type: true } },
                },
            }),
        ]);

        const recentIds = new Set(recentItems.map((i) => i.recipe_id).filter(Boolean));
        const cookedIds = new Set(cookedHistory.map((c) => c.recipe_id).filter(Boolean));
        const favIds = new Set(favRecipes.map((f) => f.recipe_id).filter(Boolean));
        const highRatedIds = new Set(highRatings.map((r) => r.recipe_id).filter(Boolean));

        // Learn preferred dish_types & ingredients from cooked history, favorites, and high ratings
        const dishTypeWeights = new Map();
        const addDishTypeWeight = (dt, weight) => {
            const key = String(dt || '').trim().toLowerCase();
            if (!key) return;
            dishTypeWeights.set(key, (dishTypeWeights.get(key) || 0) + weight);
        };
        const ingredientWeights = new Map();
        const addIngredientsWeight = (ings, weight) => {
            if (!Array.isArray(ings)) return;
            ings.forEach((ing) => {
                const name = String(ing?.name || '').trim().toLowerCase();
                if (name) {
                    ingredientWeights.set(name, (ingredientWeights.get(name) || 0) + weight);
                }
            });
        };

        cookedHistory.forEach((c) => {
            addDishTypeWeight(c.recipe?.dish_type, 3);
            addIngredientsWeight(c.recipe?.ingredients_json, 2);
        });
        favRecipes.forEach((f) => {
            addDishTypeWeight(f.recipe?.dish_type, 2);
            addIngredientsWeight(f.recipe?.ingredients_json, 1.5);
        });
        highRatings.forEach((r) => addDishTypeWeight(r.recipe?.dish_type, 1.5));
        recentItems.forEach((i) => addDishTypeWeight(i.recipe?.dish_type, 0.5));

        const targetCal = resolvePerMealCalorieTarget(preference);
        const calMin = Math.max(80, targetCal * 0.45);
        const calMax = targetCal * 1.6;

        const candidates = await prisma.recipe.findMany({
            where: {
                status: 'APPROVED',
                OR: [
                    { total_calories: { gte: calMin, lte: calMax } },
                    { total_calories: null },
                ],
            },
            select: {
                recipe_id: true,
                title: true,
                image_url: true,
                total_calories: true,
                cooking_time: true,
                dish_type: true,
                ingredients_json: true,
            },
            take: 80,
            orderBy: { created_at: 'desc' },
        });

        const { splitCsv } = require('../services/recipeRecommendService');

        const dietLower = String(preference?.diet_type || '').toLowerCase();
        const isVegetarian = dietLower.includes('chay') || dietLower.includes('vegetarian') || dietLower.includes('vegan');

        const blocked = preference
            ? [
                ...splitCsv(preference.allergy || ''),
                ...splitCsv(preference.dislike_ingredient || ''),
                ...(isVegetarian ? VEGETARIAN_EXCLUDES : []),
            ]
            : [];

        const filtered = blocked.length > 0
            ? candidates.filter((r) => {
                const ings = Array.isArray(r.ingredients_json) ? r.ingredients_json : [];
                return !ings.some((ing) => {
                    const name = String(ing?.name || '').toLowerCase();
                    return blocked.some((b) => name.includes(b));
                });
            })
            : candidates;

        const goal = String(preference?.current_goal || '').toUpperCase();

        const scored = filtered.map((r) => {
            const cal = Number(r.total_calories) || targetCal;
            const calDiffRatio = Math.abs(cal - targetCal) / Math.max(targetCal, 1);
            const calScore = Math.max(0, 1 - calDiffRatio) * 0.30;

            const dtKey = String(r.dish_type || '').trim().toLowerCase();
            const dtWeight = dishTypeWeights.get(dtKey) || 0;
            const tasteScore = Math.min(dtWeight / 6, 1) * 0.25;

            const ings = Array.isArray(r.ingredients_json) ? r.ingredients_json : [];
            let ingAffinityRaw = 0;
            ings.forEach((ing) => {
                const name = String(ing?.name || '').trim().toLowerCase();
                if (name && ingredientWeights.has(name)) {
                    ingAffinityRaw += ingredientWeights.get(name);
                }
            });
            const ingScore = Math.min(ingAffinityRaw / 10, 1) * 0.20;

            const isFav = favIds.has(r.recipe_id);
            const isHighRated = highRatedIds.has(r.recipe_id);
            const isPreviouslyCooked = cookedIds.has(r.recipe_id);
            const historyBoost = (isFav ? 0.10 : 0) + (isHighRated ? 0.05 : 0) + (isPreviouslyCooked ? 0.05 : 0);

            const isRecent = recentIds.has(r.recipe_id);
            const freshnessScore = isRecent ? -0.35 : 0.15;

            const totalScore = calScore + tasteScore + ingScore + historyBoost + freshnessScore;

            let reason = 'Gợi ý mới cho thực đơn tuần';
            if (isPreviouslyCooked) {
                reason = 'Món bạn đã từng nấu & yêu thích';
            } else if (isFav || isHighRated) {
                reason = 'Món bạn đã yêu thích';
            } else if (dtWeight > 0 || ingAffinityRaw > 0) {
                reason = 'Hợp gu món bạn hay nấu';
            } else if (goal && GOAL_REASON_MAP[goal]) {
                reason = GOAL_REASON_MAP[goal];
            }

            return {
                recipe: r,
                score: totalScore,
                reason,
            };
        });

        scored.sort((a, b) => b.score - a.score);

        const results = scored.slice(0, 20).map(({ recipe, score, reason }) => {
            const { ingredients_json, ...rest } = recipe;
            return {
                ...normalizePrismaResult(rest),
                match_score: Math.max(10, Math.min(99, Math.round(score * 100))),
                suggestion_reason: reason,
            };
        });

        return res.json({
            status: 'success',
            suggestions: results,
            is_personalized: Boolean(preference || favIds.size > 0 || highRatedIds.size > 0 || cookedIds.size > 0),
        });
    } catch (err) {
        console.error('❌ getSlotSuggestions:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi lấy gợi ý cho ô lịch' });
    }
};

module.exports = {
    getWeekPlans,
    addPlanItem,
    removePlanItem,
    togglePlanItemCooked,
    markRecipeCookedInPlan,
    setReminder,
    upsertReminderByDate,
    getUserPreference,
    upsertUserPreference,
    getSlotSuggestions,
};
