# 🚀 Dokumentasi API: Base URL & Format Kirim Pesan

> Dokumentasi resmi untuk mengirim pesan melalui API Gateway WhatsApp Dashboard  
> **Last Updated**: 2026-07-25

---

## 📌 Base URL

| Environment | Base URL | Port | Contoh Akses |
|---|---|---|---|
| **Local Development** | `http://localhost:4000` | 4000 | Langsung dari browser/Postman |
| **Production** | `https://api.bprbaperabatang.com` | 443 | Via internet/public |

### Full API Base Path

```
{base_url}/api
```

---

## 🔐 Autentikasi

Semua endpoint membutuhkan **JWT Bearer Token**.

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Cara Mendapatkan JWT Token

**1. Login sebagai user terdaftar**

```bash
curl -X POST http://localhost:4000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@test.com",
    "password": "admin123"
  }'
```

**Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**2. Gunakan `token` tersebut di header `Authorization` untuk semua request berikutnya.**

---

## 📤 Endpoint Kirim Pesan

### Endpoint 1: Kirim Pesan Tunggal

```
POST {base_url}/api/:connectionId/send-message
```

#### Path Parameter

| Parameter | Tipe | Deskripsi |
|---|---|---|
| `connectionId` | string | ID session WhatsApp yang aktif |

#### Request Body (JSON)

```json
{
  "number": "081234567890",
  "message": "Halo, ini pesan tes dari API Gateway"
}
```

#### Field Descriptions

| Field | Tipe | Required | Deskripsi |
|---|---|---|---|
| `number` | string | Ya | Nomor WhatsApp tujuan (format: 08xx, 62xx, atau +62xx) |
| `message` | string | Ya | Isi pesan teks |
| `file` | string | Tidak | Base64 encoded file atau URL file (opsional) |

#### Contoh Request (cURL)

```bash
curl -X POST http://localhost:4000/api/gw-prod-01/send-message \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{
    "number": "081234567890",
    "message": "Halo, pengajuan kredit Anda telah diterima."
  }'
```

#### Success Response (200 OK)

```json
{
  "status": "success",
  "message": "Message sent to 081234567890 via gw-prod-01"
}
```

#### Error Response (400 Bad Request)

```json
{
  "status": "error",
  "message": "Valid `connectionId`, `number`, and `message` (or file) are required."
}
```

#### Error Response (500 Internal Server Error)

```json
{
  "status": "error",
  "message": "Failed to send message."
}
```

#### Error Response (401 Unauthorized)

```json
{
  "msg": "Authentication token is required"
}
```

### Endpoint 2: Kirim Broadcast (Multiple Recipients)

```
POST {base_url}/api/:connectionId/broadcast-message
```

#### Format A: Dengan array numbers

```json
{
  "numbers": ["081234567890", "089876543210"],
  "message": "Halo, ini broadcast pesan untuk semua nasabah.",
  "delay": 2
}
```

#### Format B: Dengan array messages (personalized)

```json
{
  "messages": [
    {"to": "081234567890", "text": "Halo Bapak Suryanto, pengajuan Anda disetujui."},
    {"to": "089876543210", "text": "Halo Ibu Siti, berkas Anda sedang diverifikasi."}
  ],
  "delay": 2
}
```

#### Field Descriptions

| Field | Tipe | Required | Deskripsi |
|---|---|---|---|
| `numbers` | string[] | Tidak* | Array nomor tujuan |
| `messages` | array | Tidak* | Array pesan personal dengan `to` dan `text` |
| `message` | string | Tidak* | Isi pesan (untuk format A) |
| `delay` | number | Tidak | Jeda antar pengiriman dalam detik (default: 0) |

> **Catatan:** Kirim salah satu antara `numbers` + `message` ATAU `messages`.

#### Contoh Request (cURL) — Format A

```bash
curl -X POST http://localhost:4000/api/gw-prod-01/broadcast-message \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{
    "numbers": ["081234567890", "089876543210"],
    "message": "Halo, pengajuan kredit Anda telah diterima.",
    "delay": 2
  }'
```

#### Success Response (200 OK)

