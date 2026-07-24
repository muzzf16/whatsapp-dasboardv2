# ☁️ CLOUDFLARE TUNNEL INTEGRATION DOCUMENT

Dokumen ini menjelaskan arsitektur integrasi Cloudflare Tunnel (`cloudflared`) yang digunakan untuk mengarahkan traffic publik dari domain baru Anda (`bprbaperabatang.com`) ke service lokal yang berjalan di server.

---

## 📊 Ringkasan Arsitektur
Aplikasi WhatsApp Dashboard dan n8n tidak dibuka langsung ke publik lewat port firewall IP Server Anda. Sebagai gantinya, server menjalankan daemon `cloudflared` outbound tunnel yang terhubung secara aman ke Cloudflare Edge.

* **Nama Tunnel**: `n8n-tunnel`
* **ID Tunnel (UUID)**: `b688f73f-d6a1-48cd-babc-82834f9edb2d`
* **File Kredensial**: `/home/multipilar/.cloudflared/b688f73f-d6a1-48cd-babc-82834f9edb2d.json`
* **File Konfigurasi**: `/home/multipilar/.cloudflared/config.yml`

---

## 🛠️ Konfigurasi Ingress Lokal (`config.yml`)
Pada file `/home/multipilar/.cloudflared/config.yml`, request yang masuk difilter berdasarkan hostname dan diarahkan ke port lokal masing-masing:

| Hostname Publik | Port Lokal | Deskripsi |
|---|---|---|
| `wa.bprbaperabatang.com` | `http://localhost:3003` | Frontend Client (React) |
| `api.bprbaperabatang.com` | `http://localhost:4000` | Backend Server API (Node.js) |
| `n8n.bprbaperabatang.com` | `http://localhost:5678` | n8n Webhook Engine |
| * (Fallback) | `http_status:404` | Halaman Error 404 untuk host tak dikenal |

---

## 📋 Langkah Penyelesaian Error 404 (DNS Setup)

Penyebab utama error 404 saat ini adalah **DNS Record untuk domain `bprbaperabatang.com` di Cloudflare belum diarahkan ke Tunnel**. Saat ini domain `api` masih diarahkan ke IP Hostinger, sedangkan domain `wa` belum memiliki record DNS sama sekali (NXDOMAIN).

Anda harus memperbaruinya secara manual di **Cloudflare Web Dashboard** karena sertifikat lokal CLI (`cert.pem`) di VPS ini hanya memiliki wewenang untuk domain `kenes.biz.id`.

### 1. Konfigurasi DNS di Dashboard Cloudflare
Masuk ke akun Cloudflare Anda, pilih domain **`bprbaperabatang.com`**, masuk ke menu **DNS -> Records**, lalu tambahkan/sesuaikan record berikut:

1. **Subdomain API (`api.bprbaperabatang.com`)**:
   * **Hapus** record `A` lama untuk `api` (yang mengarah ke IP Hostinger `217.21.72.96` / `104.21.93.209`).
   * **Tambahkan Record Baru**:
     * **Type**: `CNAME`
     * **Name**: `api`
     * **Target**: `b688f73f-d6a1-48cd-babc-82834f9edb2d.cfargotunnel.com`
     * **Proxy Status**: `Proxied (Awan Oranye)`
     * Klik **Save**.

2. **Subdomain Frontend (`wa.bprbaperabatang.com`)**:
   * **Tambahkan Record Baru**:
     * **Type**: `CNAME`
     * **Name**: `wa`
     * **Target**: `b688f73f-d6a1-48cd-babc-82834f9edb2d.cfargotunnel.com`
     * **Proxy Status**: `Proxied (Awan Oranye)`
     * Klik **Save**.

3. **Subdomain Webhook n8n (`n8n.bprbaperabatang.com`)**:
   * **Hapus** record `A` lama untuk `n8n` (yang mengarah ke Hostinger `217.21.72.96`).
   * **Tambahkan Record Baru**:
     * **Type**: `CNAME`
     * **Name**: `n8n`
     * **Target**: `b688f73f-d6a1-48cd-babc-82834f9edb2d.cfargotunnel.com`
     * **Proxy Status**: `Proxied (Awan Oranye)`
     * Klik **Save**.

---

## 🔄 Mengelola Service Tunnel di VPS

Konfigurasi ingress lokal di file `config.yml` sudah kami perbarui dan kami restart secara aman menggunakan restarter otomatis. Jika Anda ingin melakukan restart manual pada service systemd di masa mendatang, Anda dapat menjalankan perintah berikut:

```bash
sudo systemctl restart cloudflared-n8n.service
sudo systemctl restart cloudflared-whatsapp.service
```

Untuk memantau log aktivitas tunnel:
```bash
journalctl -u cloudflared-n8n.service -f
```
