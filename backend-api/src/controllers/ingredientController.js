'use strict';

const axios = require('axios');
const fs = require('fs');
const { prisma } = require('../config/db');
const { expandAiKeywords } = require('../utils/recipeUtils');
const {
    ensureIngredientSoftDeleteReady,
    INGREDIENT_STATUS_ACTIVE,
} = require('../services/dbSetupService');

const AI_SERVICE_BASE_URL = String(process.env.AI_SERVICE_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');
const AI_SERVICE_TIMEOUT_MS = Number(process.env.AI_SERVICE_TIMEOUT_MS || 30000);

const cleanupTempFile = (file) => {
    if (file?.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
    }
};

const forwardFileToAiService = async (file, aiServiceUrl, { fallbackName, fallbackType }) => {
    const FormData = require('form-data');
    const formData = new FormData();
    const originalName = String(file.originalname || '').trim() || fallbackName;
    const contentType = String(file.mimetype || '').trim() || fallbackType;

    formData.append('file', fs.createReadStream(file.path), {
        filename: originalName,
        contentType,
    });

    const aiResponse = await axios.post(aiServiceUrl, formData, {
        headers: { ...formData.getHeaders() },
        timeout: AI_SERVICE_TIMEOUT_MS,
    });

    cleanupTempFile(file);
    return aiResponse.data || {};
};

const handleAiError = (error, req, res, logLabel) => {
    const aiStatus = Number(error?.response?.status);
    const aiData = error?.response?.data;
    const rawAiMessage = String(
        aiData?.error
        || aiData?.message
        || error?.message
        || ''
    );

    console.error(`❌ ${logLabel}:`, rawAiMessage);
    cleanupTempFile(req.file);

    // 502 when upstream AI service failed/unreachable, keep 4xx if AI explicitly returned client error.
    const isClientError = Number.isInteger(aiStatus) && aiStatus >= 400 && aiStatus < 500;
    const statusCode = isClientError ? aiStatus : 502;
    const userMessage = isClientError && rawAiMessage
        ? rawAiMessage
        : 'Tính năng nhận diện tạm thời gián đoạn. Vui lòng thử lại sau.';

    res.status(statusCode).json({
        status: 'error',
        error: userMessage,
    });
};

// POST /api/ai/detect-ingredients
const detectIngredients = async (req, res) => {
    try {
        const file = req.file;
        const type = req.query.type || 'image';

        if (!file) return res.status(400).json({ error: 'Vui lòng upload file' });

        // 1. Gọi sang Python Service
        const aiServiceUrl = type === 'voice'
            ? `${AI_SERVICE_BASE_URL}/detect/voice`
            : `${AI_SERVICE_BASE_URL}/detect/image`;

        const aiData = await forwardFileToAiService(file, aiServiceUrl, {
            fallbackName: type === 'voice' ? 'recording.wav' : 'upload.jpg',
            fallbackType: type === 'voice' ? 'audio/wav' : 'image/jpeg',
        });

        const aiKeywords = aiData.detected_ingredients || [];
        const keywordsForLookup = expandAiKeywords(aiKeywords);

        // 2. Tra cứu DB để tìm thông tin nguyên liệu chi tiết
        if (keywordsForLookup.length === 0) {
            return res.json({
                status: 'success',
                ai_text: aiData.raw_text || '',
                detected_ingredients: [],
                ingredients: [],
            });
        }

        await ensureIngredientSoftDeleteReady();

        // Truy vấn cực kỳ nghiêm ngặt: Chỉ lấy ID nếu tên khớp hoàn toàn
        const matched = await prisma.ingredient.findMany({
            where: {
                status: INGREDIENT_STATUS_ACTIVE,
                OR: keywordsForLookup.map((keyword) => ({
                    name: { equals: keyword, mode: 'insensitive' },
                })),
            },
            select: {
                ingredient_id: true,
                name: true,
            },
        });

        const mapped = matched.map((row) => ({
            id: row.ingredient_id,
            name: row.name,
        }));

        // Loại bỏ trùng lặp nếu có
        const uniqueIngredients = mapped.filter((value, index, self) =>
            index === self.findIndex((t) => t.id === value.id)
        );

        console.log(`🔍 AI Detect: Tìm thấy ${uniqueIngredients.length} nguyên liệu trong DB.`);

        res.json({
            status: 'success',
            ai_text: aiData.raw_text,
            detected_ingredients: aiKeywords,
            ingredients: uniqueIngredients,
        });
    } catch (error) {
        handleAiError(error, req, res, 'Lỗi API AI');
    }
};

// POST /api/ai/detect-dish
const detectDish = async (req, res) => {
    try {
        const file = req.file;
        if (!file) return res.status(400).json({ error: 'Vui lòng upload file ảnh món ăn' });

        const aiServiceUrl = `${AI_SERVICE_BASE_URL}/detect/dish`;
        const aiData = await forwardFileToAiService(file, aiServiceUrl, {
            fallbackName: 'dish.jpg',
            fallbackType: 'image/jpeg',
        });

        const detectedDish = String(aiData.detected_dish || '').trim();
        const confidence = Number(aiData.confidence || 0);
        const recipeId = Number.isInteger(Number(aiData.recipe_id)) ? Number(aiData.recipe_id) : null;
        const topPredictions = Array.isArray(aiData.top_predictions) ? aiData.top_predictions : [];
        const detectedIngredients = Array.isArray(aiData.detected_ingredients)
            ? aiData.detected_ingredients
            : [];

        console.log(`🍽️ AI Dish Detect: "${detectedDish}" (${(confidence * 100).toFixed(1)}%)`);

        res.json({
            status: 'success',
            detected_dish: detectedDish,
            confidence,
            recipe_id: recipeId,
            detected_ingredients: detectedIngredients,
            top_predictions: topPredictions,
        });
    } catch (error) {
        handleAiError(error, req, res, 'Lỗi API AI Dish');
    }
};

// GET /api/internal/all-ingredients
const getAllIngredientsInternal = async (req, res) => {
    try {
        console.log("🔄 Yêu cầu lấy danh sách nguyên liệu từ AI Service...");
        await ensureIngredientSoftDeleteReady();
        const rows = await prisma.ingredient.findMany({
            where: { status: INGREDIENT_STATUS_ACTIVE },
            select: { name: true },
        });
        const ingredientNames = rows.map((row) => row.name);
        res.json(ingredientNames);
        console.log(`✅ Đã gửi ${ingredientNames.length} nguyên liệu cho AI Service.`);
    } catch (error) {
        console.error("❌ Lỗi API all-ingredients:", error.message);
        res.status(500).json({ error: 'Lỗi truy vấn danh sách nguyên liệu' });
    }
};

// GET /api/ingredients
const getIngredients = async (req, res) => {
    try {
        await ensureIngredientSoftDeleteReady();
        const rows = await prisma.ingredient.findMany({
            where: { status: INGREDIENT_STATUS_ACTIVE },
            select: {
                ingredient_id: true,
                name: true,
                type: true,
                image_url: true,
                is_common: true,
                keywords: true,
            },
            orderBy: [
                { is_common: 'desc' },
                { ingredient_id: 'asc' },
            ],
        });

        res.json({
            status: 'success',
            ingredients: rows,
        });
    } catch (error) {
        console.error("❌ Lỗi API ingredients:", error.message);
        res.status(500).json({ error: 'Lỗi truy vấn danh sách nguyên liệu' });
    }
};

module.exports = { detectIngredients, detectDish, getAllIngredientsInternal, getIngredients };
