const { Pool } = require("pg");

const pool = new Pool({
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT) || 5433,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "postgres",
    database: process.env.DB_NAME || "clientes",
});

pool.on("connect", () => {
    console.log("✅ Conectado ao PostgreSQL");
});

pool.on("error", (err) => {
    console.error("❌ Erro na conexão com PostgreSQL:", err.message);
});

module.exports = pool;
