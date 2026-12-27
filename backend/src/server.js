import http from 'http';
import app from './app.js';
import { env } from './config/environment.js';
import { testDbConnection, closeDbPool } from './config/db.js';
import { initSocket } from './sockets/index.js';

const httpServer = http.createServer(app);

// Initialize Socket.IO with HTTP server and retain server instance
const io = initSocket(httpServer);

// Start server
httpServer.listen(env.port, async () => {
  console.log('====================================================');
  console.log(`🚀 SmartServe Server running in [${env.nodeEnv}] mode`);
  console.log(`🌐 API Endpoint:  http://localhost:${env.port}`);
  console.log(`📡 Socket Server: http://localhost:${env.port}`);
  console.log(`🔗 Allowed CORS:  ${env.clientUrl}`);
  console.log('====================================================');

  // Verify MySQL Database Connection and Schema on Boot
  const dbStatus = await testDbConnection();
  if (!dbStatus.success) {
    if (dbStatus.status === 'missing_database') {
      console.warn(`[NOTICE] Database "${env.db.name}" is missing.`);
      console.warn('👉 Run "npm run db:setup" or execute database/schema.sql to create the database.');
    } else if (dbStatus.status === 'missing_tables') {
      console.warn(`[NOTICE] Database "${env.db.name}" exists, but tables are missing.`);
      console.warn('👉 Import database/schema.sql to initialize all tables.');
    } else {
      console.warn('[NOTICE] Server is running, but MySQL connection is not active yet.');
      console.warn(`👉 Diagnostic: ${dbStatus.error || dbStatus.message}`);
    }
  }
});

// Graceful shutdown state tracking
let isShuttingDown = false;

export const handleShutdown = async (signal = 'SIGTERM') => {
  if (isShuttingDown) {
    console.log(`[SHUTDOWN] Shutdown already in progress. Ignoring additional ${signal}.`);
    return;
  }
  isShuttingDown = true;

  console.log(`\n[SHUTDOWN] Received ${signal}. Starting graceful shutdown...`);

  // Safety timeout: prevent process hanging indefinitely if resources fail to close
  const forceTimer = setTimeout(() => {
    console.error('[SHUTDOWN] Forceful termination: cleanup exceeded 10-second timeout.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  let hasError = false;

  // 1. Close Socket.IO connections & underlying engine
  if (io) {
    try {
      await new Promise((resolve) => {
        io.close((err) => {
          if (err) {
            console.error('[SHUTDOWN] Error closing Socket.IO:', err.message || err);
            hasError = true;
          } else {
            console.log('[SHUTDOWN] Socket.IO clients disconnected and engine closed.');
          }
          resolve();
        });
      });
    } catch (err) {
      console.error('[SHUTDOWN] Unexpected error while closing Socket.IO:', err.message || err);
      hasError = true;
    }
  }

  // 2. Close HTTP Server (stops accepting new incoming requests)
  if (httpServer.listening) {
    try {
      await new Promise((resolve) => {
        httpServer.close((err) => {
          if (err) {
            console.error('[SHUTDOWN] Error closing HTTP server:', err.message || err);
            hasError = true;
          } else {
            console.log('[SHUTDOWN] HTTP server closed.');
          }
          resolve();
        });
      });
    } catch (err) {
      console.error('[SHUTDOWN] Unexpected error while closing HTTP server:', err.message || err);
      hasError = true;
    }
  }

  // 3. Close MySQL Connection Pool
  try {
    await closeDbPool();
    console.log('[SHUTDOWN] MySQL connection pool closed.');
  } catch (err) {
    console.error('[SHUTDOWN] Error closing MySQL connection pool:', err.message || err);
    hasError = true;
  }

  clearTimeout(forceTimer);
  console.log('[SHUTDOWN] Graceful shutdown completed.');
  process.exit(hasError ? 1 : 0);
};

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));

export default httpServer;
