# API Specification — Portal SDM v3 (External Application)

> Dokumen ini ditujukan untuk developer aplikasi eksternal yang ingin berintegrasi dengan Portal SDM v3.
>
> **Versi:** 1.0  
> **Terakhir diperbarui:** 22 Mei 2026

---

## Daftar Isi

1. [Base URL](#1-base-url)
2. [Authentication](#2-authentication)
3. [Endpoint — Integration API (API Key)](#3-endpoint--integration-api-api-key)
4. [Endpoint — Kredit Berkas (JWT)](#4-endpoint--kredit-berkas-jwt)
5. [Error Codes](#5-error-codes)
6. [Rate Limits](#6-rate-limits)
7. [Panduan Umum](#7-panduan-umum)

---

## 1. Base URL

| Environment | URL |
|-------------|-----|
| **Development** | `http://localhost:3333/api` |
| **Docker (host)** | `http://<server-ip>:3334/api` |
| **Production** | `https://<domain>/api` |

Semua endpoint di bawah menggunakan prefix `/api`.  
Contoh: `GET /api/integrations/employees`

---

## 2. Authentication

Portal SDM v3 menyediakan **dua metode autentikasi** tergantung jenis endpoint:

### 2.1 API Key (untuk Integration Endpoints)

Digunakan untuk komunikasi **Machine-to-Machine (M2M)** antar sistem.

| Header | Nilai |
|--------|-------|
| `x-api-key` | `<your_api_key>` |

**Cara mendapatkan API Key:**

1. Admin Portal SDM membuat record di tabel `api_keys` dengan key yang sudah di-hash (bcrypt).
2. API Key plaintext diberikan ke developer aplikasi eksternal secara aman (out-of-band).
3. Setiap request, key dikirim melalui header `x-api-key`.

**Contoh Request:**

```http
GET /api/integrations/employees HTTP/1.1
Host: your-server:3334
x-api-key: sk_live_abc123xyz789
Content-Type: application/json
```

> ⚠️ **Jangan pernah menyimpan API Key di source code atau repository publik.**

### 2.2 JWT Bearer Token (untuk Kredit Berkas Endpoints)

Digunakan untuk endpoint yang membutuhkan konteks user login.

| Header | Nilai |
|--------|-------|
| `Authorization` | `Bearer <jwt_token>` |

**Cara mendapatkan JWT Token:**

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "user@company.com",
  "password": "password123"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "usr-001",
      "name": "Admin CS",
      "role": "admin"
    }
  }
}
```

---

## 3. Endpoint — Integration API (API Key)

Semua endpoint di bawah menggunakan autentikasi **API Key** via header `x-api-key`.
Semua request dicatat di tabel `integration_logs` untuk audit.

---

### 3.1 `GET /api/integrations/employees`

Mengambil daftar pegawai aktif.

**Request:**

```http
GET /api/integrations/employees HTTP/1.1
x-api-key: sk_live_abc123xyz789
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": [
    {
      "external_id": "emp-001",
      "nip": "19900101001",
      "name": "Budi Santoso",
      "gender": "Laki-laki",
      "email": "budi@company.com",
      "phone_number": "081234567890",
      "position": "Analis Kredit",
      "department": "Kredit",
      "employment_status": "aktif",
      "join_date": "2020-01-15"
    }
  ],
  "meta": {
    "total": 1,
    "timestamp": "2026-05-22T08:00:00.000Z"
  }
}
```

---

### 3.2 `GET /api/integrations/attendance`

Mengambil daftar data absensi.

**Query Parameters:**

| Parameter | Tipe | Wajib | Keterangan |
|-----------|------|-------|------------|
| `startDate` | `string` (YYYY-MM-DD) | Tidak | Filter tanggal mulai |
| `endDate` | `string` (YYYY-MM-DD) | Tidak | Filter tanggal akhir |
| `employeeId` | `string` | Tidak | Filter berdasarkan ID pegawai |

**Request:**

```http
GET /api/integrations/attendance?startDate=2026-05-01&endDate=2026-05-22 HTTP/1.1
x-api-key: sk_live_abc123xyz789
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": [
    {
      "attendance_id": "att-1716000000",
      "employee_external_id": "emp-001",
      "nip": "19900101001",
      "date": "2026-05-22",
      "clock_in": "08:00",
      "clock_out": "17:00",
      "attendance_status": "hadir",
      "work_duration": 540,
      "notes": null
    }
  ],
  "meta": {
    "total": 1,
    "timestamp": "2026-05-22T08:00:00.000Z",
    "params": {
      "startDate": "2026-05-01",
      "endDate": "2026-05-22"
    }
  }
}
```

---

### 3.3 `GET /api/integrations/leaves`

Mengambil daftar pengajuan cuti.

**Query Parameters:**

| Parameter | Tipe | Wajib | Keterangan |
|-----------|------|-------|------------|
| `startDate` | `string` (YYYY-MM-DD) | Tidak | Filter tanggal mulai cuti |
| `endDate` | `string` (YYYY-MM-DD) | Tidak | Filter tanggal akhir cuti |
| `employeeId` | `string` | Tidak | Filter berdasarkan ID pegawai |
| `status` | `string` | Tidak | Filter status: `pending`, `disetujui`, `ditolak` |

**Request:**

```http
GET /api/integrations/leaves?status=disetujui HTTP/1.1
x-api-key: sk_live_abc123xyz789
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": [
    {
      "leave_id": "lv-001",
      "employee_external_id": "emp-001",
      "nip": "19900101001",
      "leave_type": "Cuti Tahunan",
      "start_date": "2026-06-01",
      "end_date": "2026-06-03",
      "total_days": 3,
      "reason": "Keperluan keluarga",
      "leave_status": "disetujui",
      "created_at": "2026-05-20T10:30:00.000Z"
    }
  ],
  "meta": {
    "total": 1,
    "timestamp": "2026-05-22T08:00:00.000Z",
    "params": {
      "status": "disetujui"
    }
  }
}
```

---

### 3.4 `POST /api/integrations/attendance`

Mengirim/menyinkronkan data absensi dari sistem eksternal (Inbound).
Jika data absensi untuk pegawai + tanggal sudah ada, akan di-**update**.

**Request Body:**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `nip` | `string` | ✅ | NIP pegawai |
| `date` | `string` (YYYY-MM-DD) | ✅ | Tanggal absensi |
| `clock_in` | `string` (HH:mm) | ✅ | Jam masuk |
| `clock_out` | `string` (HH:mm) | Tidak | Jam keluar |
| `status` | `string` | Tidak | Default: `hadir` |
| `notes` | `string` | Tidak | Catatan tambahan |

**Request:**

```http
POST /api/integrations/attendance HTTP/1.1
x-api-key: sk_live_abc123xyz789
Content-Type: application/json

