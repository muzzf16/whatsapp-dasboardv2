# 🚀 QUICK REFERENCE - Commands & cURL Examples

## 🛠️ Essential Commands

### Setup & Installation
```bash
# 1. Copy environment configuration
cp .env.example .env

# 2. Edit konfigurasi lokal
nano .env
# atau
vim .env

# 3. Verify npm dependencies
npm install axios crypto uuid

# 4. Run database migration
sqlite3 server/data/dashboard.db < server/db/migrations/001_create_integration_tables.sql

# 5. Verify database tables
sqlite3 server/data/dashboard.db ".tables"

# 6. Start server
npm start

# 7. Check server is running
curl http://localhost:3000/api/v1/external/health
```

### Database Commands
```bash
# Show all tables related to integration
sqlite3 server/data/dashboard.db ".tables" | grep -i "integration\|webhook\|sync"

# View integration summary
sqlite3 server/data/dashboard.db "SELECT * FROM vw_integration_summary;"

# View pending webhooks
sqlite3 server/data/dashboard.db "SELECT * FROM vw_pending_webhook_events;"

# View sync status
sqlite3 server/data/dashboard.db "SELECT * FROM vw_sync_status_summary;"

# Count requests by type
sqlite3 server/data/dashboard.db "SELECT request_type, COUNT(*) as count FROM integration_requests_log GROUP BY request_type;"

# Find failed requests
sqlite3 server/data/dashboard.db "SELECT * FROM integration_requests_log WHERE is_success = 0 ORDER BY created_at DESC LIMIT 10;"

# Find recent errors
sqlite3 server/data/dashboard.db "SELECT * FROM integration_error_log WHERE status = 'open' ORDER BY created_at DESC;"

# Check database size
du -h server/data/dashboard.db

# Backup database
cp server/data/dashboard.db server/data/dashboard.db.backup.$(date +%Y%m%d_%H%M%S)

# Restore from backup
cp server/data/dashboard.db.backup.20260522_100000 server/data/dashboard.db
```

### Logging & Monitoring
```bash
# View real-time logs
tail -f logs/app.log

# View last 50 lines of logs
tail -50 logs/app.log

# Filter logs by keyword
grep "EXTERNAL_INTEGRATION" logs/app.log

# Filter errors only
grep "ERROR" logs/app.log | tail -20

# Count errors
grep -c "ERROR" logs/app.log

# View logs from last 1 hour
grep "$(date -d '1 hour ago' '+%Y-%m-%d %H:')" logs/app.log

# Archive old logs
gzip logs/app.log.2
```

### Testing & Debugging
```bash
# Test if server is running
curl http://localhost:3000/api/v1/external/health

# Run unit tests
npm run test

# Run integration tests
npm run test:integration

# Run with debug mode
DEBUG=* npm start

# View environment variables
env | grep EXTERNAL_APP

# Validate configuration
npm run validate:config

# Load test dengan 100 requests
ab -n 100 -c 10 http://localhost:3000/api/v1/external/health
```

### Development Commands
```bash
# Start with nodemon (auto-reload)
npm run dev

# Start with debug output
DEBUG=* npm run dev

# Generate database migration script
npm run generate:migration -- "create_integration_tables"

# Run database migrations
npm run migrate

# See all npm scripts
npm run

# Format code
npm run format

# Lint code
npm run lint

# Build TypeScript
npm run build
```

---

## 📡 cURL Examples

### 1. Health Check
```bash
# Basic health check
curl -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer your_api_key"

# With verbose output
curl -v -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer your_api_key"

# Pretty print JSON response
curl -s -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer your_api_key" | jq .
```

### 2. Submit Kredit
```bash
# Basic submit
curl -X POST http://localhost:3000/api/v1/external/kredit/submit \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "externalAppId": "ext_001",
    "namaAplikant": "Bapak Suryanto",
    "noWa": "08812345678",
    "emailAplikant": "suryanto@email.com",
    "jumlahPinjaman": 50000000,
    "jenisPinjaman": "modal-kerja",
    "tujuanPinjaman": "Pengembangan usaha dagang",
    "lamaPinjaman": 24,
    "bidangUsaha": "Perdagangan Umum",
    "statusPekerajaan": "wirausaha"
  }'

# With response saved to file
curl -X POST http://localhost:3000/api/v1/external/kredit/submit \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d @payload.json \
  -o response.json

# Extract berkasId from response
BERKAS_ID=$(curl -s -X POST http://localhost:3000/api/v1/external/kredit/submit \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d '{...}' | jq -r '.data.berkasId')
echo "Berkas ID: $BERKAS_ID"
```

