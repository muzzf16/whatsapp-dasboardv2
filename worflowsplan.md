# Walkthrough: Notifikasi WhatsApp Kredit Berkas

## Ringkasan

Implementasi fitur notifikasi WhatsApp otomatis ke nasabah/debitur pada 4 tahap kritis alur pengajuan kredit:

| Trigger | Stage | Pesan |
|---------|-------|-------|
| **Penerimaan** | CS terima berkas baru | "Berkas pengajuan kredit Anda telah diterima..." |
| **Delegasi Survey** | Berkas masuk tahap survey | "Pengajuan Anda sedang dalam tahap survey lapangan..." |
| **Approval** | Kredit disetujui | "Selamat! Pengajuan kredit Anda telah DISETUJUI..." |
| **Penolakan** | Kredit ditolak | "Mohon maaf, pengajuan Anda belum dapat disetujui..." |

---

## File yang Dibuat/Dimodifikasi

### File Baru (4)

| File | Deskripsi |
|------|-----------|
| [20260522_add_wa_kredit_berkas.sql](file:///opt/portal-sdmv3/apps/backend/db/migrations/20260522_add_wa_kredit_berkas.sql) | Migration: kolom `no_wa_nasabah` + tabel `wa_notification_log` |
| [whatsapp.types.ts](file:///opt/portal-sdmv3/apps/backend/src/services/whatsapp.types.ts) | Type definitions untuk WA service (adapter, payload, log) |
| [whatsapp.service.ts](file:///opt/portal-sdmv3/apps/backend/src/services/whatsapp.service.ts) | Core WA service: Custom Gateway adapter + Mock adapter + retry |
| [kredit-wa-notification.service.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-wa-notification.service.ts) | 4 triggers notifikasi + template pesan + log + resend |

### File Dimodifikasi (5)

| File | Perubahan |
|------|-----------|
| [kredit-berkas.types.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-berkas.types.ts) | + `no_wa_nasabah` di `KreditBerkas` & `CreateKreditBerkasDto` |
| [kredit-berkas.service.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-berkas.service.ts) | + Import & panggil WA notifikasi di `create()` dan `processStage()` |
| [kredit-berkas.controller.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-berkas.controller.ts) | + Validasi no_wa wajib + endpoint `getWaLog()` & `resendWa()` |
| [kredit-berkas.routes.ts](file:///opt/portal-sdmv3/apps/backend/src/modules/kredit-berkas/kredit-berkas.routes.ts) | + `GET /:id/wa-log` + `POST /wa-resend/:logId` |
| [KreditBerkasModal.tsx](file:///opt/portal-sdmv3/apps/frontend/src/features/06-kinerja/components/KreditBerkasModal.tsx) | + Input field "No. WA Nasabah" (required, min 10 digit) |

### File Frontend Tambahan

| File | Perubahan |
|------|-----------|
| [types/index.ts](file:///opt/portal-sdmv3/apps/frontend/src/features/06-kinerja/types/index.ts) | + `no_wa_nasabah` + `WANotificationLog` interface |
| [kreditBerkasApi.ts](file:///opt/portal-sdmv3/apps/frontend/src/features/06-kinerja/api/kreditBerkasApi.ts) | + `getWaNotificationLog()` + `resendWaNotification()` |

---

## Arsitektur

```mermaid
graph TD
    A["KreditBerkasController"] --> B["KreditBerkasService"]
    B --> C["KreditWaNotificationService"]
    C --> D["WhatsAppService"]
    D --> E{"WA_PROVIDER?"}
    E -->|custom_gateway| F["CustomGatewayAdapter"]
    E -->|mock| G["MockAdapter (console)"]
    F --> H["Internal WA Gateway"]
    C --> I["wa_notification_log (SQLite)"]
```

## API Endpoints Baru

| Method | Path | Deskripsi |
|--------|------|-----------|
| `GET` | `/api/kredit-berkas/:id/wa-log` | Riwayat notifikasi WA per berkas |
| `POST` | `/api/kredit-berkas/wa-resend/:logId` | Kirim ulang notifikasi yang gagal |

## Konfigurasi Environment

Tambahkan ke `.env` backend:

```env
# WhatsApp Notification
WA_PROVIDER=custom_gateway    # custom_gateway | mock
WA_API_KEY=your_gateway_key
WA_GATEWAY_URL=https://your-internal-wa-gateway.com/api/send
WA_ENABLED=true               # false = notifikasi dimatikan
```

> [!NOTE]
> Saat `WA_ENABLED=false` atau `WA_PROVIDER=mock`, notifikasi hanya di-log ke console dan tetap tercatat di database tapi tidak terkirim ke WhatsApp sungguhan.

## Verifikasi

| Check | Status |
|-------|--------|
| Backend TypeScript compilation (`tsc --noEmit`) | ✅ PASS |
| Frontend TypeScript compilation (`tsc --noEmit`) | ✅ PASS |

## Langkah Selanjutnya

1. **Jalankan migrasi database**: `npm run migrate` di backend untuk membuat tabel `wa_notification_log` dan kolom baru
2. **Konfigurasi `.env`**: Set `WA_PROVIDER`, `WA_API_KEY`, `WA_GATEWAY_URL`, dan `WA_ENABLED=true`
3. **Test dengan mock**: Set `WA_PROVIDER=mock` dulu untuk test flow tanpa mengirim WA sungguhan
4. **Integrasi gateway**: Sesuaikan format request body di `CustomGatewayAdapter` dengan spesifikasi gateway internal Anda
