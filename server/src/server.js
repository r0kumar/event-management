import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';

async function startServer() {
  try {
    await connectDB();
    app.listen(env.port, () => {
      console.log(
        `[server] Listening on http://localhost:${env.port} (${env.nodeEnv})`
      );
    });
  } catch (error) {
    console.error('[server] Failed to start:', error);
    process.exit(1);
  }
}

startServer();
