# CHECKLIST & FLOW DIAGRAM - Integrasi Web App Eksternal

## 📊 Architecture Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         EXTERNAL WEB APP                                     │
│                        (CRM / POS / ERP)                                     │
└─────────────────────────────┬───────────────────────────────────────────────┘
                              │
                    ┌─────────▼────────────┐
                    │   API Gateway        │
                    │  - Rate Limit        │
                    │  - Auth Validation   │
                    │  - Logging           │
                    └─────────┬────────────┘
                              │
        ┌─────────────────────┼──────────────────────┐
        │                     │                      │
        ▼                     ▼                      ▼
    ┌─────────┐           ┌────────────┐       ┌─────────────┐
    │ SUBMIT  │           │ GET STATUS │       │ UPDATE      │
    │ KREDIT  │           │            │       │ STATUS      │
    └────┬────┘           └────┬───────┘       └─────┬───────┘
         │                     │                     │
         ▼                     ▼                     ▼
    ┌────────────────────────────────────────────────────────┐
    │    BUSINESS LOGIC LAYER                                │
    │  ├─ KreditBerkasService                               │
    │  ├─ ExternalIntegrationService                        │
    │  └─ KreditWaNotificationService                       │
    └────────────────────┬─────────────────────────────────┘
                         │
    ┌────────────────────┴──────────────────┐
    │                                       │
    ▼                                       ▼
┌───────────────────────┐         ┌──────────────────────┐
│    SQLite Database    │         │  WhatsApp Provider   │
│  ├─ kredit_berkas    │         │  ├─ Fonnte          │
│  ├─ sync_status      │         │  ├─ Wablas          │
│  ├─ integration_log  │         │  ├─ Meta Cloud API  │
│  └─ wa_notification  │         │  └─ Mock (dev)      │
└───────────────────────┘         └──────────────────────┘
         ▲                                 ▲
         └─────────────┬────────────────────┘
                       │
                    NASABAH
                  (Notifications)
```

---

## 🔄 Complete Workflow (End-to-End)

### Skenario 1: Submit Pengajuan Kredit dari External App

```
TIMELINE: Kapan terjadi
┌─────────────────────────────────────────────────────────────────┐
│ t=0ms: External App sends POST /kredit/submit                   │
│        ├─ Validate API key                                      │
│        ├─ Validate payload                                      │
│        └─ Check rate limit                                      │
│                                                                  │
│ t=50ms: KreditBerkasService.create()                           │
│        ├─ Save to database (CREATE berkas)                     │
│        ├─ Stage: penerimaan                                     │
│        └─ Generate berkasId                                     │
│                                                                  │
│ t=100ms: ExternalIntegrationService.submitKredit()             │
│         (Fire & Forget)                                         │
│        ├─ Log request to integration_requests_log              │
│        └─ Update sync_status                                    │
│                                                                  │
│ t=110ms: KreditWaNotificationService.notifyBerkasReceived()    │
│         (Fire & Forget)                                         │
│        ├─ Format WhatsApp message                              │
│        ├─ Send via WA provider                                  │
│        └─ Log to wa_notification_log                            │
│                                                                  │
│ t=150ms: Response 201 to External App                          │
│        {                                                        │
│          "success": true,                                       │
│          "data": {                                              │
│            "berkasId": "BK-20260522-001",                       │
│            "trackingUrl": "https://..."                         │
│          }                                                      │
│        }                                                        │
└─────────────────────────────────────────────────────────────────┘
```

### Skenario 2: Update Status via Webhook

```
TIMELINE
┌─────────────────────────────────────────────────────────────────┐
│ t=0ms: External App sends Webhook Event                        │
│        POST /webhooks/external-app                             │
│        ├─ Payload: event_type, berkasId, new_status           │
│        └─ Header: X-Webhook-Signature                          │
│                                                                  │
│ t=20ms: Verify HMAC Signature                                  │
│        ├─ Signature valid? YES                                 │
│        ├─ Save to webhook_events table                         │
│        └─ Mark as pending processing                           │
│                                                                  │
│ t=50ms: Process Webhook Event                                  │
│        ├─ Query berkas from database                           │
│        ├─ Update stage if valid                                │
│        └─ Log to sync_status                                   │
│                                                                  │
│ t=100ms: Send Notification (if applicable)                     │
│         └─ Send WhatsApp if stage changed to critical event   │
│                                                                  │
│ t=150ms: Response 200 to External App                          │
│        {                                                        │
│          "success": true,                                       │
│          "data": { "eventId": "..." }                          │
│        }                                                        │
└─────────────────────────────────────────────────────────────────┘
```

---

## ✅ Implementation Checklist

### ✓ Phase 1: Foundation (Week 1)

- [ ] **Database Setup**
  - [ ] Create migration file: `001_create_integration_tables.sql`
  - [ ] Run migration: `sqlite3 dashboard.db < migrations/001_...sql`
  - [ ] Verify tables created: `sqlite3 dashboard.db ".tables"`
  - [ ] Create indices: `sqlite3 dashboard.db ".indices"`

- [ ] **Environment Configuration**
  - [ ] Copy `.env.example` to `.env`
  - [ ] Set `EXTERNAL_APP_ENABLED=true`
  - [ ] Set `EXTERNAL_APP_BASE_URL=https://api.externalapp.com`
  - [ ] Set `EXTERNAL_APP_API_KEY=your_key`
  - [ ] Set `WA_PROVIDER=mock` (untuk development)
  - [ ] Validate config: `npm run validate:config`

