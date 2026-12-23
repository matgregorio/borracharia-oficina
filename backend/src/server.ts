import app from './app';
import { env } from './config/env';

// Exportação padrão para Vercel Serverless Functions (Node.js)
export default app;

if (process.env.VERCEL !== '1') {
  app.listen(env.port, () => {
    console.log(`[mg-motos-backend] Node.js MVC API listening on http://127.0.0.1:${env.port}`);
  });
}
