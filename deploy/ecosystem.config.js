module.exports = {
  apps: [
    {
      name: "dashboard-auditoria",
      script: "/home/transobra/dashboard-ti-trilium-web/server.mjs",
      cwd: "/home/transobra/dashboard-ti-trilium-web",
      autorestart: true,
      env: {
        PORT: 8260,
        DASH_ID: "auditoria",
        DASH_NOME: "Dashboard Auditoria"
      }
    },
    {
      name: "dashboard-ti-demandas",
      script: "/home/transobra/dashboard-ti-demandas/server.mjs",
      cwd: "/home/transobra/dashboard-ti-demandas",
      autorestart: true,
      env: {
        PORT: 8268,
        DASH_ID: "ti-demandas",
        DASH_NOME: "Dashboard TI"
      }
    }
  ]
};
