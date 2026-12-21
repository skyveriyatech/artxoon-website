import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedFile = path.resolve(__dirname, "../../db/seed.sql");

async function seed() {
  const sql = fs.readFileSync(seedFile, "utf8");
  const client = await pool.connect();
  try {
    await client.query(sql);
    console.log("Seed completed.");
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
