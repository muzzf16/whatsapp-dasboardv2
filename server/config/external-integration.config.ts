// File: server/config/external-integration.config.ts
// Konfigurasi untuk integrasi dengan web app eksternal

export interface ExternalAppConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  secret?: string;
  authType: 'bearer' | 'api-key' | 'oauth2';
  timeout: number;
  retry: {
    maxAttempts: number;
    backoffMultiplier: number;
    initialDelayMs?: number;
  };
  rateLimit: {
    requests: number;
    intervalMs: number;
  };
  endpoints: {
    submitKredit: string;
    getKreditStatus: string;
    updateKreditStatus: string;
    notifyNasabah: string;
  };
}

export interface WebhookConfig {
  enabled: boolean;
  port: number;
  secret: string;
  path: string;
  allowedIPs: string[];
}

export interface WhatsAppConfig {
  provider: 'fonnte' | 'wablas' | 'meta' | 'mock';
  apiKey: string;
  senderNumber?: string;
  enabled: boolean;
  maxRetries: number;
  retryDelayMs: number;
  templates: {
    penerimaan: string;
    delegasi: string;
    approval: string;
    rejection: string;
  };
}

/**
 * Parse environment variables ke config object
 */
function parseRateLimitIPs(ips: string): string[] {
  if (!ips) return ['0.0.0.0/0'];
  return ips.split(',').map((ip) => ip.trim());
}

/**
 * External App Integration Configuration
 * Loaded dari environment variables
 */
export const externalIntegrationConfig: ExternalAppConfig = {
  enabled: process.env.EXTERNAL_APP_ENABLED === 'true',
  baseUrl: process.env.EXTERNAL_APP_BASE_URL || 'https://api.externalapp.com',
  apiKey: process.env.EXTERNAL_APP_API_KEY || '',
  secret: process.env.EXTERNAL_APP_SECRET,
  authType: (process.env.EXTERNAL_APP_AUTH_TYPE as any) || 'bearer',
  timeout: parseInt(process.env.EXTERNAL_APP_TIMEOUT || '30000', 10),
  retry: {
    maxAttempts: parseInt(
      process.env.EXTERNAL_APP_RETRY_MAX_ATTEMPTS || '3',
      10
    ),
    backoffMultiplier: parseFloat(
      process.env.EXTERNAL_APP_RETRY_BACKOFF_MULTIPLIER || '2'
    ),
    initialDelayMs: parseInt(
      process.env.EXTERNAL_APP_RETRY_INITIAL_DELAY_MS || '1000',
      10
    ),
  },
  rateLimit: {
    requests: parseInt(process.env.EXTERNAL_APP_RATE_LIMIT_REQUESTS || '100', 10),
    intervalMs: parseInt(
      process.env.EXTERNAL_APP_RATE_LIMIT_INTERVAL || '60000',
      10
    ),
  },
  endpoints: {
    submitKredit: '/api/v1/kredit/submit',
    getKreditStatus: '/api/v1/kredit/{id}/status',
    updateKreditStatus: '/api/v1/kredit/{id}/status',
    notifyNasabah: '/api/v1/notifications/nasabah',
  },
};

/**
 * Webhook Configuration
 * Untuk menerima events dari external app
 */
export const webhookConfig: WebhookConfig = {
  enabled: process.env.EXTERNAL_WEBHOOK_ENABLED === 'true',
  port: parseInt(process.env.EXTERNAL_WEBHOOK_PORT || '3001', 10),
  secret: process.env.EXTERNAL_WEBHOOK_SECRET || 'default_secret',
  path: process.env.EXTERNAL_WEBHOOK_PATH || '/webhooks/external-app',
  allowedIPs: parseRateLimitIPs(process.env.EXTERNAL_WEBHOOK_ALLOWED_IPS || ''),
};

/**
 * WhatsApp Configuration
 * Untuk mengirim notifikasi
 */