```json
{
  "status": "success",
  "message": "Broadcast started."
}
```

#### Success Response (202 Accepted — pending approval)

```json
{
  "status": "pending_approval",
  "message": "Broadcast submitted for approval.",
  "data": {
    "id": 1,
    "actionType": "broadcast_message",
    "status": "pending"
  }
}
```

---

## ⚙️ Prasyarat: Connection ID

Sebelum mengirim pesan, pastikan ada **WhatsApp session (connection)** yang aktif.

### 1. Cek Daftar Connection Aktif

```bash
curl -X GET http://localhost:4000/api/connections \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

#### Response Example

```json
[
  {
    "id": "gw-prod-01",
    "status": "connected",
    "phoneNumber": "6281234567890",
    "qr": null,
    "lastConnected": "2026-07-25T08:00:00Z"
  }
]
```

Gunakan nilai `id` sebagai `connectionId` di path endpoint.

### 2. Start Connection Baru (jika belum ada)

```bash
curl -X POST http://localhost:4000/api/connections/start \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{
    "connectionId": "gw-prod-01"
  }'
```

> Setelah start, scan QR code yang muncul di response untuk mengautentikasi WhatsApp.

---

## 📋 Format Nomor Telepon

Nomor harus sesuai format berikut:

| Format | Contoh | Valid |
|---|---|---|
| Indonesia (08xx) | `081234567890` | ✅ |
| Indonesia (62xx) | `6281234567890` | ✅ |
| Indonesia (+62xx) | `+6281234567890` | ✅ |
| Internasional | `1234567890` | ⚠️ Bergantung provider |

**Regex Validasi:**
```
/^(\+?62|0)8[0-9]{7,11}$/
```

---

## 🔄 External App Integration Gateway

> ⚠️ **Status: BELUM DIMOUNT DI SERVER**

Route file `server/routes/external-integration.routes.ts` sudah dibuat tetapi belum terpasang di `server/index.js`. 

### Endpoint yang Akan Tersedia (Setelah Mount)

| Method | Endpoint | Deskripsi |
|---|---|---|
| `POST` | `/api/v1/external/kredit/submit` | Submit pengajuan kredit dari external app |
| `GET` | `/api/v1/external/kredit/:berkasId/status` | Cek status pengajuan kredit |
| `PUT` | `/api/v1/external/kredit/:berkasId/status` | Update status kredit |
| `POST` | `/api/v1/external/health` | Health check |
| `POST` | `/api/v1/webhooks/external-app` | Webhook receiver |

### Outbound Base URL (External App Target)

Konfigurasi di `server/config/external-integration.config.ts`:

| Variable | Nilai Default | Deskripsi |
|---|---|---|
| `EXTERNAL_APP_BASE_URL` | `https://api.externalapp.com` | Base URL sistem external |
| `EXTERNAL_APP_AUTH_TYPE` | `bearer` | Jenis auth (`bearer` / `api-key`) |
| `EXTERNAL_APP_API_KEY` | *(kosong)* | API key untuk auth ke external app |

---

## 🧪 Testing Checklist

- [ ] Login berhasil mendapatkan JWT token
- [ ] Ada minimal 1 connection aktif (`status: connected`)
- [ ] Request ke `/api/:connectionId/send-message` return 200
- [ ] Nomor tujuan dalam format valid (08xx/62xx/+62xx)
- [ ] Body request mengandung `number` dan `message`
- [ ] Token belum expired (default: 8 jam)

---

## ❌ Error Codes Umum

| HTTP Status | Response Message | Penyebab |
|---|---|---|
| `401` | `Authentication token is required` | Header `Authorization` tidak ada |
| `401` | `Token is not valid or has expired` | Token salah atau expired |
| `400` | `Valid \`connectionId\`, \`number\`, and \`message\` are required.` | Field yang dibutuhkan kosong |
| `500` | `Failed to send message.` | Connection tidak aktif / error internal |
| `404` | `Cannot POST/GET ...` | Route belum di-mount atau path salah |

---

## 📞 Support

Untuk pertanyaan lebih lanjut, silakan hubungi tim technical support ataucek log server untuk detail error.
