import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApiApp, processScheduledAndExpiredAnnouncements } from './server/app';

async function startServer() {
  const app = createApiApp();
  const PORT = 3000;

  // Vite middleware for development vs Static serving for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Masjid Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
