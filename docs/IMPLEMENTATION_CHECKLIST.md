# ✅ IMPLEMENTATION CHECKLIST - External App Integration

> Detailed task-by-task checklist untuk tracking implementasi fase demi fase

**Version**: 1.0  
**Last Updated**: 2026-05-22  
**Status**: Ready for Execution

---

## 📌 Legend

- ⬜ Not Started
- 🟦 In Progress
- ⬜ Blocked (reason noted)
- ✅ Completed
- ❌ Failed (notes needed)

---

# PHASE 1: Database & Infrastructure (Week 1)

## Week 1 - Day 1: Database Migration & Schemas

### Task 1.1: Backup Existing Database

- [ ] **1.1.1** Backup current database.sqlite
  ```bash
  cp server/database.sqlite server/database.sqlite.backup.$(date +%Y%m%d_%H%M%S)
  ```
  - [ ] Backup file created successfully
  - [ ] Verify backup file size > 0
  - [ ] Document backup location in README

- [ ] **1.1.2** Verify backup integrity
  ```bash
  sqlite3 server/database.sqlite.backup.* "SELECT name FROM sqlite_master WHERE type='table';"
  ```
  - [ ] All existing tables present
  - [ ] No corruption warnings

---

### Task 1.2: Create Migration Files

- [ ] **1.2.1** Create migration directory structure
  ```
  server/
  ├── db/
  │   ├── migrations/
  │   │   ├── 001_create_integration_tables.sql
  │   │   └── 002_create_api_key_tables.sql
  │   └── seeds/
  ```

- [ ] **1.2.2** Create `001_create_integration_tables.sql`
  - [ ] employees table
    - Fields: id, external_id, nip, name, gender, email, phone_number, position, department, employment_status, join_date, is_active, synced_from_external, last_synced_at, created_at, updated_at
    - [ ] Primary key configured
    - [ ] Unique constraints on external_id, nip
    - [ ] Indexes on department, employment_status, is_active
  
  - [ ] attendance table
    - Fields: id, employee_id, date, clock_in, clock_out, status, work_duration, notes, synced_from_external, last_synced_at, created_at, updated_at
    - [ ] Primary key configured
    - [ ] Foreign key to employees
    - [ ] Unique constraint on (employee_id, date)
    - [ ] Indexes on employee_id, date, status
  
  - [ ] leaves table
    - Fields: id, employee_id, leave_type, start_date, end_date, total_days, reason, status, approved_by, rejection_reason, created_at, updated_at
    - [ ] Primary key configured
    - [ ] Foreign keys configured
    - [ ] Indexes on employee_id, status, start_date, end_date
  
  - [ ] daily_activities table
    - Fields: id, employee_id, date, activity_name, duration_minutes, notes, status, approved_by, created_at, updated_at
    - [ ] Primary key configured
    - [ ] Foreign keys configured
    - [ ] Indexes on employee_id, date, status
  
  - [ ] kredit_berkas table
    - Fields: id, nomor_pengajuan, nama_pengajuan, jumlah_pengajuan, jenis_kredit, no_wa_nasabah, email_nasabah, current_stage, overall_status, status_berkas, catatan, created_by, updated_by, external_app_id, created_at, updated_at
    - [ ] Primary key configured
    - [ ] Unique constraint on nomor_pengajuan
    - [ ] Foreign keys configured
    - [ ] Indexes on current_stage, overall_status, status_berkas, created_by
  
  - [ ] kredit_berkas_tracking table
    - Fields: id, berkas_id, stage, employee_id, status_berkas, catatan, received_at, completed_at
    - [ ] Primary key configured
    - [ ] Foreign keys configured
    - [ ] Indexes on berkas_id, stage
  
  - [ ] wa_notification_log table
    - Fields: id, berkas_id, no_wa, nama_nasabah, trigger_stage, message_content, status, provider_response, retry_count, max_retries, sent_at, created_at, updated_at
    - [ ] Primary key configured
    - [ ] Foreign key to kredit_berkas
    - [ ] Indexes on berkas_id, status, trigger_stage, sent_at
  
  - [ ] integration_logs table
    - Fields: id, api_key_id, request_type, endpoint, status_code, request_body, response_body, error_message, ip_address, duration_ms, created_at
    - [ ] Primary key configured
    - [ ] Foreign key to api_keys
    - [ ] Indexes on api_key_id, endpoint, created_at

