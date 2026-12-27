import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../.env');

dotenv.config({ path: envPath });

const host = process.env.DB_HOST || '127.0.0.1';
const port = Number(process.env.DB_PORT) || 3306;
const user = process.env.DB_USER || 'root';
let password = process.argv[2] !== undefined ? process.argv[2] : (process.env.DB_PASSWORD || '');
const dbName = process.env.DB_NAME || 'smartserve_db';

console.log('====================================================');
console.log(' SmartServe MySQL Automated Setup');
console.log('====================================================');
console.log(`Connecting to MySQL at ${host}:${port} as ${user}...`);

async function setup() {
  let conn;
  try {
    // 1. Connect to MySQL server root (without db selected yet)
    conn = await mysql.createConnection({
      host,
      port,
      user,
      password,
      multipleStatements: true,
    });

    console.log('✔ Connected to MySQL Server successfully!');

    // 2. If password was passed as CLI arg, save to .env
    if (process.argv[2] !== undefined) {
      let envContent = fs.readFileSync(envPath, 'utf8');
      envContent = envContent.replace(/^DB_PASSWORD=.*$/m, `DB_PASSWORD=${password}`);
      fs.writeFileSync(envPath, envContent, 'utf8');
      console.log('✔ Updated backend/.env with your MySQL DB_PASSWORD.');
    }

    // 3. Read and execute schema.sql
    console.log(`↳ Initializing database schema (${dbName})...`);
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await conn.query(schemaSql);
    console.log('✔ Database schema created and verified.');

    // 4. Verify tables
    await conn.changeUser({ database: dbName });
    const [tables] = await conn.query('SHOW TABLES');
    const tableNames = tables.map((t) => Object.values(t)[0]);
    console.log(`✔ Found ${tableNames.length} tables in ${dbName}:`);
    console.log(`   ${tableNames.join(', ')}`);

    await conn.end();

    // 5. Run seed script
    console.log('\n↳ Seeding initial demo data and Administrator account...');
    const seedModule = await import('./seed.js');
    console.log('\n====================================================');
    console.log('✔ DATABASE SETUP COMPLETE & VERIFIED!');
    console.log('====================================================');
    process.exit(0);
  } catch (err) {
    console.error('\n✖ Setup failed:');
    if (err.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error(`Access denied for user '${user}' with provided password.`);
      console.error('Please verify the root password you entered during MySQL Server installation.');
    } else if (err.code === 'ECONNREFUSED') {
      console.error(`Cannot connect to MySQL on ${host}:${port}. Is the MySQL service running?`);
    } else {
      console.error(err.message || err);
    }
    if (conn) await conn.end();
    process.exit(1);
  }
}

setup();

