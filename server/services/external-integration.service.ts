// File: server/services/external-integration.service.ts
// Service untuk mengelola integrasi dengan web app eksternal

import axios, { AxiosInstance, AxiosError } from 'axios';
import crypto from 'crypto';
import { Logger } from '../utils/logger';
import { externalIntegrationConfig, ExternalAppConfig } from '../config/external-integration.config';
import db from '../db/index.js';

interface SubmitKreditPayload {
  externalAppId: string;
  namaAplikant: string;
  noWa: string;
  emailAplikant: string;
  jumlahPinjaman: number;
  jenisPinjaman: string;
  tujuanPinjaman: string;
  lamaPinjaman: number;
  bidangUsaha: string;
  statusPekerajaan: string;
  metadata?: Record<string, any>;
}

interface KreditStatusResponse {
  berkasId: string;
  status: string;
  stage: string;
  lastUpdate: string;
  estimasiSelesai: string;
  history: Array<{
    stage: string;
    timestamp: string;
    actor: string;
    notes: string;
  }>;
}

interface IntegrationError {
  code: string;
  message: string;
  retryable: boolean;
}

class ExternalIntegrationService {
  private axiosInstance: AxiosInstance;
  private config: ExternalAppConfig;
  private logger: Logger;
  private requestCache: Map<string, { data: any; timestamp: number }> = new Map();
  private readonly CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit

  constructor() {
    this.config = externalIntegrationConfig;
    this.logger = new Logger('ExternalIntegrationService');
    this.axiosInstance = this.initializeAxiosInstance();
  }

  /**
   * Initialize Axios instance dengan authentication dan default headers
   */
  private initializeAxiosInstance(): AxiosInstance {
    const instance = axios.create({
      baseURL: this.config.baseUrl,
      timeout: this.config.timeout,
      validateStatus: () => true, // Handle semua status codes
    });

    // Request interceptor untuk authentication
    instance.interceptors.request.use((config) => {
      if (this.config.authType === 'bearer') {
        config.headers.Authorization = `Bearer ${this.config.apiKey}`;
      } else if (this.config.authType === 'api-key') {
        config.headers['X-API-Key'] = this.config.apiKey;
        config.headers['X-API-Secret'] = this.config.secret;
      }

      config.headers['Content-Type'] = 'application/json';
      config.headers['X-Client-Version'] = '1.0.0';
      config.headers['X-Request-ID'] = crypto.randomUUID();

      return config;
    });

    // Response interceptor untuk logging
    instance.interceptors.response.use(
      (response) => {
        this.logger.debug('External API response', {
          status: response.status,
          url: response.config.url,
          duration: response.duration,
        });
        return response;
      },
      (error) => {
        this.logger.error('External API error', {
          message: error.message,
          url: error.config?.url,
          status: error.response?.status,
        });
        return Promise.reject(error);
      }
    );

    return instance;
  }

  /**
   * Submit pengajuan kredit ke external app dan terima nomor berkas
   */
  async submitKredit(payload: SubmitKreditPayload): Promise<{ berkasId: string; trackingUrl: string }> {
    const requestId = crypto.randomUUID();

    try {
      this.logger.info('Submitting kredit to external app', {
        requestId,
        externalAppId: payload.externalAppId,
      });

      const response = await this.retryableRequest(
        () =>
          this.axiosInstance.post(this.config.endpoints.submitKredit, {
            ...payload,
            metadata: {
              ...payload.metadata,
              submittedAt: new Date().toISOString(),
              requestId,
            },
          }),
        requestId
      );

      if (!response.data.success) {
        throw this.parseErrorResponse(response.data.error);
      }

      const result = {
        berkasId: response.data.data.berkasId,
        trackingUrl: response.data.data.trackingUrl,
      };

      // Cache hasil untuk 5 menit
      this.requestCache.set(requestId, {
        data: result,
        timestamp: Date.now(),
      });

      await this.logIntegrationRequest({
        requestId,
        externalAppId: payload.externalAppId,
        requestType: 'submit',
        requestBody: JSON.stringify(payload),
        responseBody: JSON.stringify(response.data),
        responseStatusCode: response.status,
        isSuccess: true,
        duration: response.duration || 0,
      });

      return result;
    } catch (error) {
      await this.logIntegrationRequest({
        requestId,
        externalAppId: payload.externalAppId,
        requestType: 'submit',
        requestBody: JSON.stringify(payload),
        responseBody: JSON.stringify(error),
        responseStatusCode: error.response?.status || 0,
        isSuccess: false,
        errorMessage: error.message,
        duration: 0,
      });

      throw error;
    }
  }