- [ ] **Core Files Created**
  - [ ] `server/config/external-integration.config.ts`
  - [ ] `server/utils/logger.ts`
  - [ ] `server/db/integration-log.db.ts`

### ✓ Phase 2: API Service Layer (Week 2)

- [ ] **External Integration Service**
  - [ ] Create `server/services/external-integration.service.ts`
  - [ ] Implement `submitKredit()` method
  - [ ] Implement `getKreditStatus()` method
  - [ ] Implement `updateKreditStatus()` method
  - [ ] Implement retry mechanism with exponential backoff
  - [ ] Implement request caching (5 minute TTL)
  - [ ] Add logging untuk setiap request

- [ ] **Authentication & Security**
  - [ ] Implement Bearer token authentication
  - [ ] Implement API key validation middleware
  - [ ] Implement HMAC signature verification untuk webhook
  - [ ] Add IP whitelisting untuk webhook
  - [ ] Encrypt API keys di database (production)

- [ ] **Error Handling**
  - [ ] Define error codes dan messages
  - [ ] Implement error classification (retryable vs non-retryable)
  - [ ] Add error logging ke `integration_error_log` table
  - [ ] Implement dead letter queue untuk failed requests

### ✓ Phase 3: API Routes (Week 2)

- [ ] **API Endpoints**
  - [ ] `POST /api/v1/external/kredit/submit`
    - [ ] Validate payload
    - [ ] Call KreditBerkasService
    - [ ] Return berkasId & tracking URL
    - [ ] Log request
  
  - [ ] `GET /api/v1/external/kredit/:berkasId/status`
    - [ ] Fetch status dari database
    - [ ] Format response
    - [ ] Add caching
  
  - [ ] `PUT /api/v1/external/kredit/:berkasId/status`
    - [ ] Validate status transition
    - [ ] Update database
    - [ ] Trigger notifications
  
  - [ ] `POST /api/v1/webhooks/external-app`
    - [ ] Verify signature
    - [ ] Parse event
    - [ ] Process event
    - [ ] Save to webhook_events table
  
  - [ ] `POST /api/v1/external/health`
    - [ ] Return health status
  
  - [ ] `GET /api/v1/external/config/info`
    - [ ] Return config info (untuk integration testing)

- [ ] **Validation Middleware**
  - [ ] Input validation
  - [ ] Phone number format validation (08xx, 62xx, +62xx)
  - [ ] Email format validation
  - [ ] Amount validation

### ✓ Phase 4: WhatsApp Integration (Week 3)

