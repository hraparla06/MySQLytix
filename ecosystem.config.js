module.exports = {
  apps: [{
    name: 'aurora-monitoring',
    script: 'npm',
    args: 'start',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    env_file: '.env.production',
    error_file: '/var/log/aurora-monitoring/error.log',
    out_file: '/var/log/aurora-monitoring/out.log',
    log_file: '/var/log/aurora-monitoring/combined.log',
    time: true
  }]
};
