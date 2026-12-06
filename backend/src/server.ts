import { createApp } from './app.js';
import { env } from './config/env.js';
import { initializeDatabase } from './db/init.js';

async function bootstrap() {
  try {
    await initializeDatabase();
    const app = createApp();
    app.listen(env.PORT, () => {
      console.log(`Ticketing API server listening on http://localhost:${env.PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();