- [ ] **1.2.3** Create `002_create_api_key_tables.sql`
  - [ ] api_keys table
    - Fields: id, key_name, key_hash, description, last_used_at, is_active, created_by, created_at
    - [ ] Primary key configured
    - [ ] Unique constraint on key_hash
    - [ ] Foreign key to users
    - [ ] Indexes on is_active, created_by
  
  - [ ] Create views
    - [ ] `vw_active_api_keys` - Active API keys with usage stats
    - [ ] `vw_integration_summary` - Summary stats
    - [ ] `vw_pending_kredit_berkas` - Pending applications
    - [ ] `vw_wa_notification_stats` - WhatsApp delivery stats

---

### Task 1.3: Execute Database Migrations

- [ ] **1.3.1** Create migration runner script `server/db/migrate.js`
  ```javascript
  // Read migration files in order
  // Execute each migration
  // Log success/error
  // Handle rollback
  ```
  - [ ] Script handles file reading
  - [ ] Script handles error catching
  - [ ] Script logs execution details
  - [ ] Script can rollback changes

- [ ] **1.3.2** Run migrations in development
  ```bash
  npm run migrate:up
  ```
  - [ ] All migration files executed successfully
  - [ ] No SQL errors
  - [ ] All tables created
  - [ ] All views created
  - [ ] Verify with: `sqlite3 database.sqlite ".tables"`

- [ ] **1.3.3** Verify schema integrity
  ```sql
  SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;
  ```
  - [ ] attendance ✓
  - [ ] api_keys ✓
  - [ ] approval_requests ✓
  - [ ] audit_logs ✓
  - [ ] contacts ✓
  - [ ] daily_activities ✓
  - [ ] employees ✓
  - [ ] integration_logs ✓
  - [ ] kredit_berkas ✓
  - [ ] kredit_berkas_tracking ✓
  - [ ] leaves ✓
  - [ ] messages ✓
  - [ ] users ✓
  - [ ] wa_notification_log ✓

- [ ] **1.3.4** Verify indexes created
  ```sql
  SELECT name, tbl_name FROM sqlite_master WHERE type='index';
  ```
  - [ ] All expected indexes present
  - [ ] No duplicate indexes
  - [ ] No errors on compound indexes

- [ ] **1.3.5** Test sample queries
  - [ ] Can insert into employees: `INSERT INTO employees (...)`
  - [ ] Can query employees: `SELECT * FROM employees`
  - [ ] Can join tables: employees + attendance
  - [ ] Views work: `SELECT * FROM vw_pending_kredit_berkas`

---

## Week 1 - Day 2: API Key Management System

### Task 1.4: Create API Key Service

- [ ] **1.4.1** Create `server/services/apiKeyService.js`
  - [ ] Import required modules (bcrypt, crypto, db)
  - [ ] Implement `generateAPIKey()` function
    - [ ] Generate 32-byte random key
    - [ ] Hash with bcrypt
    - [ ] Return hashed key
  
  - [ ] Implement `createAPIKey(keyName, description, createdBy)` function
    - [ ] Generate key
    - [ ] Insert into database
    - [ ] Return plain key (one-time)
    - [ ] Log audit trail
  
  - [ ] Implement `validateAPIKey(key)` function
    - [ ] Hash incoming key
    - [ ] Compare with database hash
    - [ ] Return key metadata
    - [ ] Update last_used_at
  
  - [ ] Implement `revokeAPIKey(keyId)` function
    - [ ] Set is_active = 0
    - [ ] Log audit
  
  - [ ] Implement `getAPIKeyStats(keyId)` function
    - [ ] Count requests
    - [ ] Get last used date
    - [ ] Return stats

- [ ] **1.4.2** Create API Key validation middleware `server/middleware/apiKeyMiddleware.js`
  - [ ] Extract x-api-key from headers
  - [ ] Call apiKeyService.validateAPIKey()
  - [ ] Attach key metadata to req.apiKey
  - [ ] Return 401 if invalid
  - [ ] Return 403 if inactive
  - [ ] Handle missing key header

- [ ] **1.4.3** Create rate limiting middleware `server/middleware/rateLimit.js`
  - [ ] Track requests per API key
  - [ ] Implement 60 req/min limit for API keys
  - [ ] Implement 120 req/min limit for JWT users
  - [ ] Return 429 if exceeded
  - [ ] Include Retry-After header
  - [ ] Use in-memory or Redis store

---

### Task 1.5: Create API Key Management Endpoints

- [ ] **1.5.1** Create `server/controllers/apiKeyController.js`
  - [ ] Implement `createAPIKey(req, res)` handler
    - [ ] Validate input (keyName required, description optional)
    - [ ] Call service to create key
    - [ ] Return 201 with key (plain text, one-time only)
  
  - [ ] Implement `listAPIKeys(req, res)` handler
    - [ ] List all API keys (hide hash)
    - [ ] Include usage stats
    - [ ] Include last_used_at
  
  - [ ] Implement `getAPIKeyStats(req, res)` handler
    - [ ] Return key statistics
    - [ ] Include request count
    - [ ] Include error rate
  
  - [ ] Implement `revokeAPIKey(req, res)` handler
    - [ ] Revoke specific key
    - [ ] Log audit trail

