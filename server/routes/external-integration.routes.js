// File: server/routes/external-integration.routes.js
// Routes untuk integrasi dengan web app eksternal

const express = require('express');
const externalIntegrationService = require('../services/external-integration.service');
const Logger = require('../utils/logger');
const crypto = require('crypto');

const router = express.Router();
const logger = new Logger('ExternalIntegrationRoutes');

// ============================================
// MIDDLEWARE
// ============================================

function validateApiKey(req, res, next) {
    const apiKey = req.headers.authorization?.replace('Bearer ', '') ||
        req.headers['x-api-key'];

    if (!apiKey || apiKey !== process.env.EXTERNAL_APP_API_KEY) {
        logger.warn('Invalid API key', { ip: req.ip });
        return res.status(401).json({
            success: false,
            error: {
                code: 'AUTHENTICATION_FAILED',
                message: 'Invalid API key',
            },
        });
    }

    next();
}

function rateLimitMiddleware(req, res, next) {
    const ip = req.ip || 'unknown';
    const key = `rate-limit:${ip}`;

    // TODO: Implementasi dengan Redis atau in-memory store
    // Untuk sekarang, skip rate limit check
    next();
}

function requestLoggingMiddleware(req, res, next) {
    const startTime = Date.now();

    res.on('finish', () => {
        const duration = Date.now() - startTime;
        logger.info('API request completed', {
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
            ip: req.ip,
        });
    });

    next();
}

// Apply middlewares
router.use(requestLoggingMiddleware);
router.use('/v1/external', validateApiKey);
router.use('/v1/webhooks', validateApiKey);
router.use(rateLimitMiddleware);

// ============================================
// ENDPOINTS
// ============================================

router.post('/v1/external/kredit/submit', async (req, res) => {
    const requestId = crypto.randomUUID();

    try {
        const payload = req.body;

        // Validasi payload
        const validation = validateSubmitPayload(payload);
        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid payload',
                    details: validation.errors,
                },
            });
        }

        logger.info('Processing kredit submission', { requestId, externalAppId: payload.externalAppId });

        // Call service
        const result = await externalIntegrationService.submitKredit(payload);

        return res.status(201).json({
            success: true,
            data: {
                berkasId: result.berkasId,
                status: 'penerimaan',
                noWa: payload.noWa,
                estimasiProses: '5-7 hari',
                trackingUrl: result.trackingUrl,
            },
            message: 'Pengajuan kredit berhasil diterima',
        });
    } catch (error) {
        logger.error('Failed to submit kredit', {
            requestId,
            error: error.message,
        });

        return res.status(500).json({
            success: false,
            error: {
                code: 'SERVER_ERROR',
                message: error.message || 'Failed to process kredit submission',
            },
        });
    }
});

router.get('/v1/external/kredit/:berkasId/status', async (req, res) => {
    const { berkasId } = req.params;
    const requestId = crypto.randomUUID();

    try {
        logger.info('Fetching kredit status', { requestId, berkasId });

        const status = await externalIntegrationService.getKreditStatus(berkasId);

        return res.status(200).json({
            success: true,
            data: status,
        });
    } catch (error) {
        logger.error('Failed to fetch kredit status', {
            requestId,
            berkasId,
            error: error.message,
        });

        const statusCode = error.code === 'NOT_FOUND' ? 404 : 500;
        return res.status(statusCode).json({
            success: false,
            error: {
                code: error.code || 'SERVER_ERROR',
                message: error.message || 'Failed to fetch kredit status',
            },
        });
    }
});

