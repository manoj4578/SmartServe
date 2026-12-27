import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const seedAdmin = async () => {
  const adminName = process.env.INITIAL_ADMIN_NAME || 'SmartServe Administrator';
  const adminEmail = process.env.INITIAL_ADMIN_EMAIL;
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;
  const adminPhone = process.env.INITIAL_ADMIN_PHONE;

  if (!adminEmail || !adminPassword || !adminPhone) {
    console.error('[ERROR] Set INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_PASSWORD, and INITIAL_ADMIN_PHONE in backend/.env before running seed:admin.');
    process.exit(1);
  }

  let connection;
  try {
    console.log('Connecting to database...');
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'smartserve_db',
      ...(process.env.DB_SSL === 'true'
        ? {
            ssl: {
              minVersion: 'TLSv1.2',
              rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
            },
          }
        : {}),
    });

    console.log('Checking if Admin account already exists...');
    const [existing] = await connection.execute(
      'SELECT id, email, role FROM users WHERE email = ?',
      [adminEmail]
    );

    if (existing.length > 0) {
      console.log(`[INFO] Admin already exists with email: ${adminEmail} (Role: ${existing[0].role})`);
      process.exit(0);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(adminPassword, salt);

    await connection.execute(
      `INSERT INTO users (name, email, password, phone, role, is_active, email_verified_at)
       VALUES (?, ?, ?, ?, 'admin', TRUE, NOW())`,
      [adminName, adminEmail, hashedPassword, adminPhone]
    );

    console.log('====================================================');
    console.log(' SUCCESS: Admin account seeded successfully!');
    console.log(` Email:    ${adminEmail}`);
    console.log(` Password: ${adminPassword}`);
    console.log(' Role:     admin');
    console.log(' Notice:   Keep these credentials safe and change in production.');
    console.log('====================================================');
    process.exit(0);
  } catch (error) {
    console.error('[ERROR] Failed to seed admin user:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.error('--> Make sure MySQL server is running on ' + (process.env.DB_HOST || 'localhost') + ':' + (process.env.DB_PORT || 3306));
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.error('--> Database does not exist yet. Please import schema.sql first.');
    }
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
};

seedAdmin();