- [ ] **1.5.2** Create `server/routes/apiKeyRoutes.js`
  - [ ] POST /admin/api-keys - Create new key
  - [ ] GET /admin/api-keys - List all keys
  - [ ] GET /admin/api-keys/:id/stats - Get key stats
  - [ ] DELETE /admin/api-keys/:id - Revoke key
  - [ ] Apply auth middleware (admin only)

- [ ] **1.5.3** Register routes in `server/index.js`
  ```javascript
  const apiKeyRoutes = require('./routes/apiKeyRoutes');
  app.use('/api', apiKeyRoutes);
  ```
  - [ ] Routes mounted
  - [ ] Middleware applied
  - [ ] No conflicts with existing routes

---

### Task 1.6: Test API Key System

- [ ] **1.6.1** Test API key creation
  ```bash
  curl -X POST http://localhost:4000/api/admin/api-keys \
    -H "Authorization: Bearer {admin_token}" \
    -H "Content-Type: application/json" \
    -d '{"key_name":"external_app_1","description":"Integration API"}'
  ```
  - [ ] Returns 201 Created
  - [ ] Response includes plain key (not hash)
  - [ ] Key can be stored and reused

- [ ] **1.6.2** Test API key validation
  ```bash
  curl -X GET http://localhost:4000/api/integrations/employees \
    -H "x-api-key: {generated_key}"
  ```
  - [ ] Returns 200 (even if endpoint not ready)
  - [ ] API key middleware accepts valid key
  - [ ] Invalid key returns 401

- [ ] **1.6.3** Test rate limiting
  - [ ] Send 61 requests within 1 minute
  - [ ] 61st request returns 429 Too Many Requests
  - [ ] Includes Retry-After header
  - [ ] After 1 minute passes, can send more

- [ ] **1.6.4** Test API key list
  ```bash
  curl -X GET http://localhost:4000/api/admin/api-keys \
    -H "Authorization: Bearer {admin_token}"
  ```
  - [ ] Returns list of keys
  - [ ] Key hash is NOT shown
  - [ ] Usage stats included
  - [ ] last_used_at updated

- [ ] **1.6.5** Test API key revocation
  ```bash
  curl -X DELETE http://localhost:4000/api/admin/api-keys/1 \
    -H "Authorization: Bearer {admin_token}"
  ```
  - [ ] Key marked inactive
  - [ ] Subsequent requests with key return 403
  - [ ] Audit log created

---

## Completion Criteria for Phase 1

- [x] Database backup created
- [x] All migration files created
- [x] Migrations executed successfully
- [x] All 14 tables present in database
- [x] All indexes created
- [x] All views created
- [x] API key service implemented
- [x] API key middleware implemented
- [x] Rate limiting middleware implemented
- [x] API key management endpoints working
- [x] All tests passing
- [x] Zero SQL errors

---

# PHASE 2: Integration API - Endpoints (Week 1-2)

## Week 1 - Day 3-4 & Week 2 - Day 1: Integration Service & Endpoints

### Task 2.1: Create Integration Service

- [ ] **2.1.1** Create `server/services/integrationService.js`
  - [ ] Implement `getEmployees(filters)` function
    - [ ] Build dynamic WHERE clause from filters
    - [ ] Parameterized queries (prevent SQL injection)
    - [ ] Return paginated results
  
  - [ ] Implement `getAttendance(filters)` function
    - [ ] Support date range filtering
    - [ ] Support employee_id filtering
    - [ ] Join with employees table for names
  
  - [ ] Implement `syncAttendance(data)` function
    - [ ] Check if employee exists
    - [ ] Check if attendance record exists (employee_id + date)
    - [ ] If exists: UPDATE
    - [ ] If not exists: INSERT
    - [ ] Return action type
  
  - [ ] Implement `getLeaves(filters)` function
    - [ ] Support status filtering
    - [ ] Support date range
    - [ ] Join with employees and users tables
  
  - [ ] Implement `createDailyActivity(data)` function
    - [ ] Validate employee exists
    - [ ] Validate date is not future
    - [ ] Insert into daily_activities
    - [ ] Return created record

- [ ] **2.1.2** Add error handling
  - [ ] Invalid employee_id
  - [ ] Invalid date format
  - [ ] Constraint violations
  - [ ] Database connection errors

---

### Task 2.2: Create Integration Controller