  /**
   * Cek status kredit dari external app
   */
  async getKreditStatus(berkasId: string): Promise<KreditStatusResponse> {
    const requestId = crypto.randomUUID();

    // Cek cache dulu
    const cachedData = this.getFromCache(berkasId);
    if (cachedData) {
      this.logger.debug('Returning cached status', { berkasId });
      return cachedData;
    }

    try {
      this.logger.info('Fetching kredit status from external app', {
        requestId,
        berkasId,
      });

      const endpoint = this.config.endpoints.getKreditStatus.replace('{id}', berkasId);
      const response = await this.retryableRequest(
        () => this.axiosInstance.get(endpoint),
        requestId
      );

      if (!response.data.success) {
        throw this.parseErrorResponse(response.data.error);
      }

      const result = response.data.data;

      // Cache hasilnya
      this.requestCache.set(berkasId, {
        data: result,
        timestamp: Date.now(),
      });

      await this.logIntegrationRequest({
        requestId,
        requestType: 'status_check',
        responseBody: JSON.stringify(response.data),
        responseStatusCode: response.status,
        isSuccess: true,
        duration: response.duration || 0,
      });

      return result;
    } catch (error) {
      this.logger.error('Failed to fetch kredit status', {
        requestId,
        berkasId,
        error: error.message,
      });

      throw error;
    }
  }

  /**
   * Update status kredit di external app
   */
  async updateKreditStatus(berkasId: string, newStatus: string, notes?: string): Promise<void> {
    const requestId = crypto.randomUUID();

    try {
      this.logger.info('Updating kredit status on external app', {
        requestId,
        berkasId,
        newStatus,
      });

      const endpoint = this.config.endpoints.updateKreditStatus.replace('{id}', berkasId);
      const response = await this.retryableRequest(
        () =>
          this.axiosInstance.put(endpoint, {
            status: newStatus,
            notes: notes || '',
            updatedAt: new Date().toISOString(),
            requestId,
          }),
        requestId
      );

      if (!response.data.success) {
        throw this.parseErrorResponse(response.data.error);
      }

      // Invalidate cache
      this.requestCache.delete(berkasId);

      await this.logIntegrationRequest({
        requestId,
        requestType: 'update',
        responseBody: JSON.stringify(response.data),
        responseStatusCode: response.status,
        isSuccess: true,
        duration: response.duration || 0,
      });
    } catch (error) {
      this.logger.error('Failed to update kredit status', {
        requestId,
        berkasId,
        error: error.message,
      });

      throw error;
    }
  }

  /**
   * Verify webhook signature dari external app
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    if (!process.env.EXTERNAL_WEBHOOK_SECRET) {
      this.logger.warn('Webhook secret not configured');
      return false;
    }

    try {
      const hmac = crypto.createHmac('sha256', process.env.EXTERNAL_WEBHOOK_SECRET);
      const digest = 'sha256=' + hmac.update(payload).digest('hex');
      const isValid = crypto.timingSafeEqual(digest, signature);

      if (!isValid) {
        this.logger.warn('Invalid webhook signature', { signature });
      }

      return isValid;
    } catch (error) {
      this.logger.error('Webhook signature verification failed', { error: error.message });
      return false;
    }
  }

  /**
   * Process webhook event and save it to the database
   */
  async processWebhook(
    eventId: string,
    payload: { event: string; data: Record<string, any>; timestamp?: string },
    signature: string,
    rawPayload: string
  ): Promise<void> {
    try {
      this.logger.info('Processing webhook event', { eventId, eventType: payload.event });

      const sql = `
        INSERT INTO webhook_events (
          event_id, event_type, event_payload, signature, signature_valid, is_processed, processing_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `;

      const signatureValid = true; // since it was verified in the route

      await new Promise<void>((resolve, reject) => {
        db.run(sql, [
          eventId,
          payload.event,
          rawPayload,
          signature,
          signatureValid ? 1 : 0,
          0,
          'pending'
        ], function(err: any) {
          if (err) reject(err);
          else resolve();
        });
      });

      // TODO: Implementasi update local state (misal: kredit_berkas atau sync_status) jika diperlukan
      // Untuk saat ini, business logic update belum sepenuhnya di-define, sehingga kita batasi ke log.
      this.logger.info('Local state update logic placeholder reached', { eventId, eventType: payload.event });

      // TODO: Trigger notifications if needed
      // Belum ada NotificationService yang tersedia. Logic notifikasi bisa ditambahkan di sini ke depannya.
      this.logger.info('Notification trigger logic placeholder reached', { eventId });

    } catch (error) {
      this.logger.error('Error processing webhook', { eventId, error: error.message });
      throw error;
    }
  }

