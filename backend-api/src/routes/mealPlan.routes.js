'use strict';

const express = require('express');
const router = express.Router();
const { authenticateAccessToken } = require('../middlewares/auth');
const {
    getWeekPlans,
    addPlanItem,
    removePlanItem,
    togglePlanItemCooked,
    markRecipeCookedInPlan,
    setReminder,
    upsertReminderByDate,
    getSlotSuggestions,
} = require('../controllers/mealPlanController');

router.get('/week', authenticateAccessToken, getWeekPlans);
router.get('/suggestions', authenticateAccessToken, getSlotSuggestions);
router.post('/items', authenticateAccessToken, addPlanItem);
router.patch('/items/:itemId/cooked', authenticateAccessToken, togglePlanItemCooked);
router.post('/recipes/:recipeId/cooked', authenticateAccessToken, markRecipeCookedInPlan);
router.delete('/items/:itemId', authenticateAccessToken, removePlanItem);
router.put('/reminder', authenticateAccessToken, upsertReminderByDate);
router.patch('/:planId/reminder', authenticateAccessToken, setReminder);

module.exports = router;
