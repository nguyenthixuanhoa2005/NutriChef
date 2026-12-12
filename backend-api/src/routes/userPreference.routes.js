'use strict';

const express = require('express');
const router = express.Router();
const { authenticateAccessToken } = require('../middlewares/auth');
const {
    getUserPreference,
    upsertUserPreference,
} = require('../controllers/mealPlanController');

router.get('/', authenticateAccessToken, getUserPreference);
router.put('/', authenticateAccessToken, upsertUserPreference);

module.exports = router;
