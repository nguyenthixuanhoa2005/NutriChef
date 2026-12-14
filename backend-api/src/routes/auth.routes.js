'use strict';

const express = require('express');
const router = express.Router();
const asyncHandler = require('../errors/asyncHandler');
const { authenticateAccessToken } = require('../middlewares/auth');
const { authRateLimiter } = require('../middlewares/rateLimiter');
const {
    register,
    login,
    verifyLoginOtp,
    requestOtp,
    verifyCurrentPassword,
    changePassword,
    forgotPasswordRequestOtp,
    forgotPasswordReset,
    setupTwoFactor,
    toggleTwoFactor,
    getActiveSessions,
    revokeSession,
    revokeOtherSessions,
    getSecurityAlerts,
    getLoginApprovalStatus,
    getPendingLoginApprovals,
    respondLoginApproval,
    refresh,
    logout,
    socialGoogle,
    getMe,
} = require('../controllers/authController');

router.post('/register', authRateLimiter, asyncHandler(register));
router.post('/login', authRateLimiter, login);
router.post('/verify-login-otp', authRateLimiter, asyncHandler(verifyLoginOtp));
router.post('/request-otp', authRateLimiter, authenticateAccessToken, asyncHandler(requestOtp));
router.post('/verify-current-password', authRateLimiter, authenticateAccessToken, asyncHandler(verifyCurrentPassword));
router.post('/change-password', authenticateAccessToken, asyncHandler(changePassword));
router.post('/forgot-password/request-otp', authRateLimiter, asyncHandler(forgotPasswordRequestOtp));
router.post('/forgot-password/reset', authRateLimiter, asyncHandler(forgotPasswordReset));
router.post('/security/2fa/setup', authenticateAccessToken, asyncHandler(setupTwoFactor));
router.patch('/security/2fa', authenticateAccessToken, asyncHandler(toggleTwoFactor));
router.get('/security/alerts', authenticateAccessToken, asyncHandler(getSecurityAlerts));
router.get('/login-approvals/pending', authenticateAccessToken, asyncHandler(getPendingLoginApprovals));
router.post('/login-approvals/:requestToken/respond', authenticateAccessToken, asyncHandler(respondLoginApproval));
router.get('/login-approvals/:requestToken/status', asyncHandler(getLoginApprovalStatus));
router.get('/sessions', authenticateAccessToken, asyncHandler(getActiveSessions));
router.post('/sessions/revoke-others', authenticateAccessToken, asyncHandler(revokeOtherSessions));
router.delete('/sessions/:tokenId', authenticateAccessToken, asyncHandler(revokeSession));
router.post('/refresh', refresh);
router.post('/logout', logout);
router.post('/social/google', authRateLimiter, socialGoogle);
router.get('/me', authenticateAccessToken, getMe);

module.exports = router;
