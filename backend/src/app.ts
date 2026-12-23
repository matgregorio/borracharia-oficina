import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { apiRouter } from './routes';

export const app = express();

app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        env.corsOrigins.includes(origin) ||
        origin.endsWith('.vercel.app') ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));

app.use('/api/v1', apiRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ code: 'NOT_FOUND', message: 'Endpoint não encontrado.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[MG Motos Backend Error]', err);
  res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Erro interno no servidor Node.js MVC.',
  });
});

export default app;
