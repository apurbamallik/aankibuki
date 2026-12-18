import { createAppServer } from './app.js';
import { disconnectDatabases } from './config/db.js';
import { env } from './config/env.js';
import { dataStore } from './repositories/dataStore.js';
import { wordScheduler } from './scheduler/wordScheduler.js';

async function bootstrap(): Promise<void> {
  await dataStore.init();
  const wordSummary = dataStore.getWordStatsSummary();
  console.log(
    `[Aankibuki] DataStore ready (${wordSummary.approved} approved Banglish words loaded across 25 categories)`,
  );

  const { httpServer, closeAll } = createAppServer();
  wordScheduler.start();

  httpServer.listen(env.port, () => {
    console.log(`[Aankibuki] Server listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[Aankibuki] Received ${signal}, shutting down gracefully...`);
    wordScheduler.stop();
    await dataStore.persistNow();
    await closeAll();
    await disconnectDatabases();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