### 3. Get Kredit Status
```bash
# Get status
curl -X GET http://localhost:3000/api/v1/external/kredit/BK-20260522-001/status \
  -H "Authorization: Bearer your_api_key"

# Pretty print
curl -s -X GET http://localhost:3000/api/v1/external/kredit/BK-20260522-001/status \
  -H "Authorization: Bearer your_api_key" | jq .

# Save to file
curl -X GET http://localhost:3000/api/v1/external/kredit/BK-20260522-001/status \
  -H "Authorization: Bearer your_api_key" \
  -o status.json
```

### 4. Update Kredit Status
```bash
# Update status
curl -X PUT http://localhost:3000/api/v1/external/kredit/BK-20260522-001/status \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "delegasi_survey",
    "notes": "Survey dimulai"
  }'

# Update ke approval
curl -X PUT http://localhost:3000/api/v1/external/kredit/BK-20260522-001/status \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "approval_keputusan",
    "notes": "Disetujui oleh KABID"
  }'
```

### 5. Webhook Event
```bash
# Send webhook event (dari external app)
PAYLOAD='{"event":"kredit_status_updated","timestamp":"2026-05-22T15:00:00Z","data":{"berkasId":"BK-20260522-001","externalAppId":"ext_001","newStatus":"verifikasi_data"}}'

# Generate HMAC signature
SIGNATURE="sha256=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac 'webhook_secret_xxx' | cut -d' ' -f2)"

# Send webhook
curl -X POST http://localhost:3000/api/v1/webhooks/external-app \
  -H "X-Webhook-Signature: $SIGNATURE" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD"
```

### 6. Get Config Info
```bash
# Get configuration info
curl -X GET http://localhost:3000/api/v1/external/config/info \
  -H "Authorization: Bearer your_api_key"

# Pretty print
curl -s -X GET http://localhost:3000/api/v1/external/config/info \
  -H "Authorization: Bearer your_api_key" | jq .
```

### 7. Error Cases
```bash
# Missing API key
curl -X POST http://localhost:3000/api/v1/external/health

# Invalid API key
curl -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer invalid_key"

# Missing required field
curl -X POST http://localhost:3000/api/v1/external/kredit/submit \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "externalAppId": "ext_001",
    "namaAplikant": "Bapak Suryanto"
    # Missing required fields
  }'

# Invalid phone number
curl -X POST http://localhost:3000/api/v1/external/kredit/submit \
  -H "Authorization: Bearer your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "externalAppId": "ext_001",
    "namaAplikant": "Bapak Suryanto",
    "noWa": "invalid_phone",
    # ... other required fields
  }'
```

---

## 📊 Monitoring Queries

### Integration Request Stats
```bash
# Total requests last 24 hours
sqlite3 server/data/dashboard.db "SELECT COUNT(*) FROM integration_requests_log WHERE created_at > datetime('now', '-1 day');"

# Success rate
sqlite3 server/data/dashboard.db "SELECT ROUND(100.0 * SUM(is_success) / COUNT(*), 2) as success_rate FROM integration_requests_log WHERE created_at > datetime('now', '-1 hour');"

# Average response time
sqlite3 server/data/dashboard.db "SELECT ROUND(AVG(duration_ms), 0) as avg_ms FROM integration_requests_log WHERE created_at > datetime('now', '-1 hour');"

# Requests by type
sqlite3 server/data/dashboard.db "SELECT request_type, COUNT(*) as count FROM integration_requests_log GROUP BY request_type;"

# Slowest requests
sqlite3 server/data/dashboard.db "SELECT request_id, request_type, duration_ms FROM integration_requests_log ORDER BY duration_ms DESC LIMIT 10;"
```

### Webhook Monitoring
```bash
# Pending webhooks
sqlite3 server/data/dashboard.db "SELECT COUNT(*) FROM webhook_events WHERE is_processed = 0;"

# Failed webhooks
sqlite3 server/data/dashboard.db "SELECT * FROM webhook_events WHERE processing_status = 'failed' ORDER BY created_at DESC LIMIT 10;"

# Webhook processing time
sqlite3 server/data/dashboard.db "SELECT event_id, CAST((julianday(processed_at) - julianday(created_at)) * 86400 AS INTEGER) as processing_seconds FROM webhook_events WHERE is_processed = 1 ORDER BY created_at DESC LIMIT 10;"
```

### WhatsApp Monitoring
```bash
# Total notifications sent
sqlite3 server/data/dashboard.db "SELECT COUNT(*) FROM wa_notification_log;"

# Success rate
sqlite3 server/data/dashboard.db "SELECT ROUND(100.0 * SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) / COUNT(*), 2) as success_rate FROM wa_notification_log;"

# Failed notifications
sqlite3 server/data/dashboard.db "SELECT * FROM wa_notification_log WHERE status = 'failed' ORDER BY created_at DESC LIMIT 20;"

# Notifications by stage
sqlite3 server/data/dashboard.db "SELECT trigger_stage, COUNT(*) as count FROM wa_notification_log GROUP BY trigger_stage;"
```

