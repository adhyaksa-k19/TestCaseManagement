require("dotenv/config");

const { readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const { Client } = require("pg");

async function migrate() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/testcase_management"
  });

  await client.connect();
  await client.query("CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, run_at timestamptz NOT NULL DEFAULT now())");

  const migrationsDir = join(__dirname, "..", "drizzle");
  const files = readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const applied = await client.query("SELECT 1 FROM migrations WHERE name = $1", [file]);
    if (applied.rowCount > 0) continue;

    const sql = readFileSync(join(migrationsDir, file), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`Applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }

  await client.end();
}

migrate().catch((error) => {
  console.error(error);
  process.exit(1);
});
