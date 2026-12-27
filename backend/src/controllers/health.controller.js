import { testDbConnection } from '../config/db.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

export const checkHealth = async (req, res) => {
  const dbStatus = await testDbConnection();

  const healthData = {
    appName: 'SmartServe API',
    status: dbStatus.success ? 'healthy' : 'degraded',
    uptime: `${process.uptime().toFixed(1)} seconds`,
    timestamp: new Date().toISOString(),
    services: {
      api: 'online',
      database: dbStatus.success ? 'connected' : 'disconnected',
    },
  };

  if (!dbStatus.success) {
    healthData.services.databaseDetails = dbStatus;
    return res.status(503).json({
      success: false,
      message: 'Service is partially degraded. Database connection pending.',
      data: healthData,
    });
  }

  return sendSuccess(res, 'SmartServe API is fully operational', healthData);
};

