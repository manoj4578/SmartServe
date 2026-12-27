import { Router } from 'express';
import authRoutes from './auth.routes.js';
import healthRoutes from './health.routes.js';
import categoryRoutes from './category.routes.js';
import adminRoutes from './admin.routes.js';
import providerRoutes from './provider.routes.js';
import addressRoutes from './address.routes.js';
import bookingRoutes from './booking.routes.js';
import chatRoutes from './chat.routes.js';
import contactRoutes from './contact.routes.js';
import ratingRoutes from './rating.routes.js';
import rewardRoutes from './reward.routes.js';

const apiRouter = Router();

// Lightweight wake-up / keep-alive ping (zero DB load — safe for UptimeRobot & cold-start pre-warm)
apiRouter.get('/ping', (req, res) => {
  res.status(200).json({ ok: true, ts: Date.now() });
});

// API Modules
apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/categories', categoryRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/providers', providerRoutes);
apiRouter.use('/addresses', addressRoutes);
apiRouter.use('/bookings', bookingRoutes);
apiRouter.use('/chat', chatRoutes);
apiRouter.use('/contact', contactRoutes);
apiRouter.use('/ratings', ratingRoutes);
apiRouter.use('/rewards', rewardRoutes);

// Root API Welcome
apiRouter.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to SmartServe API v1',
    version: '1.0.0',
    documentation: '/api/v1/health',
  });
});

export default apiRouter;