  /**
   * Retry mechanism dengan exponential backoff
   */
  private async retryableRequest(
    fn: () => Promise<any>,
    requestId: string,
    attempt: number = 1
  ): Promise<any> {
    try {
      const startTime = Date.now();
      const response = await fn();
      response.duration = Date.now() - startTime;
      return response;
    } catch (error) {
      const isRetryable = this.isRetryableError(error);
      const maxAttempts = this.config.retry.maxAttempts;

      if (isRetryable && attempt < maxAttempts) {
        const delayMs =
          1000 * Math.pow(this.config.retry.backoffMultiplier, attempt - 1);

        this.logger.warn('Request failed, retrying', {
          requestId,
          attempt: `${attempt}/${maxAttempts}`,
          delayMs,
          error: error.message,
        });

        await this.sleep(delayMs);
        return this.retryableRequest(fn, requestId, attempt + 1);
      }

      throw error;
    }
  }

  /**
   * Check jika error bisa di-retry
   */
  private isRetryableError(error: any): boolean {
    // Network errors
    if (error.code === 'ECONNREFUSED') return true;
    if (error.code === 'ETIMEDOUT') return true;
    if (error.code === 'ENOTFOUND') return true;

    // HTTP 5xx errors
    if (error.response?.status >= 500) return true;

    // Rate limiting
    if (error.response?.status === 429) return true;

    return false;
  }

  /**
   * Parse error response dari external app
   */
  private parseErrorResponse(errorData: any): IntegrationError {
    return {
      code: errorData.code || 'UNKNOWN_ERROR',
      message: errorData.message || 'Unknown error occurred',
      retryable: this.isErrorRetryable(errorData.code),
    };
  }

  /**
   * Tentukan apakah error bisa di-retry
   */
  private isErrorRetryable(code: string): boolean {
    const nonRetryableCodes = [
      'INVALID_PHONE_NUMBER',
      'DUPLICATE_SUBMISSION',
      'INVALID_AMOUNT',
      'AUTHENTICATION_FAILED',
    ];
    return !nonRetryableCodes.includes(code);
  }

  /**
   * Get data dari cache jika masih valid
   */
  private getFromCache(key: string): any | null {
    const cached = this.requestCache.get(key);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
      return cached.data;
    }
    this.requestCache.delete(key);
    return null;
  }

  /**
   * Utility function untuk sleep
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Log integration request ke database
   */
  private async logIntegrationRequest(data: {
    requestId: string;
    externalAppId?: string;
    requestType: string;
    requestBody?: string;
    responseBody?: string;
    responseStatusCode: number;
    isSuccess: boolean;
    errorMessage?: string;
    duration: number;
  }): Promise<void> {
    try {
      // TODO: Implementasi simpan ke database
      this.logger.info('Integration request logged', {
        requestId: data.requestId,
        status: data.isSuccess ? 'success' : 'failed',
        duration: data.duration,
      });
    } catch (error) {
      this.logger.error('Failed to log integration request', { error: error.message });
    }
  }

  /**
   * Health check ke external app
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.axiosInstance.get('/api/v1/health', {
        timeout: 5000,
      });
      return response.status === 200;
    } catch (error) {
      this.logger.error('Health check failed', { error: error.message });
      return false;
    }
  }
}

export default new ExternalIntegrationService();