{
  "nip": "19900101001",
  "date": "2026-05-22",
  "clock_in": "08:05",
  "clock_out": "17:10",
  "status": "hadir",
  "notes": "via Mesin Fingerprint"
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Attendance record successfully processed (INSERT)",
  "data": {
    "action": "INSERT",
    "employeeName": "Budi Santoso",
    "date": "2026-05-22"
  }
}
```

**Response (jika NIP sudah ada sebelumnya di tanggal yang sama):**

```json
{
  "success": true,
  "message": "Attendance record successfully processed (UPDATE)",
  "data": {
    "action": "UPDATE",
    "employeeName": "Budi Santoso",
    "date": "2026-05-22"
  }
}
```

---

### 3.5 `POST /api/integrations/daily-activities`

Mengirim log aktivitas harian dari sistem eksternal (Inbound).
Jika master activity belum ada, akan dibuat otomatis.

**Request Body:**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `nip` | `string` | ✅ | NIP pegawai |
| `date` | `string` (YYYY-MM-DD) | ✅ | Tanggal aktivitas |
| `activity_name` | `string` | ✅ | Nama aktivitas |
| `duration_minutes` | `number` | ✅ | Durasi dalam menit |
| `notes` | `string` | Tidak | Catatan tambahan |

**Request:**

```http
POST /api/integrations/daily-activities HTTP/1.1
x-api-key: sk_live_abc123xyz789
Content-Type: application/json

{
  "nip": "19900101001",
  "date": "2026-05-22",
  "activity_name": "Kunjungan Nasabah",
  "duration_minutes": 60,
  "notes": "Kunjungan ke nasabah potensial area Sleman"
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Daily activity log successfully processed",
  "data": {
    "log_id": 42,
    "activityName": "Kunjungan Nasabah",
    "status": "pending"
  }
}
```

> **Catatan:** Log aktivitas masuk dengan status `pending` dan harus di-approve oleh atasan melalui Portal SDM.

---

## 4. Endpoint — Kredit Berkas (JWT)

Endpoint untuk pengelolaan berkas pengajuan kredit. Membutuhkan autentikasi **JWT Bearer Token**.  
Notifikasi WhatsApp ke nasabah dikirim otomatis saat tahap kritis diproses.

---

### 4.1 `POST /api/kredit-berkas`

Membuat berkas pengajuan kredit baru. Otomatis mengirim notifikasi WA ke nasabah.

**Request Body:**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `nama_pengajuan` | `string` | ✅ | Nama debitur / nasabah |
| `jumlah_pengajuan` | `number` | Tidak | Nominal kredit (Rp) |
| `jenis_kredit` | `string` | Tidak | Default: `Umum` |
| `no_wa_nasabah` | `string` | ✅ | Nomor WhatsApp nasabah (min 10 digit) |
| `status_berkas` | `string` | ✅ | `lengkap` atau `belum_lengkap` |
| `catatan` | `string` | Tidak | Catatan tambahan |

**Request:**

```http
POST /api/kredit-berkas HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
Content-Type: application/json

