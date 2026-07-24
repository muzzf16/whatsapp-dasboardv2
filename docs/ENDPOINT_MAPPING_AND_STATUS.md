# 🗺️ ENDPOINT MAPPING & STATUS - External App Integration

> Mapping mendetail setiap endpoint dari ekternaldoc.md dengan status implementasi di codebase saat ini

**Version**: 1.0  
**Last Updated**: 2026-05-22

---

## 📊 Quick Status Summary

| Category | Total | Done | In Progress | Todo |
|----------|-------|------|-------------|------|
| Integration API | 5 | 0 | 0 | 5 |
| Kredit Berkas API | 8 | 0 | 0 | 8 |
| **TOTAL** | **13** | **0** | **0** | **13** |

---

## 🔗 Integration API Endpoints

### 1️⃣ GET /api/integrations/employees

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Fetch list of active employees for syncing

**Request**:
```bash
curl -X GET "http://localhost:4000/api/integrations/employees" \
  -H "x-api-key: your-api-key-here" \
  -H "Content-Type: application/json"
```

**Query Parameters**:
```
?department=IT&employment_status=aktif&limit=100&offset=0
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "total": 150,
    "count": 10,
    "employees": [
      {
        "id": 1,
        "external_id": "EMP001",
        "nip": "12345",
        "name": "John Doe",
        "gender": "M",
        "email": "john@example.com",
        "phone_number": "+6281234567890",
        "position": "Software Engineer",
        "department": "IT",
        "employment_status": "aktif",
        "join_date": "2020-01-15"
      }
    ]
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Error Responses**:
```json
{
  "success": false,
  "code": 401,
  "message": "Invalid API Key",
  "error": "api_key_invalid"
}
```

**Implementation Tasks**:
- [ ] Create `employees` table in database
- [ ] Create `controllers/integrationController.js`
- [ ] Create `services/integrationService.js`
- [ ] Create `routes/integrationRoutes.js`
- [ ] Add endpoint GET /api/integrations/employees
- [ ] Add query parameter validation
- [ ] Add API Key validation middleware
- [ ] Add error handling
- [ ] Add logging

**Code Skeleton**:
```javascript
// controller
exports.getEmployees = async (req, res) => {
  try {
    const { department, employment_status, limit = 100, offset = 0 } = req.query;
    const employees = await integrationService.getEmployees({
      department,
      employment_status,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
    res.json({ success: true, code: 200, message: 'Success', data: employees });
  } catch (err) {
    res.status(500).json({ success: false, code: 500, message: 'Server Error', error: err.message });
  }
};

// service
exports.getEmployees = async (filters) => {
  let query = 'SELECT * FROM employees WHERE 1=1';
  const params = [];
  
  if (filters.department) {
    query += ' AND department = ?';
    params.push(filters.department);
  }
  if (filters.employment_status) {
    query += ' AND employment_status = ?';
    params.push(filters.employment_status);
  }
  
  query += ` LIMIT ? OFFSET ?`;
  params.push(filters.limit, filters.offset);
  
  const rows = await db.all(query, params);
  const totalResult = await db.get('SELECT COUNT(*) as total FROM employees');
  
  return {
    total: totalResult.total,
    count: rows.length,
    employees: rows
  };
};
```

**Related Tasks**:
- Need API Key validation middleware first
- Need database migration

---

### 2️⃣ GET /api/integrations/attendance

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Fetch attendance records for a date range

**Request**:
```bash
curl -X GET "http://localhost:4000/api/integrations/attendance" \
  -H "x-api-key: your-api-key-here" \
  -H "Content-Type: application/json"
```

**Query Parameters**:
```
?employee_id=1&start_date=2026-05-01&end_date=2026-05-31
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "total": 20,
    "count": 20,
    "attendance": [
      {
        "id": 1,
        "employee_id": 1,
        "employee_name": "John Doe",
        "date": "2026-05-22",
        "clock_in": "08:00:00",
        "clock_out": "17:00:00",
        "work_duration": 480,
        "status": "hadir"
      }
    ]
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Implementation Tasks**:
- [ ] Create `attendance` table
- [ ] Add endpoint GET /api/integrations/attendance
- [ ] Implement date range filtering
- [ ] Implement employee_id filtering
- [ ] Add response formatting

**Estimated Effort**: 4 hours

---

### 3️⃣ POST /api/integrations/attendance

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Sync attendance from external system (create or update)

**Request**:
```bash
curl -X POST "http://localhost:4000/api/integrations/attendance" \
  -H "x-api-key: your-api-key-here" \
  -H "Content-Type: application/json" \
  -d '{
    "employee_id": 1,
    "date": "2026-05-22",
    "clock_in": "08:00:00",
    "clock_out": "17:00:00",
    "status": "hadir"
  }'
```

**Response (201 CREATED)**:
```json
{
  "success": true,
  "code": 201,
  "message": "Attendance synced successfully",
  "data": {
    "id": 1,
    "action": "INSERT",
    "employee_id": 1,
    "date": "2026-05-22",
    "clock_in": "08:00:00",
    "clock_out": "17:00:00",
    "status": "hadir"
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Implementation Logic**:
```javascript
// Pseudo-code for upsert logic
if (attendance exists for employee_id + date) {
  UPDATE attendance SET clock_in, clock_out, status WHERE employee_id = ? AND date = ?
  return { action: 'UPDATE' }
} else {
  INSERT INTO attendance VALUES (...)
  return { action: 'INSERT' }
}
```

**Validation Rules**:
- Employee must exist
- Date must be valid and not in future
- clock_in and clock_out must be valid times
- clock_out must be after clock_in

**Estimated Effort**: 4 hours

---

### 4️⃣ GET /api/integrations/leaves

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Fetch leave requests with optional filtering

**Request**:
```bash
curl -X GET "http://localhost:4000/api/integrations/leaves" \
  -H "x-api-key: your-api-key-here" \
  -H "Content-Type: application/json"
```

**Query Parameters**:
```
?status=pending&employee_id=1&start_date=2026-05-01
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "total": 5,
    "count": 2,
    "leaves": [
      {
        "id": 1,
        "employee_id": 1,
        "employee_name": "John Doe",
        "leave_type": "Cuti Tahunan",
        "start_date": "2026-06-01",
        "end_date": "2026-06-05",
        "total_days": 5,
        "reason": "Liburan keluarga",
        "status": "pending",
        "created_at": "2026-05-22T08:00:00Z"
      }
    ]
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Estimated Effort**: 3 hours

---

### 5️⃣ POST /api/integrations/daily-activities

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Log daily activities from external system

**Request**:
```bash
curl -X POST "http://localhost:4000/api/integrations/daily-activities" \
  -H "x-api-key: your-api-key-here" \
  -H "Content-Type: application/json" \
  -d '{
    "employee_id": 1,
    "date": "2026-05-22",
    "activity_name": "Project Development",
    "duration_minutes": 240,
    "notes": "Completed API integration"
  }'
```

**Response (201 CREATED)**:
```json
{
  "success": true,
  "code": 201,
  "message": "Daily activity recorded successfully",
  "data": {
    "id": 1,
    "employee_id": 1,
    "date": "2026-05-22",
    "activity_name": "Project Development",
    "duration_minutes": 240,
    "status": "pending"
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Estimated Effort**: 3 hours

---

## 💼 Kredit Berkas API Endpoints

### 1️⃣ POST /api/kredit-berkas

**Status**: ⚠️ SKELETON EXISTS (service + routes created, not integrated)

**What It Does**: Create new kredit berkas application

**Request**:
```bash
curl -X POST "http://localhost:4000/api/kredit-berkas" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json" \
  -d '{
    "nama_pengajuan": "PT ABC Jaya",
    "jumlah_pengajuan": 1000000000,
    "jenis_kredit": "Umum",
    "no_wa_nasabah": "+6281234567890",
    "email_nasabah": "nasabah@example.com",
    "catatan": "Pengajuan awal"
  }'
```

**Response (201 CREATED)**:
```json
{
  "success": true,
  "code": 201,
  "message": "Kredit berkas created successfully",
  "data": {
    "id": 1,
    "nomor_pengajuan": "KB-20260522-001",
    "nama_pengajuan": "PT ABC Jaya",
    "jumlah_pengajuan": 1000000000,
    "jenis_kredit": "Umum",
    "no_wa_nasabah": "+6281234567890",
    "email_nasabah": "nasabah@example.com",
    "current_stage": "penerimaan",
    "overall_status": "dalam_proses",
    "status_berkas": "belum_lengkap",
    "created_at": "2026-05-22T10:30:00Z"
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Validation Rules**:
- nama_pengajuan: required, max 255
- jumlah_pengajuan: required, numeric, > 0
- no_wa_nasabah: required, valid phone format
- email_nasabah: optional, valid email format

**WhatsApp Trigger**:
- ✅ Auto-send notification: "Pengajuan kredit Anda telah diterima. Nomor: {nomor_pengajuan}"
- ✅ Log in wa_notification_log with status='sent'

**Implementation Status**:
- [x] Service skeleton exists
- [ ] Controller implementation
- [ ] Database table creation
- [ ] WhatsApp trigger
- [ ] Full integration

**Estimated Effort to Complete**: 3 hours

---

### 2️⃣ GET /api/kredit-berkas

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: List all kredit berkas with pagination and filtering

**Request**:
```bash
curl -X GET "http://localhost:4000/api/kredit-berkas?page=1&limit=10&status=dalam_proses" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json"
```

**Query Parameters**:
```
?page=1&limit=10&status=dalam_proses&stage=delegasi_survey&search=PT
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "total": 50,
    "page": 1,
    "limit": 10,
    "total_pages": 5,
    "items": [
      {
        "id": 1,
        "nomor_pengajuan": "KB-20260522-001",
        "nama_pengajuan": "PT ABC Jaya",
        "jumlah_pengajuan": 1000000000,
        "current_stage": "delegasi_survey",
        "overall_status": "dalam_proses",
        "status_berkas": "lengkap",
        "created_at": "2026-05-22T10:30:00Z"
      }
    ]
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Estimated Effort**: 2 hours

---

### 3️⃣ GET /api/kredit-berkas/:id

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Get detailed information of a specific kredit berkas

**Request**:
```bash
curl -X GET "http://localhost:4000/api/kredit-berkas/1" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json"
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "id": 1,
    "nomor_pengajuan": "KB-20260522-001",
    "nama_pengajuan": "PT ABC Jaya",
    "jumlah_pengajuan": 1000000000,
    "jenis_kredit": "Umum",
    "no_wa_nasabah": "+6281234567890",
    "email_nasabah": "nasabah@example.com",
    "current_stage": "delegasi_survey",
    "overall_status": "dalam_proses",
    "status_berkas": "lengkap",
    "catatan": "...",
    "tracking_history": [
      {
        "stage": "penerimaan",
        "status_berkas": "lengkap",
        "catatan": "...",
        "received_at": "2026-05-22T10:30:00Z",
        "completed_at": "2026-05-22T11:00:00Z"
      }
    ],
    "created_at": "2026-05-22T10:30:00Z",
    "updated_at": "2026-05-22T12:00:00Z"
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Estimated Effort**: 2 hours

---

### 4️⃣ GET /api/kredit-berkas/pending

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Get all kredit berkas in pending state (waiting for action)

**Request**:
```bash
curl -X GET "http://localhost:4000/api/kredit-berkas/pending?stage=delegasi_survey" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json"
```

**Query Parameters**:
```
?stage=delegasi_survey&limit=20&offset=0
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "total": 15,
    "count": 15,
    "items": [
      {
        "id": 1,
        "nomor_pengajuan": "KB-20260522-001",
        "nama_pengajuan": "PT ABC Jaya",
        "current_stage": "delegasi_survey",
        "status_berkas": "belum_lengkap",
        "days_pending": 3,
        "created_at": "2026-05-22T10:30:00Z"
      }
    ]
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Estimated Effort**: 1 hour

---

### 5️⃣ GET /api/kredit-berkas/monitoring

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Get monitoring dashboard data (statistics, KPIs, stage distribution)

**Request**:
```bash
curl -X GET "http://localhost:4000/api/kredit-berkas/monitoring?date_from=2026-05-01&date_to=2026-05-31" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json"
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "summary": {
      "total_applications": 50,
      "in_process": 30,
      "completed": 15,
      "rejected": 5
    },
    "by_stage": {
      "penerimaan": 5,
      "slik": 8,
      "delegasi_survey": 12,
      "ots": 5,
      "komite_kredit": 4,
      "mak_agunan": 3,
      "approval_keputusan": 2,
      "admin_spk": 2,
      "pencairan": 1,
      "selesai": 1
    },
    "by_status": {
      "dalam_proses": 30,
      "lengkap": 15,
      "ditolak": 5
    },
    "approval_rate": 85.7,
    "average_processing_time_days": 12.5,
    "stage_bottleneck": {
      "stage": "ots",
      "pending_count": 12,
      "avg_days_pending": 8
    }
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Estimated Effort**: 4 hours

---

### 6️⃣ PUT /api/kredit-berkas/:id/process

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Process kredit berkas (move to next stage, update status, or reject)

**Request - Move to Next Stage**:
```bash
curl -X PUT "http://localhost:4000/api/kredit-berkas/1/process" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "next",
    "status_berkas": "lengkap",
    "catatan": "Berkas sudah lengkap, lanjut ke stage berikutnya"
  }'
```

**Request - Reject Application**:
```bash
curl -X PUT "http://localhost:4000/api/kredit-berkas/1/process" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "reject",
    "reason": "Dokumen tidak lengkap",
    "catatan": "Silakan submit kembali dengan dokumen lengkap"
  }'
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Kredit berkas processed successfully",
  "data": {
    "id": 1,
    "nomor_pengajuan": "KB-20260522-001",
    "previous_stage": "penerimaan",
    "current_stage": "slik",
    "overall_status": "dalam_proses",
    "status_berkas": "lengkap",
    "tracking": {
      "stage": "slik",
      "status_berkas": "lengkap",
      "catatan": "Berkas sudah lengkap, lanjut ke stage berikutnya",
      "received_at": "2026-05-22T14:00:00Z"
    }
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**WhatsApp Triggers**:
- When stage = delegasi_survey AND status = lengkap:
  - "Berkas Anda sedang dalam proses verifikasi delegasi. No: {nomor}"
- When stage = approval_keputusan AND status = lengkap:
  - "Berkas Anda sedang dalam proses approval keputusan. No: {nomor}"
- When rejected:
  - "Maaf, pengajuan Anda ditolak. Alasan: {reason}. Silakan hubungi kami."

**Stage Flow Validation**:
```
penerimaan
  ↓ (lengkap)
slik
  ↓ (lengkap)
delegasi_survey
  ↓ (lengkap)
ots
  ↓ (lengkap)
komite_kredit
  ↓ (lengkap)
mak_agunan
  ↓ (lengkap)
approval_keputusan
  ├─→ ditolak (REJECTION endpoint)
  └─→ (lengkap)
admin_spk
  ↓ (lengkap)
pencairan
  ↓ (lengkap)
selesai
```

**Estimated Effort**: 6 hours

---

### 7️⃣ GET /api/kredit-berkas/:id/wa-log

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Get WhatsApp notification history for specific kredit berkas

**Request**:
```bash
curl -X GET "http://localhost:4000/api/kredit-berkas/1/wa-log?limit=20" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json"
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "total": 3,
    "items": [
      {
        "id": 1,
        "berkas_id": 1,
        "no_wa": "+6281234567890",
        "trigger_stage": "penerimaan",
        "message_content": "Pengajuan kredit Anda telah diterima. Nomor: KB-20260522-001",
        "status": "sent",
        "retry_count": 0,
        "sent_at": "2026-05-22T10:35:00Z",
        "created_at": "2026-05-22T10:30:00Z"
      },
      {
        "id": 2,
        "berkas_id": 1,
        "no_wa": "+6281234567890",
        "trigger_stage": "delegasi_survey",
        "message_content": "Berkas Anda sedang dalam proses verifikasi delegasi. No: KB-20260522-001",
        "status": "sent",
        "retry_count": 0,
        "sent_at": "2026-05-23T08:00:00Z",
        "created_at": "2026-05-23T08:00:00Z"
      }
    ]
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Estimated Effort**: 1 hour

---

### 8️⃣ POST /api/kredit-berkas/wa-resend/:id

**Status**: ❌ NOT IMPLEMENTED

**What It Does**: Manually resend WhatsApp notification

**Request**:
```bash
curl -X POST "http://localhost:4000/api/kredit-berkas/wa-resend/1" \
  -H "Authorization: Bearer your-jwt-token" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Manual resend"
  }'
```

**Response (200 OK)**:
```json
{
  "success": true,
  "code": 200,
  "message": "WhatsApp notification resent successfully",
  "data": {
    "id": 1,
    "berkas_id": 1,
    "no_wa": "+6281234567890",
    "status": "sent",
    "retry_count": 1,
    "sent_at": "2026-05-22T15:00:00Z"
  },
  "timestamp": "2026-05-22T10:30:00Z"
}
```

**Error Responses**:
- Max retries exceeded
- Invalid notification ID
- Number not available

**Estimated Effort**: 2 hours

---

## 📋 Implementation Dependencies

### Critical Path (Must Do First):

1. **Database Schema** (Required for all)
   - All tables must exist
   - Estimated Effort: 2 hours
   - Blocks: Nothing - do first

2. **API Key Management** (Required for Integration API)
   - API Key table
   - API Key middleware
   - Estimated Effort: 4 hours
   - Blocks: Integration endpoints

3. **Integration API Service** (Pre-req for all integration endpoints)
   - integrationService.js
   - Estimated Effort: 4 hours
   - Blocks: All 5 integration endpoints

4. **Kredit Berkas Service** (Pre-req for all kredit endpoints)
   - kreditBerkasService.js
   - Estimated Effort: 8 hours
   - Blocks: All 8 kredit endpoints

5. **WhatsApp Notification Service** (Pre-req for wa-log endpoints)
   - waNotificationService.js
   - Estimated Effort: 4 hours
   - Blocks: WhatsApp-related endpoints

### Sequential Order (Recommended):

```
Week 1:
  Day 1: Database schema + API Key system
  Day 2-3: Integration API (Employees, Attendance, Leaves, Activities)
  
Week 2:
  Day 1-2: Kredit Berkas CRUD (Create, List, Detail, Pending)
  Day 3-4: Kredit Berkas Processing (Stage transitions, rejection)
  
Week 3:
  Day 1-2: WhatsApp Integration (Notifications, resend logic)
  Day 3-4: Monitoring + Advanced filtering
  
Week 4:
  Day 1-2: Testing
  Day 3-4: Deployment + Verification
```

---

## 🔄 Data Flow Diagrams

### External App Submits Kredit Berkas

```
External App
    ↓ POST /api/kredit-berkas (JWT token)
    ↓
Authentication Middleware (verify JWT)
    ↓
Validation (schema, rules)
    ↓
Create kredit_berkas record
    ↓
Create initial tracking record (penerimaan stage)
    ↓
Trigger WhatsApp notification
    ↓
Log notification to wa_notification_log
    ↓
Response 201 CREATED
```

### Integration API Syncs Employee Data

```
External System
    ↓ GET /api/integrations/employees (API Key in header)
    ↓
API Key Middleware (validate x-api-key)
    ↓
Rate Limiting Middleware (check limit)
    ↓
Query employees table with filters
    ↓
Log request to integration_logs
    ↓
Response 200 OK
    ↓
External System processes response
```

### Attendance Sync with Upsert

```
External System
    ↓ POST /api/integrations/attendance (API Key)
    ↓
Validation (employee exists, date valid)
    ↓
Check if record exists (employee_id + date)
    ├─→ Exists: UPDATE attendance
    │   └─→ Log as UPDATE action
    └─→ Not exists: INSERT attendance
        └─→ Log as INSERT action
    ↓
Return action type + record
    ↓
Log to integration_logs with success
```

---

## ✅ Verification Checklist

After implementing each endpoint, verify:

- [ ] Endpoint responds with correct HTTP status code
- [ ] Response format matches specification
- [ ] All required fields present in response
- [ ] Authentication working (400 for invalid, 401 for missing)
- [ ] Rate limiting working (429 when exceeded)
- [ ] Error handling working
- [ ] Database records created correctly
- [ ] Logging works
- [ ] WhatsApp notifications sent (if applicable)
- [ ] SQL injection prevented (parameterized queries)

---

## 📊 Endpoint Implementation Matrix

| # | Endpoint | Method | Auth | Status | Effort | Week | Notes |
|---|----------|--------|------|--------|--------|------|-------|
| 1 | /integrations/employees | GET | API Key | ❌ | 4h | 1 | Requires DB |
| 2 | /integrations/attendance | GET | API Key | ❌ | 4h | 1 | Requires DB |
| 3 | /integrations/attendance | POST | API Key | ❌ | 4h | 1 | Upsert logic |
| 4 | /integrations/leaves | GET | API Key | ❌ | 3h | 1 | Requires DB |
| 5 | /integrations/daily-activities | POST | API Key | ❌ | 3h | 1 | Requires DB |
| 6 | /kredit-berkas | POST | JWT | ⚠️ | 3h | 2 | Skeleton exists |
| 7 | /kredit-berkas | GET | JWT | ❌ | 2h | 2 | List + Filter |
| 8 | /kredit-berkas/:id | GET | JWT | ❌ | 2h | 2 | Detail view |
| 9 | /kredit-berkas/pending | GET | JWT | ❌ | 1h | 2 | Filter query |
| 10 | /kredit-berkas/monitoring | GET | JWT | ❌ | 4h | 2 | Analytics |
| 11 | /kredit-berkas/:id/process | PUT | JWT | ❌ | 6h | 3 | Workflow engine |
| 12 | /kredit-berkas/:id/wa-log | GET | JWT | ❌ | 1h | 3 | Query logs |
| 13 | /kredit-berkas/wa-resend/:id | POST | JWT | ❌ | 2h | 3 | Retry logic |

**Total Effort**: ~52 hours  
**Total Timeline**: 4-5 weeks with single developer

---

## 🚀 Next Action

1. Start with Phase 1: Database schema + API Key system
2. Execute migrations
3. Create API Key management endpoints
4. Test API Key middleware
5. Then proceed to Integration API endpoints

---

**Version**: 1.0  
**Last Updated**: 2026-05-22

