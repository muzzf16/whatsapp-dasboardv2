-- File: server/db/migrations/001_create_integration_tables.sql
-- Database schema untuk external app integration

-- ============================================
-- TABLE: external_app_config
-- ============================================
-- Menyimpan konfigurasi external app yang terintegrasi

CREATE TABLE IF NOT EXISTS external_app_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    app_name TEXT NOT NULL UNIQUE,
    app_type TEXT NOT NULL,                      -- 'crm' | 'pos' | 'erp' | 'other'
    api_base_url TEXT NOT NULL,
    api_key TEXT NOT NULL,                       -- Encrypted in production
    api_secret TEXT,                             -- Encrypted in production
    auth_type TEXT DEFAULT 'bearer',
    timeout_ms INTEGER DEFAULT 30000,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_tested_at DATETIME,
    test_status TEXT,                            -- 'success' | 'failed' | 'pending'
    notes TEXT
);

CREATE INDEX idx_external_app_config_active ON external_app_config(is_active);

-- ============================================
-- TABLE: integration_requests_log
-- ============================================
-- Mencatat semua request/response ke external app untuk audit trail

CREATE TABLE IF NOT EXISTS integration_requests_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id TEXT UNIQUE,                      -- UUID untuk tracking
    external_app_config_id INTEGER,
    berkas_id INTEGER,
    request_type TEXT NOT NULL,                  -- 'submit' | 'status_check' | 'update' | 'notify'
    endpoint TEXT,
    request_body TEXT,                           -- JSON
    response_body TEXT,                          -- JSON
    response_status_code INTEGER,
    error_message TEXT,
    error_code TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    is_success BOOLEAN,
    duration_ms INTEGER,                         -- Request duration
    ip_address TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (external_app_config_id) REFERENCES external_app_config(id),
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id)
);

CREATE INDEX idx_integration_requests_berkas ON integration_requests_log(berkas_id);
CREATE INDEX idx_integration_requests_external_app ON integration_requests_log(external_app_config_id);
CREATE INDEX idx_integration_requests_created ON integration_requests_log(created_at);
CREATE INDEX idx_integration_requests_type ON integration_requests_log(request_type);
CREATE INDEX idx_integration_requests_status ON integration_requests_log(is_success);

-- ============================================
-- TABLE: webhook_events
-- ============================================
-- Mencatat semua webhook events yang diterima dari external app

CREATE TABLE IF NOT EXISTS webhook_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id TEXT UNIQUE,                        -- UUID
    event_type TEXT NOT NULL,                    -- 'kredit_status_updated' | 'notification_sent' | 'user_updated'
    external_app_config_id INTEGER,
    berkas_id INTEGER,
    event_payload TEXT NOT NULL,                 -- JSON payload
    signature TEXT,                              -- HMAC signature
    signature_valid BOOLEAN,
    signature_algorithm TEXT DEFAULT 'sha256',
    is_processed BOOLEAN DEFAULT 0,
    processing_status TEXT,                      -- 'pending' | 'processing' | 'completed' | 'failed'
    processed_at DATETIME,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (external_app_config_id) REFERENCES external_app_config(id),
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id)
);

CREATE INDEX idx_webhook_events_processed ON webhook_events(is_processed);
CREATE INDEX idx_webhook_events_created ON webhook_events(created_at);
CREATE INDEX idx_webhook_events_type ON webhook_events(event_type);
CREATE INDEX idx_webhook_events_berkas ON webhook_events(berkas_id);

-- ============================================
-- TABLE: sync_status
-- ============================================
-- Melacak sync state antara dashboard dan external app

CREATE TABLE IF NOT EXISTS sync_status (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    berkas_id INTEGER UNIQUE NOT NULL,
    external_app_config_id INTEGER,
    external_app_id TEXT,                        -- ID di external app
    sync_status TEXT DEFAULT 'pending',          -- 'pending' | 'synced' | 'failed' | 'partial'
    last_synced_at DATETIME,
    last_synced_status TEXT,                     -- Status yang terakhir disync
    sync_direction TEXT,                         -- 'push' | 'pull' | 'bidirectional'
    sync_error TEXT,
    sync_error_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id),
    FOREIGN KEY (external_app_config_id) REFERENCES external_app_config(id)
);

CREATE INDEX idx_sync_status_berkas ON sync_status(berkas_id);
CREATE INDEX idx_sync_status_external_app ON sync_status(external_app_config_id);
CREATE INDEX idx_sync_status_synced ON sync_status(sync_status);

-- ============================================
-- TABLE: wa_notification_log (EXISTING)
-- ============================================
-- Extend dengan kolom untuk external app tracking

