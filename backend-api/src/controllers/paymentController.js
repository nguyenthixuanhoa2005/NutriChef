'use strict';

const { prisma, normalizePrismaResult } = require('../config/db');
const AppError = require('../errors/AppError');

// GET /api/premium-plans
const getPremiumPlans = async (req, res) => {
    try {
        const plans = await prisma.premium_plan.findMany({
            where: { is_active: true },
            select: {
                plan_id: true,
                plan_name: true,
                price: true,
                duration_days: true,
                description: true,
            },
            orderBy: { price: 'asc' },
        });
        res.json({ status: 'success', plans: normalizePrismaResult(plans) });
    } catch (error) {
        console.error('❌ Lỗi lấy danh sách gói premium:', error.message);
        res.status(500).json({ error: 'Lỗi truy vấn danh sách gói' });
    }
};

// POST /api/payments
const createPayment = async (req, res) => {
    const { plan_id } = req.body || {};
    if (!plan_id) {
        throw new AppError('Thiếu thông tin gói nâng cấp', 400);
    }

    const planId = Number(plan_id);
    if (!Number.isInteger(planId) || planId <= 0) {
        throw new AppError('Gói không tồn tại hoặc đã ngừng cung cấp', 404);
    }

    const plan = await prisma.premium_plan.findFirst({
        where: { plan_id: planId, is_active: true },
    });
    if (!plan) throw new AppError('Gói không tồn tại hoặc đã ngừng cung cấp', 404);

    const internalRef = `PAY${req.authUser.user_id}T${Math.floor(Date.now() / 1000)}`;
    const payment = await prisma.payment.create({
        data: {
            user_id: req.authUser.user_id,
            plan_id: plan.plan_id,
            amount: plan.price,
            internal_reference: internalRef,
            status: 'PENDING',
        },
    });

    res.status(201).json({ status: 'success', payment: normalizePrismaResult(payment) });
};

// GET /api/payments/:id/status
const getPaymentStatus = async (req, res) => {
    const paymentId = Number(req.params.id);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy giao dịch' });
    }

    const payment = await prisma.payment.findFirst({
        where: {
            payment_id: paymentId,
            user_id: req.authUser.user_id,
        },
        select: {
            status: true,
            payment_id: true,
            internal_reference: true,
            amount: true,
        },
    });

    if (!payment) {
        return res.status(404).json({ status: 'error', message: 'Không tìm thấy giao dịch' });
    }

    res.json({ status: 'success', payment: normalizePrismaResult(payment) });
};

module.exports = { getPremiumPlans, createPayment, getPaymentStatus };
