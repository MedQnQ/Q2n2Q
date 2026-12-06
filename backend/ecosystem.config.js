module.exports = {
  apps: [
    {
      name: 'qnq-side-server',
      script: './qnq-side-server.js',
      cwd: '/root/qnq-side-server',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 6000,
        PM2_NAME: 'qnq-side-server',
        QDATA_DIR: '/root/qdata-side',
        DB_PATH: '/root/qnq-side-server/qnq_side_db.sqlite'
      }
    }
  ]
};