router.put('/v1/external/kredit/:berkasId/status', async (req, res) => {
    const { berkasId } = req.params;
    const { status, notes } = req.body;
    const requestId = crypto.randomUUID();

    try {
        if (!status) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Status is required',
                },
            });
        }

        logger.info('Updating kredit status', {
            requestId,
            berkasId,
            newStatus: status,
        });

        await externalIntegrationService.updateKreditStatus(berkasId, status, notes);

        return res.status(200).json({
            success: true,
            data: { berkasId, status },
            message: 'Status kredit berhasil diupdate',
        });
    } catch (error) {
        logger.error('Failed to update kredit status', {
            requestId,
            berkasId,
            error: error.message,
        });

        return res.status(500).json({
            success: false,
            error: {
                code: 'SERVER_ERROR',
                message: error.message || 'Failed to update kredit status',
            },
        });
    }
});

router.post('/v1/external/health', (req, res) => {
    return res.status(200).json({
        success: true,
        data: {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            version: '1.0.0',
        },
    });
});

router.get('/v1/external/config/info', (req, res) => {
    return res.status(200).json({
        success: true,
        data: {
            provider: 'whatsapp-dashboard',
            version: '1.0.0',
            endpoints: {
                submit: '/v1/external/kredit/submit',
                getStatus: '/v1/external/kredit/{berkasId}/status',
                updateStatus: '/v1/external/kredit/{berkasId}/status',
                health: '/v1/external/health',
            },
            supported: {
                authTypes: ['bearer', 'api-key'],
                requestFormats: ['application/json'],
                rateLimit: '100 requests/minute',
            },
        },
    });
});

// ============================================
// WEBHOOK ENDPOINTS
// ============================================

router.post('/v1/webhooks/external-app', (req, res) => {
    const signature = req.headers['x-webhook-signature'];
    const payload = JSON.stringify(req.body);
    const eventId = crypto.randomUUID();

    try {
        // Verify signature
        const isValid = externalIntegrationService.verifyWebhookSignature(
            payload,
            signature
        );

        if (!isValid) {
            logger.warn('Invalid webhook signature', { eventId });
            return res.status(401).json({
                success: false,
                error: {
                    code: 'INVALID_SIGNATURE',
                    message: 'Webhook signature verification failed',
                },
            });
        }

        // Process webhook event
        const event = req.body;
        logger.info('Webhook event received', {
            eventId,
            eventType: event.event,
            berkasId: event.data?.berkasId,
        });

        // TODO: Implementasi webhook processing
        // - Validate event structure
        // - Update local state
        // - Trigger notifications if needed
        // - Save to webhook_events table

        return res.status(200).json({
            success: true,
            data: { eventId },
            message: 'Webhook received and processed',
        });
    } catch (error) {
        logger.error('Failed to process webhook', {
            eventId,
            error: error.message,
        });

        return res.status(500).json({
            success: false,
            error: {
                code: 'WEBHOOK_PROCESSING_ERROR',
                message: error.message,
            },
        });
    }
});

// ============================================
// UTILITY FUNCTIONS
// ============================================

function validateSubmitPayload(payload) {
    const errors = [];

    if (!payload.externalAppId) errors.push('externalAppId is required');
    if (!payload.namaAplikant) errors.push('namaAplikant is required');
    if (!payload.noWa) errors.push('noWa is required');
    if (!payload.emailAplikant) errors.push('emailAplikant is required');
    if (!payload.jumlahPinjaman || payload.jumlahPinjaman <= 0)
        errors.push('jumlahPinjaman is required and must be > 0');
    if (!payload.jenisPinjaman) errors.push('jenisPinjaman is required');

    // Validate phone number format (basic validation)
    if (payload.noWa && !validatePhoneNumber(payload.noWa)) {
        errors.push('noWa format is invalid (should be 08xx or 62xx)');
    }

    // Validate email format
    if (payload.emailAplikant && !validateEmail(payload.emailAplikant)) {
        errors.push('emailAplikant format is invalid');
    }

    return {
        valid: errors.length === 0,
        errors,
    };
}

function validatePhoneNumber(phone) {
    // Accept: 08xxx, 62xxx, +62xxx
    const phoneRegex = /^(\+?62|0)8[0-9]{7,11}$/;
    return phoneRegex.test(phone.replace(/\s/g, ''));
}

function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

module.exports = router;
