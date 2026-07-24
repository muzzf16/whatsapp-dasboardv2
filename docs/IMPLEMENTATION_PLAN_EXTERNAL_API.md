# 📊 RENCANA IMPLEMENTASI - Integrasi External App API

> Dokumen ini memetakan dokumentasi external app dengan kode existing dan membuat rencana implementasi yang feasible

**Status**: Analysis Complete  
**Date**: 2026-05-22  
**Version**: 1.0.0

---

## 📋 Executive Summary

Dokumentasi external app (ekternaldoc.md) mendefinisikan 2 kategori API:

1. **Integration API (Machine-to-Machine)** - 5 endpoints
   - `GET /api/integrations/employees`
   - `GET /api/integrations/attendance`
   - `GET /api/integrations/leaves`
   - `POST /api/integrations/attendance`
   - `POST /api/integrations/daily-activities`

2. **Kredit Berkas API (User-facing)** - 8 endpoints
   - `POST /api/kredit-berkas`
   - `GET /api/kredit-berkas`
   - `GET /api/kredit-berkas/:id`
   - `GET /api/kredit-berkas/pending`
   - `GET /api/kredit-berkas/monitoring`
   - `PUT /api/kredit-berkas/:id/process`
   - `GET /api/kredit-berkas/:id/wa-log`
   - `POST /api/kredit-berkas/wa-resend/:logId`

---

## 🔍 GAP ANALYSIS

### Current Codebase State

```
✅ EXISTING (sudah ada):
├── Database: SQLite dengan users, contacts, messages, audit_logs, approval_requests
├── Auth: JWT middleware untuk user authentication
├── WhatsApp: Integration dengan WhatsApp API
├── API Routes: Multiple routes untuk WhatsApp, scheduler, AI, contacts, approval
└── External Integration: Basic external-integration.routes.ts yang sudah saya buat

❌ MISSING (belum ada):
├── Database Tables:
│   ├── employees / pegawai
│   ├── attendance / absensi
│   ├── leaves / cuti
│   ├── daily_activities / aktivitas_harian
│   ├── kredit_berkas
│   ├── integration_logs
│   ├── wa_notification_log
│   └── sync_status
├── Controllers:
│   ├── integrationController (employees, attendance, leaves, activities)
│   ├── kreditBerkasController
│   └── waNotificationController
└── Services:
    ├── integrationService (API key validation, business logic)
    ├── kreditBerkasService
    └── waNotificationService
```

---

## 📊 Detailed Gap Analysis

### 1. Integration API - Employee Endpoint

**Status**: ❌ NOT IMPLEMENTED

**What External Doc Says**:
```
GET /api/integrations/employees
Auth: API Key (x-api-key header)
Response: List of active employees with details
```

**What's Missing**:
- [ ] `employees` table
- [ ] Endpoint GET /api/integrations/employees
- [ ] API Key validation middleware
- [ ] Response formatting

**Estimated Effort**: 4 hours

**Dependencies**:
- API Key management system
- Employee master data table

---

### 2. Integration API - Attendance Endpoints

**Status**: ❌ NOT IMPLEMENTED

**What External Doc Says**:
```
GET /api/integrations/attendance - Fetch attendance data
POST /api/integrations/attendance - Sync attendance from external system
```

**What's Missing**:
- [ ] `attendance` table
- [ ] GET endpoint
- [ ] POST endpoint with INSERT/UPDATE logic
- [ ] Date range filtering

**Estimated Effort**: 6 hours

**Logic Needed**:
- If employee+date exists → UPDATE
- If employee+date NOT exists → INSERT
- Return action: INSERT or UPDATE

---

### 3. Integration API - Leaves Endpoint

**Status**: ❌ NOT IMPLEMENTED

**What External Doc Says**:
```
GET /api/integrations/leaves - Fetch leave requests with filtering
```

**What's Missing**:
- [ ] `leaves` table
- [ ] GET endpoint
- [ ] Status filtering (pending, disetujui, ditolak)
- [ ] Date range filtering

**Estimated Effort**: 4 hours

---

### 4. Integration API - Daily Activities Endpoint

**Status**: ❌ NOT IMPLEMENTED

**What External Doc Says**:
```
POST /api/integrations/daily-activities - Log daily activities
```

