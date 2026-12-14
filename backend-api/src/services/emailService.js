'use strict';

const nodemailer = require('nodemailer');
const AppError = require('../errors/AppError');

const PURPOSE_LABELS = {
    CHANGE_PASSWORD: 'Đổi mật khẩu tài khoản',
    FORGOT_PASSWORD: 'Đặt lại mật khẩu (Quên mật khẩu)',
    LOGIN_2FA: 'Xác thực đăng nhập 2 bước',
    ENABLE_2FA: 'Bật xác thực 2 bước',
    DISABLE_2FA: 'Tắt xác thực 2 bước',
};

let cachedTransporter = null;
let cachedConfigKey = '';

const getSmtpConfig = () => {
    const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE
        ? String(process.env.SMTP_SECURE).toLowerCase() === 'true'
        : port === 465;
    const user = String(process.env.SMTP_USER || '').trim();
    const pass = String(process.env.SMTP_PASS || '').trim();
    const from = String(process.env.SMTP_FROM || (user ? `AppGoiY Security <${user}>` : '')).trim();

    return { host, port, secure, user, pass, from };
};

const isSmtpConfigured = () => {
    const { user, pass } = getSmtpConfig();
    if (!user || !pass) return false;
    if (user.includes('your_email') || pass.includes('your_app_password')) return false;
    return true;
};

const getTransporter = () => {
    const cfg = getSmtpConfig();
    if (!isSmtpConfigured()) {
        throw new AppError(
            'Chưa cấu hình email gửi OTP (SMTP_USER / SMTP_PASS trong backend-api/.env). Vui lòng cấu hình Gmail App Password để gửi OTP thật.',
            503
        );
    }

    const configKey = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}:${cfg.pass}`;
    if (!cachedTransporter || cachedConfigKey !== configKey) {
        cachedTransporter = nodemailer.createTransport({
            host: cfg.host,
            port: cfg.port,
            secure: cfg.secure,
            auth: {
                user: cfg.user,
                pass: cfg.pass,
            },
        });
        cachedConfigKey = configKey;
    }

    return { transporter: cachedTransporter, from: cfg.from };
};

/**
 * Send a 6-digit OTP verification email to the user's registered email address.
 */
const sendOtpEmail = async ({ to, otpCode, purpose = 'CHANGE_PASSWORD', fullName = '', expiresInMinutes = 5 }) => {
    const recipient = String(to || '').trim();
    if (!recipient) {
        throw new AppError('Không tìm thấy email người nhận để gửi mã OTP.', 400);
    }

    const { transporter, from } = getTransporter();
    const purposeLabel = PURPOSE_LABELS[purpose] || 'Xác thực bảo mật tài khoản';
    const greetingName = fullName ? String(fullName).trim() : recipient;

    const subject = `[AppGoiY] Mã OTP xác thực: ${otpCode} (${purposeLabel})`;
    const text = [
        `Xin chào ${greetingName},`,
        '',
        `Mã OTP xác thực cho yêu cầu "${purposeLabel}" của bạn là: ${otpCode}`,
        `Mã có hiệu lực trong ${expiresInMinutes} phút. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.`,
        '',
        'Nếu bạn không thực hiện yêu cầu này, hãy đổi mật khẩu ngay lập tức.',
        'Trân trọng,',
        'Đội ngũ bảo mật AppGoiY',
    ].join('\n');

    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
            <h2 style="margin: 0 0 12px; color: #ea580c; font-size: 20px;">AppGoiY - Xác thực bảo mật</h2>
            <p style="margin: 0 0 12px; color: #374151; font-size: 14px;">Xin chào <strong>${greetingName}</strong>,</p>
            <p style="margin: 0 0 16px; color: #374151; font-size: 14px;">
                Bạn vừa yêu cầu mã OTP cho thao tác: <strong>${purposeLabel}</strong>.
            </p>
            <div style="background: #fff7ed; border: 1px dashed #fb923c; border-radius: 10px; padding: 16px; text-align: center; margin: 18px 0;">
                <span style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #c2410c;">${otpCode}</span>
            </div>
            <p style="margin: 0 0 8px; color: #4b5563; font-size: 13px;">
                Mã OTP có hiệu lực trong <strong>${expiresInMinutes} phút</strong>. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.
            </p>
            <p style="margin: 16px 0 0; color: #9ca3af; font-size: 12px;">
                Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc đổi mật khẩu để bảo vệ tài khoản.
            </p>
        </div>
    `;

    try {
        await transporter.sendMail({
            from,
            to: recipient,
            subject,
            text,
            html,
        });
    } catch (error) {
        console.error('❌ Lỗi gửi email OTP:', error.message);
        throw new AppError(
            'Không thể gửi email OTP. Vui lòng kiểm tra lại cấu hình SMTP_USER / SMTP_PASS trong backend-api/.env.',
            502
        );
    }
};

module.exports = {
    sendOtpEmail,
    isSmtpConfigured,
};
