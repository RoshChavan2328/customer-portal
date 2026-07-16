import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

// Load and validate environment variables first
import config from './config/env';

// Middleware
import { globalCsrf } from './middleware/csrf';

// Routes
import authRouter from './routes/auth';
import accountRouter from './routes/account';
import ordersRouter from './routes/orders';
import supportRouter from './routes/support';

// -----------------------------------------------------------------------
// App setup
// -----------------------------------------------------------------------

const app: express.Application = express();

// -----------------------------------------------------------------------
// Security & logging middleware
// -----------------------------------------------------------------------

app.use(helmet());

app.use(
  cors({
    origin: config.cors.origin,
    credentials: true, // allow cookies to be sent cross-origin
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Client'],
  })
);

app.use(morgan(config.server.isProduction ? 'combined' : 'dev'));

// -----------------------------------------------------------------------
// Body parsing & cookie parsing
// -----------------------------------------------------------------------

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(globalCsrf);

// -----------------------------------------------------------------------
// CSRF protection
// Mobile clients (X-Client: mobile) bypass cookie-based CSRF since they
// authenticate via Bearer token (stateless, no cookies).
// Web clients must include X-CSRF-Token on all state-mutating requests.
// -----------------------------------------------------------------------

// Only enable CSRF on non-mobile requests globally.
// Individual routes that need it use csrfSkipForMobile directly.
// (The auth/csrf-token endpoint mounts csrfProtection itself.)

// -----------------------------------------------------------------------
// Health check (no auth, no CSRF)
// -----------------------------------------------------------------------

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// -----------------------------------------------------------------------
// Route mounting
// -----------------------------------------------------------------------

// Auth routes — phone normalizer and rate limiters applied per-route inside
app.use('/auth', authRouter);

// Account routes — requireAuth applied at router level inside
app.use('/account', accountRouter);

// Orders routes — requireAuth applied at router level inside
app.use('/orders', ordersRouter);

// Support routes — caseRateLimiter applied per-route inside
app.use('/support', supportRouter);

// -----------------------------------------------------------------------
// 404 handler
// -----------------------------------------------------------------------

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route not found.' });
});

// -----------------------------------------------------------------------
// Global error handler
// -----------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
  // CSRF token errors from csurf
  if (err?.code === 'EBADCSRFTOKEN') {
    res.status(403).json({ error: 'Invalid or missing CSRF token.' });
    return;
  }

  // Validation / known client errors propagated as HttpError-like objects
  if (err?.status && err.status < 500) {
    res.status(err.status).json({ error: err.message ?? 'Request error.' });
    return;
  }

  // Unknown server errors
  console.error('[GlobalErrorHandler]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

// -----------------------------------------------------------------------
// Start server
// -----------------------------------------------------------------------

const PORT = config.server.port;
if (process.env['NODE_ENV'] !== 'test') {
  app.listen(PORT, () => {
    console.log(`[server] Customer Portal BFF running on http://localhost:${PORT}`);
    console.log(`[server] Environment: ${config.server.nodeEnv}`);
    console.log(`[server] CORS allowed origin: ${config.cors.origin}`);
  });
}

export default app;