- [ ] **2.2.1** Create `server/controllers/integrationController.js`
  - [ ] Implement `getEmployees(req, res)` handler
    - [ ] Extract query parameters
    - [ ] Validate pagination (limit, offset)
    - [ ] Call service
    - [ ] Return 200 with data
  
  - [ ] Implement `getAttendance(req, res)` handler
    - [ ] Extract and validate date range
    - [ ] Call service
    - [ ] Return 200 with data
  
  - [ ] Implement `syncAttendance(req, res)` handler
    - [ ] Validate request body
    - [ ] Call service upsert logic
    - [ ] Return 201 if INSERT
    - [ ] Return 200 if UPDATE
  
  - [ ] Implement `getLeaves(req, res)` handler
    - [ ] Support status filter
    - [ ] Support date range
    - [ ] Call service
    - [ ] Return 200
  
  - [ ] Implement `createDailyActivity(req, res)` handler
    - [ ] Validate request body
    - [ ] Call service
    - [ ] Return 201

- [ ] **2.2.2** Add comprehensive error responses
  - [ ] 400 Bad Request for validation errors
  - [ ] 401 Unauthorized for invalid API key
  - [ ] 403 Forbidden for revoked key
  - [ ] 404 Not Found for missing employee
  - [ ] 429 Too Many Requests for rate limit exceeded
  - [ ] 500 Server Error for system errors

---

### Task 2.3: Create Integration Routes

- [ ] **2.3.1** Create `server/routes/integrationRoutes.js`
  - [ ] GET /api/integrations/employees
    - [ ] Apply apiKeyMiddleware
    - [ ] Apply rateLimit middleware
    - [ ] Call controller
  
  - [ ] GET /api/integrations/attendance
    - [ ] Apply apiKeyMiddleware
    - [ ] Apply rateLimit middleware
    - [ ] Call controller
  
  - [ ] POST /api/integrations/attendance
    - [ ] Apply apiKeyMiddleware
    - [ ] Apply rateLimit middleware
    - [ ] Validate request body
    - [ ] Call controller
  
  - [ ] GET /api/integrations/leaves
    - [ ] Apply apiKeyMiddleware
    - [ ] Apply rateLimit middleware
    - [ ] Call controller
  
  - [ ] POST /api/integrations/daily-activities
    - [ ] Apply apiKeyMiddleware
    - [ ] Apply rateLimit middleware
    - [ ] Validate request body
    - [ ] Call controller

- [ ] **2.3.2** Register routes in `server/index.js`
  ```javascript
  const integrationRoutes = require('./routes/integrationRoutes');
  app.use('/api', integrationRoutes);
  ```
  - [ ] All 5 endpoints mounted
  - [ ] Middleware applied correctly
  - [ ] No route conflicts

---

### Task 2.4: Integration Logging

- [ ] **2.4.1** Create integration logging utility
  - [ ] Log all API key requests to `integration_logs`
  - [ ] Include: endpoint, method, status_code, duration_ms
  - [ ] Include: request_body, response_body (truncated)
  - [ ] Include: error_message if failed
  - [ ] Include: ip_address of requester

- [ ] **2.4.2** Add logging middleware
  - [ ] Extract timing start
  - [ ] Wrap response methods to capture status code
  - [ ] Calculate duration_ms
  - [ ] Insert into integration_logs

---

### Task 2.5: Test Integration API Endpoints

- [ ] **2.5.1** Test GET /api/integrations/employees
  - [ ] Create test data (employees)
  - [ ] Call endpoint with valid API key
  - [ ] Verify response format
  - [ ] Test pagination (limit, offset)
  - [ ] Test filtering (department, employment_status)
  - [ ] Test with invalid API key (401)
  - [ ] Test with revoked API key (403)
  - [ ] Test response time < 500ms

- [ ] **2.5.2** Test GET /api/integrations/attendance
  - [ ] Create test data (employees, attendance)
  - [ ] Call with date range
  - [ ] Verify joining with employees table
  - [ ] Test employee_id filter
  - [ ] Test date range validation
  - [ ] Test invalid date format (400)

- [ ] **2.5.3** Test POST /api/integrations/attendance (Insert)
  - [ ] Send attendance data for new (employee_id, date)
  - [ ] Verify record created
  - [ ] Verify response status 201
  - [ ] Verify response includes action: 'INSERT'
  - [ ] Verify logging works

- [ ] **2.5.4** Test POST /api/integrations/attendance (Update)
  - [ ] Send attendance data for existing (employee_id, date)
  - [ ] Verify record updated
  - [ ] Verify response status 200
  - [ ] Verify response includes action: 'UPDATE'
  - [ ] Verify old data replaced

- [ ] **2.5.5** Test GET /api/integrations/leaves
  - [ ] Create test data (leaves)
  - [ ] Call endpoint
  - [ ] Verify response format
  - [ ] Test status filter
  - [ ] Test date range

