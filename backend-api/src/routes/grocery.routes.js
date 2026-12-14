'use strict';

const express = require('express');
const router = express.Router();
const asyncHandler = require('../errors/asyncHandler');
const { authenticateAccessToken } = require('../middlewares/auth');
const {
    getProducts,
    getProvinces,
    getDistricts,
    getWards,
    quoteOrder,
    createOrder,
    listOrders,
    getOrderDetail,
    getOrderInvoice,
} = require('../controllers/groceryController');

router.get('/products', asyncHandler(getProducts));
router.get('/locations/provinces', asyncHandler(getProvinces));
router.get('/locations/districts', asyncHandler(getDistricts));
router.get('/locations/wards', asyncHandler(getWards));
router.post('/quote', asyncHandler(quoteOrder));

router.get('/orders', authenticateAccessToken, asyncHandler(listOrders));
router.post('/orders', authenticateAccessToken, asyncHandler(createOrder));
router.get('/orders/:id', authenticateAccessToken, asyncHandler(getOrderDetail));
router.get('/orders/:id/invoice', authenticateAccessToken, asyncHandler(getOrderInvoice));

module.exports = router;