export const whatsappConfig: WhatsAppConfig = {
  provider: (process.env.WA_PROVIDER as any) || 'mock',
  apiKey: process.env.WA_API_KEY || '',
  senderNumber: process.env.WA_SENDER_NUMBER,
  enabled: process.env.WA_ENABLED === 'true',
  maxRetries: parseInt(process.env.WA_MAX_RETRIES || '3', 10),
  retryDelayMs: parseInt(process.env.WA_RETRY_DELAY_MS || '5000', 10),
  templates: {
    penerimaan:
      process.env.NOTIFICATION_TEMPLATE_PENERIMAAN ||
      'Yth. {nama}, berkas pengajuan kredit Anda dengan nomor {nomor} telah diterima.',
    delegasi:
      process.env.NOTIFICATION_TEMPLATE_DELEGASI ||
      'Yth. {nama}, pengajuan kredit Anda ({nomor}) sedang dalam tahap survey.',
    approval:
      process.env.NOTIFICATION_TEMPLATE_APPROVAL ||
      'Yth. {nama}, Selamat! Pengajuan kredit Anda ({nomor}) telah DISETUJUI.',
    rejection:
      process.env.NOTIFICATION_TEMPLATE_REJECTION ||
      'Yth. {nama}, pengajuan kredit Anda ({nomor}) telah ditinjau kembali.',
  },
};

/**
 * Validate configuration
 */
export function validateConfig(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (externalIntegrationConfig.enabled) {
    if (!externalIntegrationConfig.apiKey) {
      errors.push('EXTERNAL_APP_API_KEY is required when EXTERNAL_APP_ENABLED=true');
    }
    if (!externalIntegrationConfig.baseUrl) {
      errors.push('EXTERNAL_APP_BASE_URL is required');
    }
    if (externalIntegrationConfig.timeout < 1000) {
      errors.push('EXTERNAL_APP_TIMEOUT must be >= 1000ms');
    }
  }

  if (webhookConfig.enabled) {
    if (!webhookConfig.secret) {
      errors.push('EXTERNAL_WEBHOOK_SECRET is required when webhook is enabled');
    }
    if (webhookConfig.port < 1024 || webhookConfig.port > 65535) {
      errors.push('EXTERNAL_WEBHOOK_PORT must be between 1024 and 65535');
    }
  }

  if (whatsappConfig.enabled) {
    if (!whatsappConfig.apiKey && whatsappConfig.provider !== 'mock') {
      errors.push('WA_API_KEY is required when WA_ENABLED=true and provider is not mock');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Log configuration (with secrets masked)
 */
export function logConfiguration(): void {
  const maskSecret = (value: string): string => {
    if (!value) return '(not set)';
    return value.substring(0, 4) + '****' + value.substring(value.length - 2);
  };

  console.log('=== External Integration Configuration ===');
  console.log('Enabled:', externalIntegrationConfig.enabled);
  console.log('Base URL:', externalIntegrationConfig.baseUrl);
  console.log('API Key:', maskSecret(externalIntegrationConfig.apiKey));
  console.log('Auth Type:', externalIntegrationConfig.authType);
  console.log('Timeout:', externalIntegrationConfig.timeout + 'ms');
  console.log('Retry Attempts:', externalIntegrationConfig.retry.maxAttempts);
  console.log('Rate Limit:', externalIntegrationConfig.rateLimit.requests + '/min');
  console.log('');
  console.log('=== Webhook Configuration ===');
  console.log('Enabled:', webhookConfig.enabled);
  console.log('Port:', webhookConfig.port);
  console.log('Path:', webhookConfig.path);
  console.log('');
  console.log('=== WhatsApp Configuration ===');
  console.log('Provider:', whatsappConfig.provider);
  console.log('Enabled:', whatsappConfig.enabled);
  console.log('API Key:', maskSecret(whatsappConfig.apiKey));
}
