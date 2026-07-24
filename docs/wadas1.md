# Rencana Pengembangan: Notifikasi WhatsApp untuk Berkas Pengajuan Kredit

## Latar Belakang

Saat ini modul `kredit-berkas` sudah memiliki pipeline 9 tahap (`penerimaan` → `selesai`), namun belum ada mekanisme notifikasi ke nasabah/debitur. User membutuhkan notifikasi otomatis via WhatsApp ke nasabah pada 3 titik kritis dalam alur kredit:

1. **Penerimaan Berkas** — CS menerima berkas pengajuan
2. **Delegasi Survey** — Berkas masuk tahap delegasi survey ke petugas
3. **Approval (Keputusan Final)** — Kredit disetujui oleh KABID

## User Review Required

> [!IMPORTANT]
> **Belum ada data nomor HP/WhatsApp nasabah di tabel `kredit_berkas`.** Tabel saat ini hanya menyimpan `nama_pengajuan` (nama debitur). Diperlukan penambahan kolom `no_wa_nasabah` di database untuk menyimpan nomor WhatsApp tujuan notifikasi.

> [!IMPORTANT]
> **Belum ada integrasi WhatsApp API di codebase saat ini.** Implementasi ini memerlukan koneksi ke WhatsApp API provider. Beberapa opsi yang tersedia:
> - **Fonnte** — Provider lokal Indonesia, murah & populer untuk WA API (cocok untuk BPR/Koperasi)
> - **Wablas** — Alternatif lokal serupa
> - **WhatsApp Cloud API (Meta)** — Resmi tapi perlu verifikasi bisnis
> - **Custom WhatsApp Gateway** — Jika sudah punya gateway internal
>
> Rencana ini menggunakan arsitektur **adapter pattern** agar provider bisa diganti tanpa mengubah logic bisnis.

> [!WARNING]
> **Rate limiting & retry**: WhatsApp API provider umumnya memiliki rate limit. Implementasi harus menyertakan mekanisme retry dan logging agar notifikasi yang gagal bisa di-track dan dikirim ulang.

## Open Questions

> [!IMPORTANT]
> 1. **WhatsApp API Provider**: Provider mana yang akan digunakan? (Fonnte / Wablas / Meta Cloud API / Custom Gateway). Ini menentukan format API key, endpoint, dan template pesan yang dipakai.

> [!IMPORTANT]
> 2. **Format nomor WA**: Apakah nomor WA nasabah wajib diisi saat membuat berkas baru (required) atau opsional? Rekomendasi: **wajib** agar notifikasi bisa terkirim.

> [!NOTE]
> 3. **Template pesan**: Apakah ada template pesan spesifik yang diinginkan, atau cukup menggunakan template standar berikut?
>    - *Penerimaan*: "Yth. Bpk/Ibu {nama}, berkas pengajuan kredit Anda dengan nomor {nomor} telah diterima. Kami akan memproses pengajuan Anda. Terima kasih."
>    - *Delegasi Survey*: "Yth. Bpk/Ibu {nama}, pengajuan kredit Anda ({nomor}) sedang dalam tahap survey lapangan. Petugas kami akan menghubungi Anda. Terima kasih."
>    - *Approval*: "Yth. Bpk/Ibu {nama}, Selamat! Pengajuan kredit Anda ({nomor}) sebesar Rp {jumlah} telah DISETUJUI. Silakan hubungi kantor kami untuk proses selanjutnya. Terima kasih."

> [!NOTE]
> 4. **Notifikasi penolakan**: Apakah perlu juga kirim notifikasi WA ketika kredit **ditolak**?

## Proposed Changes

### Komponen 1: Database Migration — Skema Nasabah & Log WA

#### [NEW] [20260522_add_wa_kredit_berkas.sql](file:///opt/portal-sdmv3/apps/backend/db/migrations/20260522_add_wa_kredit_berkas.sql)

