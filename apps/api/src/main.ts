import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { createApp } from './app.factory';
import { loadEnv } from './config/env';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await createApp();
  await app.listen(env.PORT);
  Logger.log(`API listening on http://localhost:${env.PORT}`, 'Bootstrap');
}

bootstrap().catch((error: Error) => {
  Logger.error(`Failed to start: ${error.message}`, error.stack, 'Bootstrap');
  process.exit(1);
});
