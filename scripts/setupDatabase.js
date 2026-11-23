// scripts/setupDatabase.js
// Creates the application database if it does not exist yet.

require("dotenv").config();

const { Client } = require("pg");

const {
  DB_HOST,
  DB_PORT,
  DB_USER,
  DB_PASSWORD,
  DB_NAME,
} = process.env;

const setupDatabase = async () => {
  let client;

  try {
    // Validate configuration
    if (!DB_HOST || !DB_PORT || !DB_USER || !DB_NAME) {
      throw new Error("Missing database configuration in .env");
    }

    // Prevent unsafe database identifiers
    if (!/^[a-zA-Z0-9_]+$/.test(DB_NAME)) {
      throw new Error("Invalid database name");
    }

    console.log("Checking PostgreSQL database...");

    // Connect to the default maintenance database
    client = new Client({
      host: DB_HOST,
      port: Number(DB_PORT),
      user: DB_USER,
      password: DB_PASSWORD,
      database: "postgres",
    });

    await client.connect();

    // Check whether the application database exists
    const result = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [DB_NAME]
    );

    if (result.rowCount === 0) {
      console.log(`Creating database: ${DB_NAME}`);

      await client.query(`CREATE DATABASE "${DB_NAME}"`);

      console.log("Database created successfully!");
    } else {
      console.log("Database already exists.");
    }

    // Tables are created by Drizzle migrations: npm run db:migrate
    console.log(`Database ready: ${DB_NAME}`);

  } catch (error) {
    console.error("Database setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (client) {
      await client.end().catch(() => {});
    }
  }
};

setupDatabase();