Migrasi database untuk:
- Menambahkan kolom `no_wa_nasabah` di tabel `kredit_berkas`
- Membuat tabel `wa_notification_log` untuk mencatat semua pengiriman notifikasi WA (audit trail)

```sql
-- Tambah kolom nomor WA nasabah
ALTER TABLE kredit_berkas ADD COLUMN no_wa_nasabah TEXT;

-- Log pengiriman notifikasi WA
CREATE TABLE IF NOT EXISTS wa_notification_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    berkas_id INTEGER NOT NULL,
    no_wa TEXT NOT NULL,
    nama_nasabah TEXT,
    trigger_stage TEXT NOT NULL,         -- penerimaan | delegasi_survey | approval_keputusan
    message_content TEXT NOT NULL,
    status TEXT DEFAULT 'pending',       -- pending | sent | failed | retry
    provider_response TEXT,              -- JSON response dari WA API
    retry_count INTEGER DEFAULT 0,
    sent_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id)
);
```

---

### Komponen 2: WhatsApp Service (Adapter Pattern)

#### [NEW] [whatsapp.service.ts](file:///opt/portal-sdmv3/apps/backend/src/services/whatsapp.service.ts)

Service abstrak untuk pengiriman WA dengan adapter pattern:

```
WhatsAppService
├── sendMessage(phone, message) → Promise<WAResponse>
├── sendTemplateMessage(phone, templateId, params) → Promise<WAResponse>
└── adapters/
    ├── FonnteAdapter      — Implementasi untuk Fonnte API
    ├── WablasAdapter      — Implementasi untuk Wablas API
    └── MockAdapter        — Untuk testing/development (log ke console)
```

Fitur utama:
- **Auto-format nomor**: `08xxx` → `628xxx` (konversi ke format internasional)
- **Retry mechanism**: Max 3 retry dengan exponential backoff
- **Logging**: Setiap pengiriman di-log ke tabel `wa_notification_log`
- **Config via `.env`**: `WA_PROVIDER`, `WA_API_KEY`, `WA_SENDER_NUMBER`

---

### Komponen 3: Kredit WA Notification Service

#### [NEW] [kredit-wa-notification.service.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-wa-notification.service.ts)

Service yang mengelola logic pengiriman notifikasi WA khusus kredit berkas:

```typescript
KreditWaNotificationService
├── notifyBerkasReceived(berkasId)        // Trigger: CS terima berkas (stage = penerimaan)
├── notifyDelegasiSurvey(berkasId)       // Trigger: berkas masuk delegasi_survey
├── notifyApproval(berkasId)             // Trigger: berkas masuk approval_keputusan & status lengkap
└── getNotificationLog(berkasId)          // Riwayat notifikasi per berkas
```

Setiap method:
1. Query data berkas + nomor WA nasabah dari `kredit_berkas`
2. Compose pesan berdasarkan template
3. Kirim via `WhatsAppService`
4. Log hasilnya ke `wa_notification_log`

---

### Komponen 4: Integrasi ke Alur Existing

#### [MODIFY] [kredit-berkas.service.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-berkas.service.ts)

Perubahan minimal di 2 method:

1. **`create()`** (line ~30-64):
   - Simpan `no_wa_nasabah` dari DTO ke database
   - Panggil `KreditWaNotificationService.notifyBerkasReceived()` setelah berkas berhasil dibuat

2. **`processStage()`** (line ~95-223):
   - Setelah stage berhasil advance ke `delegasi_survey` → panggil `notifyDelegasiSurvey()`
   - Setelah stage `approval_keputusan` dengan status `lengkap` → panggil `notifyApproval()`
   - Pengiriman WA dilakukan **fire-and-forget** (non-blocking) agar tidak mengganggu response API utama

#### [MODIFY] [kredit-berkas.types.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-berkas.types.ts)

- Tambahkan field `no_wa_nasabah` di interface `KreditBerkas` dan `CreateKreditBerkasDto`

#### [MODIFY] [kredit-berkas.routes.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-berkas.routes.ts)

