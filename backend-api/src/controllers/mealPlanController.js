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
        const { plan_date, meal_time, recipe_id, meal_set_id, note, is_cooked } = req.body || {};
        const markCooked = Boolean(is_cooked);
        const cookedAt = markCooked ? new Date() : null;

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
                            ...(markCooked ? { is_cooked: true, cooked_at: cookedAt } : {}),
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
                ...(markCooked ? { is_cooked: true, cooked_at: cookedAt } : {}),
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

        const allMatchingItems = await prisma.meal_plan_item.findMany({
            where: {
                recipe_id: recipeId,
                meal_plan: { user_id: userId, plan_date: targetDate },
            },
            select: { item_id: true, is_cooked: true },
        });

        const alreadyInPlan = allMatchingItems.length > 0;
        const matchingItems = allMatchingItems.filter((it) => it.is_cooked !== true);

        if (matchingItems.length === 0) {
            return res.json({ status: 'success', updatedCount: 0, alreadyInPlan, itemIds: [] });
        }

        const itemIds = matchingItems.map((it) => it.item_id);
        await prisma.meal_plan_item.updateMany({
            where: { item_id: { in: itemIds } },
            data: { is_cooked: true, cooked_at: new Date() },
        });

        return res.json({ status: 'success', updatedCount: itemIds.length, alreadyInPlan: true, itemIds });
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

const MEAL_CALORIE_SHARE = {
    breakfast: 0.25,
    lunch: 0.40,
    dinner: 0.35,
};

const resolveDailyCalorieTarget = (preference) => {
    const rawTarget = Number(preference?.target_calories);
    if (Number.isFinite(rawTarget) && rawTarget > 0) {
        return Math.round(rawTarget);
    }
    const goal = String(preference?.current_goal || '').toUpperCase();
    if (goal === 'LOSE_WEIGHT') return 1350;
    if (goal === 'GAIN_WEIGHT') return 2400;
    return 1800;
};

const resolvePerMealCalorieTarget = (preference, mealTime = 'lunch') => {
    const dailyTarget = resolveDailyCalorieTarget(preference);
    const share = MEAL_CALORIE_SHARE[mealTime] || 0.35;
    return Math.max(60, Math.round(dailyTarget * share));
};

const GOAL_REASON_MAP = {
    LOSE_WEIGHT: 'Phù hợp mục tiêu giảm cân',
    GAIN_WEIGHT: 'Phù hợp mục tiêu tăng cân',
    MAINTAIN: 'Cân bằng dinh dưỡng',
};

