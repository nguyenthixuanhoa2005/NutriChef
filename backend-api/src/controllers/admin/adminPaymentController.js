'use strict';

const { prisma, normalizePrismaResult } = require('../../config/db');
const { ensureAdminRole } = require('../../middlewares/auth');

// GET /api/admin/payments
const listPayments = async (req, res) => {
    if (!(await ensureAdminRole(req, res))) return;

    const rows = await prisma.payment.findMany({
        where: {
            user_id: { not: null },
            plan_id: { not: null },
        },
        include: {
            app_user: {
                select: {
                    full_name: true,
                    email: true,
                },
            },
            premium_plan: {
                select: {
                    plan_name: true,
                },
            },
        },
        orderBy: { create_at: 'desc' },
    });

    const payments = rows.map((p) =>
        normalizePrismaResult({
            payment_id: p.payment_id,
            user_id: p.user_id,
            plan_id: p.plan_id,
            amount: p.amount,
            status: p.status,
            transaction_code: p.transaction_code,
            paid_at: p.paid_at,
            create_at: p.create_at,
            user_name: p.app_user?.full_name || null,
            user_email: p.app_user?.email || null,
            plan_name: p.premium_plan?.plan_name || null,
        })
    );

    res.json({ status: 'success', payments });
};

module.exports = { listPayments };
