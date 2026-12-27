import fs from 'fs';
import mysql from 'mysql2/promise';
import { env } from './environment.js';

// Build optional TLS/SSL config (required for TiDB Cloud Serverless/Starter & cloud MySQL)
const buildSslConfig = () => {
  if (!env.db.ssl) return undefined;
  const sslConfig = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: env.db.sslRejectUnauthorized,
  };
  if (env.db.sslCa && fs.existsSync(env.db.sslCa)) {
    sslConfig.ca = fs.readFileSync(env.db.sslCa, 'utf8');
  }
  return sslConfig;
};

// Create MySQL connection pool
export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  ...(env.db.ssl ? { ssl: buildSslConfig() } : {}),

  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  queueLimit: 0,

  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
});

/**
 * Test MySQL database connection and verify presence of database & schema tables.
 * Clearly distinguishes between:
 * - Unreachable server (ECONNREFUSED)
 * - Bad credentials (ER_ACCESS_DENIED_ERROR)
 * - Missing database (ER_BAD_DB_ERROR)
 * - Missing database tables (empty SHOW TABLES or missing core tables)
 */
export const testDbConnection = async () => {
  try {
    const [rows] = await pool.query('SELECT 1 + 1 AS result');

    // Query tables in the current database to distinguish between empty DB and initialized schema
    const [tables] = await pool.query('SHOW TABLES');
    const tableNames = tables.map((t) => Object.values(t)[0]);

    if (tableNames.length === 0) {
      const warningMsg = `Database "${env.db.name}" is connected, but contains NO tables.`;
      console.warn(`[DATABASE] ⚠️  ${warningMsg}`);
      console.warn('[DATABASE] 👉 Please import backend/database/schema.sql or run "npm run db:setup".');
      return {
        success: false,
        status: 'missing_tables',
        message: warningMsg,
        tablesCount: 0,
        result: rows[0].result,
      };
    }

    // Verify core required tables for SmartServe
    const expectedTables = [
      'users',
      'customer_profiles',
      'service_categories',
      'services',
      'provider_profiles',
      'provider_services',
      'addresses',
      'bookings',
      'booking_status_history',
      'ratings',
      'chat_messages',
    ];
    const missingTables = expectedTables.filter((table) => !tableNames.includes(table));

    if (missingTables.length > 0) {
      const warningMsg = `Database "${env.db.name}" is missing required tables: ${missingTables.join(', ')}`;
      console.warn(`[DATABASE] ⚠️  ${warningMsg}`);
      console.warn('[DATABASE] 👉 Please re-run database/schema.sql to apply missing tables.');
      return {
        success: false,
        status: 'missing_tables',
        message: warningMsg,
        tablesCount: tableNames.length,
        missingTables,
        result: rows[0].result,
      };
    }

    console.log(`[DATABASE] Connected successfully to "${env.db.name}" (${tableNames.length} tables verified)`);
    return {
      success: true,
      status: 'connected',
      message: 'Database connected and schema verified',
      tablesCount: tableNames.length,
      result: rows[0].result,
    };
  } catch (error) {
    let diagnostic = '';
    let status = 'connection_error';

    if (error.code === 'ECONNREFUSED') {
      status = 'server_unreachable';
      diagnostic = `Cannot connect to MySQL server at ${env.db.host}:${env.db.port}. Please check if the MySQL service is running.`;
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      status = 'missing_database';
      diagnostic = `Database "${env.db.name}" does not exist on MySQL server. Please create it or run "npm run db:setup".`;
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      status = 'access_denied';
      diagnostic = `Authentication failed for MySQL user "${env.db.user}". Please verify DB_USER and DB_PASSWORD in backend/.env.`;
    } else if (error.code === 'ETIMEDOUT') {
      status = 'timeout';
      diagnostic = `Connection to MySQL server timed out at ${env.db.host}:${env.db.port}.`;
    } else if (error.code === 'ENOTFOUND') {
      status = 'host_not_found';
      diagnostic = `MySQL host "${env.db.host}" could not be resolved.`;
    } else {
      diagnostic = error.message || error.code || 'Unknown database connection error';
    }

    console.error(`[DATABASE] Connection failed [${error.code || 'UNKNOWN'}]: ${diagnostic}`);

    return {
      success: false,
      status,
      error: diagnostic,
      code: error.code,
    };
  }
};

/**
 * Close MySQL connection pool gracefully
 */
export const closeDbPool = async () => {
  await pool.end();
};

export default pool;
