module.exports = {
  apps: [
    {
      name: "onuswerewolf",
      script: "server.ts",
      interpreter: "tsx",
      instances: 1,           // must stay at 1 for in-memory state
      autorestart: true,
      watch: false,
      max_memory_restart: "800M",
      env: {
        NODE_ENV: "development",
        PORT: "3000",
      },
      env_production: {
        NODE_ENV: "production",
        PORT: "3000",
      },
    },
  ],
};
