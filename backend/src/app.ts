import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import path from 'path';
import drillRoutes from './routes/drillRoutes';
import emergencyRoutes from './routes/emergencyRoutes';
import scamRoutes from './routes/scamRoutes';
import voiceRoutes from './routes/voiceRoutes';
import { aiService } from './services/aiService';

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
      methods: ['GET', 'POST'],
    })
  );
  app.use(express.json({ limit: '5mb' }));

  const limiter = rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
    max: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please wait a moment and try again.' },
  });
  app.use('/api', limiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'SurakshaSathi API',
      aiConfigured: aiService.isConfigured(),
    });
  });

  app.use('/api/scam', scamRoutes);
  app.use('/api/emergency', emergencyRoutes);
  app.use('/api/drill', drillRoutes);
  app.use('/api/voice', voiceRoutes);

  return app;
}
