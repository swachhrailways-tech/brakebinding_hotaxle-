require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

async function runMigration() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    const sqlPath = path.join(__dirname, "..", "migrations", "001_init_hot_axle.sql");
    const sql = fs.readFileSync(sqlPath, "utf8");
    await pool.query(sql);
    console.log("Migration 001_init_hot_axle.sql applied successfully.");
  } catch (err) {
    console.error("Migration failed:", err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runMigration();