CREATE TABLE IF NOT EXISTS wa_notification_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    berkas_id INTEGER NOT NULL,
    no_wa TEXT NOT NULL,
    nama_nasabah TEXT,
    trigger_stage TEXT NOT NULL,                 -- 'penerimaan' | 'delegasi_survey' | 'approval'
    message_content TEXT NOT NULL,
    status TEXT DEFAULT 'pending',               -- 'pending' | 'sent' | 'failed' | 'retry'
    provider_response TEXT,                      -- JSON response dari WA API
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    sent_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    -- Extension columns untuk external app
    triggered_by_external_app BOOLEAN DEFAULT 0,
    external_request_id TEXT,
    FOREIGN KEY (berkas_id) REFERENCES kredit_berkas(id)
);

CREATE INDEX idx_wa_notification_berkas ON wa_notification_log(berkas_id);
CREATE INDEX idx_wa_notification_status ON wa_notification_log(status);
CREATE INDEX idx_wa_notification_created ON wa_notification_log(created_at);
CREATE INDEX idx_wa_notification_external ON wa_notification_log(external_request_id);

-- ============================================
-- TABLE: kredit_berkas (MODIFICATION)
-- ============================================
-- Extend existing table dengan kolom untuk external app tracking

-- Nota: Jalankan ALTER TABLE commands di bawah jika kolom belum ada

-- ALTER TABLE kredit_berkas ADD COLUMN IF NOT EXISTS external_app_id TEXT;
-- ALTER TABLE kredit_berkas ADD COLUMN IF NOT EXISTS external_request_id TEXT;
-- ALTER TABLE kredit_berkas ADD COLUMN IF NOT EXISTS is_synced_to_external BOOLEAN DEFAULT 0;
-- ALTER TABLE kredit_berkas ADD COLUMN IF NOT EXISTS synced_at DATETIME;
-- ALTER TABLE kredit_berkas ADD COLUMN IF NOT EXISTS sync_error TEXT;

-- ============================================
-- TABLE: integration_error_log
-- ============================================
-- Mencatat error yang terjadi saat integrasi untuk debugging

CREATE TABLE IF NOT EXISTS integration_error_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id TEXT,
    error_type TEXT,                             -- 'authentication' | 'validation' | 'network' | 'timeout' | 'server'
    error_code TEXT,
    error_message TEXT,
    error_stack TEXT,
    affected_berkas_id INTEGER,
    external_app_id TEXT,
    status TEXT DEFAULT 'open',                  -- 'open' | 'investigating' | 'resolved'
    investigation_notes TEXT,
    resolved_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (affected_berkas_id) REFERENCES kredit_berkas(id)
);

CREATE INDEX idx_integration_error_type ON integration_error_log(error_type);
CREATE INDEX idx_integration_error_status ON integration_error_log(status);
CREATE INDEX idx_integration_error_created ON integration_error_log(created_at);

-- ============================================
-- VIEWS (untuk analytics & monitoring)
-- ============================================

-- View untuk overview integration status
CREATE VIEW IF NOT EXISTS vw_integration_summary AS
SELECT
    app_name,
    COUNT(ir.id) as total_requests,
    SUM(CASE WHEN ir.is_success = 1 THEN 1 ELSE 0 END) as successful_requests,
    SUM(CASE WHEN ir.is_success = 0 THEN 1 ELSE 0 END) as failed_requests,
    ROUND(100.0 * SUM(CASE WHEN ir.is_success = 1 THEN 1 ELSE 0 END) / COUNT(ir.id), 2) as success_rate,
    ROUND(AVG(ir.duration_ms), 0) as avg_duration_ms,
    MAX(ir.created_at) as last_request_at
FROM external_app_config eac
LEFT JOIN integration_requests_log ir ON eac.id = ir.external_app_config_id
GROUP BY eac.id, eac.app_name;

-- View untuk webhook events yang pending
CREATE VIEW IF NOT EXISTS vw_pending_webhook_events AS
SELECT
    we.event_id,
    we.event_type,
    eac.app_name,
    we.berkas_id,
    we.retry_count,
    we.created_at,
    CAST((julianday('now') - julianday(we.created_at)) * 24 * 60 AS INTEGER) as minutes_pending
FROM webhook_events we
LEFT JOIN external_app_config eac ON we.external_app_config_id = eac.id
WHERE we.is_processed = 0
ORDER BY we.created_at ASC;

-- View untuk sync status overview
CREATE VIEW IF NOT EXISTS vw_sync_status_summary AS
SELECT
    sync_status,
    COUNT(*) as count,
    COUNT(DISTINCT external_app_config_id) as external_apps,
    MIN(last_synced_at) as oldest_sync,
    MAX(last_synced_at) as newest_sync
FROM sync_status
GROUP BY sync_status;
