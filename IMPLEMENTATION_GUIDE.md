# IMPLEMENTATION GUIDE - Integrasi Web App Eksternal

## 📚 Daftar Isi
1. [Quick Start](#quick-start)
2. [Step-by-Step Implementation](#step-by-step-implementation)
3. [Testing](#testing)
4. [Troubleshooting](#troubleshooting)
5. [API Examples](#api-examples)

---

## Quick Start

### 1. Install Dependencies

```bash
cd server
npm install axios crypto uuid dotenv
```

### 2. Setup Environment Variables

```bash
# Copy template
cp .env.example .env

# Edit konfigurasi
nano .env

# Pastikan isi ini:
EXTERNAL_APP_ENABLED=true
EXTERNAL_APP_BASE_URL=https://api.externalapp.com
EXTERNAL_APP_API_KEY=your_api_key_here
WA_PROVIDER=mock  # Gunakan mock untuk development
```

### 3. Run Database Migration

```bash
# Jalankan SQL migration
sqlite3 data/dashboard.db < server/db/migrations/001_create_integration_tables.sql
```

### 4. Register Routes ke Express App

**File: `server/index.js`**

```javascript
import externalIntegrationRoutes from './routes/external-integration.routes.js';

const app = express();

// ... existing middlewares ...

// Register external integration routes
app.use(externalIntegrationRoutes);

// ... rest of app setup ...
```

### 5. Verify Setup

```bash
# Test health endpoint
curl -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer your_api_key_here"

# Response:
# {
#   "success": true,
#   "data": {
#     "status": "healthy",
#     "timestamp": "2026-05-22T10:00:00Z",
#     "version": "1.0.0"
#   }
# }
```

---

## Step-by-Step Implementation

### Phase 1: Foundation Setup (30 min)

#### Step 1.1: Copy Configuration Files

```bash
cp server/config/external-integration.config.ts server/config/external-integration.config.ts
cp server/config/.env.example .env
```

#### Step 1.2: Create Logger Utility

**File: `server/utils/logger.ts`**

```typescript
export class Logger {
  private prefix: string;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  info(message: string, data?: any) {
    console.log(`[${this.prefix}] INFO:`, message, data || '');
  }

  warn(message: string, data?: any) {
    console.warn(`[${this.prefix}] WARN:`, message, data || '');
  }

  error(message: string, data?: any) {
    console.error(`[${this.prefix}] ERROR:`, message, data || '');
  }

  debug(message: string, data?: any) {
    if (process.env.LOG_LEVEL === 'debug') {
      console.log(`[${this.prefix}] DEBUG:`, message, data || '');
    }
  }
}
```

#### Step 1.3: Validate Configuration

```typescript
// File: server/index.ts atau startup file

import { validateConfig, logConfiguration } from './config/external-integration.config';

const validation = validateConfig();
if (!validation.valid) {
  console.error('Configuration validation failed:');
  validation.errors.forEach(err => console.error('  -', err));
  process.exit(1);
}

logConfiguration();
```

---

### Phase 2: API Integration Service (1 hour)

#### Step 2.1: Copy Service File

```bash
cp server/services/external-integration.service.ts server/services/
```

#### Step 2.2: Update Package.json

```json
{
  "dependencies": {
    "axios": "^1.4.0",
    "crypto": "^1.0.3",
    "uuid": "^9.0.0"
  }
}
```

#### Step 2.3: Implement Database Adapter

**File: `server/db/integration-log.db.ts`**

```typescript
import sqlite3 from 'sqlite3';
import { promisify } from 'util';

class IntegrationLogDB {
  private db: sqlite3.Database;

  constructor(dbPath: string) {
    this.db = new sqlite3.Database(dbPath);
  }

  async logRequest(data: {
    requestId: string;
    externalAppId?: string;
    requestType: string;
    responseStatusCode: number;
    isSuccess: boolean;
    duration: number;
  }) {
    const query = `
      INSERT INTO integration_requests_log (
        request_id, request_type, response_status_code, is_success, duration_ms, created_at
      ) VALUES (?, ?, ?, ?, ?, datetime('now'))
    `;

    return new Promise((resolve, reject) => {
      this.db.run(query, [
        data.requestId,
        data.requestType,
        data.responseStatusCode,
        data.isSuccess ? 1 : 0,
        data.duration,
      ], (err) => {
        if (err) reject(err);
        else resolve(true);
      });
    });
  }

  async getSyncStatus(berkasId: number) {
    const query = 'SELECT * FROM sync_status WHERE berkas_id = ?';

    return new Promise((resolve, reject) => {
      this.db.get(query, [berkasId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }
}

export default IntegrationLogDB;
```

---

### Phase 3: API Routes & Endpoints (1 hour)

#### Step 3.1: Copy Routes File

```bash
cp server/routes/external-integration.routes.ts server/routes/
```

#### Step 3.2: Register Routes

**File: `server/index.ts` atau `server/app.ts`**

```typescript
import externalIntegrationRoutes from './routes/external-integration.routes';

app.use(externalIntegrationRoutes);
```

#### Step 3.3: Add Error Handling Middleware

```typescript
// Global error handler untuk external integration errors
app.use((err, req, res, next) => {
  if (err.code?.includes('EXTERNAL_')) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
    });
  }
  next(err);
});
```

---

### Phase 4: WhatsApp Notification Integration (1 hour)

#### Step 4.1: Update KreditBerkasService

**File: `server/services/kredit-berkas.service.ts`**

```typescript
import externalIntegrationService from './external-integration.service';
import { KreditWaNotificationService } from './kredit-wa-notification.service';

class KreditBerkasService {
  async create(dto: CreateKreditBerkasDto) {
    // ... existing create logic ...

    // Trigger external app integration
    if (dto.externalAppId) {
      try {
        await externalIntegrationService.submitKredit({
          externalAppId: dto.externalAppId,
          namaAplikant: dto.nama_debitur,
          noWa: dto.no_wa_nasabah,
          jumlahPinjaman: dto.jumlah_pinjaman,
          // ... other fields ...
        });
      } catch (error) {
        logger.error('Failed to sync with external app', { error });
        // Don't fail the request, just log it
      }
    }

    // Send WhatsApp notification
    if (dto.no_wa_nasabah) {
      try {
        await KreditWaNotificationService.notifyBerkasReceived(berkas.id);
      } catch (error) {
        logger.error('Failed to send WhatsApp notification', { error });
      }
    }

    return berkas;
  }
}
```

---

## Testing

### 1. Unit Tests

**File: `server/tests/external-integration.service.test.ts`**

```typescript
import { expect } from 'chai';
import externalIntegrationService from '../services/external-integration.service';

describe('ExternalIntegrationService', () => {
  it('should format phone number correctly', () => {
    expect(externalIntegrationService.formatPhoneNumber('08812345678'))
      .to.equal('628812345678');
    expect(externalIntegrationService.formatPhoneNumber('+628812345678'))
      .to.equal('628812345678');
  });

  it('should identify retryable errors', () => {
    const error = { response: { status: 503 } };
    expect(externalIntegrationService.isRetryableError(error)).to.be.true;

    const validationError = { response: { status: 400 } };
    expect(externalIntegrationService.isRetryableError(validationError)).to.be.false;
  });

  it('should verify webhook signature correctly', () => {
    const secret = 'test_secret';
    const payload = '{"test": "data"}';
    const signature = 'sha256=' + crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    expect(externalIntegrationService.verifyWebhookSignature(payload, signature))
      .to.be.true;
  });
});
```

### 2. Integration Tests

```bash
# Run in mock mode
WA_PROVIDER=mock npm run test:integration

# Output:
# ✓ Submit kredit endpoint responds correctly
# ✓ Get status endpoint returns formatted data
# ✓ Update status endpoint validates input
# ✓ Webhook endpoint verifies signature
```

### 3. API Testing with cURL

```bash
# 1. Test Health
curl -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer your_api_key"

# 2. Submit Kredit
curl -X POST http://localhost:3000/api/v1/external/kredit/submit \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "externalAppId": "ext_cust_001",
    "namaAplikant": "Bapak Suryanto",
    "noWa": "08812345678",
    "emailAplikant": "suryanto@email.com",
    "jumlahPinjaman": 50000000,
    "jenisPinjaman": "modal-kerja",
    "tujuanPinjaman": "Pengembangan usaha",
    "lamaPinjaman": 24,
    "bidangUsaha": "Perdagangan",
    "statusPekerajaan": "wirausaha"
  }'

# 3. Get Status
curl -X GET http://localhost:3000/api/v1/external/kredit/BK-20260522-001/status \
  -H "Authorization: Bearer your_api_key"

# 4. Update Status
curl -X PUT http://localhost:3000/api/v1/external/kredit/BK-20260522-001/status \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "delegasi_survey",
    "notes": "Survey dimulai"
  }'
```

---

## Troubleshooting

### ❌ "Invalid API key"

**Cause:** API key tidak sesuai atau tidak terkirim

**Solution:**
```bash
# Verify API key di .env
grep EXTERNAL_APP_API_KEY .env

# Test dengan benar:
curl -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer $EXTERNAL_APP_API_KEY"
```

### ❌ "Connection refused"

**Cause:** External app tidak accessible

**Solution:**
```bash
# Test connectivity
curl -X GET https://api.externalapp.com/api/v1/health

# Verify base URL di config
grep EXTERNAL_APP_BASE_URL .env
```

### ❌ "Timeout"

**Cause:** External app response lambat

**Solution:**
```bash
# Increase timeout
EXTERNAL_APP_TIMEOUT=60000 npm start

# Check network
ping api.externalapp.com
```

### ❌ WhatsApp notification tidak terkirim

**Solution:**
```bash
# Verify provider configuration
grep WA_PROVIDER .env

# Check logs
tail -f logs/app.log | grep WhatsApp

# Test dengan mock provider
WA_PROVIDER=mock npm start
```

---

## API Examples

### Example 1: Submit Kredit dari External App

**JavaScript/Node.js:**

```javascript
const axios = require('axios');

async function submitKredit() {
  try {
    const response = await axios.post(
      'http://localhost:3000/api/v1/external/kredit/submit',
      {
        externalAppId: 'ext_cust_12345',
        namaAplikant: 'Bapak Suryanto',
        noWa: '08812345678',
        emailAplikant: 'suryanto@email.com',
        jumlahPinjaman: 50000000,
        jenisPinjaman: 'modal-kerja',
        tujuanPinjaman: 'Pengembangan usaha dagang',
        lamaPinjaman: 24,
        bidangUsaha: 'Perdagangan Umum',
        statusPekerajaan: 'wirausaha',
      },
      {
        headers: {
          'Authorization': 'Bearer your_api_key',
          'Content-Type': 'application/json',
        },
      }
    );

    console.log('Berkas ID:', response.data.data.berkasId);
    console.log('Tracking URL:', response.data.data.trackingUrl);
  } catch (error) {
    console.error('Error:', error.response.data);
  }
}
```

### Example 2: Monitor Status dalam Loop

```javascript
async function monitorKreditStatus(berkasId) {
  const maxAttempts = 10;
  let attempts = 0;

  while (attempts < maxAttempts) {
    try {
      const response = await axios.get(
        `http://localhost:3000/api/v1/external/kredit/${berkasId}/status`,
        {
          headers: {
            'Authorization': 'Bearer your_api_key',
          },
        }
      );

      console.log(`Status: ${response.data.data.status}`);
      console.log(`Updated: ${response.data.data.lastUpdate}`);

      // Stop monitoring jika approved
      if (response.data.data.status === 'admin_spk') {
        console.log('✓ Kredit approved!');
        break;
      }

      attempts++;
      await new Promise(resolve => setTimeout(resolve, 60000)); // Wait 1 minute
    } catch (error) {
      console.error('Error:', error.message);
    }
  }
}

monitorKreditStatus('BK-20260522-001');
```

### Example 3: Webhook Handler (dari External App)

```javascript
// External app akan mengirim webhook ke:
// POST http://dashboard.local:3000/api/v1/webhooks/external-app

const payload = {
  event: 'kredit_status_updated',
  timestamp: '2026-05-22T15:00:00Z',
  data: {
    berkasId: 'BK-20260522-001',
    externalAppId: 'ext_cust_12345',
    newStatus: 'verifikasi_data',
    metadata: {
      updatedBy: 'EXTERNAL_CS',
      reason: 'Data sudah di-verify',
    },
  },
};

// Generate HMAC signature
const crypto = require('crypto');
const secret = 'webhook_secret_xxx';
const signature = 'sha256=' + crypto
  .createHmac('sha256', secret)
  .update(JSON.stringify(payload))
  .digest('hex');

// Send webhook
axios.post(
  'http://dashboard.local:3000/api/v1/webhooks/external-app',
  payload,
  {
    headers: {
      'X-Webhook-Signature': signature,
      'Content-Type': 'application/json',
    },
  }
);
```

---

## Monitoring Checklist

- [ ] Log semua integration requests ke database
- [ ] Monitor success/failure rate
- [ ] Alert jika failure rate > 5% dalam 5 menit
- [ ] Check webhook processing lag
- [ ] Monitor database size (integration_requests_log)
- [ ] Check for stuck retries
- [ ] Verify rate limiting enforcement
- [ ] Monitor API response times
- [ ] Check WhatsApp notification delivery
- [ ] Review integration errors daily