// ─── GET /api/meal-plans/suggestions?date=YYYY-MM-DD&meal_time=lunch ─────────
// Returns personalized recipe suggestions combining:
// - User preferences (per-meal calories, remaining day calories, goal, diet, allergies)
// - User's own cooking trend (cooked history, favorites, ratings, recent avoidance)
// - Community cooking trend (most cooked, favorited, highest rated by other users)
const getSlotSuggestions = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const mealTime = String(req.query.meal_time || 'lunch');
        const planDateStr = String(req.query.date || '').trim();
        if (!VALID_MEAL_TIMES.includes(mealTime)) {
            return res.status(400).json({ status: 'error', message: 'meal_time không hợp lệ' });
        }

        const since7 = new Date();
        since7.setUTCDate(since7.getUTCDate() - 7);
        const since30 = new Date();
        since30.setUTCDate(since30.getUTCDate() - 30);

        const targetDateObj = /^\d{4}-\d{2}-\d{2}$/.test(planDateStr)
            ? new Date(`${planDateStr}T00:00:00.000Z`)
            : null;

        const [
            preference,
            recentItems,
            cookedHistory,
            favRecipes,
            highRatings,
            dayPlan,
            communityCooked,
            communityFavs,
            communityRatings,
        ] = await Promise.all([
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
                    meal_time: true,
                    recipe: { select: { dish_type: true, ingredients_json: true } },
                },
                take: 80,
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
            targetDateObj
                ? prisma.meal_plan.findUnique({
                    where: { user_id_plan_date: { user_id: userId, plan_date: targetDateObj } },
                    include: {
                        items: {
                            select: {
                                meal_time: true,
                                recipe_id: true,
                                recipe: { select: { total_calories: true } },
                                meal_set: { select: { total_calories: true } },
                            },
                        },
                    },
                })
                : Promise.resolve(null),
            prisma.meal_plan_item.groupBy({
                by: ['recipe_id'],
                where: {
                    is_cooked: true,
                    recipe_id: { not: null },
                    meal_plan: { plan_date: { gte: since30 }, user_id: { not: userId } },
                },
                _count: { recipe_id: true },
                orderBy: { _count: { recipe_id: 'desc' } },
                take: 50,
            }),
            prisma.favorite_recipe.groupBy({
                by: ['recipe_id'],
                where: { user_id: { not: userId } },
                _count: { recipe_id: true },
                orderBy: { _count: { recipe_id: 'desc' } },
                take: 50,
            }),
            prisma.rating.groupBy({
                by: ['recipe_id'],
                _avg: { score: true },
                _count: { score: true },
            }),
        ]);

        const recentIds = new Set(recentItems.map((i) => i.recipe_id).filter(Boolean));
        const dayItems = dayPlan?.items || [];
        const sameDayIds = new Set(
            dayItems.map((i) => i.recipe_id).filter(Boolean)
        );
        const slotCalMap = { breakfast: 0, lunch: 0, dinner: 0 };
        const slotHasItems = { breakfast: false, lunch: false, dinner: false };
        let alreadyPlannedDailyCal = 0;
        dayItems.forEach((it) => {
            const c = Number(it?.recipe?.total_calories || it?.meal_set?.total_calories || 0);
            const safeC = Number.isFinite(c) ? c : 0;
            alreadyPlannedDailyCal += safeC;
            if (it?.meal_time && Object.prototype.hasOwnProperty.call(slotCalMap, it.meal_time)) {
                slotCalMap[it.meal_time] += safeC;
                slotHasItems[it.meal_time] = true;
            }
        });

        const userCookCounts = new Map();
        const userSlotCookCounts = new Map();
        cookedHistory.forEach((c) => {
            if (!c.recipe_id) return;
            userCookCounts.set(c.recipe_id, (userCookCounts.get(c.recipe_id) || 0) + 1);
            if (c.meal_time === mealTime) {
                userSlotCookCounts.set(c.recipe_id, (userSlotCookCounts.get(c.recipe_id) || 0) + 1);
            }
        });
        const cookedIds = new Set(userCookCounts.keys());
        const favIds = new Set(favRecipes.map((f) => f.recipe_id).filter(Boolean));
        const highRatedIds = new Set(highRatings.map((r) => r.recipe_id).filter(Boolean));

        // Community trend maps (other users' cooking, favorites, and ratings)
        const communityCookMap = new Map();
        let maxCommunityCook = 1;
        communityCooked.forEach((row) => {
            const count = row._count?.recipe_id || 0;
            if (row.recipe_id && count > 0) {
                communityCookMap.set(row.recipe_id, count);
                if (count > maxCommunityCook) maxCommunityCook = count;
            }
        });

        const communityFavMap = new Map();
        let maxCommunityFav = 1;
        communityFavs.forEach((row) => {
            const count = row._count?.recipe_id || 0;
            if (row.recipe_id && count > 0) {
                communityFavMap.set(row.recipe_id, count);
                if (count > maxCommunityFav) maxCommunityFav = count;
            }
        });

        const ratingStatsMap = new Map();
        communityRatings.forEach((row) => {
            if (row.recipe_id) {
                ratingStatsMap.set(row.recipe_id, {
                    avg: Number(row._avg?.score) || 0,
                    count: Number(row._count?.score) || 0,
                });
            }
        });

        // Learn preferred dish_types & ingredients from user's cooked history, favorites, and high ratings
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

        const slotTargetCal = resolvePerMealCalorieTarget(preference, mealTime);
        const dailyTargetCal = resolveDailyCalorieTarget(preference);
        const remainingDailyCal = dailyTargetCal - alreadyPlannedDailyCal;

        // Dynamic combo allocation: if other meals are already planned on this date,
        // distribute the remaining daily calorie budget across this slot + any still-empty slots.
        let targetCal = slotTargetCal;
        if (alreadyPlannedDailyCal > 0) {
            const myShare = MEAL_CALORIE_SHARE[mealTime] || 0.35;
            const unfilledOtherShares = Object.keys(MEAL_CALORIE_SHARE).reduce((sum, m) => {
                if (m !== mealTime && !slotHasItems[m]) {
                    return sum + MEAL_CALORIE_SHARE[m];
                }
                return sum;
            }, 0);
            const denom = myShare + unfilledOtherShares;
            const allocated = remainingDailyCal > 0
                ? Math.round(remainingDailyCal * (myShare / denom))
                : 80;
            targetCal = Math.max(60, allocated);
        }

        const calMin = Math.max(40, targetCal * 0.35);
        const calMax = Math.max(targetCal * 1.65, targetCal + 140);

        const trendingIds = [...new Set([
            ...communityCookMap.keys(),
            ...communityFavMap.keys(),
        ])].slice(0, 40);

        const [calCandidates, trendingCandidates] = await Promise.all([
            prisma.recipe.findMany({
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
                    description: true,
                    image_url: true,
                    total_calories: true,
                    cooking_time: true,
                    dish_type: true,
                    ingredients_json: true,
                },
                take: 100,
                orderBy: { created_at: 'desc' },
            }),
            trendingIds.length > 0
                ? prisma.recipe.findMany({
                    where: {
                        status: 'APPROVED',
                        recipe_id: { in: trendingIds },
                    },
                    select: {
                        recipe_id: true,
                        title: true,
                        description: true,
                        image_url: true,
                        total_calories: true,
                        cooking_time: true,
                        dish_type: true,
                        ingredients_json: true,
                    },
                })
                : Promise.resolve([]),
        ]);

        const candidateMap = new Map();
        [...calCandidates, ...trendingCandidates].forEach((r) => {
            if (r?.recipe_id && !candidateMap.has(r.recipe_id)) {
                candidateMap.set(r.recipe_id, r);
            }
        });
        const candidates = Array.from(candidateMap.values());

        const { splitCsv } = require('../services/recipeRecommendService');

        const dietLower = String(preference?.diet_type || '').toLowerCase();
        const isVegetarian = dietLower.includes('chay') || dietLower.includes('vegetarian') || dietLower.includes('vegan');
        const dietKeywords = dietLower
            ? dietLower.split(/[,;/]+/).map((s) => s.trim()).filter((s) => s.length >= 2)
            : [];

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
            const calScore = Math.max(0, 1 - calDiffRatio) * 0.25;

            // Goal-specific calorie trend bonus/penalty
            let goalScore = 0;
            if (goal === 'LOSE_WEIGHT') {
                if (cal <= targetCal * 1.05) goalScore = 0.12;
                else if (cal > targetCal * 1.3) goalScore = -0.10;
            } else if (goal === 'GAIN_WEIGHT') {
                if (cal >= targetCal * 0.85) goalScore = 0.12;
                else if (cal < targetCal * 0.6) goalScore = -0.08;
            } else if (goal === 'MAINTAIN') {
                if (cal >= targetCal * 0.78 && cal <= targetCal * 1.22) goalScore = 0.08;
            }

            // Diet type keyword match
            const haystack = `${r.title || ''} ${r.dish_type || ''} ${r.description || ''}`.toLowerCase();
            const dietMatch = dietKeywords.some((kw) => haystack.includes(kw));
            const dietScore = dietMatch ? 0.07 : 0;

            // User's own cooking & taste trend
            const dtKey = String(r.dish_type || '').trim().toLowerCase();
            const dtWeight = dishTypeWeights.get(dtKey) || 0;
            const tasteScore = Math.min(dtWeight / 6, 1) * 0.18;

            const ings = Array.isArray(r.ingredients_json) ? r.ingredients_json : [];
            let ingAffinityRaw = 0;
            ings.forEach((ing) => {
                const name = String(ing?.name || '').trim().toLowerCase();
                if (name && ingredientWeights.has(name)) {
                    ingAffinityRaw += ingredientWeights.get(name);
                }
            });
            const ingScore = Math.min(ingAffinityRaw / 10, 1) * 0.14;

            const userCookCount = userCookCounts.get(r.recipe_id) || 0;
            const userSlotCookCount = userSlotCookCounts.get(r.recipe_id) || 0;
            const isFav = favIds.has(r.recipe_id);
            const isHighRated = highRatedIds.has(r.recipe_id);
            const userTrendScore =
                Math.min(userCookCount / 3, 1) * 0.08
                + (userSlotCookCount > 0 ? 0.04 : 0)
                + (isFav ? 0.07 : 0)
                + (isHighRated ? 0.04 : 0);

            // Community cooking & popularity trend (other users)
            const commCooks = communityCookMap.get(r.recipe_id) || 0;
            const commFavs = communityFavMap.get(r.recipe_id) || 0;
            const commRating = ratingStatsMap.get(r.recipe_id);
            const commRatingBoost = commRating && commRating.count > 0 && commRating.avg >= 4
                ? ((commRating.avg - 3) / 2) * 0.06
                : 0;
            const communityTrendScore =
                (commCooks / maxCommunityCook) * 0.11
                + (commFavs / maxCommunityFav) * 0.05
                + commRatingBoost;

            // Freshness: avoid repeating same-day items or recent 7-day slot items
            const isSameDay = sameDayIds.has(r.recipe_id);
            const isRecent = recentIds.has(r.recipe_id);
            const freshnessScore = isSameDay ? -0.45 : (isRecent ? -0.22 : 0.10);

            const totalScore =
                calScore
                + goalScore
                + dietScore
                + tasteScore
                + ingScore
                + userTrendScore
                + communityTrendScore
                + freshnessScore;

            let reason = `Vừa khẩu phần (~${Math.round(cal)} kcal)`;
            if (userCookCount > 0 && (isFav || isHighRated)) {
                reason = 'Bạn hay nấu & đánh giá cao';
            } else if (commCooks >= 2 && communityTrendScore >= 0.08) {
                reason = `Xu hướng cộng đồng (${commCooks} lượt nấu)`;
            } else if (goal && GOAL_REASON_MAP[goal] && goalScore > 0) {
                reason = `${GOAL_REASON_MAP[goal]} (~${Math.round(cal)} kcal)`;
            } else if (dtWeight > 0 || ingAffinityRaw > 0) {
                reason = 'Hợp gu nấu ăn của bạn';
            } else if (isFav || isHighRated) {
                reason = 'Món bạn đã yêu thích';
            } else if (commRating && commRating.avg >= 4.2) {
                reason = `Cộng đồng đánh giá ${commRating.avg.toFixed(1)}★`;
            }

            return {
                recipe: r,
                score: totalScore,
                reason,
            };
        });

        scored.sort((a, b) => b.score - a.score);

        const results = scored.slice(0, 20).map(({ recipe, score, reason }) => {
            const { ingredients_json, description, ...rest } = recipe;
            return {
                ...normalizePrismaResult(rest),
                match_score: Math.max(10, Math.min(99, Math.round(score * 100))),
                suggestion_reason: reason,
            };
        });

        return res.json({
            status: 'success',
            suggestions: results,
            meta: {
                target_calories_meal: Math.round(targetCal),
                daily_target_calories: Math.round(dailyTargetCal),
                remaining_daily_calories: Math.max(0, Math.round(remainingDailyCal)),
                goal: goal || null,
            },
            is_personalized: Boolean(preference || favIds.size > 0 || highRatedIds.size > 0 || cookedIds.size > 0),
        });
    } catch (err) {
        console.error('❌ getSlotSuggestions:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi lấy gợi ý cho ô lịch' });
    }
};

