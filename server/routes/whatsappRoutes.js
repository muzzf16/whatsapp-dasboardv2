const express = require('express');
const {
    startConnectionController,
    disconnectConnectionController,
    disconnectAllConnectionsController,
    sendMessageController,
    sendBroadcastMessageController,
    getSendPolicyController,
    getStatusController,
    getMessagesController,
    getOutgoingMessagesController,
    getQRCodeController,
    getDiagnosticsController,
    reinitConnectionController,
    getAllConnectionsController,
    getWebhookController,
    updateWebhookController,
    getDashboardStatsController,
} = require('../controllers/whatsappController');
const auth = require('../middleware/authMiddleware');
const { authorizeMinimumRole } = require('../middleware/authorizeRoles');
const { auditMutatingRequests } = require('../middleware/securityMiddleware');
const { checkSessionAccess } = require('../middleware/sessionAccessMiddleware');

const router = express.Router();

router.use(auth);
router.use(auditMutatingRequests('whatsapp'));

// Connection management routes
router.post('/connections/start', authorizeMinimumRole('operator'), startConnectionController);
router.post('/connections/disconnect', authorizeMinimumRole('operator'), disconnectConnectionController);
router.post('/connections/disconnect-all', authorizeMinimumRole('admin'), disconnectAllConnectionsController);
router.get('/connections', authorizeMinimumRole('operator'), getAllConnectionsController);

// Per-connection routes — operator can only access their own session
router.post('/:connectionId/send-message', authorizeMinimumRole('operator'), checkSessionAccess, sendMessageController);
router.post('/:connectionId/broadcast-message', authorizeMinimumRole('operator'), checkSessionAccess, sendBroadcastMessageController);
router.get('/:connectionId/send-policy', authorizeMinimumRole('operator'), checkSessionAccess, getSendPolicyController);
router.get('/:connectionId/status', authorizeMinimumRole('operator'), checkSessionAccess, getStatusController);
router.get('/:connectionId/messages', authorizeMinimumRole('operator'), checkSessionAccess, getMessagesController);
router.get('/:connectionId/outgoing-messages', authorizeMinimumRole('operator'), checkSessionAccess, getOutgoingMessagesController);
router.get('/:connectionId/dashboard-stats', authorizeMinimumRole('operator'), checkSessionAccess, getDashboardStatsController);
router.get('/:connectionId/qrcode', authorizeMinimumRole('operator'), checkSessionAccess, getQRCodeController);
router.post('/:connectionId/reinit', authorizeMinimumRole('operator'), checkSessionAccess, reinitConnectionController);
router.get('/:connectionId/diagnostics', authorizeMinimumRole('operator'), checkSessionAccess, getDiagnosticsController);

// Webhook routes
router.get('/webhook', authorizeMinimumRole('operator'), getWebhookController);
router.post('/webhook', authorizeMinimumRole('operator'), updateWebhookController);

module.exports = router;
