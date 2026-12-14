'use strict';

const express = require('express');
const router = express.Router();
const asyncHandler = require('../errors/asyncHandler');
const { sepayWebhook, ghnWebhook } = require('../controllers/webhookController');

router.post('/sepay', asyncHandler(sepayWebhook));
router.post('/ghn', asyncHandler(ghnWebhook));

module.exports = router;