// ─── GET /api/meal-plans/balance-advice?date=YYYY-MM-DD ─────────────────────
// Evaluates total planned calories for a date against the user's daily target
// and suggests replacement or complementary dishes when over/under target.
const getDayBalanceAdvice = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const planDateStr = String(req.query.date || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(planDateStr)) {
            return res.status(400).json({ status: 'error', message: 'date không hợp lệ (YYYY-MM-DD)' });
        }
        const dateObj = new Date(`${planDateStr}T00:00:00.000Z`);

        const [preference, dayPlan] = await Promise.all([
            prisma.user_preference.findUnique({ where: { user_id: userId } }),
            prisma.meal_plan.findUnique({
                where: { user_id_plan_date: { user_id: userId, plan_date: dateObj } },
                include: {
                    items: {
                        include: PLAN_ITEM_INCLUDE,
                        orderBy: [{ meal_time: 'asc' }, { position: 'asc' }],
                    },
                },
            }),
        ]);

        const dailyTargetCal = resolveDailyCalorieTarget(preference);
        const items = (dayPlan?.items || []).map(normalizePrismaResult);
        const plannedTotalCal = Math.round(items.reduce((sum, it) => {
            const c = Number(it?.meal_set_id ? it?.meal_set?.total_calories : it?.recipe?.total_calories) || 0;
            return sum + c;
        }, 0));

        const diff = plannedTotalCal - dailyTargetCal;
        const isOver = items.length > 0 && plannedTotalCal > dailyTargetCal * 1.15 && diff > 80;
        const isUnder = items.length >= 2 && plannedTotalCal < dailyTargetCal * 0.80 && diff < -80;

        if (!isOver && !isUnder) {
            return res.json({
                status: 'success',
                advice: {
                    balance_status: 'BALANCED',
                    daily_target_calories: dailyTargetCal,
                    planned_calories: plannedTotalCal,
                    diff_calories: diff,
                    action_type: null,
                    target_item: null,
                    target_meal_time: null,
                    replacements: [],
                },
            });
        }

        const sameDayRecipeIds = new Set(items.map((it) => it.recipe_id).filter(Boolean));
        const uncookedRecipeItems = items.filter((it) => !it.is_cooked && it.recipe_id);

        let actionType = 'REPLACE';
        let targetItem = null;
        let targetMealTime = null;
        let desiredCal = dailyTargetCal;

        if (isOver) {
            // Pick highest-calorie uncooked item to swap for a lighter dish
            const sortedHigh = [...uncookedRecipeItems].sort(
                (a, b) => (Number(b.recipe?.total_calories) || 0) - (Number(a.recipe?.total_calories) || 0)
            );
            targetItem = sortedHigh[0] || null;
            if (targetItem) {
                const curCal = Number(targetItem.recipe?.total_calories) || 0;
                desiredCal = Math.max(60, curCal - diff);
                targetMealTime = targetItem.meal_time;
            }
        } else if (isUnder) {
            const filledSlots = new Set(items.map((it) => it.meal_time));
            const emptySlot = VALID_MEAL_TIMES.find((m) => !filledSlots.has(m));
            if (emptySlot) {
                actionType = 'ADD';
                targetMealTime = emptySlot;
                desiredCal = Math.max(120, Math.abs(diff));
            } else {
                const sortedLow = [...uncookedRecipeItems].sort(
                    (a, b) => (Number(a.recipe?.total_calories) || 0) - (Number(b.recipe?.total_calories) || 0)
                );
                targetItem = sortedLow[0] || null;
                if (targetItem) {
                    const curCal = Number(targetItem.recipe?.total_calories) || 0;
                    desiredCal = curCal + Math.abs(diff);
                    targetMealTime = targetItem.meal_time;
                }
            }
        }

        if (!targetItem && actionType === 'REPLACE') {
            return res.json({
                status: 'success',
                advice: {
                    balance_status: isOver ? 'OVER' : 'UNDER',
                    daily_target_calories: dailyTargetCal,
                    planned_calories: plannedTotalCal,
                    diff_calories: diff,
                    action_type: null,
                    target_item: null,
                    target_meal_time: null,
                    replacements: [],
                },
            });
        }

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

        const candidates = await prisma.recipe.findMany({
            where: {
                status: 'APPROVED',
                total_calories: {
                    gte: Math.max(40, desiredCal * 0.4),
                    lte: Math.max(desiredCal * 1.4, desiredCal + 150),
                },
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
        });

        const filtered = candidates.filter((r) => {
            if (sameDayRecipeIds.has(r.recipe_id)) return false;
            if (isOver && targetItem && Number(r.total_calories || 0) >= Number(targetItem.recipe?.total_calories || 0)) {
                return false;
            }
            if (isUnder && actionType === 'REPLACE' && targetItem && Number(r.total_calories || 0) <= Number(targetItem.recipe?.total_calories || 0)) {
                return false;
            }
            if (blocked.length === 0) return true;
            const ings = Array.isArray(r.ingredients_json) ? r.ingredients_json : [];
            return !ings.some((ing) => {
                const name = String(ing?.name || '').toLowerCase();
                return blocked.some((b) => name.includes(b));
            });
        });

        filtered.sort(
            (a, b) =>
                Math.abs((Number(a.total_calories) || desiredCal) - desiredCal)
                - Math.abs((Number(b.total_calories) || desiredCal) - desiredCal)
        );

        const replacements = filtered.slice(0, 3).map((r) => {
            const { ingredients_json, ...rest } = r;
            return normalizePrismaResult(rest);
        });

        return res.json({
            status: 'success',
            advice: {
                balance_status: isOver ? 'OVER' : 'UNDER',
                daily_target_calories: dailyTargetCal,
                planned_calories: plannedTotalCal,
                diff_calories: diff,
                action_type: actionType,
                target_item: targetItem
                    ? {
                        item_id: targetItem.item_id,
                        meal_time: targetItem.meal_time,
                        title: targetItem.recipe?.title,
                        total_calories: targetItem.recipe?.total_calories,
                    }
                    : null,
                target_meal_time: targetMealTime,
                replacements,
            },
        });
    } catch (err) {
        console.error('❌ getDayBalanceAdvice:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi phân tích cân bằng calo ngày' });
    }
};