{
  "nama_pengajuan": "Ahmad Subari",
  "jumlah_pengajuan": 50000000,
  "jenis_kredit": "Kredit Umum",
  "no_wa_nasabah": "081234567890",
  "status_berkas": "lengkap",
  "catatan": "Berkas lengkap, siap proses"
}
```

**Response `201 Created`:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "nomor_pengajuan": "KRD-20260522-001",
    "nama_pengajuan": "Ahmad Subari",
    "jumlah_pengajuan": 50000000,
    "jenis_kredit": "Kredit Umum",
    "no_wa_nasabah": "081234567890",
    "current_stage": "penerimaan",
    "overall_status": "dalam_proses",
    "created_by": "emp-001",
    "created_at": "2026-05-22T08:00:00.000Z",
    "tracking": [
      {
        "id": 1,
        "stage": "penerimaan",
        "employee_name": "Admin CS",
        "status_berkas": "lengkap"
      }
    ]
  }
}
```

> 📱 **WA Notification terkirim otomatis:** "Berkas pengajuan kredit Anda telah diterima..."

---

### 4.2 `GET /api/kredit-berkas`

Mengambil semua berkas pengajuan kredit.

**Query Parameters:**

| Parameter | Tipe | Wajib | Keterangan |
|-----------|------|-------|------------|
| `current_stage` | `string` | Tidak | Filter tahap: `penerimaan`, `slik`, `delegasi_survey`, `ots`, `komite_kredit`, `mak_agunan`, `approval_keputusan`, `admin_spk`, `pencairan`, `selesai` |
| `overall_status` | `string` | Tidak | `dalam_proses`, `lengkap`, `ditolak`, `dicairkan` |
| `employee_id` | `string` | Tidak | Filter berdasarkan CS pembuat |
| `start_date` | `string` | Tidak | Filter tanggal mulai (YYYY-MM-DD) |
| `end_date` | `string` | Tidak | Filter tanggal akhir (YYYY-MM-DD) |

**Request:**

```http
GET /api/kredit-berkas?overall_status=dalam_proses HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "nomor_pengajuan": "KRD-20260522-001",
      "nama_pengajuan": "Ahmad Subari",
      "jumlah_pengajuan": 50000000,
      "jenis_kredit": "Kredit Umum",
      "no_wa_nasabah": "081234567890",
      "current_stage": "slik",
      "overall_status": "dalam_proses",
      "created_at": "2026-05-22T08:00:00.000Z"
    }
  ]
}
```

---

### 4.3 `GET /api/kredit-berkas/:id`

Mengambil detail satu berkas pengajuan beserta riwayat tracking.

**Request:**

```http
GET /api/kredit-berkas/1 HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "nomor_pengajuan": "KRD-20260522-001",
    "nama_pengajuan": "Ahmad Subari",
    "jumlah_pengajuan": 50000000,
    "jenis_kredit": "Kredit Umum",
    "no_wa_nasabah": "081234567890",
    "current_stage": "delegasi_survey",
    "overall_status": "dalam_proses",
    "tracking": [
      {
        "id": 1,
        "stage": "penerimaan",
        "employee_name": "Admin CS",
        "status_berkas": "lengkap",
        "received_at": "2026-05-22T08:00:00.000Z",
        "completed_at": "2026-05-22T08:05:00.000Z"
      },
      {
        "id": 2,
        "stage": "slik",
        "employee_name": "Arrya Tegar Pradipta",
        "status_berkas": "lengkap",
        "received_at": "2026-05-22T08:05:00.000Z",
        "completed_at": "2026-05-22T09:00:00.000Z"
      },
      {
        "id": 3,
        "stage": "delegasi_survey",
        "employee_name": "PENDING",
        "status_berkas": "belum_lengkap",
        "received_at": "2026-05-22T09:00:00.000Z",
        "completed_at": null
      }
    ]
  }
}
```

---

