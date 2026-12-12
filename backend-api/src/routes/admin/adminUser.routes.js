'use strict';

const express = require('express');
const router = express.Router();
const asyncHandler = require('../../errors/asyncHandler');
const { authenticateAccessToken } = require('../../middlewares/auth');
const {
    listUsers,
    getUserRecipes,
    getUserSecurity,
    updateUserLockStatus,
    getSystemSecurityLogs,
    unbanSystemClient,
    createUser,
    updateUser,
    deleteUser,
} = require('../../controllers/admin/adminUserController');

router.get('/', authenticateAccessToken, asyncHandler(listUsers));
router.get('/security/system-logs', authenticateAccessToken, asyncHandler(getSystemSecurityLogs));
router.post('/security/unban', authenticateAccessToken, asyncHandler(unbanSystemClient));
router.get('/:id/recipes', authenticateAccessToken, asyncHandler(getUserRecipes));
router.get('/:id/security', authenticateAccessToken, asyncHandler(getUserSecurity));
router.patch('/:id/lock-status', authenticateAccessToken, asyncHandler(updateUserLockStatus));
router.post('/', authenticateAccessToken, asyncHandler(createUser));
router.put('/:id', authenticateAccessToken, asyncHandler(updateUser));
router.delete('/:id', authenticateAccessToken, asyncHandler(deleteUser));

module.exports = router;
