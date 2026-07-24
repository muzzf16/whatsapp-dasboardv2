// File: server/routes/external-integration.routes.ts
// Routes untuk integrasi dengan web app eksternal

import express, { Request, Response, NextFunction } from 'express';
import externalIntegrationService from '../services/external-integration.service';
import { Logger } from '../utils/logger';
import crypto from 'crypto';
import { z } from 'zod';

const router = express.Router();

const webhookPayloadSchema = z.object({
  event: z.string(),
  data: z.record(z.any()),
  timestamp: z.string().optional()
});
const logger = new Logger('ExternalIntegrationRoutes');

// ============================================
// MIDDLEWARE
// ============================================

/**
 * Middleware untuk validasi API key dari external app
 */
function validateApiKey(req: Request, res: Response, next: NextFunction) {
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

/**
 * Middleware untuk rate limiting
 */
function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'unknown';
  const key = `rate-limit:${ip}`;

  // TODO: Implementasi dengan Redis atau in-memory store
  // Untuk sekarang, skip rate limit check
  next();
}

/**
 * Middleware untuk logging
 */
function requestLoggingMiddleware(req: Request, res: Response, next: NextFunction) {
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
router.use(validateApiKey);
router.use(rateLimitMiddleware);

// ============================================
// ENDPOINTS
// ============================================

/**
 * POST /api/v1/external/kredit/submit
 * 
 * Submit pengajuan kredit dari external app
 * 
 * Request:
 * {
 *   "externalAppId": "ext_cust_12345",
 *   "namaAplikant": "Bapak Suryanto",
 *   "noWa": "08812345678",
 *   "emailAplikant": "suryanto@email.com",
 *   "jumlahPinjaman": 50000000,
 *   "jenisPinjaman": "modal-kerja",
 *   "tujuanPinjaman": "Pengembangan usaha dagang",
 *   "lamaPinjaman": 24,
 *   "bidangUsaha": "Perdagangan Umum",
 *   "statusPekerajaan": "wirausaha",
 *   "metadata": {...}
 * }
 */
router.post('/api/v1/external/kredit/submit', async (req: Request, res: Response) => {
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

/**
 * GET /api/v1/external/kredit/:berkasId/status
 * 
 * Get status pengajuan kredit
 * 
 * Response:
 * {
 *   "berkasId": "BK-20260522-001",
 *   "status": "delegasi_survey",
 *   "stage": "delegasi_survey",
 *   "lastUpdate": "2026-05-22T14:45:00Z",
 *   "estimasiSelesai": "2026-05-29T00:00:00Z",
 *   "history": [...]
 * }
 */
router.get('/api/v1/external/kredit/:berkasId/status', async (req: Request, res: Response) => {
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

/**
 * PUT /api/v1/external/kredit/:berkasId/status
 * 
 * Update status kredit (dari external app)
 * 
 * Request:
 * {
 *   "status": "verifikasi_data",
 *   "notes": "Data sudah di-verify di pihak external app"
 * }
 */
router.put('/api/v1/external/kredit/:berkasId/status', async (req: Request, res: Response) => {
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

/**
 * POST /api/v1/external/health
 * 
 * Health check endpoint
 */
router.post('/api/v1/external/health', (req: Request, res: Response) => {
  return res.status(200).json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    },
  });
});

/**
 * GET /api/v1/external/config/info
 * 
 * Get integration configuration info (untuk testing)
 */
router.get('/api/v1/external/config/info', (req: Request, res: Response) => {
  return res.status(200).json({
    success: true,
    data: {
      provider: 'whatsapp-dashboard',
      version: '1.0.0',
      endpoints: {
        submit: '/api/v1/external/kredit/submit',
        getStatus: '/api/v1/external/kredit/{berkasId}/status',
        updateStatus: '/api/v1/external/kredit/{berkasId}/status',
        health: '/api/v1/external/health',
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

/**
 * POST /api/v1/webhooks/external-app
 * 
 * Receive webhook events dari external app
 */
router.post('/api/v1/webhooks/external-app', async (req: Request, res: Response) => {
  const signature = req.headers['x-webhook-signature'] as string;
  const rawPayload = JSON.stringify(req.body);
  const eventId = crypto.randomUUID();

  try {
    // Validate event structure
    const validationResult = webhookPayloadSchema.safeParse(req.body);
    if (!validationResult.success) {
      logger.warn('Invalid webhook payload structure', { eventId, errors: validationResult.error.issues });
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid webhook payload structure',
          details: validationResult.error.issues,
        },
      });
    }

    const payload = validationResult.data;

    // Verify signature
    const isValid = externalIntegrationService.verifyWebhookSignature(
      rawPayload,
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

    logger.info('Webhook event received', {
      eventId,
      eventType: payload.event,
      berkasId: payload.data?.berkasId,
    });

    await externalIntegrationService.processWebhook(eventId, payload, signature, rawPayload);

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

/**
 * Validate submit kredit payload
 */
function validateSubmitPayload(payload: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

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

/**
 * Basic phone number validation
 */
function validatePhoneNumber(phone: string): boolean {
  // Accept: 08xxx, 62xxx, +62xxx
  const phoneRegex = /^(\+?62|0)8[0-9]{7,11}$/;
  return phoneRegex.test(phone.replace(/\s/g, ''));
}

/**
 * Basic email validation
 */
function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export default router;