### 4.4 `GET /api/kredit-berkas/pending`

Mengambil daftar berkas yang menunggu diproses untuk user saat ini.

**Query Parameters:**

| Parameter | Tipe | Wajib | Keterangan |
|-----------|------|-------|------------|
| `employee_id` | `string` | Tidak | Override employee ID (default: dari JWT) |

**Request:**

```http
GET /api/kredit-berkas/pending HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

---

### 4.5 `GET /api/kredit-berkas/monitoring`

Mengambil semua berkas untuk tampilan monitoring.

**Request:**

```http
GET /api/kredit-berkas/monitoring HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

---

### 4.6 `PUT /api/kredit-berkas/:id/process`

Memproses berkas ke tahap selanjutnya. Mengirim notifikasi WA otomatis pada tahap kritis.

**Request Body:**

| Field | Tipe | Wajib | Keterangan |
|-------|------|-------|------------|
| `status_berkas` | `string` | ✅ | `lengkap`, `belum_lengkap`, atau `ditolak` |
| `catatan` | `string` | Tidak | Catatan proses |
| `assigned_employee_id` | `string` | Kondisional | **Wajib** jika stage = `delegasi_survey` & status = `lengkap` |

**Trigger Notifikasi WA Otomatis:**

| Kondisi | Notifikasi |
|---------|------------|
| Stage `delegasi_survey` → lengkap | 📱 "Pengajuan sedang dalam tahap survey lapangan..." |
| Stage `approval_keputusan` → lengkap | 📱 "Selamat! Pengajuan kredit Anda telah DISETUJUI..." |
| Stage `komite_kredit` / `approval_keputusan` → ditolak | 📱 "Mohon maaf, pengajuan belum dapat disetujui..." |

**Request (Approval):**

```http
PUT /api/kredit-berkas/1/process HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
Content-Type: application/json

{
  "status_berkas": "lengkap",
  "catatan": "Disetujui oleh KABID Kredit"
}
```

**Request (Delegasi Survey):**

```http
PUT /api/kredit-berkas/1/process HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
Content-Type: application/json

{
  "status_berkas": "lengkap",
  "catatan": "Delegasi ke marketing area selatan",
  "assigned_employee_id": "emp-005"
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": {
    "id": 1,
    "nomor_pengajuan": "KRD-20260522-001",
    "current_stage": "admin_spk",
    "overall_status": "dalam_proses",
    "tracking": [ "..." ]
  }
}
```

---

### 4.7 `GET /api/kredit-berkas/:id/wa-log`

Mengambil riwayat pengiriman notifikasi WhatsApp untuk suatu berkas.

**Request:**

```http
GET /api/kredit-berkas/1/wa-log HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Response `200 OK`:**

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "berkas_id": 1,
      "no_wa": "081234567890",
      "nama_nasabah": "Ahmad Subari",
      "trigger_stage": "penerimaan",
      "message_content": "Yth. Bpk/Ibu Ahmad Subari, berkas pengajuan kredit Anda...",
      "status": "sent",
      "provider_response": "{\"mock\":true,\"phone\":\"6281234567890\"}",
      "retry_count": 0,
      "error_message": null,
      "sent_at": "2026-05-22T08:00:01.000Z",
      "created_at": "2026-05-22T08:00:00.000Z"
    },
    {
      "id": 2,
      "berkas_id": 1,
      "no_wa": "081234567890",
      "nama_nasabah": "Ahmad Subari",
      "trigger_stage": "delegasi_survey",
      "message_content": "Yth. Bpk/Ibu Ahmad Subari, pengajuan kredit Anda sedang...",
      "status": "sent",
      "retry_count": 0,
      "sent_at": "2026-05-22T09:15:00.000Z",
      "created_at": "2026-05-22T09:15:00.000Z"
    }
  ]
}
```

---

### 4.8 `POST /api/kredit-berkas/wa-resend/:logId`

Mengirim ulang notifikasi WA yang gagal.

**Request:**

