import express from 'express';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApiApp, processScheduledAndExpiredAnnouncements } from './server/app';

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  // Vite middleware for development vs Static serving for production
  if (process.env.NODE_ENV !== 'production') {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) return next();
          const code = transformed.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket connection disabled (DISABLE_HMR=true) */'
          );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          return res.send(code);
        } catch {
          return next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Background scheduler for scheduled emergency announcements & expiry (runs every 30 seconds)
  setInterval(() => {
    processScheduledAndExpiredAnnouncements();
  }, 30000);
  processScheduledAndExpiredAnnouncements();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Masjid Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
