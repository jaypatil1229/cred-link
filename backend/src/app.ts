import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import profileRoutes from './routes/profile.routes.js';
import organizationRoutes from './routes/organization.routes.js';
import credentialRoutes from './routes/credential.routes.js';
import consentRoutes from './routes/consent.routes.js';
import trustRoutes from './routes/trust.routes.js';
import verificationRoutes from './routes/verification.routes.js';
import auditRoutes from './routes/audit.routes.js';
import demoRoutes from './routes/demo.routes.js';
import pushRoutes from './routes/push.routes.js';
import shareRoutes from './routes/share.routes.js';
import statsRoutes from './routes/stats.routes.js';
import { notFoundHandler } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const app: Express = express();

// Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = new Set(
  [env.FRONTEND_URL, ...(process.env.CORS_ALLOWED_ORIGINS ?? '').split(',')]
    .map((origin) => origin.trim())
    .filter(Boolean),
);

// Native clients and same-origin server proxy requests do not need CORS headers.
app.use(
  cors({
    origin(origin, callback) {
      const localDevelopment = env.NODE_ENV === 'development' &&
        Boolean(origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
      callback(null, Boolean(origin && (allowedOrigins.has(origin) || localDevelopment)));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With', 'Origin'],
    exposedHeaders: ['Authorization'],
    maxAge: 86400,
  })
);

// Request logging
if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'development' ? 'dev' : 'combined'));
}

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Mount API routes
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/credentials', credentialRoutes);
app.use('/api/consents', consentRoutes);
app.use('/api/trust-registry', trustRoutes);
app.use('/api/verification', verificationRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/demo', demoRoutes);
app.use('/api/push-tokens', pushRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/shares', shareRoutes);

// Catch-all 404 handler
app.use(notFoundHandler);

// Centralized error handler
app.use(errorHandler);

export default app;