- [ ] **WhatsApp Service Setup**
  - [ ] Create `server/services/whatsapp.service.ts`
  - [ ] Create adapter pattern:
    - [ ] `WhatsAppAdapterInterface`
    - [ ] `FonnteAdapter`
    - [ ] `WablasAdapter`
    - [ ] `MockAdapter` (untuk development)
  - [ ] Phone number formatting (08xxx → 628xxx)
  - [ ] Implement retry mechanism

- [ ] **Notification Triggers**
  - [ ] Create `server/services/kredit-wa-notification.service.ts`
  - [ ] Implement notification untuk:
    - [ ] `notifyBerkasReceived()` - Saat berkas diterima
    - [ ] `notifyDelegasiSurvey()` - Saat delegasi survey
    - [ ] `notifyApproval()` - Saat approval
  - [ ] Implement notification templates
  - [ ] Log semua pengiriman

- [ ] **Integration dengan KreditBerkasService**
  - [ ] Update `create()` method
    - [ ] Call `notifyBerkasReceived()` setelah berkas dibuat
  - [ ] Update `processStage()` method
    - [ ] Call `notifyDelegasiSurvey()` saat stage delegasi_survey
    - [ ] Call `notifyApproval()` saat approval

### ✓ Phase 5: Monitoring & Logging (Week 3)

- [ ] **Logging Infrastructure**
  - [ ] Log semua integration requests
  - [ ] Create views untuk analytics:
    - [ ] `vw_integration_summary` - Overview per app
    - [ ] `vw_pending_webhook_events` - Webhook pending
    - [ ] `vw_sync_status_summary` - Sync status overview
  - [ ] Setup logging ke file (`logs/app.log`)
  - [ ] Setup structured logging (JSON format)

- [ ] **Monitoring Dashboard**
  - [ ] Create endpoint untuk monitoring:
    - [ ] `GET /api/v1/admin/integration/stats`
    - [ ] `GET /api/v1/admin/integration/errors`
    - [ ] `GET /api/v1/admin/webhook/pending`
  - [ ] Create alerts untuk:
    - [ ] High error rate (> 5%)
    - [ ] Slow response time (> 5 sec)
    - [ ] Pending webhooks (> 1 hour)
    - [ ] Database size (> 100MB)

### ✓ Phase 6: Testing (Week 4)

- [ ] **Unit Tests**
  - [ ] Test phone number formatting
  - [ ] Test error classification
  - [ ] Test signature verification
  - [ ] Test payload validation
  - [ ] Test retry logic

- [ ] **Integration Tests**
  - [ ] Test full submit flow
  - [ ] Test status update flow
  - [ ] Test webhook processing
  - [ ] Test WhatsApp notification
  - [ ] Test error handling

- [ ] **API Testing**
  - [ ] Test all endpoints dengan Postman/cURL
  - [ ] Test rate limiting
  - [ ] Test authentication
  - [ ] Test error responses
  - [ ] Load test (1000 req/min)

- [ ] **Manual Testing**
  - [ ] Test submit kredit dari external app
  - [ ] Verify berkasId terbuat di database
  - [ ] Verify WhatsApp notification terkirim
  - [ ] Check integration_requests_log entry
  - [ ] Test status update
  - [ ] Test webhook event processing

### ✓ Phase 7: Deployment (Week 4)

- [ ] **Pre-Deployment**
  - [ ] Code review selesai
  - [ ] All tests passing
  - [ ] Documentation complete
  - [ ] Security audit passed
  - [ ] Performance benchmark OK

- [ ] **Database**
  - [ ] Backup existing database
  - [ ] Run migration di production
  - [ ] Verify all tables created

- [ ] **Application**
  - [ ] Deploy code
  - [ ] Set environment variables
  - [ ] Restart application
  - [ ] Verify health endpoint
  - [ ] Check logs untuk errors

- [ ] **External App Integration**
  - [ ] Provide API documentation ke external app team
  - [ ] Share API key securely
  - [ ] Test integration dari external app
  - [ ] Monitor logs untuk issues