- [ ] **2.5.6** Test POST /api/integrations/daily-activities
  - [ ] Send activity data
  - [ ] Verify record created
  - [ ] Verify response status 201
  - [ ] Test validation (required fields)
  - [ ] Test future date rejection

- [ ] **2.5.7** Load Testing
  - [ ] Send 100 requests from integration endpoint
  - [ ] Verify response times < 500ms
  - [ ] Verify error rate < 1%
  - [ ] Check database performance

---

## Completion Criteria for Phase 2

- [x] Integration service fully implemented
- [x] Integration controller fully implemented
- [x] All 5 integration routes working
- [x] API key validation working
- [x] Rate limiting working
- [x] Integration logging working
- [x] All endpoints return correct response format
- [x] All error cases handled
- [x] All tests passing

---

# PHASE 3: Kredit Berkas API - Core CRUD (Week 2)

### Task 3.1: Create Kredit Berkas Service

- [ ] **3.1.1** Create `server/services/kreditBerkasService.js`
  - [ ] Implement `createKreditBerkas(data, userId)` function
    - [ ] Generate nomor_pengajuan (format: KB-YYYYMMDD-NNN)
    - [ ] Validate required fields
    - [ ] Insert into kredit_berkas table
    - [ ] Create initial tracking (penerimaan stage)
    - [ ] Trigger WhatsApp notification
    - [ ] Return created record
  
  - [ ] Implement `getKreditBerkasList(filters, pagination)` function
    - [ ] Build filtered query
    - [ ] Support: status, stage, search (by name/nomor)
    - [ ] Support pagination
    - [ ] Return paginated results
  
  - [ ] Implement `getKreditBerkasDetail(id)` function
    - [ ] Get main record
    - [ ] Get tracking history
    - [ ] Get WhatsApp logs
    - [ ] Return complete detail
  
  - [ ] Implement `getPendingKreditBerkas(filters)` function
    - [ ] Query berkas with status != 'lengkap' in current stage
    - [ ] Support stage filter
    - [ ] Calculate days_pending
  
  - [ ] Implement `getMonitoringStats()` function
    - [ ] Count by status
    - [ ] Count by stage
    - [ ] Calculate approval rate
    - [ ] Find bottleneck stage
    - [ ] Calculate average processing time

- [ ] **3.1.2** Add error handling
  - [ ] Validation errors
  - [ ] Database errors
  - [ ] WhatsApp service errors

---

### Task 3.2: Create Kredit Berkas Controller

- [ ] **3.2.1** Create `server/controllers/kreditBerkasController.js`
  - [ ] Implement `createKreditBerkas(req, res)` handler
  - [ ] Implement `getKreditBerkasList(req, res)` handler
  - [ ] Implement `getKreditBerkasDetail(req, res)` handler
  - [ ] Implement `getPendingKreditBerkas(req, res)` handler
  - [ ] Implement `getMonitoringStats(req, res)` handler

---

### Task 3.3: Create Kredit Berkas Routes

- [ ] **3.3.1** Create `server/routes/kreditBerkasRoutes.js`
  - [ ] POST /api/kredit-berkas
  - [ ] GET /api/kredit-berkas
  - [ ] GET /api/kredit-berkas/:id
  - [ ] GET /api/kredit-berkas/pending
  - [ ] GET /api/kredit-berkas/monitoring
  - [ ] All with JWT auth middleware

- [ ] **3.3.2** Register routes in `server/index.js`

---

### Task 3.4: Test Kredit Berkas CRUD

- [ ] **3.4.1** Test POST /api/kredit-berkas
  - [ ] Valid request returns 201
  - [ ] nomor_pengajuan generated correctly
  - [ ] Initial tracking record created
  - [ ] WhatsApp log created
  - [ ] Validation errors return 400
  - [ ] Invalid JWT returns 401

- [ ] **3.4.2** Test GET /api/kredit-berkas
  - [ ] Returns list with pagination
  - [ ] Filter by status works
  - [ ] Filter by stage works
  - [ ] Search by name works
  - [ ] Sorting works

- [ ] **3.4.3** Test GET /api/kredit-berkas/:id
  - [ ] Valid ID returns detail
  - [ ] Includes tracking history
  - [ ] Includes WhatsApp logs
  - [ ] Invalid ID returns 404

- [ ] **3.4.4** Test GET /api/kredit-berkas/pending
  - [ ] Returns pending applications
  - [ ] Includes days_pending
  - [ ] Can filter by stage

- [ ] **3.4.5** Test GET /api/kredit-berkas/monitoring
  - [ ] Returns correct totals
  - [ ] Stage distribution correct
  - [ ] Approval rate calculated
  - [ ] Bottleneck identified