**What's Missing**:
- [ ] `daily_activities` table
- [ ] POST endpoint
- [ ] Auto-create activity master if not exists
- [ ] Status: pending (needs approval)

**Estimated Effort**: 3 hours

---

### 5. Kredit Berkas API - All Endpoints

**Status**: ⚠️ PARTIALLY IMPLEMENTED

**What's Implemented**:
- Basic service file: external-integration.service.ts
- Basic routes skeleton: external-integration.routes.ts
- Config setup

**What's Missing**:
- [ ] `kredit_berkas` table in database
- [ ] Controller logic
- [ ] Complete endpoint implementation
- [ ] WhatsApp notification triggers
- [ ] Approval workflow
- [ ] Stage tracking

**Estimated Effort**: 16 hours (complete implementation)

**Priority**: HIGH (core feature)

---

### 6. WhatsApp Notification System

**Status**: ⚠️ PARTIALLY IMPLEMENTED

**What's Implemented**:
- WhatsApp service exists (whatsappController.js)
- Message sending capability

**What's Missing for Kredit Berkas**:
- [ ] Auto-trigger notifications on stage changes
- [ ] Template system for notification messages
- [ ] `wa_notification_log` table
- [ ] Retry mechanism
- [ ] Delivery tracking

**Estimated Effort**: 6 hours

---

### 7. API Key Authentication

**Status**: ⚠️ PARTIALLY IMPLEMENTED

**What's Implemented**:
- JWT middleware exists for user auth

**What's Missing**:
- [ ] API Key table in database
- [ ] API Key validation middleware
- [ ] Key creation/management endpoints
- [ ] Rate limiting per API Key

**Estimated Effort**: 4 hours

---

## 📐 Database Schema Design

### Table: `employees` (Master Data)

```sql
CREATE TABLE employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT UNIQUE,                    -- Unique ID dari external system
    nip TEXT UNIQUE,                            -- NIP/ID pegawai
    name TEXT NOT NULL,
    gender TEXT,
    email TEXT,
    phone_number TEXT,
    position TEXT,
    department TEXT,
    employment_status TEXT DEFAULT 'aktif',    -- aktif, nonaktif
    join_date DATE,
    is_active INTEGER DEFAULT 1,
    synced_from_external INTEGER DEFAULT 0,
    last_synced_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Table: `attendance` (Daily Records)

```sql
CREATE TABLE attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    date DATE NOT NULL UNIQUE,
    clock_in TIME,
    clock_out TIME,
    status TEXT DEFAULT 'hadir',                -- hadir, izin, sakit, alpha
    work_duration INTEGER,                      -- minutes
    notes TEXT,
    synced_from_external INTEGER DEFAULT 0,
    last_synced_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id),
    UNIQUE(employee_id, date)
);
```

### Table: `leaves` (Cuti Requests)

```sql
CREATE TABLE leaves (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    leave_type TEXT NOT NULL,                   -- Cuti Tahunan, Cuti Khusus, etc
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days INTEGER,
    reason TEXT,
    status TEXT DEFAULT 'pending',              -- pending, disetujui, ditolak
    approved_by INTEGER,
    rejection_reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id),
    FOREIGN KEY (approved_by) REFERENCES users(id)
);
```

### Table: `daily_activities` (Activity Logs)

```sql
CREATE TABLE daily_activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    date DATE NOT NULL,
    activity_name TEXT NOT NULL,
    duration_minutes INTEGER,
    notes TEXT,
    status TEXT DEFAULT 'pending',              -- pending, approved, rejected
    approved_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id),
    FOREIGN KEY (approved_by) REFERENCES users(id)
);
```

### Table: `kredit_berkas` (Kredit Applications)

```sql
CREATE TABLE kredit_berkas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nomor_pengajuan TEXT UNIQUE,
    nama_pengajuan TEXT NOT NULL,
    jumlah_pengajuan REAL,
    jenis_kredit TEXT DEFAULT 'Umum',
    no_wa_nasabah TEXT NOT NULL,
    email_nasabah TEXT,
    current_stage TEXT DEFAULT 'penerimaan',   -- Pipeline stages
    overall_status TEXT DEFAULT 'dalam_proses', -- dalam_proses, lengkap, ditolak, dicairkan
    status_berkas TEXT,                         -- lengkap, belum_lengkap, ditolak
    catatan TEXT,
    created_by INTEGER,
    updated_by INTEGER,
    external_app_id TEXT,                       -- ID dari external app
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (updated_by) REFERENCES users(id)
);
```

### Table: `kredit_berkas_tracking` (Stage History)

```sql
CREATE TABLE kredit_berkas_tracking (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    berkas_id INTEGER NOT NULL,
    stage TEXT NOT NULL,
    employee_id INTEGER,
    status_berkas TEXT,                         -- lengkap, belum_lengkap, ditolak
    catatan TEXT,
    received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id),
    FOREIGN KEY (employee_id) REFERENCES users(id)
);
```

### Table: `wa_notification_log` (WhatsApp Delivery)

```sql
CREATE TABLE wa_notification_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    berkas_id INTEGER,
    no_wa TEXT NOT NULL,
    nama_nasabah TEXT,
    trigger_stage TEXT,                         -- penerimaan, delegasi_survey, approval
    message_content TEXT,
    status TEXT DEFAULT 'pending',              -- pending, sent, failed, retry
    provider_response TEXT,                     -- JSON response
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    sent_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id)
);
```

### Table: `api_keys` (API Key Management)

```sql
CREATE TABLE api_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key_name TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,              -- bcrypt hash of API key
    description TEXT,
    last_used_at DATETIME,
    is_active INTEGER DEFAULT 1,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);
