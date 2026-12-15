'use strict';

const express = require('express');
const router = express.Router();
const asyncHandler = require('../errors/asyncHandler');
const { authenticateAccessToken, optionalAuthenticateAccessToken } = require('../middlewares/auth');
const { upload } = require('../middlewares/upload');
const {
    recommendRecipesByIngredientIds,
} = require('../services/recipeRecommendService');
const {
    recommendCollaborativeRecipesForUser,
    getAlsoLikedRecipesForRecipe,
} = require('../services/collaborativeRecommendService');
const {
    createRecipeRecommendHandler,
    createCollaborativeRecommendHandler,
    createAlsoLikedRecipesHandler,
} = require('../controllers/recipeRecommendController');
const {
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
} = require('../controllers/recipeController');

const { prisma } = require('../config/db');

// Public
router.get('/trending', getTrending);
router.get('/favorites', authenticateAccessToken, getFavorites);
router.get('/collaborative', authenticateAccessToken, createCollaborativeRecommendHandler(prisma, recommendCollaborativeRecipesForUser));
// NOTE: /collaborative, /submissions/me and /video-embed/:videoId must be before /:id to avoid route collision
router.get('/submissions/me', authenticateAccessToken, getMySubmissions);
router.get('/video-embed/:videoId', renderYouTubeEmbedPage);
router.get('/:id/also-liked', optionalAuthenticateAccessToken, createAlsoLikedRecipesHandler(prisma, getAlsoLikedRecipesForRecipe));
router.get('/:id', getDetail);
router.get('/:id/ratings', getRatings);
router.get('/:id/favorite-status', authenticateAccessToken, getFavoriteStatus);

// Auth required
router.post('/recommend', optionalAuthenticateAccessToken, createRecipeRecommendHandler(prisma, recommendRecipesByIngredientIds));
router.post('/submissions', authenticateAccessToken, upload.single('image'), submitRecipe);
router.post('/:id/ratings', authenticateAccessToken, submitRating);
router.post('/:id/favorite', authenticateAccessToken, addFavorite);
router.delete('/:id/favorite', authenticateAccessToken, removeFavorite);

module.exports = router;
