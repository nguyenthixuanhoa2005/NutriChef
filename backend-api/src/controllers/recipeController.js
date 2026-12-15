'use strict';

const { prisma, Prisma, normalizePrismaResult } = require('../config/db');
const {
    capitalizeWords,
    normalizeDishType,
    normalizeDifficulty,
    parsePositiveNumber,
    parsePositiveInteger,
    parseJsonArrayInput,
    safeUnlink,
    normalizeIngredientsJson,
    normalizeStepsJson,
} = require('../utils/recipeUtils');
const {
    ensureRecipeSubmissionTableReady,
} = require('../services/dbSetupService');
const {
    updateAchievementProgress,
} = require('../services/achievementService');

const VN_ACCENTED_CHARS = 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ';
const VN_PLAIN_CHARS = 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd';

const normalizeSearchKeyword = (value) =>
    String(value || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');

// GET /api/recipes/trending
const getTrending = async (req, res) => {
    try {
        const { dishType, search, q } = req.query;
        const parsedLimit = Number(req.query.limit || 20);
        const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 && parsedLimit <= 100 ? parsedLimit : 20;
        const parsedPage = Number(req.query.page || 1);
        const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
        const offset = (page - 1) * limit;

        const normalizedDishType = String(dishType || '').trim().toUpperCase();
        let dishTypeCondition = Prisma.empty;
        if (normalizedDishType && normalizedDishType !== 'ALL') {
            if (normalizedDishType === 'QUICK') {
                dishTypeCondition = Prisma.sql`AND r.cooking_time IS NOT NULL AND r.cooking_time <= 20`;
            } else if (normalizedDishType === 'SIDE_DISH') {
                dishTypeCondition = Prisma.sql`AND r.dish_type IN ('SIDE_DISH', 'SOUP', 'APPETIZER')`;
            } else if (normalizedDishType === 'DESSERT') {
                dishTypeCondition = Prisma.sql`AND r.dish_type IN ('DESSERT', 'DRINK')`;
            } else {
                dishTypeCondition = Prisma.sql`AND r.dish_type = ${normalizedDishType}`;
            }
        }

        const rawSearch = String(search ?? q ?? '').trim();
        let searchCondition = Prisma.empty;
        if (rawSearch) {
            const plainPattern = `%${normalizeSearchKeyword(rawSearch)}%`;
            const rawPattern = `%${rawSearch.toLowerCase()}%`;
            searchCondition = Prisma.sql`
                AND (
                    LOWER(r.title) LIKE ${rawPattern}
                    OR LOWER(COALESCE(u.full_name, 'NutriChef')) LIKE ${rawPattern}
                    OR translate(LOWER(r.title), ${VN_ACCENTED_CHARS}, ${VN_PLAIN_CHARS}) LIKE ${plainPattern}
                    OR translate(LOWER(COALESCE(u.full_name, 'NutriChef')), ${VN_ACCENTED_CHARS}, ${VN_PLAIN_CHARS}) LIKE ${plainPattern}
                )
            `;
        }

        const [countRows, rows] = await Promise.all([
            prisma.$queryRaw`
                SELECT COUNT(DISTINCT r.recipe_id)::int AS total
                FROM recipe r
                LEFT JOIN app_user u ON u.user_id = r.author_id
                WHERE r.status = 'APPROVED'
                ${dishTypeCondition}
                ${searchCondition}
            `,
            prisma.$queryRaw`
                SELECT
                    r.recipe_id,
                    r.title,
                    r.description,
                    r.image_url,
                    r.total_calories,
                    r.cooking_time,
                    r.dish_type,
                    r.difficulty,
                    COALESCE(u.full_name, 'NutriChef') AS author_name,
                    COALESCE(ROUND(AVG(rt.score)::numeric, 1), 0) AS avg_rating,
                    COUNT(DISTINCT rt.rating_id)::int AS rating_count,
                    COUNT(DISTINCT fr.user_id)::int AS like_count
                FROM recipe r
                LEFT JOIN app_user u ON u.user_id = r.author_id
                LEFT JOIN rating rt ON rt.recipe_id = r.recipe_id
                LEFT JOIN favorite_recipe fr ON fr.recipe_id = r.recipe_id
                WHERE r.status = 'APPROVED'
                ${dishTypeCondition}
                ${searchCondition}
                GROUP BY r.recipe_id, u.full_name
                ORDER BY
                    (CASE WHEN r.created_at >= NOW() - INTERVAL '48 hours' THEN 1 ELSE 0 END) DESC,
                    avg_rating DESC,
                    like_count DESC,
                    r.recipe_id DESC
                LIMIT ${limit}
                OFFSET ${offset}
            `,
        ]);

        const total = Number(countRows?.[0]?.total) || 0;
        const normalizedRecipes = normalizePrismaResult(rows);

        res.json({
            status: 'success',
            recipes: normalizedRecipes,
            pagination: {
                page,
                limit,
                total,
                hasMore: offset + normalizedRecipes.length < total,
            },
        });
    } catch (error) {
        console.error('❌ Lỗi API recipes/trending:', error.message);
        res.status(500).json({ error: 'Lỗi truy vấn danh sách công thức' });
    }
};

// GET /api/recipes/favorites
const getFavorites = async (req, res) => {
    try {
        const rows = await prisma.$queryRaw`
            SELECT
                r.recipe_id,
                r.title,
                r.description,
                r.image_url,
                r.total_calories,
                r.cooking_time,
                r.difficulty,
                r.ingredients_json,
                COALESCE(u.full_name, 'NutriChef') AS author_name,
                COALESCE(ROUND(AVG(rt.score)::numeric, 1), 0) AS avg_rating,
                COUNT(DISTINCT rt.rating_id)::int AS rating_count,
                COUNT(DISTINCT fr2.user_id)::int AS like_count
            FROM favorite_recipe fr
            JOIN recipe r ON r.recipe_id = fr.recipe_id
            LEFT JOIN app_user u ON u.user_id = r.author_id
            LEFT JOIN rating rt ON rt.recipe_id = r.recipe_id
            LEFT JOIN favorite_recipe fr2 ON fr2.recipe_id = r.recipe_id
            WHERE fr.user_id = ${req.authUser.user_id}
            GROUP BY r.recipe_id, u.full_name
            ORDER BY r.recipe_id DESC
        `;

        return res.json({
            status: 'success',
            recipes: normalizePrismaResult(rows),
        });
    } catch (error) {
        console.error('❌ Lỗi API recipes/favorites:', error.message);
        return res.status(500).json({ error: 'Lỗi truy vấn công thức yêu thích' });
    }
};

// GET /api/recipes/:id
const getDetail = async (req, res) => {
    try {
        const recipeId = Number(req.params.id);
        if (!Number.isInteger(recipeId) || recipeId <= 0) {
            return res.status(400).json({ error: 'ID công thức không hợp lệ' });
        }

        const rows = await prisma.$queryRaw`
            SELECT
                r.recipe_id,
                r.title,
                r.description,
                r.ingredients_json,
                r.steps_json,
                r.dish_type,
                r.image_url,
                r.total_calories,
                r.cooking_time,
                r.difficulty,
                r.created_at,
                COALESCE(u.full_name, 'NutriChef') AS author_name,
                COALESCE(ROUND(AVG(rt.score)::numeric, 1), 0) AS avg_rating,
                COUNT(DISTINCT rt.rating_id)::int AS rating_count,
                COUNT(DISTINCT fr.user_id)::int AS like_count
            FROM recipe r
            LEFT JOIN app_user u ON u.user_id = r.author_id
            LEFT JOIN rating rt ON rt.recipe_id = r.recipe_id
            LEFT JOIN favorite_recipe fr ON fr.recipe_id = r.recipe_id
            WHERE r.recipe_id = ${recipeId}
            GROUP BY r.recipe_id, u.full_name
            LIMIT 1
        `;

        if (!rows.length) {
            return res.status(404).json({ error: 'Không tìm thấy công thức' });
        }

        return res.json({
            status: 'success',
            recipe: normalizePrismaResult(rows[0]),
        });
    } catch (error) {
        console.error('❌ Lỗi API recipe detail:', error.message);
        return res.status(500).json({ error: 'Lỗi truy vấn chi tiết công thức' });
    }
};

// GET /api/recipes/:id/ratings
const getRatings = async (req, res) => {
    try {
        const recipeId = Number(req.params.id);
        if (!Number.isInteger(recipeId) || recipeId <= 0) {
            return res.status(400).json({ error: 'ID công thức không hợp lệ' });
        }

        const rows = await prisma.rating.findMany({
            where: {
                recipe_id: recipeId,
                user_id: { not: null },
            },
            include: {
                app_user: {
                    select: {
                        full_name: true,
                        avatar_url: true,
                    },
                },
            },
            orderBy: { created_at: 'desc' },
        });

        const ratings = rows.map((r) => ({
            rating_id: r.rating_id,
            score: r.score,
            comment: r.comment,
            created_at: r.created_at,
            full_name: r.app_user?.full_name || null,
            avatar_url: r.app_user?.avatar_url || null,
        }));

        return res.json({
            status: 'success',
            ratings,
        });
    } catch (error) {
        console.error('❌ Lỗi lấy danh sách đánh giá:', error.message);
        return res.status(500).json({ error: 'Lỗi truy vấn danh sách đánh giá' });
    }
};

// POST /api/recipes/:id/ratings
const submitRating = async (req, res) => {
    try {
        const recipeId = Number(req.params.id);
        if (!Number.isInteger(recipeId) || recipeId <= 0) {
            return res.status(400).json({ error: 'ID công thức không hợp lệ' });
        }

        const userId = req.authUser.user_id;
        const { score, comment } = req.body;

        if (!score || score < 1 || score > 5) {
            return res.status(400).json({ error: 'Điểm đánh giá phải từ 1 đến 5' });
        }

        const existingRating = await prisma.rating.findFirst({
            where: {
                user_id: userId,
                recipe_id: recipeId,
            },
            select: { rating_id: true },
        });

        if (existingRating) {
            await prisma.rating.update({
                where: { rating_id: existingRating.rating_id },
                data: {
                    score: Number(score),
                    comment: comment ?? null,
                    created_at: new Date(),
                },
            });
        } else {
            await prisma.rating.create({
                data: {
                    user_id: userId,
                    recipe_id: recipeId,
                    score: Number(score),
                    comment: comment ?? null,
                },
            });
        }

        // Hook cập nhật thành tựu
        updateAchievementProgress(userId, 'REVIEW_COUNT').catch(console.error);

        // Lấy lại thông số trung bình để trả về cập nhật UI
        const stats = await prisma.rating.aggregate({
            where: { recipe_id: recipeId },
            _avg: { score: true },
            _count: { _all: true },
        });

        const avgRating = stats._avg?.score !== null && stats._avg?.score !== undefined
            ? Math.round(stats._avg.score * 10) / 10
            : 0;
        const ratingCount = stats._count?._all || 0;

        return res.json({
            status: 'success',
            message: 'Đánh giá thành công',
            avg_rating: avgRating,
            rating_count: ratingCount,
        });
    } catch (error) {
        console.error('❌ Lỗi gửi đánh giá:', error.message);
        return res.status(500).json({ error: 'Lỗi hệ thống khi gửi đánh giá' });
    }
};

// GET /api/recipes/:id/favorite-status
const getFavoriteStatus = async (req, res) => {
    try {
        const recipeId = Number(req.params.id);
        if (!Number.isInteger(recipeId) || recipeId <= 0) {
            return res.status(400).json({ error: 'ID công thức không hợp lệ' });
        }

        const fav = await prisma.favorite_recipe.findUnique({
            where: {
                user_id_recipe_id: {
                    user_id: req.authUser.user_id,
                    recipe_id: recipeId,
                },
            },
            select: { recipe_id: true },
        });

        return res.json({
            status: 'success',
            isFavorite: Boolean(fav),
        });
    } catch (error) {
        console.error('❌ Lỗi API favorite-status:', error.message);
        return res.status(500).json({ error: 'Lỗi kiểm tra trạng thái yêu thích' });
    }
};

// POST /api/recipes/submissions
const submitRecipe = async (req, res) => {
    const uploadedTempImagePath = req.file?.path || null;
    try {
        await ensureRecipeSubmissionTableReady();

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
            return res.status(400).json({ status: 'error', message: 'Tiêu đề công thức là bắt buộc' });
        }

        const normalizedIngredients = normalizeIngredientsJson(parseJsonArrayInput(ingredients_json));
        if (normalizedIngredients.length === 0) {
            return res.status(400).json({ status: 'error', message: 'Danh sách nguyên liệu là bắt buộc' });
        }

        const normalizedSteps = normalizeStepsJson(parseJsonArrayInput(steps_json));
        if (normalizedSteps.length === 0) {
            return res.status(400).json({ status: 'error', message: 'Các bước thực hiện là bắt buộc' });
        }

        const normalizedDishType = normalizeDishType(dish_type);
        if (!normalizedDishType) {
            return res.status(400).json({ status: 'error', message: 'Loại món phải là MAIN_DISH, SIDE_DISH hoặc DESSERT' });
        }

        const normalizedDifficulty = normalizeDifficulty(difficulty);
        if (!normalizedDifficulty) {
            return res.status(400).json({ status: 'error', message: 'Độ khó phải là EASY, MEDIUM hoặc HARD' });
        }

        const normalizedTotalCalories = parsePositiveNumber(total_calories);
        if (normalizedTotalCalories === null) {
            return res.status(400).json({ status: 'error', message: 'Calories phải là số lớn hơn 0' });
        }

        const normalizedCookingTime = parsePositiveInteger(cooking_time);
        if (normalizedCookingTime === null) {
            return res.status(400).json({ status: 'error', message: 'Thời gian nấu phải là số nguyên lớn hơn 0 (phút)' });
        }

        const now = new Date();
        const submission = await prisma.recipe_submission.create({
            data: {
                submitter_id: req.authUser.user_id,
                title: normalizedTitle,
                description: String(description || '').trim() || null,
                ingredients_json: normalizedIngredients,
                steps_json: normalizedSteps,
                dish_type: normalizedDishType,
                image_url: uploadedTempImagePath ? null : (String(image_url || '').trim() || null),
                temp_image_path: uploadedTempImagePath,
                total_calories: normalizedTotalCalories,
                cooking_time: normalizedCookingTime,
                difficulty: normalizedDifficulty,
                status: 'PENDING',
                created_at: now,
                updated_at: now,
            },
            select: {
                submission_id: true,
                status: true,
                created_at: true,
            },
        });

        return res.status(201).json({
            status: 'success',
            message: 'Đã gửi công thức chờ admin duyệt',
            submission,
        });
    } catch (error) {
        if (uploadedTempImagePath) {
            safeUnlink(uploadedTempImagePath);
        }
        console.error('❌ Lỗi tạo recipe submission:', error.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi server khi gửi công thức' });
    }
};

// GET /api/recipes/submissions/me
const getMySubmissions = async (req, res) => {
    try {
        await ensureRecipeSubmissionTableReady();

        const rows = await prisma.recipe_submission.findMany({
            where: { submitter_id: req.authUser.user_id },
            select: {
                submission_id: true,
                title: true,
                description: true,
                status: true,
                reject_reason: true,
                created_at: true,
                reviewed_at: true,
                linked_recipe_id: true,
                total_calories: true,
                cooking_time: true,
                difficulty: true,
                dish_type: true,
            },
            orderBy: { created_at: 'desc' },
        });

        return res.json({ status: 'success', submissions: normalizePrismaResult(rows) });
    } catch (error) {
        console.error('❌ Lỗi lấy recipe submission của user:', error.message);
        return res.status(500).json({ status: 'error', message: 'Lỗi server khi tải trạng thái duyệt' });
    }
};

// POST /api/recipes/:id/favorite
const addFavorite = async (req, res) => {
    try {
        const recipeId = Number(req.params.id);
        if (!Number.isInteger(recipeId) || recipeId <= 0) {
            return res.status(400).json({ error: 'ID công thức không hợp lệ' });
        }

        try {
            await prisma.favorite_recipe.createMany({
                data: [
                    {
                        user_id: req.authUser.user_id,
                        recipe_id: recipeId,
                    },
                ],
                skipDuplicates: true,
            });
        } catch (insertError) {
            if (insertError?.code === 'P2003') {
                return res.status(404).json({ error: 'Không tìm thấy công thức' });
            }
            throw insertError;
        }

        // Hook cập nhật thành tựu
        updateAchievementProgress(req.authUser.user_id, 'FAVORITE_COUNT').catch(console.error);

        const likeCount = await prisma.favorite_recipe.count({
            where: { recipe_id: recipeId },
        });

        return res.json({
            status: 'success',
            isFavorite: true,
            likeCount,
        });
    } catch (error) {
        console.error('❌ Lỗi API add favorite:', error.message);
        return res.status(500).json({ error: 'Lỗi thêm yêu thích công thức' });
    }
};

// DELETE /api/recipes/:id/favorite
const removeFavorite = async (req, res) => {
    try {
        const recipeId = Number(req.params.id);
        if (!Number.isInteger(recipeId) || recipeId <= 0) {
            return res.status(400).json({ error: 'ID công thức không hợp lệ' });
        }

        await prisma.favorite_recipe.deleteMany({
            where: {
                user_id: req.authUser.user_id,
                recipe_id: recipeId,
            },
        });

        const likeCount = await prisma.favorite_recipe.count({
            where: { recipe_id: recipeId },
        });

        return res.json({
            status: 'success',
            isFavorite: false,
            likeCount,
        });
    } catch (error) {
        console.error('❌ Lỗi API remove favorite:', error.message);
        return res.status(500).json({ error: 'Lỗi bỏ yêu thích công thức' });
    }
};

// GET /api/recipes/video-embed/:videoId
const renderYouTubeEmbedPage = (req, res) => {
    const videoId = String(req.params.videoId || '').trim();
    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return res.status(400).send('Invalid video ID');
    }

    const loopEnabled = String(req.query.loop || '1') !== '0';

    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <link rel="icon" href="data:," />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #0f172a; overflow: hidden; }
    #player { width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="player"></div>
  <script>
    function notifyRN(payload) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }
  </script>
  <script src="https://www.youtube.com/iframe_api" onerror="notifyRN({ type: 'error', code: 153 })"></script>
  <script>
    var player = null;
    var loopOn = ${loopEnabled ? 'true' : 'false'};
    var isPlaying = true;

    function onYouTubeIframeAPIReady() {
      player = new YT.Player('player', {
        videoId: '${videoId}',
        playerVars: {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          controls: 1,
          fs: 1,
          enablejsapi: 1,
          origin: window.location.origin,
          widget_referrer: window.location.origin
        },
        events: {
          onReady: function(e) {
            notifyRN({ type: 'ready' });
            e.target.playVideo();
          },
          onStateChange: function(e) {
            if (e.data === YT.PlayerState.PLAYING) {
              isPlaying = true;
              notifyRN({ type: 'state', playing: true });
            } else if (e.data === YT.PlayerState.PAUSED) {
              isPlaying = false;
              notifyRN({ type: 'state', playing: false });
            } else if (e.data === YT.PlayerState.ENDED) {
              if (loopOn && player) {
                player.seekTo(0, true);
                player.playVideo();
              } else {
                isPlaying = false;
                notifyRN({ type: 'state', playing: false });
              }
            }
          },
          onError: function(e) {
            notifyRN({ type: 'error', code: e.data });
          }
        }
      });
    }

    window.__ncSeekBy = function(delta) {
      if (!player || typeof player.getCurrentTime !== 'function') return;
      var dur = typeof player.getDuration === 'function' ? player.getDuration() : 9999;
      var next = Math.max(0, Math.min(dur || 9999, player.getCurrentTime() + delta));
      player.seekTo(next, true);
    };

    window.__ncTogglePlay = function() {
      if (!player) return;
      if (isPlaying) {
        player.pauseVideo();
      } else {
        player.playVideo();
      }
    };

    window.__ncReplay = function() {
      if (!player) return;
      player.seekTo(0, true);
      player.playVideo();
    };

    window.__ncSetLoop = function(enabled) {
      loopOn = Boolean(enabled);
    };
  </script>
</body>
</html>`);
};

module.exports = {
    getTrending,
    getFavorites,
    getDetail,
    getRatings,
    submitRating,
    getFavoriteStatus,
    submitRecipe,
    getMySubmissions,
    addFavorite,
    removeFavorite,
    renderYouTubeEmbedPage,
};
