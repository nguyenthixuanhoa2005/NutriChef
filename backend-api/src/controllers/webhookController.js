'use strict';

const fs = require('fs');
const { prisma, normalizePrismaResult } = require('../config/db');

// POST /api/webhooks/sepay
const sepayWebhook = async (req, res) => {
    const logData = `
--- ${new Date().toLocaleString()} ---
Headers: ${JSON.stringify(req.headers, null, 2)}
Body: ${JSON.stringify(req.body, null, 2)}
---------------------------
`;
    fs.appendFileSync('sepay_webhook.log', logData);

    console.log('--- 📩 Nhận Webhook SePay ---');
    console.log('Headers:', JSON.stringify(req.headers, null, 2));
    console.log('Body:', JSON.stringify(req.body, null, 2));
    console.log('---------------------------');

    const {
        content,
        transferAmount,
        amount,
        id,
        referenceCode,
        transactionDate,
        transfer_date,
        transaction_id,
    } = req.body || {};

    // Support field names từ SePay
    const paymentAmount = transferAmount || amount;
    const txId = referenceCode || id || transaction_id;
    const txDate = transactionDate || transfer_date;

    if (!content) {
        return res.json({ status: 'ignored', message: 'No content found' });
    }

    const trimmedContent = String(content).trim();

    // 1. Tìm giao dịch PENDING hoặc đang xử lý
    // Tìm kiếm: internal_reference match hoặc content chứa internal_reference
    const paymentRows = await prisma.$queryRaw`
        SELECT *
        FROM payment
        WHERE (
            internal_reference = ${trimmedContent}
            OR internal_reference ILIKE '%' || ${trimmedContent} || '%'
            OR ${trimmedContent} ILIKE '%' || internal_reference || '%'
        )
        ORDER BY create_at DESC
        LIMIT 1
    `;

    const payment = normalizePrismaResult(paymentRows[0]);

    if (!payment) {
        console.warn(`⚠️ Không tìm thấy giao dịch khớp với nội dung: ${content}`);
        return res.json({ status: 'ignored', message: 'No matching payment' });
    }

    console.log(`✅ Tìm thấy payment ID: ${payment.payment_id}, Status: ${payment.status}, Ref: ${payment.internal_reference}`);

    // Nếu đã xử lý rồi thì bỏ qua
    if (payment.status === 'SUCCESS') {
        console.log('ℹ️ Payment đã xử lý thành công trước đó');
        return res.json({ status: 'already_processed', message: 'Payment already successful' });
    }

    // 2. Kiểm tra số tiền (Cho phép sai số nhỏ dưới 100đ)
    const diff = Math.abs(parseFloat(paymentAmount) - parseFloat(payment.amount));
    if (diff > 100) {
        console.warn(`⚠️ Số tiền không khớp. SePay: ${paymentAmount}, DB: ${payment.amount}`);
        return res.json({ status: 'error', message: 'Amount mismatch' });
    }

    try {
        await prisma.$transaction(async (tx) => {
            const parsedDate = txDate ? new Date(txDate) : new Date();
            const paidAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

            // 3. Cập nhật trạng thái giao dịch
            await tx.payment.update({
                where: { payment_id: payment.payment_id },
                data: {
                    status: 'SUCCESS',
                    transaction_code: txId ? String(txId) : `SEPAY_${Date.now()}`,
                    paid_at: paidAt,
                },
            });

            // 4. Lấy thông tin gói
            const plan = payment.plan_id
                ? await tx.premium_plan.findUnique({
                      where: { plan_id: payment.plan_id },
                      select: { duration_days: true },
                  })
                : null;
            const durationDays = plan?.duration_days || 30;
            const startDate = new Date();
            const endDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

            // 5. Thêm vào lịch sử Premium
            await tx.user_premium_history.createMany({
                data: [
                    {
                        user_id: payment.user_id,
                        plan_id: payment.plan_id,
                        payment_id: payment.payment_id,
                        start_date: startDate,
                        end_date: endDate,
                    },
                ],
                skipDuplicates: true,
            });

            // 6. Gán Role PREMIUM_USER
            const premiumRole = await tx.role.findFirst({
                where: { role_name: 'PREMIUM_USER' },
                select: { role_id: true },
            });
            if (premiumRole && payment.user_id) {
                await tx.user_role.createMany({
                    data: [
                        {
                            user_id: payment.user_id,
                            role_id: premiumRole.role_id,
                        },
                    ],
                    skipDuplicates: true,
                });
            }
        });

        console.log(`✅ Nâng cấp thành công cho User ID: ${payment.user_id}`);
        res.json({ status: 'success', message: 'Payment processed successfully' });
    } catch (error) {
        console.error('❌ Lỗi xử lý Webhook SePay:', error.message);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

module.exports = { sepayWebhook };
