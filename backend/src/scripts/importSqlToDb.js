import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const sqlFile = path.resolve(__dirname, '../../database/smartserve_tidb_export.sql');

const run = async () => {
  if (!fs.existsSync(sqlFile)) {
    throw new Error(`SQL export file not found: ${sqlFile}`);
  }
  const dbName = process.env.DB_NAME || 'smartserve_db';
  const ssl =
    process.env.DB_SSL === 'true'
      ? {
          minVersion: 'TLSv1.2',
          rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
          ...(process.env.DB_SSL_CA && fs.existsSync(process.env.DB_SSL_CA)
            ? { ca: fs.readFileSync(process.env.DB_SSL_CA, 'utf8') }
            : {}),
        }
      : undefined;

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ...(ssl ? { ssl } : {}),
    multipleStatements: true,
  });

  try {
    console.log(`Connected to ${process.env.DB_HOST}:${process.env.DB_PORT} (SSL=${Boolean(ssl)})`);
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await conn.query(`USE \`${dbName}\`;`);

    const rawSql = fs.readFileSync(sqlFile, 'utf8');
    // Execute statement-by-statement for crystal-clear progress & TiDB compatibility
    const statements = rawSql
      .replace(/--.*$/gm, '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      await conn.query(stmt);
    }

    const [tables] = await conn.query('SHOW TABLES');
    console.log(`SUCCESS: ${tables.length} tables ready in "${dbName}".`);
  } finally {
    await conn.end();
  }
};

run().catch((err) => {
  console.error('Import failed:', err.code || '', err.message);
  process.exit(1);
});