- Tambahkan endpoint `GET /:id/wa-log` untuk melihat riwayat notifikasi WA per berkas
- Tambahkan endpoint `POST /:id/resend-wa` untuk kirim ulang notifikasi WA yang gagal

---

### Komponen 5: Perubahan Frontend

#### [MODIFY] [KreditBerkasModal.tsx](file:///opt/portal-sdmv3/apps/frontend/src/features/06-kinerja/components/KreditBerkasModal.tsx)

- Tambahkan input field "No. WhatsApp Nasabah" di form create berkas baru
- Format: input telepon dengan prefix `+62` / `08`

#### [MODIFY] [types/index.ts](file:///opt/portal-sdmv3/apps/frontend/src/features/06-kinerja/types/index.ts)

- Tambahkan `no_wa_nasabah?: string` di `KreditBerkas` dan `CreateKreditBerkasDto`

#### [MODIFY] [KreditMonitoringPage.tsx](file:///opt/portal-sdmv3/apps/frontend/src/features/06-kinerja/pages/KreditMonitoringPage.tsx)

- Tampilkan ikon WhatsApp di baris monitoring untuk menandakan notifikasi sudah terkirim
- Tambahkan kemampuan view riwayat notifikasi WA per berkas

---

### Komponen 6: Konfigurasi Environment

#### [MODIFY] [.env](file:///opt/portal-sdmv3/apps/backend/.env)

Tambahkan variabel environment baru:

```env
# WhatsApp Notification Config
WA_PROVIDER=fonnte          # fonnte | wablas | mock
WA_API_KEY=your_api_key     # API key dari provider
WA_SENDER_NUMBER=6281xxx    # Nomor pengirim (opsional, tergantung provider)
WA_ENABLED=true             # Toggle aktif/nonaktif
```

## Diagram Alur Notifikasi

```mermaid
sequenceDiagram
    participant CS as CS/AO
    participant API as Backend API
    participant WA as WhatsApp Service
    participant N as Nasabah

    CS->>API: POST /kredit-berkas (+ no_wa_nasabah)
    API->>API: Simpan berkas (stage: penerimaan)
    API-->>WA: Fire & Forget: notifyBerkasReceived()
    WA->>N: 📱 "Berkas pengajuan kredit Anda telah diterima..."
    WA->>API: Log ke wa_notification_log
    API->>CS: Response 201 (berkas tersimpan)

    Note over CS,API: ... beberapa tahap proses ...

    CS->>API: PUT /kredit-berkas/:id/process (delegasi_survey → lengkap)
    API->>API: Advance ke delegasi_survey
    API-->>WA: Fire & Forget: notifyDelegasiSurvey()
    WA->>N: 📱 "Pengajuan kredit Anda sedang dalam tahap survey..."

    Note over CS,API: ... proses survey, komite, MAK ...

    CS->>API: PUT /kredit-berkas/:id/process (approval_keputusan → lengkap)
    API->>API: Advance ke admin_spk (disetujui)
    API-->>WA: Fire & Forget: notifyApproval()
    WA->>N: 📱 "Selamat! Pengajuan kredit Anda telah DISETUJUI..."
```

## Verification Plan

### Automated Tests

1. **Unit test `WhatsAppService`**: Test adapter pattern, phone number formatting, retry mechanism
2. **Unit test `KreditWaNotificationService`**: Mock WA service, verify correct message composition
3. **Integration test**: Jalankan full flow create → process → verify `wa_notification_log` terisi

```bash
cd apps/backend
npm run test:wa-notification   # (script baru)
```

### Manual Verification

1. Set `WA_PROVIDER=mock` untuk development — verifikasi log output di console
2. Gunakan provider sandbox/test untuk verifikasi pengiriman nyata
3. Cek tabel `wa_notification_log` setelah setiap operasi
4. Test kirim ulang via endpoint `POST /:id/resend-wa`
5. Verifikasi UI frontend: field nomor WA muncul di form create & riwayat notifikasi tampil di monitoring