---

## Completion Criteria for Phase 3

- [x] All 5 kredit berkas endpoints working
- [x] Response formats correct
- [x] Validation working
- [x] Error handling complete
- [x] All tests passing

---

# PHASE 4: Kredit Berkas API - Workflow (Week 2-3)

### Task 4.1: Implement Workflow Engine

- [ ] **4.1.1** Create stage transition logic
  - [ ] Define valid stage flows (see ENDPOINT_MAPPING.md)
  - [ ] Implement `validateStageTransition(currentStage, nextStage)`
  - [ ] Return error for invalid transitions

- [ ] **4.1.2** Create approval workflow
  - [ ] Implement `processKreditBerkas(berkasId, action, data, userId)`
    - Action: 'next' (move to next stage)
    - Action: 'reject' (reject application)
    - Action: 'return' (return to previous stage)
  - [ ] For 'next': validate berkas is lengkap, move to next stage
  - [ ] For 'reject': create rejection record, trigger notification
  - [ ] For 'return': allow moving back one stage

- [ ] **4.1.3** Update tracking on stage changes
  - [ ] Set completed_at on previous stage
  - [ ] Create new tracking record for new stage
  - [ ] Update kredit_berkas.current_stage

- [ ] **4.1.4** Implement rejection logic
  - [ ] When rejected: set overall_status = 'ditolak'
  - [ ] Allow re-submission after rejection
  - [ ] Track rejection reason
  - [ ] Send rejection WhatsApp notification

---

### Task 4.2: Create Process Controller & Endpoint

- [ ] **4.2.1** Implement `processKreditBerkas(req, res)` handler
  - [ ] Validate request body (action, status_berkas, catatan)
  - [ ] Call service
  - [ ] Return appropriate status code (200 for success, 400 for validation error)

- [ ] **4.2.2** Add PUT /api/kredit-berkas/:id/process
  - [ ] Accept JSON body with action, status_berkas, catatan
  - [ ] Apply JWT auth
  - [ ] Call handler

---

### Task 4.3: Test Workflow

- [ ] **4.3.1** Test valid stage transitions
  - [ ] penerimaan → slik
  - [ ] slik → delegasi_survey
  - [ ] delegasi_survey → ots
  - [ ] ots → komite_kredit
  - [ ] komite_kredit → mak_agunan
  - [ ] mak_agunan → approval_keputusan
  - [ ] approval_keputusan → admin_spk
  - [ ] admin_spk → pencairan
  - [ ] pencairan → selesai

- [ ] **4.3.2** Test invalid transitions
  - [ ] penerimaan → delegasi_survey (skip stage)
  - [ ] slik → penerimaan (backward skip)
  - [ ] selesai → penerimaan (from end)

- [ ] **4.3.3** Test rejection flow
  - [ ] Reject from any stage
  - [ ] Verify status = 'ditolak'
  - [ ] Verify WhatsApp notification sent
  - [ ] Allow re-submission (create new berkas or reopen)

- [ ] **4.3.4** Test approval workflow
  - [ ] Can only move to next stage if status_berkas = 'lengkap'
  - [ ] Cannot move if status_berkas = 'belum_lengkap'
  - [ ] Tracking history maintained

---

## Completion Criteria for Phase 4

- [x] Workflow engine implemented
- [x] All stage transitions work correctly
- [x] Invalid transitions rejected
- [x] Rejection flow working
- [x] Tracking history complete
- [x] All tests passing

---

# PHASE 5: WhatsApp Integration (Week 3-4)

### Task 5.1: WhatsApp Notification Service

- [ ] **5.1.1** Create `server/services/waNotificationService.js`
  - [ ] Implement `sendNotification(berkasId, stage, trigger)` function
    - [ ] Determine recipient number (no_wa_nasabah from kredit_berkas)
    - [ ] Build message content based on trigger
    - [ ] Call WhatsApp provider (existing whatsappController)
    - [ ] Log to wa_notification_log
    - [ ] Handle retries on failure
  
  - [ ] Implement `getNotificationLog(berkasId)` function
    - [ ] Query wa_notification_log
    - [ ] Return history

- [ ] **5.1.2** Add trigger detection
  - [ ] Trigger on stage change to 'delegasi_survey' with status 'lengkap'
  - [ ] Trigger on stage change to 'approval_keputusan' with status 'lengkap'
  - [ ] Trigger on rejection
  - [ ] Trigger on 'penerimaan' stage (acknowledgment)

- [ ] **5.1.3** Implement retry mechanism
  - [ ] Max 3 retries
  - [ ] Exponential backoff (1s, 2s, 4s)
  - [ ] Log each retry attempt