// ─── PATCH /api/meal-plans/items/:itemId/replace ─────────────────────────────
const replacePlanItem = async (req, res) => {
    try {
        const userId = req.authUser.user_id;
        const itemId = Number(req.params.itemId);
        const recipeId = Number(req.body?.recipe_id);
        if (!Number.isInteger(itemId) || itemId <= 0 || !Number.isInteger(recipeId) || recipeId <= 0) {
            return res.status(400).json({ status: 'error', message: 'itemId hoặc recipe_id không hợp lệ' });
        }

        const existing = await prisma.meal_plan_item.findUnique({
            where: { item_id: itemId },
            include: { meal_plan: { select: { user_id: true } } },
        });
        if (!existing || existing.meal_plan.user_id !== userId) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy món trong kế hoạch' });
        }
        if (existing.is_cooked) {
            return res.status(400).json({ status: 'error', message: 'Không thể thay thế món đã nấu' });
        }

        const updated = await prisma.meal_plan_item.update({
            where: { item_id: itemId },
            data: {
                recipe_id: recipeId,
                meal_set_id: null,
                note: null,
            },
            include: PLAN_ITEM_INCLUDE,
        });

        return res.json({ status: 'success', item: normalizePrismaResult(updated) });
    } catch (err) {
        console.error('❌ replacePlanItem:', err.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi thay thế món trong kế hoạch' });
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
    getDayBalanceAdvice,
    replacePlanItem,
};