---

## 🔧 Maintenance Commands

### Backup & Restore
```bash
# Create full backup
mkdir -p backups
sqlite3 server/data/dashboard.db ".backup 'backups/dashboard_$(date +%Y%m%d_%H%M%S).db'"

# Verify backup
sqlite3 backups/dashboard_20260522_100000.db "SELECT COUNT(*) FROM kredit_berkas;"

# Restore backup
cp backups/dashboard_20260522_100000.db server/data/dashboard.db
```

### Database Cleanup
```bash
# Archive old integration logs (> 90 days)
sqlite3 server/data/dashboard.db "DELETE FROM integration_requests_log WHERE created_at < datetime('now', '-90 days');"

# Archive old webhook events (> 90 days)
sqlite3 server/data/dashboard.db "DELETE FROM webhook_events WHERE created_at < datetime('now', '-90 days');"

# Archive old errors (> 180 days)
sqlite3 server/data/dashboard.db "DELETE FROM integration_error_log WHERE created_at < datetime('now', '-180 days');"

# Vacuum database (optimize)
sqlite3 server/data/dashboard.db "VACUUM;"
```

### Performance Tuning
```bash
# Analyze database
sqlite3 server/data/dashboard.db "ANALYZE;"

# Check if indices exist
sqlite3 server/data/dashboard.db ".indices"

# Rebuild indices
sqlite3 server/data/dashboard.db "REINDEX;"

# Check database integrity
sqlite3 server/data/dashboard.db "PRAGMA integrity_check;"
```

---

## 🎯 Useful Aliases

Add ke `~/.bashrc` atau `~/.zshrc`:

```bash
# External integration commands
alias ext-health="curl -s -X POST http://localhost:3000/api/v1/external/health -H 'Authorization: Bearer $EXTERNAL_APP_API_KEY' | jq ."
alias ext-logs="tail -f logs/app.log | grep EXTERNAL_INTEGRATION"
alias ext-errors="sqlite3 server/data/dashboard.db 'SELECT * FROM integration_error_log WHERE status = \"open\" ORDER BY created_at DESC LIMIT 10;'"
alias ext-pending-webhooks="sqlite3 server/data/dashboard.db 'SELECT * FROM vw_pending_webhook_events;'"
alias ext-stats="sqlite3 server/data/dashboard.db 'SELECT * FROM vw_integration_summary;'"
alias ext-backup="mkdir -p backups && sqlite3 server/data/dashboard.db \".backup 'backups/dashboard_$(date +%Y%m%d_%H%M%S).db'\""
alias ext-clean-logs="sqlite3 server/data/dashboard.db \"DELETE FROM integration_requests_log WHERE created_at < datetime('now', '-90 days');\""
```

---

## 🐛 Debug Tips

### Enable Debug Mode
```bash
# Set debug environment
export DEBUG=external-integration

# Run with debug
DEBUG=* npm start

# Or specific debug
DEBUG=external-integration npm start
```

### Common Issues & Solutions

**Issue**: API returns 401 Unauthorized
```bash
# Check API key
echo $EXTERNAL_APP_API_KEY

# Verify in .env
grep EXTERNAL_APP_API_KEY .env

# Try with explicit key
curl -X POST http://localhost:3000/api/v1/external/health \
  -H "Authorization: Bearer sk_live_xxx"
```

**Issue**: "Connection refused"
```bash
# Check if server running
lsof -i :3000

# Check if external app is reachable
ping api.externalapp.com

# Test connection
curl -v -X GET https://api.externalapp.com
```

**Issue**: Timeout errors
```bash
# Check logs for timeout
grep "ETIMEDOUT\|TIMEOUT" logs/app.log

# Increase timeout
export EXTERNAL_APP_TIMEOUT=60000

# Run test
npm start
```

---

## ✅ Verification Checklist

```bash
# 1. Environment setup
echo "Checking .env..."
test -f .env && echo "✓ .env exists" || echo "✗ Missing .env"

# 2. Database setup
echo "Checking database..."
sqlite3 server/data/dashboard.db "SELECT COUNT(*) as tables FROM sqlite_master WHERE type='table';"

# 3. Server running
echo "Checking server..."
curl -s http://localhost:3000/api/v1/external/health | jq .

# 4. Dependencies installed
echo "Checking dependencies..."
npm list axios crypto uuid

# 5. All checks passed
echo "✓ Setup complete!"
```

---

## 📚 More Resources

- Read: `INTEGRASI_WEBAPP_EKSTERNAL.md` - Full documentation
- Read: `IMPLEMENTATION_GUIDE.md` - Step by step guide
- Read: `CHECKLIST_FLOWDIAGRAM.md` - Checklist & diagrams
- View: `FILE_SUMMARY.md` - File descriptions