```http
POST /api/kredit-berkas/wa-resend/3 HTTP/1.1
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Response `200 OK` (berhasil):**

```json
{
  "success": true,
  "message": "Notifikasi berhasil dikirim ulang"
}
```

**Response `200 OK` (sudah terkirim sebelumnya):**

```json
{
  "success": false,
  "message": "Notifikasi ini sudah terkirim sebelumnya"
}
```

---

## 5. Error Codes

### HTTP Status Codes

| Code | Arti | Keterangan |
|------|------|------------|
| `200` | OK | Request berhasil diproses |
| `201` | Created | Data baru berhasil dibuat |
| `400` | Bad Request | Validasi gagal — cek field wajib / format |
| `401` | Unauthorized | API Key / JWT Token tidak diberikan |
| `403` | Forbidden | API Key tidak valid atau sudah nonaktif |
| `404` | Not Found | Resource tidak ditemukan (ID/NIP salah) |
| `500` | Internal Server Error | Kesalahan internal server |

### Format Response Error

Semua error mengikuti format standar:

```json
{
  "success": false,
  "message": "Pesan error yang dapat dibaca manusia"
}
```

**Contoh validasi error (400):**

```json
{
  "success": false,
  "message": "Nomor WhatsApp nasabah wajib diisi (min 10 digit)"
}
```

**Contoh auth error (401):**

```json
{
  "success": false,
  "message": "Unauthorized: Missing x-api-key header"
}
```

**Contoh forbidden (403):**

```json
{
  "success": false,
  "message": "Forbidden: Invalid API Key"
}
```

**Contoh not found (404):**

```json
{
  "success": false,
  "message": "Pegawai aktif dengan NIP 99999 tidak ditemukan."
}
```

---

## 6. Rate Limits

| Kategori | Limit | Catatan |
|----------|-------|---------|
| **Integration API** (API Key) | **60 requests/menit** per API Key | Semua request di-log ke `integration_logs` |
| **Kredit Berkas API** (JWT) | **120 requests/menit** per user | Disesuaikan dengan kebutuhan operasional |
| **WA Resend** | **10 requests/menit** per user | Mencegah spam ke nomor nasabah |

### Perilaku saat limit terlampaui:

```json
HTTP/1.1 429 Too Many Requests

{
  "success": false,
  "message": "Rate limit exceeded. Silakan coba lagi nanti."
}
```

> **Catatan:** Rate limit belum diterapkan secara eksplisit di codebase saat ini. Nilai di atas adalah rekomendasi desain. Implementasi rate limiter (misal `express-rate-limit`) perlu ditambahkan sebelum production release.

---

## 7. Panduan Umum

### 7.1 Content-Type

Semua request body menggunakan `application/json`:

```http
Content-Type: application/json
```

### 7.2 Format Tanggal

| Tipe | Format | Contoh |
|------|--------|--------|
| Tanggal | `YYYY-MM-DD` | `2026-05-22` |
| Datetime | ISO 8601 | `2026-05-22T08:00:00.000Z` |
| Jam | `HH:mm` | `08:05` |

### 7.3 Format Nomor Telepon

Nomor WhatsApp dapat dikirim dalam format berikut (otomatis dikonversi oleh server):

| Format Input | Konversi Internal |
|-------------|-------------------|
| `081234567890` | `6281234567890` |
| `+6281234567890` | `6281234567890` |
| `6281234567890` | `6281234567890` |
| `81234567890` | `6281234567890` |

### 7.4 Alur Tahap Kredit (Stage Flow)

```
penerimaan → slik → delegasi_survey → ots → komite_kredit
    → mak_agunan → approval_keputusan → admin_spk → pencairan → selesai
```

**Branching:**
- Ditolak di `komite_kredit` / `approval_keputusan` → kembali ke `ditolak_cs` → `slik` (re-entry)
- Ditolak di stage lain → `overall_status = ditolak` (terminal)

### 7.5 Notifikasi WA — Tahap Trigger

| # | Trigger Event | Stage Condition | Pesan |
|---|--------------|-----------------|-------|
| 1 | Penerimaan berkas | `POST /kredit-berkas` (create) | Berkas diterima |
| 2 | Delegasi survey | `delegasi_survey` → `lengkap` | Survey dimulai |
| 3 | Kredit disetujui | `approval_keputusan` → `lengkap` | Kredit DISETUJUI |
| 4 | Kredit ditolak | `komite_kredit`/`approval_keputusan` → `ditolak` | Kredit ditolak |

### 7.6 Logging & Audit

- **Integration API**: Semua request tercatat di tabel `integration_logs` (endpoint, method, status, response time).
- **WA Notifications**: Semua pengiriman tercatat di tabel `wa_notification_log` (status, pesan, retry count, response provider).

### 7.7 Keamanan

- API Key di-hash dengan **bcrypt** dan disimpan di tabel `api_keys`. Plaintext tidak pernah disimpan di server.
- JWT Token memiliki masa berlaku (expiry). Gunakan endpoint `/api/auth/login` untuk mendapatkan token baru setelah kadaluarsa.
- Semua endpoint menggunakan HTTPS di production.
- Nomor WA nasabah disimpan di database dan **tidak di-expose** ke endpoint publik.