- [ ] **Post-Deployment**
  - [ ] Monitor error rate untuk 24 jam
  - [ ] Check database growth
  - [ ] Verify WhatsApp notifications sent
  - [ ] Review logs daily
  - [ ] Respond to issues quickly

---

## 🔍 Verification Steps

### Step 1: Database Verification

```bash
# Verify tables exist
sqlite3 server/data/dashboard.db ".tables" | grep -E "external_app|integration|webhook|sync_status"

# Verify views exist
sqlite3 server/data/dashboard.db ".views"

# Check row counts
sqlite3 server/data/dashboard.db "SELECT COUNT(*) as integration_requests FROM integration_requests_log;"
```

### Step 2: Configuration Verification

```bash
# Validate configuration
npm run validate:config

# Expected output:
# Configuration validation passed!
# - EXTERNAL_APP_ENABLED: true
# - EXTERNAL_APP_BASE_URL: https://api.externalapp.com
# - WA_PROVIDER: mock
# ... etc
```

### Step 3: API Endpoints Verification

```bash
# Test health
curl -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer $EXTERNAL_APP_API_KEY"

# Expected: {"success": true, "data": {"status": "healthy", ...}}

# Test config info
curl -X GET http://localhost:3000/api/v1/external/config/info \
  -H "Authorization: Bearer $EXTERNAL_APP_API_KEY"
```

### Step 4: Submit Flow Verification

```bash
# 1. Submit kredit
RESPONSE=$(curl -X POST http://localhost:3000/api/v1/external/kredit/submit \
  -H "Authorization: Bearer $EXTERNAL_APP_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "externalAppId": "test_001",
    "namaAplikant": "Test User",
    "noWa": "08812345678",
    "emailAplikant": "test@example.com",
    "jumlahPinjaman": 10000000,
    "jenisPinjaman": "modal-kerja",
    "tujuanPinjaman": "Testing",
    "lamaPinjaman": 12,
    "bidangUsaha": "Testing",
    "statusPekerajaan": "wirausaha"
  }')

echo $RESPONSE | jq .

# 2. Extract berkasId
BERKAS_ID=$(echo $RESPONSE | jq -r '.data.berkasId')
echo "Berkas ID: $BERKAS_ID"

# 3. Check database
sqlite3 server/data/dashboard.db "SELECT * FROM kredit_berkas WHERE id = '$BERKAS_ID';"

# 4. Check log
sqlite3 server/data/dashboard.db "SELECT * FROM integration_requests_log ORDER BY created_at DESC LIMIT 1;"
```

### Step 5: WhatsApp Notification Verification

```bash
# Check WhatsApp logs (dengan mock provider)
grep -i "whatsapp" logs/app.log | head -20

# Check database
sqlite3 server/data/dashboard.db "SELECT * FROM wa_notification_log ORDER BY created_at DESC LIMIT 5;"
```

---

## 📝 Sign-Off Checklist

- [ ] Architecture reviewed by senior developer
- [ ] Code reviewed (peer review completed)
- [ ] All unit tests passing (100% coverage minimum)
- [ ] All integration tests passing
- [ ] API endpoints tested manually
- [ ] Security audit completed
- [ ] Performance benchmarks acceptable
- [ ] Documentation complete & reviewed
- [ ] Database migration tested
- [ ] Deployment procedure documented
- [ ] Rollback procedure documented
- [ ] Monitoring setup complete
- [ ] Alert system configured
- [ ] Team trained on new features
- [ ] Support documentation provided
- [ ] Ready for production deployment

---

## 🎯 Success Criteria

| Kriteria | Target | Status |
|----------|--------|--------|
| API Response Time | < 500ms | ⬜ |
| Success Rate | > 99.5% | ⬜ |
| WhatsApp Delivery | > 99% | ⬜ |
| Uptime | > 99.9% | ⬜ |
| Database Size | < 500MB/month | ⬜ |
| Error Rate | < 0.5% | ⬜ |
| Webhook Processing | < 1 sec | ⬜ |
| Retry Success | > 95% | ⬜ |

