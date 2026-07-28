module.exports = {
  apps: [{
    name: 'whatsapp-api',
    script: '/home/multipilar/whatsapp-dasboardv2/server/index.js',
    cwd: '/home/multipilar/whatsapp-dasboardv2/server',
    instances: 1,
    exec_mode: 'fork',
    env: {
      NODE_ENV: 'production',
      PORT: 4000,
    },
    error_file: '/home/multipilar/.pm2/logs/whatsapp-api-error.log',
    out_file: '/home/multipilar/.pm2/logs/whatsapp-api-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    merge_logs: true,
    restart_delay: 5000,
    max_restarts: 10,
    kill_timeout: 5000,
  }]
};