---

### Task 5.2: WhatsApp Notification Endpoints

- [ ] **5.2.1** Create `server/controllers/waNotificationController.js`
  - [ ] Implement `getWALog(req, res)` handler
  - [ ] Implement `resendWANotification(req, res)` handler

- [ ] **5.2.2** Add endpoints
  - [ ] GET /api/kredit-berkas/:id/wa-log
  - [ ] POST /api/kredit-berkas/wa-resend/:logId

---

### Task 5.3: Integrate with Existing WhatsApp Provider

- [ ] **5.3.1** Review existing `server/controllers/whatsappController.js`
  - [ ] Understand current implementation
  - [ ] Identify integration points
  - [ ] Document required changes

- [ ] **5.3.2** Create integration layer
  - [ ] Wrapper function to call existing provider
  - [ ] Error handling and retry logic
  - [ ] Response mapping to our logging format

---

### Task 5.4: Test WhatsApp Integration

- [ ] **5.4.1** Test notification triggers
  - [ ] Create kredit berkas → notification sent (penerimaan)
  - [ ] Move to delegasi_survey with lengkap → notification sent
  - [ ] Move to approval_keputusan with lengkap → notification sent
  - [ ] Reject → notification sent

- [ ] **5.4.2** Test GET /api/kredit-berkas/:id/wa-log
  - [ ] Returns all notifications for berkas
  - [ ] Includes status, timing, retry count

- [ ] **5.4.3** Test POST /api/kredit-berkas/wa-resend/:logId
  - [ ] Valid logId resends notification
  - [ ] Invalid logId returns 404
  - [ ] Max retries enforcement

- [ ] **5.4.4** Load test WhatsApp queue
  - [ ] 100 concurrent notifications
  - [ ] Verify rate limiting respected

---

## Completion Criteria for Phase 5

- [x] WhatsApp notification service implemented
- [x] Triggers configured correctly
- [x] Retry mechanism working
- [x] All notification endpoints working
- [x] Integration with existing provider complete
- [x] All tests passing

---

# PHASE 6: Testing & Documentation (Week 3-4)

### Task 6.1: Unit Tests

- [ ] **6.1.1** Test apiKeyService
  - [ ] generateAPIKey()
  - [ ] validateAPIKey()
  - [ ] Hash verification

- [ ] **6.1.2** Test integrationService
  - [ ] getEmployees() with various filters
  - [ ] syncAttendance() INSERT
  - [ ] syncAttendance() UPDATE
  - [ ] getLeaves()
  - [ ] createDailyActivity()

- [ ] **6.1.3** Test kreditBerkasService
  - [ ] createKreditBerkas()
  - [ ] getKreditBerkasDetail()
  - [ ] getMonitoringStats()

- [ ] **6.1.4** Test waNotificationService
  - [ ] sendNotification()
  - [ ] Retry logic

- [ ] **6.1.5** Code coverage
  - [ ] Run coverage report
  - [ ] Target: > 80% coverage
  - [ ] Identify uncovered branches

---

### Task 6.2: Integration Tests

- [ ] **6.2.1** Test complete workflows
  - [ ] Employee data sync workflow
  - [ ] Attendance sync workflow
  - [ ] Kredit berkas creation to approval workflow
  - [ ] Rejection workflow

- [ ] **6.2.2** Test end-to-end API flows
  - [ ] Integration API complete flow
  - [ ] Kredit berkas complete flow
  - [ ] WhatsApp notification flow

---

### Task 6.3: API Documentation

- [ ] **6.3.1** Generate API documentation
  - [ ] Document all 13 endpoints
  - [ ] Include request/response examples
  - [ ] Include error codes
  - [ ] Include authentication details
  - [ ] Include rate limits

- [ ] **6.3.2** Create deployment guide
  - [ ] Environment variables
  - [ ] Database migration steps
  - [ ] API key setup
  - [ ] WhatsApp provider configuration

- [ ] **6.3.3** Create troubleshooting guide
  - [ ] Common errors
  - [ ] Resolution steps
  - [ ] Contact information

---

## Completion Criteria for Phase 6

- [x] Unit tests > 80% coverage
- [x] All integration tests passing
- [x] API documentation complete
- [x] Deployment guide complete
- [x] Troubleshooting guide created

---

# PHASE 7: Deployment & Monitoring (Week 4)

### Task 7.1: Pre-Deployment Checklist

- [ ] **7.1.1** Final database verification
  - [ ] Backup created: database.sqlite.backup.*
  - [ ] All tables present
  - [ ] All migrations executed
  - [ ] No pending migrations

