# Rencana Integrasi Web App Eksternal - Sistem Notifikasi Kredit

## 📋 Daftar Isi
1. [Overview Arsitektur](#overview-arsitektur)
2. [Konfigurasi yang Diperlukan](#konfigurasi-yang-diperlukan)
3. [API Integration](#api-integration)
4. [Authentication & Security](#authentication--security)
5. [Database Schema](#database-schema)
6. [Error Handling & Retry](#error-handling--retry)
7. [Monitoring & Logging](#monitoring--logging)
8. [Implementation Timeline](#implementation-timeline)

---

## Overview Arsitektur

```
┌─────────────────────────┐
│  Web App Eksternal      │  (Customer Service)
│  (External CRM/System)  │
└────────────┬────────────┘
             │ API Call / Webhook
             │
     ┌───────▼────────┐
     │  API Gateway   │  (Rate Limit, Auth)
     └───────┬────────┘
             │
     ┌───────▼──────────────────────────────┐
     │  Application Server                  │
     │  ├── KreditBerkasService            │
     │  ├── WhatsAppNotificationService    │
     │  └── ExternalWebappIntegrationSvc   │
     └───────┬──────────────────────────────┘
             │
     ┌───────▼──────────────┐
     │  SQLite Database     │
     │  ├── kredit_berkas   │
     │  ├── wa_notification │
     │  └── integration_log │
     └──────────────────────┘
```

---

## Konfigurasi yang Diperlukan

### 1️⃣ Environment Configuration

#### File: `.env` (Backend)

```env
# ========================================
# EXTERNAL WEBAPP INTEGRATION CONFIG
# ========================================

# API Integration
EXTERNAL_APP_ENABLED=true
EXTERNAL_APP_BASE_URL=https://api.externalapp.com
EXTERNAL_APP_API_KEY=sk_live_xxxxxxxxxxxxx
EXTERNAL_APP_SECRET=secret_xxxxxxxxxxxxx

# Authentication & Security
EXTERNAL_APP_AUTH_TYPE=bearer              # bearer | api-key | oauth2
EXTERNAL_APP_TIMEOUT=30000                 # timeout dalam ms
EXTERNAL_APP_RETRY_MAX_ATTEMPTS=3
EXTERNAL_APP_RETRY_BACKOFF_MULTIPLIER=2

# Rate Limiting
EXTERNAL_APP_RATE_LIMIT_REQUESTS=100       # requests per interval
EXTERNAL_APP_RATE_LIMIT_INTERVAL=60000     # interval dalam ms (1 menit)

# Webhook (Optional - jika external app push data ke kita)
EXTERNAL_WEBHOOK_PORT=3001
EXTERNAL_WEBHOOK_SECRET=webhook_secret_xxx
EXTERNAL_WEBHOOK_ENABLED=false

# WhatsApp Configuration
WA_PROVIDER=fonnte                         # fonnte | wablas | meta
WA_API_KEY=your_wa_api_key
WA_SENDER_NUMBER=62881xxxx
WA_ENABLED=true

# Logging & Monitoring
LOG_LEVEL=info
LOG_INTEGRATION_REQUESTS=true
LOG_WEBHOOK_EVENTS=true

# Feature Flags
FEATURE_EXTERNAL_INTEGRATION=true
FEATURE_AUTO_RETRY_FAILED_NOTIFICATIONS=true
```

### 2️⃣ Configuration File (TypeScript)

#### File: `server/config/external-integration.config.ts`

```typescript
interface ExternalAppConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  secret: string;
  authType: 'bearer' | 'api-key' | 'oauth2';
  timeout: number;
  retry: {
    maxAttempts: number;
    backoffMultiplier: number;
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

interface WebhookConfig {
  enabled: boolean;
  port: number;
  secret: string;
  path: string;
  allowedIPs: string[];
}

export const externalIntegrationConfig: ExternalAppConfig = {
  enabled: process.env.EXTERNAL_APP_ENABLED === 'true',
  baseUrl: process.env.EXTERNAL_APP_BASE_URL || '',
  apiKey: process.env.EXTERNAL_APP_API_KEY || '',
  secret: process.env.EXTERNAL_APP_SECRET || '',
  authType: process.env.EXTERNAL_APP_AUTH_TYPE as any || 'bearer',
  timeout: parseInt(process.env.EXTERNAL_APP_TIMEOUT || '30000'),
  retry: {
    maxAttempts: parseInt(process.env.EXTERNAL_APP_RETRY_MAX_ATTEMPTS || '3'),
    backoffMultiplier: parseFloat(process.env.EXTERNAL_APP_RETRY_BACKOFF_MULTIPLIER || '2'),
  },
  rateLimit: {
    requests: parseInt(process.env.EXTERNAL_APP_RATE_LIMIT_REQUESTS || '100'),
    intervalMs: parseInt(process.env.EXTERNAL_APP_RATE_LIMIT_INTERVAL || '60000'),
  },
  endpoints: {
    submitKredit: '/api/v1/kredit/submit',
    getKreditStatus: '/api/v1/kredit/{id}/status',
    updateKreditStatus: '/api/v1/kredit/{id}/status',
    notifyNasabah: '/api/v1/notifications/nasabah',
  },
};

export const webhookConfig: WebhookConfig = {
  enabled: process.env.EXTERNAL_WEBHOOK_ENABLED === 'true',
  port: parseInt(process.env.EXTERNAL_WEBHOOK_PORT || '3001'),
  secret: process.env.EXTERNAL_WEBHOOK_SECRET || '',
  path: '/webhooks/external-app',
  allowedIPs: ['0.0.0.0/0'], // Restrict ke IP eksternal app dalam production
};
```

---

## API Integration

### 3️⃣ External App API Endpoints

#### Endpoint 1: Submit Kredit dari External App

**Request:**
```http
POST https://api-dashboard.local:3000/api/v1/external/kredit/submit
Authorization: Bearer {EXTERNAL_APP_API_KEY}
Content-Type: application/json

{
  "externalAppId": "ext_cust_12345",
  "namaAplikant": "Bapak Suryanto",
  "noWa": "08812345678",
  "emailAplikant": "suryanto@email.com",
  "jumlahPinjaman": 50000000,
  "jenisPinjaman": "modal-kerja",
  "tujuanPinjaman": "Pengembangan usaha dagang",
  "lamaPinjaman": 24,
  "bidangUsaha": "Perdagangan Umum",
  "statusPekerajaan": "wirausaha",
  "metadata": {
    "sourceApp": "crm-external-v1.2",
    "submittedBy": "CS001",
    "submittedAt": "2026-05-22T10:30:00Z"
  }
}
```

**Response (Success):**
```json
{
  "success": true,
  "data": {
    "berkasId": "BK-20260522-001",
    "status": "penerimaan",
    "noWa": "08812345678",
    "estimasiProses": "5-7 hari",
    "trackingUrl": "https://dashboard.local/tracking/BK-20260522-001"
  },
  "message": "Pengajuan kredit berhasil diterima"
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": {
    "code": "INVALID_PHONE_NUMBER",
    "message": "Nomor WhatsApp tidak valid"
  }
}
```

---

#### Endpoint 2: Get Kredit Status

**Request:**
```http
GET https://api-dashboard.local:3000/api/v1/external/kredit/{berkasId}/status
Authorization: Bearer {EXTERNAL_APP_API_KEY}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "berkasId": "BK-20260522-001",
    "status": "delegasi_survey",
    "stage": "delegasi_survey",
    "lastUpdate": "2026-05-22T14:45:00Z",
    "estimasiSelesai": "2026-05-29T00:00:00Z",
    "history": [
      {
        "stage": "penerimaan",
        "timestamp": "2026-05-22T10:30:00Z",
        "actor": "CS001",
        "notes": "Berkas diterima"
      },
      {
        "stage": "delegasi_survey",
        "timestamp": "2026-05-22T14:45:00Z",
        "actor": "ADMIN001",
        "notes": "Didelegasikan ke surveyor"
      }
    ]
  }
}
```

---

#### Endpoint 3: Webhook untuk Update Status dari External App

**Request (dari External App ke Dashboard):**
```http
POST https://api-dashboard.local:3000/api/v1/webhooks/external-app
X-Webhook-Signature: sha256=xxxxx
Content-Type: application/json

{
  "event": "kredit_status_updated",
  "timestamp": "2026-05-22T15:00:00Z",
  "data": {
    "berkasId": "BK-20260522-001",
    "externalAppId": "ext_cust_12345",
    "newStatus": "verifikasi_data",
    "metadata": {
      "updatedBy": "EXTERNAL_CS",
      "reason": "Data sudah di-verify"
    }
  }
}
```

**Response:**
```json
{
  "success": true,
  "message": "Webhook received and processed"
}
```

---

## Authentication & Security

### 4️⃣ Authentication Strategies

#### Strategy 1: Bearer Token (Recommended)

```typescript
// File: server/services/external-integration.service.ts

class ExternalAppClient {
  private axiosInstance: AxiosInstance;

  constructor(config: ExternalAppConfig) {
    this.axiosInstance = axios.create({
      baseURL: config.baseUrl,
      timeout: config.timeout,
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        'X-Client-Version': '1.0.0'
      }
    });
  }
}
```

#### Strategy 2: API Key Authentication

```typescript
private axiosInstance = axios.create({
  baseURL: config.baseUrl,
  timeout: config.timeout,
  headers: {
    'X-API-Key': config.apiKey,
    'X-API-Secret': config.secret,
  }
});
```

#### Strategy 3: HMAC Signature Verification (Webhook)

```typescript
function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  const hmac = crypto.createHmac('sha256', secret);
  const digest = 'sha256=' + hmac.update(payload).digest('hex');
  return crypto.timingSafeEqual(digest, signature);
}
```

---

### 5️⃣ Security Considerations

| Aspek | Implementasi | Priority |
|-------|-------------|----------|
| **Authentication** | Bearer Token dengan API Key | HIGH |
| **Encryption** | TLS 1.3 untuk semua komunikasi | HIGH |
| **IP Whitelisting** | Whitelist IP eksternal app | HIGH |
| **Rate Limiting** | 100 req/menit per IP | MEDIUM |
| **Request Signing** | HMAC-SHA256 untuk webhook | MEDIUM |
| **Audit Logging** | Log semua request/response | HIGH |
| **API Versioning** | `/api/v1/` untuk compatibility | MEDIUM |
| **Token Rotation** | Rotate API key setiap 90 hari | MEDIUM |

---

## Database Schema

### 6️⃣ New Tables untuk Integration

#### Table 1: `external_app_config`

```sql
CREATE TABLE IF NOT EXISTS external_app_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    app_name TEXT NOT NULL UNIQUE,           -- 'external-crm-v1', etc
    api_base_url TEXT NOT NULL,
    api_key TEXT NOT NULL,                   -- Encrypted in DB
    api_secret TEXT,                         -- Encrypted in DB
    auth_type TEXT DEFAULT 'bearer',
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_tested_at DATETIME,
    test_status TEXT                         -- success | failed | pending
);
```

#### Table 2: `integration_requests_log`

```sql
CREATE TABLE IF NOT EXISTS integration_requests_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id TEXT UNIQUE,                  -- UUID untuk tracking
    external_app_id TEXT,
    berkas_id INTEGER,
    request_type TEXT NOT NULL,              -- 'submit' | 'status_check' | 'update'
    request_body TEXT,                       -- JSON
    response_body TEXT,                      -- JSON
    response_status_code INTEGER,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    is_success BOOLEAN,
    duration_ms INTEGER,                     -- Request duration
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id)
);

CREATE INDEX idx_integration_requests_berkas ON integration_requests_log(berkas_id);
CREATE INDEX idx_integration_requests_external ON integration_requests_log(external_app_id);
CREATE INDEX idx_integration_requests_created ON integration_requests_log(created_at);
```

#### Table 3: `webhook_events`

```sql
CREATE TABLE IF NOT EXISTS webhook_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id TEXT UNIQUE,                    -- UUID
    event_type TEXT NOT NULL,                -- 'kredit_status_updated', etc
    external_app_id TEXT,
    berkas_id INTEGER,
    event_payload TEXT NOT NULL,             -- JSON
    signature TEXT,                          -- HMAC signature
    signature_valid BOOLEAN,
    is_processed BOOLEAN DEFAULT 0,
    processed_at DATETIME,
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id)
);

CREATE INDEX idx_webhook_events_processed ON webhook_events(is_processed);
CREATE INDEX idx_webhook_events_created ON webhook_events(created_at);
```

#### Table 4: `sync_status` (untuk tracking sync state)

```sql
CREATE TABLE IF NOT EXISTS sync_status (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    berkas_id INTEGER UNIQUE NOT NULL,
    last_synced_at DATETIME,
    last_synced_status TEXT,
    is_synced BOOLEAN DEFAULT 0,
    sync_error TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id)
);
```

#### Modification: `kredit_berkas` Table

```sql
-- Tambahkan kolom untuk external app tracking
ALTER TABLE kredit_berkas ADD COLUMN external_app_id TEXT;
ALTER TABLE kredit_berkas ADD COLUMN external_request_id TEXT;
ALTER TABLE kredit_berkas ADD COLUMN is_synced_to_external BOOLEAN DEFAULT 0;
ALTER TABLE kredit_berkas ADD COLUMN synced_at DATETIME;
```

---

## Error Handling & Retry

### 7️⃣ Retry Strategy

```typescript
// File: server/services/external-integration.service.ts

interface RetryConfig {
  maxAttempts: number;
  backoffMultiplier: number;
  initialDelayMs: number;
}

async function retryableRequest(
  fn: () => Promise<any>,
  retryConfig: RetryConfig,
  logger: Logger
): Promise<any> {
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= retryConfig.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const isRetryable = isRetryableError(error);
      
      if (attempt < retryConfig.maxAttempts && isRetryable) {
        const delayMs = retryConfig.initialDelayMs 
          * Math.pow(retryConfig.backoffMultiplier, attempt - 1);
        
        logger.warn(
          `Request failed (attempt ${attempt}/${retryConfig.maxAttempts}), ` +
          `retrying in ${delayMs}ms`,
          { error }
        );
        
        await sleep(delayMs);
      } else {
        break;
      }
    }
  }
  
  throw lastError;
}

function isRetryableError(error: any): boolean {
  // Retry untuk network errors & 5xx
  if (error.response?.status >= 500) return true;
  if (error.code === 'ECONNREFUSED') return true;
  if (error.code === 'ETIMEDOUT') return true;
  // Jangan retry untuk 4xx (except 429 rate limit)
  if (error.response?.status === 429) return true;
  return false;
}
```

---

### 8️⃣ Error Response Mapping

```typescript
enum IntegrationErrorCode {
  INVALID_PHONE_NUMBER = 'INVALID_PHONE_NUMBER',
  DUPLICATE_SUBMISSION = 'DUPLICATE_SUBMISSION',
  INVALID_AMOUNT = 'INVALID_AMOUNT',
  CONNECTION_ERROR = 'CONNECTION_ERROR',
  TIMEOUT = 'TIMEOUT',
  RATE_LIMITED = 'RATE_LIMITED',
  AUTHENTICATION_FAILED = 'AUTHENTICATION_FAILED',
  SERVER_ERROR = 'SERVER_ERROR',
}

interface IntegrationError {
  code: IntegrationErrorCode;
  message: string;
  details?: any;
  retryable: boolean;
  retryAfterSeconds?: number;
}
```

---

## Monitoring & Logging

### 9️⃣ Logging Strategy

```typescript
// File: server/utils/integration-logger.ts

interface IntegrationLog {
  timestamp: string;
  requestId: string;
  externalAppId: string;
  action: string;
  status: 'success' | 'failed' | 'pending';
  duration: number;
  error?: string;
  metadata?: any;
}

export class IntegrationLogger {
  static logRequest(data: IntegrationLog) {
    console.log(`[EXTERNAL_INTEGRATION] ${data.action}`, {
      requestId: data.requestId,
      externalAppId: data.externalAppId,
      status: data.status,
      duration: `${data.duration}ms`,
      timestamp: data.timestamp,
      ...(data.error && { error: data.error })
    });
    
    // Simpan ke database juga
    saveToIntegrationLog(data);
  }
  
  static logWebhook(eventId: string, eventType: string, data: any) {
    console.log(`[WEBHOOK_EVENT] ${eventType}`, {
      eventId,
      timestamp: new Date().toISOString(),
      data
    });
  }
}
```

### 🔟 Metrics & Dashboard

```
Dashboard Monitoring:
├── Total Requests (24h)
├── Success Rate (%)
├── Average Response Time
├── Failed Requests (by error type)
├── Rate Limit Usage
├── Webhook Events Processed
└── Active Integrations
```

---

## Implementation Timeline

### Phase 1: Foundation (Week 1-2)
- ✅ Database schema & migrations
- ✅ Environment configuration
- ✅ Basic API client & authentication
- ✅ Error handling framework

### Phase 2: API Integration (Week 2-3)
- ✅ Submit kredit endpoint
- ✅ Status check endpoint
- ✅ Webhook receiver
- ✅ Integration logging

### Phase 3: WhatsApp Notification (Week 3-4)
- ✅ Auto-notification trigger
- ✅ Notification templates
- ✅ Retry mechanism
- ✅ Status tracking

### Phase 4: Testing & Deployment (Week 4-5)
- ✅ Unit tests
- ✅ Integration tests
- ✅ Load testing
- ✅ Security audit
- ✅ Production deployment

---

## API Response Codes

| Code | Meaning | Retry |
|------|---------|-------|
| 200 | Success | No |
| 201 | Created | No |
| 400 | Bad Request | No |
| 401 | Unauthorized | No |
| 429 | Rate Limited | Yes (after X seconds) |
| 500 | Server Error | Yes |
| 502 | Bad Gateway | Yes |
| 503 | Service Unavailable | Yes |
| 504 | Gateway Timeout | Yes |

---

## Testing Checklist

- [ ] API endpoint returns correct response format
- [ ] Authentication is validated properly
- [ ] Retry mechanism works for transient errors
- [ ] Rate limiting is enforced
- [ ] Webhook signature verification works
- [ ] Database logging captures all interactions
- [ ] WhatsApp notifications sent correctly
- [ ] Error handling provides useful feedback
- [ ] Load testing passes (1000 req/min)
- [ ] Security scan passes
- [ ] Documentation is complete

