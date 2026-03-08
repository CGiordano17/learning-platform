import 'dotenv/config';
import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { v4 as uuidv4 } from 'uuid';

import { db } from '@db/connection.js';
import { initializeDatabase } from '@db/schema.js';
import logger, { httpLogger } from '@utils/logger.js';
import {
  requestIdMiddleware,
  errorMiddleware,
  corsConfig,
} from '@middleware/index.js';

// Import routes
import authRoutes from '@routes/auth.js';
import adminRoutes from '@routes/admin.js';
import instructorRoutes from '@routes/instructor.js';
import learnerRoutes from '@routes/learner.js';
import employerRoutes from '@routes/employer.js';

const app: Express = express();
const PORT = process.env.PORT || 3001;

// ==================== MIDDLEWARE SETUP ====================

// Security middleware
app.use(helmet());
app.use(cors(corsConfig));

// Request parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// HTTP logging
app.use(httpLogger);

// Request ID tracking
app.use(requestIdMiddleware);

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api/', limiter);

// ==================== ROUTES ====================

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
  });
});

// API version endpoint
app.get('/api/version', (req: Request, res: Response) => {
  res.status(200).json({
    version: '1.0.0',
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// Authentication routes
app.use('/api/v1/auth', authRoutes);

// Admin routes
app.use('/api/v1/admin', adminRoutes);

// Instructor routes
app.use('/api/v1/instructor', instructorRoutes);

// Learner routes
app.use('/api/v1/learner', learnerRoutes);

// Employer routes
app.use('/api/v1/employer', employerRoutes);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    status: 'error',
    error: {
      code: 'NOT_FOUND',
      message: `Endpoint ${req.method} ${req.path} not found`,
    },
    meta: {
      timestamp: new Date().toISOString(),
      request_id: req.requestId,
    },
  });
});

// Error handling middleware (must be last)
app.use(errorMiddleware);

// ==================== SERVER INITIALIZATION ====================

async function startServer(): Promise<void> {
  try {
    // Initialize database
    logger.info('Initializing database connection...');
    await db.initialize({
      connectionString:
        process.env.DATABASE_URL ||
        'postgresql://localhost:5432/adaptive_learning_db',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    // Initialize schema
    logger.info('Initializing database schema...');
    await initializeDatabase(db);

    // Start server
    const server = app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV}`);
      logger.info(`API Base URL: ${process.env.API_BASE_URL}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM received, shutting down gracefully...');
      server.close(async () => {
        await db.close();
        process.exit(0);
      });
    });

    process.on('SIGINT', async () => {
      logger.info('SIGINT received, shutting down gracefully...');
      server.close(async () => {
        await db.close();
        process.exit(0);
      });
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Export app for testing
export default app;

// Start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  startServer();
}