- [ ] **7.1.2** Environment configuration
  - [ ] All required env variables set
  - [ ] Database path correct
  - [ ] WhatsApp provider configured
  - [ ] API keys created for test

- [ ] **7.1.3** Code review
  - [ ] All files reviewed
  - [ ] No hardcoded secrets
  - [ ] SQL injection prevented
  - [ ] Error messages safe (no leaking info)

- [ ] **7.1.4** Performance baseline
  - [ ] Response times measured
  - [ ] Database query times acceptable
  - [ ] No N+1 queries

---

### Task 7.2: Staging Deployment

- [ ] **7.2.1** Deploy to staging environment
  - [ ] Code deployed
  - [ ] Database migrated
  - [ ] Services started
  - [ ] Logs clean

- [ ] **7.2.2** Staging testing
  - [ ] All endpoints respond
  - [ ] Integration API working
  - [ ] Kredit API working
  - [ ] WhatsApp notifications sent
  - [ ] Error handling works
  - [ ] Rate limiting works

- [ ] **7.2.3** Load testing on staging
  - [ ] 100 concurrent users
  - [ ] 1000 req/min
  - [ ] Response times < 500ms
  - [ ] Error rate < 1%

---

### Task 7.3: Production Deployment

- [ ] **7.3.1** Pre-production window
  - [ ] Notify users if applicable
  - [ ] Plan maintenance window if needed

- [ ] **7.3.2** Deploy to production
  - [ ] Code deployed
  - [ ] Database migrated
  - [ ] Services started
  - [ ] Verify all endpoints
  - [ ] Verify WhatsApp working

- [ ] **7.3.3** Post-deployment verification
  - [ ] All APIs responding
  - [ ] Sample test requests successful
  - [ ] Logging working
  - [ ] No errors in logs

---

### Task 7.4: Monitoring Setup

- [ ] **7.4.1** Setup application monitoring
  - [ ] Health check endpoint
  - [ ] Response time monitoring
  - [ ] Error rate monitoring
  - [ ] Database performance monitoring

- [ ] **7.4.2** Setup alerts
  - [ ] API down alert
  - [ ] High error rate alert (> 5%)
  - [ ] Response time alert (> 1s)
  - [ ] Database connection alert
  - [ ] WhatsApp delivery failure alert

- [ ] **7.4.3** Setup logging aggregation
  - [ ] Centralized log collection
  - [ ] Log rotation configured
  - [ ] Sensitive data masked

---

## Completion Criteria for Phase 7

- [x] Staging deployment successful
- [x] All staging tests passed
- [x] Load testing completed
- [x] Production deployment successful
- [x] Post-deployment verification complete
- [x] Monitoring alerts configured
- [x] Logging working

---

# FINAL VERIFICATION

## Overall System Checklist

**Integration API**
- [ ] GET /api/integrations/employees ✓
- [ ] GET /api/integrations/attendance ✓
- [ ] POST /api/integrations/attendance ✓
- [ ] GET /api/integrations/leaves ✓
- [ ] POST /api/integrations/daily-activities ✓

**Kredit Berkas API**
- [ ] POST /api/kredit-berkas ✓
- [ ] GET /api/kredit-berkas ✓
- [ ] GET /api/kredit-berkas/:id ✓
- [ ] GET /api/kredit-berkas/pending ✓
- [ ] GET /api/kredit-berkas/monitoring ✓
- [ ] PUT /api/kredit-berkas/:id/process ✓
- [ ] GET /api/kredit-berkas/:id/wa-log ✓
- [ ] POST /api/kredit-berkas/wa-resend/:id ✓

**Security**
- [ ] API key validation working ✓
- [ ] JWT authentication working ✓
- [ ] Rate limiting working ✓
- [ ] SQL injection prevented ✓
- [ ] No hardcoded secrets ✓

**Performance**
- [ ] Response times < 500ms ✓
- [ ] Database queries optimized ✓
- [ ] No N+1 queries ✓
- [ ] Caching implemented where needed ✓

**Quality**
- [ ] Code coverage > 80% ✓
- [ ] All tests passing ✓
- [ ] No errors in logs ✓
- [ ] Error messages user-friendly ✓

**Documentation**
- [ ] API documentation complete ✓
- [ ] Deployment guide created ✓
- [ ] Troubleshooting guide created ✓
- [ ] Code comments added ✓

---

## Project Completion

**Status**: Ready for Implementation  
**Total Estimated Time**: 52-60 hours  
**Team Size**: 1-2 developers  
**Timeline**: 4-5 weeks  

**Go/No-Go Decision**: ✅ APPROVED FOR IMPLEMENTATION

---

**Version**: 1.0  
**Last Updated**: 2026-05-22  
**Next Review**: After Phase 2 Completion

