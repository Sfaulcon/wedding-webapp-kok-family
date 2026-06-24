/** PM2 — run from the api folder after `npm ci --omit=dev` */
module.exports = {
  apps: [
    {
      name: "wedding-api",
      cwd: __dirname,
      script: "dist/index.js",
      instances: 1,
      autorestart: true,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
      },
      error_file: "./logs/err.log",
      out_file: "./logs/out.log",
      merge_logs: true,
      time: true,
    },
  ],
};
