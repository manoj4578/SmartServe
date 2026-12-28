import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env
dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
});

// Validate essential environment variables
const requiredVariables = [
  'DB_USER',
  'DB_PASSWORD',
  'JWT_SECRET',
];

const missingVariables = requiredVariables.filter(
  (key) => !process.env[key]
);

if (missingVariables.length > 0) {
  throw new Error(
    `Missing environment variables: ${missingVariables.join(', ')}`
  );
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must contain at least 32 characters.');
}

export const env = {
  port: Number(process.env.PORT) || 5000,

  nodeEnv: process.env.NODE_ENV || 'development',

  isProduction: process.env.NODE_ENV === 'production',

  clientUrl:
    process.env.CLIENT_URL || 'http://localhost:5173',

  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    name: process.env.DB_NAME || 'smartserve_db',
    connectionLimit:
      Number(process.env.DB_CONNECTION_LIMIT) || 10,
    ssl: process.env.DB_SSL === 'true',
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
    sslCa: process.env.DB_SSL_CA || '',
  },

  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  mail: {
    brevoApiKey: (process.env.BREVO_API_KEY || '').trim(),
    resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
    fromEmail: (process.env.MAIL_FROM_EMAIL || '').trim(),
    fromName: (process.env.MAIL_FROM_NAME || 'SmartServe').trim(),
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 465,
    secure: process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === 'true'
      : Number(process.env.SMTP_PORT || 465) === 465,
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').trim(),
    receiver: process.env.CONTACT_RECEIVER_EMAIL || 'gangwarmanoj2003@gmail.com',
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
  },
};
