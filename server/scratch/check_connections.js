const whatsappService = require('../services/whatsapp');
console.log('Active Connections:', whatsappService.getAllConnections().map(c => ({ id: c.id, status: c.status })));
process.exit(0);