```

### Table: `integration_logs` (Audit Trail)

```sql
CREATE TABLE integration_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    api_key_id INTEGER,
    request_type TEXT,                          -- GET, POST, PUT, DELETE
    endpoint TEXT,
    status_code INTEGER,
    request_body TEXT,
    response_body TEXT,
    error_message TEXT,
    ip_address TEXT,
    duration_ms INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (api_key_id) REFERENCES api_keys(id)
);
```

---

## 🗂️ Code Structure Plan

### New Directory Structure

```
server/
├── controllers/
│   ├── integrationController.js          [NEW] Employees, Attendance, Leaves, Activities
│   ├── kreditBerkasController.js         [NEW] Kredit Berkas management
│   ├── waNotificationController.js       [NEW] WhatsApp notifications
│   └── apiKeyController.js               [NEW] API Key management
├── services/
│   ├── integrationService.js             [NEW] Business logic for integration
│   ├── kreditBerkasService.js            [NEW] Kredit Berkas logic
│   ├── waNotificationService.js          [NEW] WhatsApp notification logic
│   └── apiKeyService.js                  [NEW] API Key validation & management
├── middleware/
│   ├── apiKeyMiddleware.js               [NEW] API Key validation
│   ├── rateLimit.js                      [NEW] Rate limiting per API Key
│   └── authMiddleware.js                 [EXISTING]
├── routes/
│   ├── integrationRoutes.js              [NEW] Integration API routes
│   ├── kreditBerkasRoutes.js             [NEW] Kredit Berkas routes
│   ├── apiKeyRoutes.js                   [NEW] API Key management routes
│   └── external-integration.routes.ts    [EXISTING]
├── db.js                                 [UPDATE] Add new tables
└── index.js                              [UPDATE] Register new routes
```

---

## 📅 Implementation Phases

### Phase 1: Database & Infrastructure (Week 1 - 8 hours)

**Tasks**:
- [ ] Create database migration script with all new tables
- [ ] Create API Key management system (table + endpoints)
- [ ] Implement API Key validation middleware
- [ ] Setup rate limiting middleware

**Deliverables**:
- Database schema complete
- API Key management endpoints working
- Middleware tested

**Timeline**: 2 days

---

### Phase 2: Employee & Integration Endpoints (Week 1-2 - 12 hours)

**Tasks**:
- [ ] Create `employees` table
- [ ] Implement `GET /api/integrations/employees`
- [ ] Create `attendance` table
- [ ] Implement `GET /api/integrations/attendance`
- [ ] Implement `POST /api/integrations/attendance`
- [ ] Create `leaves` table
- [ ] Implement `GET /api/integrations/leaves`
- [ ] Create `daily_activities` table
- [ ] Implement `POST /api/integrations/daily-activities`

**Deliverables**:
- All 5 Integration API endpoints working
- Integration logging working
- Error handling implemented

**Timeline**: 3 days

---

### Phase 3: Kredit Berkas API - Core (Week 2 - 12 hours)

**Tasks**:
- [ ] Create `kredit_berkas` + `kredit_berkas_tracking` tables
- [ ] Implement `POST /api/kredit-berkas`
- [ ] Implement `GET /api/kredit-berkas` (with filtering)
- [ ] Implement `GET /api/kredit-berkas/:id`
- [ ] Implement `GET /api/kredit-berkas/pending`
- [ ] Implement `GET /api/kredit-berkas/monitoring`

**Deliverables**:
- CRUD endpoints for kredit berkas
- Filtering & search working
- Proper response formatting

**Timeline**: 3 days

---

### Phase 4: Kredit Berkas API - Processing & Workflow (Week 3 - 10 hours)

**Tasks**:
- [ ] Implement `PUT /api/kredit-berkas/:id/process` with stage flow
- [ ] Implement approval workflow logic
- [ ] Handle stage transitions
- [ ] Implement re-entry logic for rejected applications

**Deliverables**:
- Stage transitions working
- Approval workflow tested
- Error handling for invalid transitions

**Timeline**: 2-3 days

---

### Phase 5: WhatsApp Notifications Integration (Week 3-4 - 10 hours)

**Tasks**:
- [ ] Create `wa_notification_log` table
- [ ] Implement WhatsApp trigger on stage changes
- [ ] Create notification templates
- [ ] Implement `GET /api/kredit-berkas/:id/wa-log`
- [ ] Implement `POST /api/kredit-berkas/wa-resend/:logId`
- [ ] Setup retry mechanism

**Deliverables**:
- Auto-notifications on critical stages
- Notification history tracking
- Manual resend capability

**Timeline**: 2-3 days

---

### Phase 6: Testing & Documentation (Week 4 - 8 hours)

**Tasks**:
- [ ] Unit tests for all services
- [ ] Integration tests for API endpoints
- [ ] Load testing
- [ ] API documentation
- [ ] Migration guide

**Deliverables**:
- Test suite (80%+ coverage)
- API documentation complete
- Deployment guide

**Timeline**: 2 days

---

### Phase 7: Deployment & Monitoring (Week 4 - 4 hours)

**Tasks**:
- [ ] Database backup
- [ ] Deploy to staging
- [ ] Verify functionality
- [ ] Deploy to production
- [ ] Setup monitoring

**Deliverables**:
- Production deployment complete
- Monitoring setup
- Alerts configured

**Timeline**: 1 day

---

## 🎯 Priority & Sequencing

### Must Have (P0) - Week 1-2
1. ✅ Database schema complete
2. ✅ API Key management
3. ✅ Integration API endpoints (Employee, Attendance, Leaves, Activities)
4. ✅ Kredit Berkas basic CRUD

### Should Have (P1) - Week 2-3
1. ✅ Kredit Berkas processing workflow
2. ✅ Stage transitions
3. ✅ WhatsApp notifications

### Nice to Have (P2) - Week 4
1. ✅ Advanced filtering
2. ✅ Analytics/reporting
3. ✅ Performance optimization

---

## 📋 Implementation Checklist

### Pre-Implementation
- [ ] Review and approve this plan with stakeholders
- [ ] Setup development environment
- [ ] Backup existing database
- [ ] Create feature branches in git

### Implementation Tracking
- [ ] Phase 1: Database (✓ start date: ____)
- [ ] Phase 2: Integration API (✓ start date: ____)
- [ ] Phase 3: Kredit Berkas Core (✓ start date: ____)
- [ ] Phase 4: Kredit Workflow (✓ start date: ____)
- [ ] Phase 5: WhatsApp (✓ start date: ____)
- [ ] Phase 6: Testing (✓ start date: ____)
- [ ] Phase 7: Deployment (✓ start date: ____)

### Quality Assurance
- [ ] Unit tests passing (80%+ coverage)
- [ ] Integration tests passing
- [ ] Load testing (1000 req/min)
- [ ] Security audit passed
- [ ] Documentation complete
- [ ] Staging deployment successful

### Deployment
- [ ] Database migration tested
- [ ] Rollback procedure documented
- [ ] Production deployment completed
- [ ] Monitoring alerts configured
- [ ] Post-deployment verification

---

## 📝 File Creation Order

### Week 1
1. **db.js** - Add new tables
2. **middleware/apiKeyMiddleware.js** - API Key validation
3. **services/apiKeyService.js** - API Key logic
4. **controllers/apiKeyController.js** - API Key endpoints
5. **routes/apiKeyRoutes.js** - API Key routes

### Week 1-2
6. **services/integrationService.js** - Integration business logic
7. **controllers/integrationController.js** - Integration endpoints
8. **routes/integrationRoutes.js** - Integration routes

### Week 2
9. **services/kreditBerkasService.js** - Kredit Berkas logic
10. **controllers/kreditBerkasController.js** - Kredit Berkas endpoints
11. **routes/kreditBerkasRoutes.js** - Kredit Berkas routes

### Week 3
12. **services/waNotificationService.js** - WhatsApp logic
13. **controllers/waNotificationController.js** - Notification endpoints
14. **middleware/rateLimit.js** - Rate limiting

### Week 4
15. **tests/** - Test files
16. **docs/** - Documentation

---

## 🔧 Migration Strategy

### Step 1: Backup Existing Database
```bash
cp server/database.sqlite server/database.sqlite.backup.$(date +%Y%m%d)
```

### Step 2: Run Migration
```bash
npm run migrate:up
```

### Step 3: Seed Data (Optional)
```bash
npm run seed:data
```

### Step 4: Verify
```bash
npm run test:all
```

### Step 5: Deploy
```bash
git push production main
```

---

## 🧪 Testing Strategy

### Unit Tests
- Service layer logic
- Validation functions
- API Key verification

### Integration Tests
- Full API endpoint workflows
- Database transactions
- Error handling

### Load Tests
- 100 concurrent users
- 1000 requests/minute
- Response time < 500ms

### Security Tests
- API Key validation
- SQL injection prevention
- Rate limiting

---

## 📊 Success Metrics

| Metric | Target | How to Measure |
|--------|--------|---|
| API Response Time | < 500ms | Monitor logs |
| Success Rate | > 99% | Error rate |
| Database Performance | < 100ms queries | Query logs |
| Code Coverage | > 80% | Test reports |
| Uptime | > 99.9% | Monitoring |
| API Rate Limit | 60 req/min | Integration logs |

---

## 👥 Resource Requirements

| Role | Hours | Timeline |
|------|-------|----------|
| Senior Dev | 60 hours | 4 weeks |
| Junior Dev | 40 hours | 4 weeks |
| QA | 20 hours | 2 weeks |
| DevOps | 10 hours | 1 week |
| **TOTAL** | **130 hours** | **4 weeks** |

---

## 📞 Next Steps

1. ✅ **Review**: Stakeholder review of this plan
2. ✅ **Approve**: Get approval to proceed
3. ✅ **Setup**: Prepare development environment
4. ✅ **Start**: Begin Phase 1 implementation

---

## 📎 Appendix

### A. External Doc Endpoint Summary

**Integration API (Machine-to-Machine)**
```
GET  /api/integrations/employees      - Fetch active employees
GET  /api/integrations/attendance      - Fetch attendance data
POST /api/integrations/attendance      - Sync attendance
GET  /api/integrations/leaves          - Fetch leave requests
POST /api/integrations/daily-activities - Log daily activities
```

**Kredit Berkas API (User-facing)**
```
POST /api/kredit-berkas               - Create kredit berkas
GET  /api/kredit-berkas               - List kredit berkas
GET  /api/kredit-berkas/:id           - Get detail
GET  /api/kredit-berkas/pending       - Get pending
GET  /api/kredit-berkas/monitoring    - Get monitoring
PUT  /api/kredit-berkas/:id/process   - Process stage
GET  /api/kredit-berkas/:id/wa-log    - WhatsApp log
POST /api/kredit-berkas/wa-resend/:id - Resend WhatsApp
```

### B. Key Assumptions

1. External app has valid API Key
2. Employee data sync is manual or scheduled
3. WhatsApp provider is configured (fonnte/wablas/meta)
4. Database backup exists before migration
5. Downtime window available for migration

---

**Status**: Ready for Implementation  
**Last Updated**: 2026-05-22  
**Version**: 1.0.0

