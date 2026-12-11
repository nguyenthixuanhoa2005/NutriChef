'use strict';

const AppError = require('./AppError');

const errorHandler = (error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    const isKnownError = error instanceof AppError || Boolean(error?.isOperational);
    const statusCode = Number(error?.statusCode) || 500;

    if (!isKnownError || statusCode >= 500) {
        console.error('❌ Server error:', error);
    }

    // Không trả message kỹ thuật / chi tiết nội bộ cho lỗi hệ thống >= 500
    const message =
        isKnownError && statusCode < 500 && error?.message
            ? error.message
            : 'Hệ thống đang bận, vui lòng thử lại sau.';

    const payload = {
        status: 'error',
        message,
    };

    if (isKnownError && statusCode < 500 && error?.details) {
        payload.details = error.details;
    }

    return res.status(statusCode).json(payload);
};

module.exports = errorHandler;
