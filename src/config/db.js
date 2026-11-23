const { Pool } = require("pg");
const { drizzle } = require("drizzle-orm/node-postgres");
const schema = require("../database/schema");
require("dotenv").config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT),
});

pool.connect()
  .then((client) => {
    console.log("Database connected:", process.env.DB_NAME);
    client.release();
  })
  .catch((err) => {
    console.error("Database connection failed:", err.message);
  });

// Drizzle wraps the same pg pool, so both share one set of connections.
const db = drizzle(pool, { schema });

module.exports = { pool, db };
